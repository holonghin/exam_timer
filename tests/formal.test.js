const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const S = require('../src/session');
const C = require('../src/core');
const L = require('../src/localization');
const B = require('../src/broadcast');
const P = require('../src/presets');
const date = '2026-12-18';
const exam = () => S.template('exam', date);
const saved = (config,session) => S.restore(JSON.stringify({version:2,config,session}));
const at = time => Date.parse(date+'T'+time+'+08:00');
const start = at('09:03:17');
const fresh = () => S.create(at('08:30'));
for (const mode of ['exam','quiz','blank']) {
  const make = () => {
    const c = S.template(mode,date);
    if (mode==='blank') Object.assign(c,{title:'Analysis',date,start:'09:00',duration:60});
    return c;
  };
  test(mode+' supports both actual and scheduled starts, with extensions', () => {
    const c = make(), t = S.scheduled(c);
    for (const policy of ['manual','automatic']) {
      c.v2.startPolicy = policy;
      const late = t.start + 43125;
      const active = policy==='manual' ? S.start(c,fresh(),late) : S.advance(c,fresh(),late);
      assert.equal(active.actualStart,policy==='manual'? late:t.start);
      c.extension=7;
      assert.equal(S.timeline(c,active).end,active.actualStart+(c.duration+7)*C.MIN);
      assert.equal(S.restore(JSON.stringify({version:2,config:c,session:active})).config.v2.startPolicy,policy);
    }
  });
  test(mode+' validates pages and preserves them across ET2, six-character codes and restore', () => {
    const c = make();
    assert.equal(c.v2.pageCount,null);
    for (const bad of [0,-1,1.1,17,'8',true]) {
      c.v2.pageCount=bad;
      assert.ok(S.validate(c).length);
      assert.throws(()=>S.encode(c));
    }
    for (const n of [null,1,8,16]) {
      c.v2.pageCount=n;
      assert.equal(S.decode(S.encode(c)).v2.pageCount,n);
      const preset=P.createPreset(S.portable(c), b=>b.fill(0));
      assert.equal(P.decodePreset(JSON.stringify(preset),preset.code).v2.pageCount,n);
      assert.equal(saved(c,fresh()).config.v2.pageCount,n);
    }
    delete c.v2.pageCount;
    assert.equal(saved(c,fresh()).config.v2.pageCount,null);
  });
}
test('only the current submission restriction appears, to the millisecond, in both languages',()=>{
  const c=exam(), session=S.start(c,fresh(),start);
  const view=now=>S.snapshot(c,session,now,(text,alt)=>L.display(text,'both',alt));
  const t=S.timeline(c,session);
  assert.equal(t.handin,start+40*C.MIN);
  assert.equal(t.final,t.end-10*C.MIN);
  assert.equal(view(t.handin-1).stage.id,'exam');
  assert.match(view(t.handin-1).rules.join(' '),/09:43:17/);
  assert.doesNotMatch(view(t.handin).rules.join(' '),/09:43/);
  for (const now of [at('08:59'),start,t.handin-1,t.handin,t.final-1,t.end]) {
    assert.doesNotMatch(view(now).rules.join(' '),/現在起不得交卷離場|may no longer/);
  }
  for (const now of [t.final,t.end-1]) {
    const rule=view(now).ruleItems[0];
    assert.equal(rule.text,'現在起不得交卷離場。 / You may no longer hand in your exam paper early or leave the room.');
    assert.equal(rule.highlight,true);
    assert.equal(view(now).stage.id,'last');
  }
  assert.ok(view(t.end-5*C.MIN).reminders.some(r=>r.includes('5 分鐘')));
  c.extension=12;
  assert.equal(view(t.final).stage.id,'submit');
  assert.equal(view(t.final+12*C.MIN-1).stage.id,'submit');
  assert.equal(view(t.final+12*C.MIN).stage.id,'last');
  assert.match(view(t.end+12*C.MIN).rules.join(' '),/分別交回.*同意後/);
});
test('the projection honors custom thresholds and regulations independently of audio',()=>{
  const c=exam();
  c.events.handin.offset=47;
  c.phases[3].rules[0]={text:'自訂',textEn:'Custom',highlight:false};
  const active=S.start(c,fresh(),start);
  const copy=S.decode(S.encode(c));
  assert.equal(S.snapshot(copy,active,start+46*C.MIN).stage.id,'exam');
  assert.equal(S.snapshot(copy,active,start+47*C.MIN).stage.id,'submit');
  assert.equal(S.snapshot(copy,active,start+141*C.MIN).rules[0],'自訂');
  assert.equal(B.plan(copy).error,'timing');
});
test('the official catalog never includes start, time-up or dismissal announcements',()=>{
  assert.equal(new Set(B.catalog.map(a=>a.id)).size,95);
  assert.doesNotMatch(JSON.stringify(B.catalog), /現在開始作答|You may begin now|Time is up|試卷已點收完畢|minutes left/);
  for (const lang of ['en','zh']) {
    const items=B.catalog.filter(row=>row.language===lang);
    assert.equal(items.length,lang==='zh'?47:46);
    assert.ok(items.every(row=>row.voice===B.voices[lang] && row.text && row.version===B.version));
    assert.match(items.at(-1).text, /結束前十分鐘|final ten minutes/);
  }
});
for (const lang of ['zh','en','both']) test('full-sentence paper variants in '+lang,()=>{
  const c=exam(); c.v2.broadcastLanguage=lang;
  const multiplier=lang==='both'?2:1;
  for (let course=1;course<=4;course++) {
    c.title='微積分'+course; c.v2.titleEn='Calculus '+course;
    for (let group=0;group<=4;group++) {
      c.v2.paperGroup=group?String(group):'none';
      const plan=B.plan(c);
      assert.deepEqual(plan.stages.map(a=>a.length),[6*multiplier+1+(lang!=='en'?1:0),multiplier,multiplier,3*multiplier+1]);
      assert.equal(plan.stages[0].at(-1).id,lang==='en'?'scratch-en':'take-seats-zh');
      assert.ok(plan.stages[1].every(a=>a.group===group && a.course===course));
      if (group) for (const item of plan.stages[1]) assert.ok(item.text.includes(B.groups[group-1][item.language==='zh'?1:2]));
      if (lang==='both') for (const stage of plan.stages) {
        const speech=stage.filter(a=>a.voice && a.id!=='take-seats-zh');
        for (let i=0;i<speech.length;i+=2) assert.equal(speech[i].id.replace(/-zh$/,'-en'),speech[i+1].id);
      }
    }
  }
  for(let n=0;n<=16;n++) {
    c.v2.pageCount=n||null;
    const clips=B.plan(c).stages[3].filter(item=>item.id.startsWith('pages-'));
    assert.equal(clips.length,multiplier);
    assert.ok(clips.every(item=>item.pageCount===(n||null) && /缺頁|missing/.test(item.text)));
  }
});
test('ambiguous rooms and inconsistent courses cannot select a wrong recording',()=>{
  const c=exam();
  for (const [classes,group] of [['03',1],['05,09',2],['10,13',3],['14,16',4],['',0]]) {
    c.v2.classes=classes;
    assert.deepEqual(B.identification(c),{course:1,group});
  }
  for(const raw of ['00','03,05','17','03,03','30']) {
    c.v2.classes=raw;
    assert.equal(B.plan(c).error,'group');
  }
  c.v2.paperGroup='3';
  assert.equal(B.plan(c).group,3);
  c.v2.titleEn='Calculus 2';
  assert.equal(B.plan(c).error,'course');
  c.title='微積分5';
  assert.equal(B.plan(c).error,'course');
});
test('the released Chinese recording pack selects its exact page asset in all 17 configurations',()=>{
  const media=require('../scripts/audio').load();
  const c=exam();
  c.title='微積分2'; c.v2.titleEn='Calculus 2'; c.v2.paperGroup='3';
  c.v2.broadcastLanguage='zh';
  for (let n=0;n<=16;n++) {
    c.v2.pageCount=n||null;
    const plan=B.plan(c,media);
    assert.equal(plan.error,'');
    assert.deepEqual(plan.stages.map(s=>s.map(a=>a.id)),[
      ['opening','welcome-zh','bags-zh','devices-zh','toilet-zh','id-zh','scratch-zh','take-seats-zh'],
      ['cover-2-3-zh'], ['name-zh'], ['wait-zh','pages-'+n+'-zh','leave-zh','closing']
    ]);
    const missing={...media}; delete missing['pages-'+n+'-zh'];
    assert.equal(B.plan(c,missing).error,'missing');
  }
  const withoutClosing={...media}; delete withoutClosing['take-seats-zh'];
  assert.equal(B.plan(c,withoutClosing).error,'missing');
  const spoken=B.plan(c,media).stages[0].at(-1).text;
  assert.equal(spoken,'請各位同學依照上述規定安置好個人物品，儘速入座，並等候監考員的下一步指示。');
  assert.ok(!S.snapshot(c,fresh(),at('08:55')).rules.includes(spoken));
  assert.ok(!S.snapshot(c,fresh(),at('08:55')).fixed.includes(spoken));
});
test('standalone embeds every verified asset, and an incomplete pack fails closed',()=>{
  const media=require('../scripts/audio').load();
  const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
  for(const file of Object.values(media)) assert.ok(html.includes(file.src));
  for(const id of ['opening','closing']) {
    const wav=Buffer.from(media[id].src.split(',')[1],'base64');
    assert.equal(wav.toString('ascii',0,4),'RIFF');
    assert.ok(wav.subarray(44).some(x=>x!==0));
    assert.equal(media[id].duration,4);
  }
  assert.notEqual(media.opening.src,media.closing.src);
  const incomplete={...media}; delete incomplete['welcome-zh'];
  assert.equal(B.plan(exam(),incomplete).error,'missing');
  assert.equal(B.createPlayer({media:incomplete}).start(exam(),()=>{}),false);
});

// Unit tests use synthetic event sources only, never written to the asset directory.
function harness() {
  const media=Object.fromEntries(B.catalog.map(a=>[a.id,{src:a.id,duration:2}]));
  const states=[], calls=[], timers=new Map();
  const clock={setTimeout(fn,ms){timers.set(fn,ms);return fn;},clearTimeout(fn){timers.delete(fn);}};
  const audio={play(){calls.push(this.src);},pause(){}};
  const player=B.createPlayer({audio,media,clock});
  const report=s=>states.push(s);
  const flush=()=>new Promise(resolve=>setImmediate(resolve));
  async function wait(ms) {
    const task=[...timers].find(([,delay])=>delay===ms);
    assert.ok(task,'timer '+ms); task[0](); await flush();
  }
  async function play(n) {
    for(let i=0;i<n;i++) {
      if(i) await wait(500);
      audio.onplaying(); audio.onended(); await flush();
    }
  }
  return {media,states,calls,timers,clock,audio,player,report,wait,play,flush};
}
test('two manual waits, 15 seconds after the last ID clip, then a single closing chime',async()=>{
  const h=harness(),c=exam(); c.v2.broadcastLanguage='both';
  const p=B.plan(c,h.media);
  assert.equal(p.duration,25*2+15+21*.5);
  assert.equal(h.player.start(c,h.report),true);
  assert.equal(h.player.start(c,h.report),false);
  assert.deepEqual(h.states,['pending']);
  await h.play(13);
  assert.notEqual(h.states.at(-1),'wait1');
  await h.wait(500);
  assert.equal(h.calls.at(-1),'take-seats-zh');
  await h.play(1);
  assert.equal(h.states.at(-1),'wait1'); assert.equal(h.timers.size,0);
  assert.equal(h.player.proceed(),true); assert.equal(h.player.proceed(),false);
  await h.play(2);
  assert.equal(h.states.at(-1),'wait2'); assert.equal(h.timers.size,0);
  h.player.proceed();
  await h.play(1); await h.wait(500);
  h.audio.onplaying();
  assert.ok(![...h.timers.values()].includes(15000));
  h.audio.onended(); await h.flush();
  assert.equal(h.states.at(-1),'delay');
  assert.equal(h.player.proceed(),false);
  await h.wait(15000);
  await h.play(7);
  assert.equal(h.states.at(-1),'completed');
  assert.equal(h.player.playing,false);
  assert.deepEqual(h.calls,p.stages.flat().map(a=>a.id));
});
test('a saved manual wait resumes silently, with no opening chime',async()=>{
  const h=harness(), c=exam();
  h.player.start(c,h.report,'wait2');
  assert.deepEqual(h.calls,[]);
  h.player.proceed(); await h.play(1);
  assert.deepEqual(h.calls,['name-zh']);
  h.player.stop();
  assert.equal(h.timers.size,0);
  assert.equal(h.states.at(-1),'stopped');
});
test('stopped broadcast records exact checkpoint for Continue and supports Cancel dismissal',async()=>{
  const h=harness(), c=exam(); c.v2.broadcastLanguage='zh';
  let fakeNow = 1000;
  h.clock.now = () => fakeNow;
  h.audio.currentTime = 0;
  h.audio.ended = false;
  h.audio.paused = false;

  // Start stage 0, play first two clips, then stop mid-third clip ('bags-zh' at 0.8s)
  assert.equal(h.player.start(c, h.report), true);
  await h.play(2);
  await h.wait(500);
  h.audio.onplaying();
  h.audio.currentTime = 0.8;
  h.player.stop();
  assert.equal(h.states.at(-1), 'stopped');
  assert.deepEqual(h.player.checkpoint, { stage: 0, clip: 2, offset: 0.8, delayMs: 0 });

  // Persist stopped state with resume checkpoint and verify S.restore preserves it
  const s1 = { ...fresh(), broadcast: { start: at('09:00'), status: 'stopped', fingerprint: B.fingerprint(c), resume: h.player.checkpoint } };
  const restoredStopped = saved(c, s1).session;
  assert.deepEqual(restoredStopped.broadcast.resume, { stage: 0, clip: 2, offset: 0.8, delayMs: 0 });
  assert.equal(B.due(c, restoredStopped, at('08:57')), false);

  // Resume from checkpoint -> continues right at clip 2 ('bags-zh') without replaying 'opening' or 'welcome-zh'
  h.calls.length = 0;
  assert.equal(h.player.start(c, h.report, restoredStopped.broadcast.resume), true);
  assert.equal(h.calls[0], 'bags-zh');
  await h.play(6); // remaining 6 clips of stage 0 (bags, devices, toilet, id, scratch, take-seats)
  assert.equal(h.states.at(-1), 'wait1');

  // Stopping while at wait1 records stage 1 start so Continue advances directly to stage 1
  h.player.stop();
  assert.deepEqual(h.player.checkpoint, { stage: 1, clip: 0, offset: 0, delayMs: 0 });
  h.calls.length = 0;
  assert.equal(h.player.start(c, h.report, h.player.checkpoint), true);
  await h.play(1); // cover-1-0-zh
  assert.equal(h.states.at(-1), 'wait2');
  h.player.proceed();
  await h.play(1); // name-zh -> enters 15000ms delay
  assert.equal(h.states.at(-1), 'delay');

  // Stopping 6 seconds into the 15-second delay preserves the remaining 9000ms delay
  fakeNow += 6000;
  h.player.stop();
  assert.deepEqual(h.player.checkpoint, { stage: 3, clip: 0, offset: 0, delayMs: 9000 });
  assert.equal(h.player.start(c, h.report, h.player.checkpoint), true);
  await h.wait(9000);
  await h.play(4); // wait-zh, pages-0-zh, leave-zh, closing
  assert.equal(h.states.at(-1), 'completed');

  // Cancelled broadcast persists across restore and suppresses automatic re-triggering for the same schedule
  h.player.clear();
  assert.equal(h.player.checkpoint, null);
  const s2 = { ...fresh(), broadcastAttempted: true, broadcast: { start: at('09:00'), status: 'cancelled', fingerprint: B.fingerprint(c) } };
  const restoredCancelled = saved(c, s2).session;
  assert.equal(restoredCancelled.broadcast.status, 'cancelled');
  assert.equal(B.scheduleStatus(c, restoredCancelled), 'cancelled');
  assert.equal(B.due(c, restoredCancelled, at('08:57')), false);
});
test('early manual playback, new schedule, refresh and simulation isolation',()=>{
  const c=exam(),session=fresh(), simulated=fresh();
  c.v2.broadcastLead=9;
  assert.equal(B.due(c,session,at('08:50:59')),false);
  assert.equal(B.due(c,session,at('08:51')),true);
  const h=harness();
  assert.equal(h.player.start(c,status=>session.broadcast={start:at('09:00'),status}),true);
  const reload=saved(c,session);
  assert.equal(B.due(c,reload.session,at('08:52')),false);
  assert.equal(B.due(c,simulated,at('08:52')),true);
  c.start='09:01';
  assert.equal(B.due(c,session,at('08:52')),true);
  h.player.stop();
});
test('automatic start holds throughout playback and both waits',()=>{
  const c=exam(); c.v2.startPolicy='automatic';
  for(const status of ['wait1','wait2','pending','playing','delay','failed','blocked']) {
    const s={...fresh(),broadcast:{start:at('09:00'),status}};
    const current=saved(c,s).session;
    assert.equal(S.snapshot(c,current,start).status,'waiting');
    current.broadcast.status='completed';
    assert.equal(S.advance(c,current,start).actualStart,at('09:00'));
  }
});
test('no playback success on blocked, missing start, timeout or stale media events',async()=>{
  const c=exam(),h=harness();
  h.player.start(c,h.report);
  h.audio.onended(); await h.flush();
  assert.equal(h.states.at(-1),'failed');
  h.player.start(c,h.report);
  await h.wait(12000);
  assert.equal(h.states.at(-1),'failed');
  let reject;
  h.audio.play=()=>new Promise((_,r)=>reject=r);
  h.player.start(c,h.report); h.player.stop();
  const late=reject;
  h.player.start(c,h.report); late(new Error('late')); await h.flush();
  assert.equal(h.states.at(-1),'pending');
  reject(Object.assign(new Error('no'),{name:'NotAllowedError'})); await h.flush();
  assert.equal(h.states.at(-1),'blocked');
});

test('an untouched old Exam upgrades, while authored or removed rules stay untouched',()=>{
  const legacy=C.clone(C.defaults);
  const c=S.configure(legacy);
  assert.equal(c.events.final.offset,-10);
  assert.equal(legacy.events.final.offset,-5);
  legacy.phases[3].rules[0]={text:'自行規定',highlight:false};
  legacy.fixed.pop();
  assert.deepEqual(S.configure(legacy).phases,legacy.phases);
  assert.deepEqual(S.configure(legacy).fixed,legacy.fixed);
  assert.equal(S.template('quiz',date).events.final.offset,-5);
  assert.equal(S.template('blank',date).events.final,undefined);
});

test('course display agrees with the spoken number for all four courses',()=>{
  const c=exam();
  for (let i=1;i<=4;i++) {
    c.title='微積分' + i;
    c.v2.titleEn='';
    assert.equal(L.course(c,'zh'),c.title);
    assert.equal(L.course(c,'en'),'Calculus '+i);
    assert.equal(B.plan(c).course,i);
  }
});
test('end-anchored submission time cannot masquerade as forty minutes after the start',()=>{
  const c=exam();
  c.events.handin={anchor:'end',offset:-110};
  assert.equal(B.plan(c).error,'timing');
});
test('V2 templates and restored sessions omit the default 20-minute late reminder while preserving custom events',()=>{
  for (const id of ['exam', 'quiz', 'blank']) {
    const c = S.template(id, date);
    assert.equal(c.events.late, undefined);
    assert.equal(c.reminders.some(r => r.id === 'late-reminder' || r.at === 'late'), false);
  }
  // Restoring a saved timer that still carried the untouched default late reminder strips it automatically
  const oldExam = exam();
  oldExam.events.late = { anchor: 'start', offset: 20 };
  oldExam.reminders.unshift({ id: 'late-reminder', at: 'late', minutes: 2, enabled: true, text: C.defaults.reminders[0].text });
  const restored = saved(oldExam, fresh());
  assert.equal(restored.config.events.late, undefined);
  assert.equal(restored.config.reminders.some(r => r.id === 'late-reminder'), false);

  // An intentionally customized 'late' node (custom label or offset) is preserved
  const customLate = exam();
  customLate.events.late = { anchor: 'start', offset: 15, label: '自訂節點' };
  customLate.reminders.push({ id: 'custom-r', at: 'late', minutes: 3, enabled: true, text: '自訂提醒' });
  const restoredCustom = saved(customLate, fresh());
  assert.deepEqual(restoredCustom.config.events.late, { anchor: 'start', offset: 15, label: '自訂節點' });
});
