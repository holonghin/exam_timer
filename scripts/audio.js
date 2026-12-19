/* Node 18+, FFmpeg and FFprobe for local TTSMaker imports. */
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { execFileSync, spawnSync } = require('node:child_process');
const { catalog } = require('../src/broadcast');
const dir = path.resolve(__dirname, '../src/assets/official');
const manifest = path.join(dir, 'manifest.json');
const digest = data => createHash('sha256').update(data).digest('hex');
const rate = 24000;
const pauseTag = '((⏱️=4000))';
const separator = '\n' + pauseTag + '\n';
function bell(closing) {
  const tones = [261.6256,329.6276,391.9954,523.2511];
  if (closing) tones.reverse();
  const samples = new Float64Array(rate*4);
  for (const [i,hz] of tones.entries()) {
    const start = Math.round((.25 + .59*i)*rate);
    for (let j = start; j < samples.length; j++) {
      const t = (j-start)/rate, a = t*hz*2*Math.PI;
      const signal = Math.sin(a) + .24*Math.sin(a*2.003)*Math.exp(-3*t) + .09*Math.sin(a*3.01)*Math.exp(-5*t);
      samples[j] += .35*signal*(1-Math.exp(-80*t))*Math.exp(-2.6*t)*Math.min(1,(samples.length-j)/2400);
    }
  }
  const wav = Buffer.alloc(44+samples.length*2);
  wav.write('RIFF'); wav.writeUInt32LE(wav.length-8,4); wav.write('WAVEfmt ',8);
  wav.writeUInt32LE(16,16); wav.writeUInt16LE(1,20); wav.writeUInt16LE(1,22);
  wav.writeUInt32LE(rate,24); wav.writeUInt32LE(rate*2,28); wav.writeUInt16LE(2,32);
  wav.writeUInt16LE(16,34); wav.write('data',36); wav.writeUInt32LE(wav.length-44,40);
  samples.forEach((value,i) => wav.writeInt16LE(Math.round(value*32767),44+2*i));
  return wav;
}
function ff(input, args) {
  return execFileSync('ffmpeg',['-v','error','-xerror','-i','pipe:0', ...args,'pipe:1'],{input,maxBuffer:64000000});
}
function decode(data) {
  return ff(data, ['-ar', String(rate), '-ac', '1', '-f', 's16le']);
}
function inspect(data, expectedCodec) {
  const codec = execFileSync('ffprobe', ['-v','error','-count_frames','-select_streams','a:0','-show_entries',
    'stream=codec_name','-of','default=nokey=1:noprint_wrappers=1','pipe:0'], { input: data, encoding: 'utf8' }).trim();
  if (codec !== expectedCodec) throw Error('Expected ' + expectedCodec + ', found ' + codec);
  const pcm = decode(data);
  let active = 0;
  for (let i=0; i<pcm.length; i+=2) if (Math.abs(pcm.readInt16LE(i))>250) active++;
  if (pcm.length<rate || active<rate*.06) throw Error('Silent or truncated audio');
  return { duration: pcm.length/(2*rate), sha256: digest(data) };
}
function jobs() {
  const batches = [];
  for (const [language, limit] of [['zh', 3000], ['en', 500]]) {
    let items = [], number = 0;
    function flush() {
      if (!items.length) return;
      const id = language + '-' + String(++number).padStart(2, '0');
      batches.push({ id, items, text: items.map(item => item.text).join(separator) });
      items = [];
    }
    for (const item of catalog.filter(item => item.language === language)) {
      if (item.text.length > limit) throw Error(item.id + ' exceeds the batch limit');
      if (items.length === 23 || [...items, item].map(row => row.text).join(separator).length > limit) flush();
      items.push(item);
    }
    flush();
  }
  return batches;
}

// Require the expected number of long gaps. Ambiguous files are left for review.
function split(pcm, count) {
  const frame = rate / 100 * 2;
  const windows = Math.ceil(pcm.length / frame);
  const audible = Array.from({ length: windows }, (_, index) => {
    const start = index * frame;
    for (let i = start; i < Math.min(start + frame, pcm.length); i += 2) {
      if (Math.abs(pcm.readInt16LE(i)) >= 100) return true;
    }
    return false;
  });
  const ranges = [];
  let first = -1, last = -1;
  for (let i = 0; i < audible.length; i++) {
    if (!audible[i]) continue;
    if (first === -1 || i - last > 280) {
      if (first !== -1) ranges.push([first, last]);
      first = i;
    }
    last = i;
  }
  if (first !== -1) ranges.push([first, last]);
  if (ranges.length !== count) throw Error('Found ' + ranges.length + ' sections, expected ' + count +
    '. Check the four-second markers or export these assets individually.');
  return ranges.map(([start, end]) => pcm.subarray(Math.max(0, start - 5) * frame, (end + 8) * frame));
}

// These source batches use ~3.12–3.51 s separators. Keep the
// shorter sentence pauses (~0.9 s), plus 120 ms either side of each cut.
function splitReviewedBatch(source, count) {
  const log = spawnSync('ffmpeg', ['-v','info','-xerror','-i','pipe:0','-af','silencedetect=n=-42dB:d=2.5','-f','null','-'], {
    input: source, encoding: 'utf8'
  });
  if (log.error || log.status !== 0) throw Error('FFmpeg could not read source batch');
  const pcm = decode(source);
  const duration = pcm.length / (2 * rate);
  const gaps = Array.from(log.stderr.matchAll(/silence_start: ([\d.]+)[\s\S]*?silence_end: ([\d.]+) \| silence_duration: ([\d.]+)/g), match =>
    match.slice(1).map(Number));
  if (gaps.length !== count - 1 || gaps.some(([start,end,length]) => length < 3.0 || length > 3.65 || start < 1 || end > duration - 1))
    throw Error('Unexpected separator pattern in source batch');
  return [...gaps, [duration, duration]].map(([end], i) => {
    const start = i ? Math.max(0, gaps[i-1][1] - .12) : 0;
    end = Math.min(duration, end + .12);
    return { start, end, pcm: pcm.subarray(2*Math.round(start*rate), 2*Math.round(end*rate)) };
  });
}

function encode(pcm) {
  return execFileSync('ffmpeg', ['-v','error','-f','s16le','-ar',String(rate),'-ac','1','-i','pipe:0',
    '-af','loudnorm=I=-18:TP=-2:LRA=7','-ar',String(rate),'-ac','1','-c:a','libmp3lame',
    '-b:a','64k','-f','mp3','pipe:1'], { input: pcm, maxBuffer: 16000000 });
}

function worksheet() {
  const batches = jobs();
  const words = batches.reduce((n, job) => n + job.text.length, 0);
  return [
    '# TTSMaker examination broadcast worksheet',
    '',
    batches.length + ' jobs for ' + catalog.filter(item => item.language).length +
      ' speech assets. The paste blocks contain ' + words + ' characters including pause markers and newlines.',
    '',
    '1. Open the [TTSMaker free converter](https://ttsmaker.com/zh-hk). In the AI voice library select the language, search by name and confirm the numeric ID.',
    '2. Set speed to 1.0×, pitch to default, volume to 100%, and format to MP3. Turn off background music and audition mode. Keep the default paragraph pause.',
    '3. Paste one complete code block per job. Complete the site’s verification as requested and download the full MP3 as the indicated batch filename in `D:\\Timer\\tts-downloads`. Follow the live quota and limits shown for the selected voice.',
    '4. Listen through the source job against the ordered rows. Check the first and last words and each stated course, class group and page count. For each job, the operator confirms the voice, settings and script by saving the file under the matching filename.',
    '5. Run `node scripts/audio.js --import` from `D:\\Timer`. The importer removes the temporary four-second separators and normalizes each clip. The timer adds the existing 500 ms between clips. If a job is rejected, check the separators or synthesize its rows individually and save the corresponding expected MP3 filenames in the same folder.',
    '6. Listen to the individual clips and run `npm run verify:release` once the complete pack is available.',
    '',
    ...batches.flatMap(({id, items, text}) => [
      '## ' + id + '.mp3',
      '',
      (items[0].language === 'zh' ? 'Traditional Chinese · 雅婷' : 'American English · Peter') +
        ' · voice ID ' + items[0].voiceId + ' · ' + text.length + ' input characters',
      '',
      '~~~text', text, '~~~', '',
      '| Order | Asset ID | Expected filename | Exact spoken text |',
      '| --- | --- | --- | --- |',
      ...items.map((item, index) => '| ' + (index + 1) + ' | ' + item.id + ' | ' + item.path + ' | ' + item.text + ' |'),
      ''
    ])
  ].join('\n');
}
function load(verify = false) {
  const rows = JSON.parse(fs.readFileSync(manifest,'utf8'));
  const media = {};
  if (rows.length !== catalog.length) throw Error('Rebuild the audio manifest');
  for (const [i,item] of catalog.entries()) {
    const row = rows[i];
    if (!Object.keys(item).every(k=>row[k]===item[k])) throw Error('Stale audio metadata: '+item.id);
    if (!row.sha256 && item.language && row.duration === null) continue;
    const data = fs.readFileSync(path.join(dir,item.path));
    if (item.language && !/^[a-f0-9]{64}$/.test(row.sourceSha256 || '')) throw Error('Missing import provenance: '+item.id);
    if (digest(data)!==row.sha256 || !(row.duration>0) ||
        (verify && inspect(data, item.language ? 'mp3' : 'pcm_s16le').duration!==row.duration))
      throw Error('Corrupt audio: '+item.id);
    media[item.id] = { duration:row.duration, src:'data:audio/'+(item.language?'mpeg':'wav')+';base64,'+data.toString('base64') };
  }
  return media;
}
function targetRows(rows = catalog) {
  return rows.filter(r => r.language && (!r.course || r.course === 2 && r.group === 3));
}
function orderedTarget(rows = catalog, pages = 0) {
  const target = targetRows(rows);
  const isPage = r => r.id.startsWith('pages-');
  const minimum = r => !isPage(r) || (r.pageCount ?? 0) === pages;
  return [true, false].flatMap(first => ['zh','en'].flatMap(lang => target.filter(r => r.language === lang && minimum(r) === first)));
}
function verifyLocal(pages, language = 'both') {
  if (!Number.isInteger(pages) || pages < 0 || pages > 16) throw Error('Page count must be 0 (unspecified) or 1–16');
  if (!['zh','en','both'].includes(language)) throw Error('Language must be zh, en or both');
  const media = load(true);
  const required = catalog.filter(r => !r.language ||
    (language === 'both' || r.language === language) &&
    (!r.course || r.course === 2 && r.group === 3) &&
    (!r.id.startsWith('pages-') || (r.pageCount ?? 0) === pages));
  const missing = required.filter(r => !media[r.id]);
  console.log(`${required.length-missing.length}/${required.length} verified for Calculus 2, Classes 10–13, pages ${pages || 'unspecified'}, ${language}`);
  if (missing.length) throw Error('Missing: ' + missing.map(r=>r.id).join(', '));
  return media;
}
function verifySupported() {
  const media = load(true);
  const required = catalog.filter(r => !r.language || r.language === 'zh' && (!r.course || r.course === 2 && r.group === 3));
  const missing = required.filter(r => !media[r.id]);
  console.log(`${required.length-missing.length}/${required.length} verified for Calculus 2, Classes 10–13, Chinese, all 17 page-count settings`);
  if (missing.length) throw Error('Missing: ' + missing.map(r => r.id).join(', '));
}
// Explicit per-asset association and human confirmation are required by the local UI.
function importSingle(id, source, confirmation, directory = dir) {
  const item = targetRows().find(r => r.id === id);
  if (!item || confirmation?.language !== item.language || confirmation?.voiceId !== item.voiceId || confirmation?.listened !== true)
    throw Error('Confirm the exact asset, language, voice and spoken content first.');
  const manifestPath = path.join(directory, 'manifest.json');
  const rows = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const row = rows.find(r => r.id === id);
  if (!row || !Object.keys(item).every(k => row[k] === item[k])) throw Error('Stale manifest metadata');
  if (row.sha256) throw Error('Already imported: ' + id);
  const input = inspect(source, 'mp3');
  const units = item.language === 'zh' ? (item.text.match(/[\u3400-\u9fff]/g)||[]).length : item.text.trim().split(/\s+/).length;
  if (input.duration < units / (item.language === 'zh' ? 12 : 8) || input.duration > Math.max(20, units * 2)) throw Error('Duration is implausible for this script');
  if (rows.some(r => r.sourceSha256 === input.sha256 || r.sha256 === input.sha256)) throw Error('Duplicate previously imported file');
  const data = encode(decode(source));
  const info = inspect(data, 'mp3');
  if (rows.some(r => r.sha256 === info.sha256)) throw Error('Duplicate normalized audio');
  Object.assign(row, info, {sourceSha256: input.sha256, sourceFile: 'manual-confirmed.mp3', confirmed: true});
  const asset = path.join(directory, item.path);
  fs.writeFileSync(asset + '.tmp', data);
  fs.renameSync(asset + '.tmp', asset);
  fs.writeFileSync(manifestPath + '.tmp', JSON.stringify(rows, null, 2)+'\n');
  fs.renameSync(manifestPath + '.tmp', manifestPath);
  return row;
}
function main(action, folder) {
  if (action === '--verify-local') return verifyLocal(Number(folder || 0), process.argv[4] || 'both');
  if (action === '--verify-supported') return verifySupported();
  if (action === '--verify') {
    const count = Object.keys(load(true)).length;
    console.log(count + '/' + catalog.length + ' verified');
    if (count !== catalog.length) throw Error('The full bilingual audio catalog is incomplete. Use verify:supported for the currently supported release.');
    return;
  }
  if (action === '--worksheet') {
    fs.writeFileSync(path.join(__dirname, '../TTSMAKER-WORKSHEET.md'), worksheet());
    return;
  }
  if (!['--import','--chimes','--import-reviewed-c2-zh'].includes(action)) throw Error('Use --worksheet, --import [folder], --import-reviewed-c2-zh, --chimes, --verify-supported or --verify');
  fs.mkdirSync(dir,{recursive:true});
  const old = fs.existsSync(manifest) ? JSON.parse(fs.readFileSync(manifest,'utf8')) : [];
  const rows = catalog.map(item=>{
    const cached = old.find(r=>Object.keys(item).every(k=>r[k]===item[k]));
    const file = path.join(dir,item.path);
    return cached?.sha256 && fs.existsSync(file) && digest(fs.readFileSync(file))===cached.sha256
      ? cached : {...item,duration:null,sha256:null};
  });
  function save(entries) {
    for (const { row, data, info } of entries) {
      const asset = path.join(dir, row.path);
      fs.writeFileSync(asset + '.tmp', data);
      fs.renameSync(asset + '.tmp', asset);
      Object.assign(row, info);
      console.log(row.id, row.duration.toFixed(2) + ' s');
    }
    fs.writeFileSync(manifest + '.tmp', JSON.stringify(rows,null,2)+'\n');
    fs.renameSync(manifest + '.tmp', manifest);
  }
  const chimes = rows.filter(row => !row.language && !row.sha256).map(row => {
    const data = bell(row.id === 'closing');
    return { row, data, info: inspect(data, 'pcm_s16le') };
  });
  save(chimes);
  if (action === '--chimes') return;
  if (action === '--import-reviewed-c2-zh') {
    const sourceDir = path.resolve(folder || path.join(__dirname, '../recordings'));
    const plan = [
      ['welcome',null,null,'toilet','id','scratch','cover-2-3','name','wait','leave'],
      Array.from({length:9}, (_, n)=>'pages-'+n),
      Array.from({length:8}, (_, n)=>'pages-'+(n+9)),
      ['take-seats'],
      ['bags','devices']
    ];
    const entries = plan.flatMap((ids,i) => {
      const sourceFile = 'batch-0'+(i+1)+'-zh.mp3';
      const source = fs.readFileSync(path.join(sourceDir, sourceFile));
      const sourceSha256 = inspect(source, 'mp3').sha256;
      const clips = splitReviewedBatch(source, ids.length);
      return clips.flatMap(({start,end,pcm}, j) => {
        if (!ids[j]) return [];
        const row = rows.find(r => r.id === ids[j]+'-zh');
        if (!row) throw Error('Unknown batch asset ' + ids[j]);
        if (row.sha256 && row.sourceSha256 === sourceSha256) return [];
        const data = encode(pcm);
        const info = inspect(data, 'mp3');
        if (info.duration < 2 || info.duration > 30) throw Error('Unexpected duration ' + row.id);
        return [{row, data, info:{...info, sourceSha256, sourceFile,
          sourceStart: Number(start.toFixed(3)), sourceEnd: Number(end.toFixed(3))}}];
      });
    });
    const replaced = new Set(entries.map(e => e.row.id));
    const existing = rows.filter(r => r.language && r.sha256 && !replaced.has(r.id)).map(r => r.sha256);
    if (new Set([...existing, ...entries.map(e => e.info.sha256)]).size !== existing.length+entries.length)
      throw Error('Duplicate speech assets');
    save(entries);
    return;
  }
  const input = path.resolve(folder || path.join(__dirname, '../tts-downloads'));
  const byId = new Map(rows.map(row => [row.id, row]));
  function importFile(filename, items) {
    const pending = items.some(item => !byId.get(item.id).sha256);
    if (!pending || !fs.existsSync(filename)) return;
    const source = fs.readFileSync(filename);
    const sourceSha256 = inspect(source, 'mp3').sha256;
    const clips = split(decode(source), items.length);
    // Validate the entire job before writing any of its clips.
    const entries = items.flatMap((item, index) => {
      const row = byId.get(item.id);
      if (row.sha256) return [];
      const data = encode(clips[index]);
      const info = { ...inspect(data, 'mp3'), sourceSha256, sourceFile: path.basename(filename) };
      if ([...rows].some(other => other.language && other.sha256 === info.sha256))
        throw Error('Duplicate official speech: ' + item.id);
      return [{ row, data, info }];
    });
    if (new Set(entries.map(entry => entry.info.sha256)).size !== entries.length) throw Error('Duplicate clips within job');
    save(entries);
  }
  let failed = false;
  function attempt(filename, items) {
    try { importFile(path.join(input, filename), items); }
    catch (error) { failed = true; console.error(filename + ': ' + error.message); }
  }
  for (const job of jobs()) attempt(job.id + '.mp3', job.items);
  for (const item of catalog.filter(item => item.language)) attempt(item.path, [item]);
  const missing = rows.filter(row => !row.sha256).map(row => row.path);
  console.log((rows.length - missing.length) + '/' + rows.length + ' available');
  if (missing.length) console.log('Missing: ' + missing.join(', '));
  if (failed) process.exitCode = 1;
}
module.exports = { load, jobs, split, worksheet, orderedTarget, targetRows, importSingle, verifyLocal };
if (require.main===module) {
  try { main(process.argv[2], process.argv[3]); }
  catch (error) { console.error(error.message); process.exitCode = 1; }
}
