(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./core'), require('./session'));
  else root.ExamBroadcast = factory(root.ExamCore, root.ExamSession);
})(globalThis, function (C, S) {
  'use strict';
  const version = 'proctors-2026-12-v1';
  const voices = { zh: '雅婷', en: 'Peter' };
  const voiceIds = { zh: 1601, en: 147 };
  const groups = [
    ['01–04班', '零一到零四班', 'Classes one to four'],
    ['05–09班', '零五到零九班', 'Classes five to nine'],
    ['10–13班', '十到十三班', 'Classes ten to thirteen'],
    ['14–16班', '十四到十六班', 'Classes fourteen to sixteen']
  ];
  const zh = '零 一 二 三 四 五 六 七 八 九 十 十一 十二 十三 十四 十五 十六'.split(' ');
  const en = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen'.split(' ');
  const catalog = [];
  function recording(name, stage, language, text, params = {}) {
    const id = name + '-' + language;
    catalog.push({ id, stage, language, voice: voices[language], voiceId: voiceIds[language], provider: 'TTSMaker', text,
      course: null, group: null, pageCount: null, ...params, path: id + '.mp3', version });
  }
  function pair(name, stage, chinese, english, params) {
    recording(name, stage, 'zh', chinese, params);
    recording(name, stage, 'en', english, params);
  }
  pair('welcome', 1, '各位同學好，考試即將開始，請注意以下事項：',
    'Hello, everyone. The exam is about to begin. Please note the following:');
  pair('bags', 1, '書籍、筆記、紙張、平板及其他個人物品請收進背包，並將背包放在座位下方或教室前方。收進背包的電子器材請先關機。',
    'Put books, notes, paper, tablets and other personal items in your bag, and place it under your chair or at the front of the room. Switch off any device that makes noise.');
  pair('devices', 1, '手機或智慧手錶若未收進背包，請調至靜音，確保考試期間不會發出任何聲響，並將螢幕朝下放在桌上監考員看得到的地方。不得配戴或放在身上，考試期間也不得使用。',
    'If you keep your phone or smartwatch with you, set it to silent and place it face down on the table where the proctors can see it. Do not wear it or keep it on you, and do not use it during the exam.');
  pair('toilet', 1, '考試期間要上廁所請舉手，經同意才可離開，且不得攜帶任何電子器材。',
    'If you need the toilet during the exam, raise your hand and wait for approval. Do not take any electronic device with you.');
  pair('id', 1, '學生證請正面朝上，放在考卷右上方。',
    'Place your student ID face up at the top right of your exam paper.');
  pair('scratch', 1, '考試時只能用我們發的計算紙打草稿；答案必須寫在考卷上，否則不予計分。考卷和計算紙都不得帶離考場。',
    'During the exam, use only the scratch paper we provide for rough work. All answers must be written on the exam paper, or they will not be graded. Neither the exam paper nor the scratch paper may leave the room.');
  recording('take-seats', 1, 'zh', '請各位同學依照上述規定安置好個人物品，儘速入座，並等候監考員的下一步指示。');
  for (let course = 1; course <= 4; course++) {
    for (let group = 0; group <= 4; group++) {
      const name = en[course][0].toUpperCase() + en[course].slice(1);
      pair('cover-' + course + '-' + group, 2,
        '你面前有一份考卷和一張計算紙。先不要翻開考卷，也不要拿筆。請確認封面是微積分' + zh[course] + (group ? '，' + groups[group-1][1] : '') + '的考卷，有問題請舉手。',
        'In front of you are an exam paper and a sheet of scratch paper. Do not open your exam paper or pick up your pen yet. Check that the cover says Calculus ' + name + (group ? ', ' + groups[group-1][2] : '') + '. If not, raise your hand.',
        { course, group });
    }
  }
  pair('name', 3, '請在封面寫上姓名和學號，請先不要翻開考卷。',
    'Write your name and student ID on the cover. Do not open your exam paper yet.');
  pair('wait', 4, '請先不要翻開考卷，並等候助教宣布開始作答。',
    'Do not open your exam paper yet. Please wait until we tell you to begin.');
  for (let i = 0; i <= 16; i++) {
    pair('pages-' + i, 4, '正式開始作答後，請先確認考卷' + (i ? '共' + zh[i] + '頁' : '是否完整') + '。如有缺頁或印刷不清，請立即舉手。',
      'Once the exam begins, check that your exam paper ' + (i ? 'has ' + en[i] + (i === 1 ? ' page' : ' pages') : 'is complete') + '. If any pages are missing or unclear, raise your hand immediately.',
      { pageCount: i || null });
  }
  pair('leave', 4, '開考四十分鐘後才可交卷離場；結束前十分鐘起，須等所有考卷收回並點算核實後才可離開。',
    'You may hand in your paper and leave only after the first forty minutes. During the final ten minutes, you must remain seated until all exam papers have been collected and counted.');
  for (const id of ['opening','closing']) catalog.push({ id, stage: id === 'opening' ? 1 : 4,
    language: null, voice: null, text: '', path: id + '.wav', version, course: null, group: null, pageCount: null });

  function identification(c) {
    const v = c.v2;
    const match = c.title.trim().match(/^微積分\s*([1-4一二三四])$/);
    const course = match ? Number(match[1]) || zh.indexOf(match[1]) : c.title.trim() === '微積分' ? Number(v.course) : 0;
    if (!course || v.course && Number(v.course) !== course ||
      v.titleEn.trim() && !new RegExp('^Calculus\\s*' + course + '$', 'i').test(v.titleEn.trim())) return { error: 'course' };
    if (v.paperGroup === 'none') return { course, group: 0 };
    if (/^[1-4]$/.test(v.paperGroup)) return { course, group: Number(v.paperGroup) };
    if (v.paperGroup !== 'auto') return { error: 'group' };
    const raw = v.classes.trim() || c.className.trim();
    if (!raw) return { course, group: 0 };
    const ids = S.classIds(raw);
    if (!ids?.length || ids.some(id => +id < 1 || +id > 16)) return { error: 'group' };
    const set = new Set(ids.map(id => +id <= 4 ? 1 : +id <= 9 ? 2 : +id <= 13 ? 3 : 4));
    return set.size === 1 ? { course, group: [...set][0] } : { error: 'group' };
  }
  function plan(c, media = {}) {
    if (!S.hasBroadcast(c)) return { error: 'disabled', stages: [] };
    const { course, group, error } = identification(c);
    const v = c.v2, pages = v.pageCount ?? 0;
    if (error) return { error, stages: [] };
    if (v.pageCount != null && (!Number.isInteger(pages) || pages < 1 || pages > 16)) return { error: 'pages', stages: [] };
    const t = S.scheduled(c);
    if (c.events.handin?.anchor !== 'start' || c.events.final?.anchor !== 'end' ||
        t.handin !== t.start + 40*C.MIN || t.final !== t.end - 10*C.MIN) return { error: 'timing', stages: [] };
    const stages = [[],[],[],[]];
    for (const item of catalog) {
      if (item.language && v.broadcastLanguage !== 'both' && v.broadcastLanguage !== item.language) continue;
      if (item.course && (item.course !== course || item.group !== group)) continue;
      if (item.id.startsWith('pages-') && (item.pageCount ?? 0) !== pages) continue;
      if (item.id === 'opening') stages[0].unshift(item);
      else stages[item.stage - 1].push(item);
    }
    const all = stages.flat();
    const ready = all.every(({id}) => media[id]?.src && media[id].duration > 0);
    const duration = ready ? all.reduce((sum, item) => sum + media[item.id].duration, 15 + .5*(all.length-4)) : null;
    return { stages, course, group, duration, error: ready ? '' : 'missing' };
  }
  const fingerprint = c => JSON.stringify([S.scheduled(c).start, S.hasBroadcast(c), c.title, c.v2.titleEn, c.v2.course,
    c.v2.classes, c.className, c.v2.paperGroup, c.v2.pageCount, c.v2.broadcastLanguage, c.events.handin, c.events.final]);
  function scheduleStatus(c, session) {
    if (session?.broadcast) return session.broadcast.start === S.scheduled(c).start ? session.broadcast.status : '';
    return session?.broadcastAttempted ? 'interrupted' : '';
  }
  function due(c, session, now) {
    if (!S.hasBroadcast(c) || !session || session.actualStart !== null || scheduleStatus(c, session)) return false;
    const start = S.scheduled(c).start;
    return now >= start - c.v2.broadcastLead*C.MIN && now < start;
  }
  // Each run owns its callbacks. A late media event cannot advance a replacement run.
  function createPlayer({ audio, media, clock = globalThis }) {
    let run = null, suspended = null;
    const nowMs = () => typeof clock.now === 'function' ? clock.now() : Date.now();
    function snapshotRun(r) {
      if (!r) return null;
      if (r.state === 'wait1') return { stage: 1, clip: 0, offset: 0, delayMs: 0 };
      if (r.state === 'wait2') return { stage: 2, clip: 0, offset: 0, delayMs: 0 };
      if (r.state === 'delay') {
        const elapsed = r.delayAt == null ? 0 : Math.max(0, nowMs() - r.delayAt);
        const delayMs = Math.max(0, Math.round((r.delayTotal ?? 15000) - elapsed));
        return { stage: 3, clip: 0, offset: 0, delayMs };
      }
      const c = r.cursor;
      if (!c) return { stage: 0, clip: 0, offset: 0, delayMs: 0 };
      let offset = c.baseOffset || 0;
      if (c.inClip && Number.isFinite(audio?.currentTime) && !audio.ended && audio.currentTime > 0) {
        offset = audio.currentTime;
      }
      return { stage: c.stage, clip: c.clip, offset, delayMs: 0 };
    }
    function stop(notify = true, remember = notify) {
      if (!run) {
        if (!remember) suspended = null;
        return;
      }
      const previous = run;
      const point = remember ? snapshotRun(previous) : null;
      run = null;
      previous.cancel?.();
      audio.pause();
      suspended = point;
      if (notify) previous.report('stopped');
    }
    function clear() {
      suspended = null;
    }
    function pause(r, ms) {
      return new Promise(resolve => {
        const timer = clock.setTimeout(finish, ms);
        function finish() { clock.clearTimeout(timer); r.cancel = null; resolve(); }
        r.cancel = finish;
      });
    }
    function playFile(r, id, offset = 0) {
      return new Promise((resolve, reject) => {
        const item = media[id];
        const safeOffset = Number.isFinite(offset) && offset > 0
          ? Math.min(offset, Math.max(0, item.duration - .15))
          : 0;
        let started = false, done = false;
        const remaining = Math.max(.5, item.duration - safeOffset);
        const timer = clock.setTimeout(() => finish(new Error('timeout')), (remaining + 10) * 1000);
        function finish(error) {
          if (done) return;
          done = true;
          clock.clearTimeout(timer);
          audio.onloadedmetadata = audio.onplaying = audio.onended = audio.onerror = audio.onpause = r.cancel = null;
          if (error) reject(error); else resolve();
        }
        r.cancel = () => finish();
        audio.onplaying = () => {
          if (!started && !done && run === r) { started = true; r.report('playing'); }
        };
        audio.onerror = () => finish(new Error('audio'));
        audio.onpause = () => { if (audio.paused && !audio.ended) finish(new Error('pause')); };
        audio.onended = () => finish(started ? null : new Error('no-start'));
        const reusePaused = safeOffset > 0 && audio.src === item.src && audio.paused && !audio.ended &&
          Number.isFinite(audio.currentTime) && audio.currentTime > 0;
        if (!reusePaused) {
          audio.src = item.src;
          if (safeOffset > 0) {
            const seek = () => { try { audio.currentTime = safeOffset; } catch {} };
            if (Number.isFinite(audio.currentTime) && (!('readyState' in audio) || audio.readyState >= 1)) seek();
            else audio.onloadedmetadata = seek;
          }
        }
        audio.volume = r.volume;
        audio.playbackRate = 1;
        try { Promise.resolve(audio.play()).catch(finish); } catch (e) { finish(e); }
      });
    }
    async function runDelay(r, ms) {
      r.state = 'delay';
      r.delayTotal = ms;
      r.delayAt = nowMs();
      r.cursor = { stage: 3, clip: 0, inClip: false, id: '', baseOffset: 0 };
      r.report('delay');
      if (ms > 0) await pause(r, ms);
      if (run === r) await stage(r, 3);
    }
    async function stage(r, index, startClip = 0, startOffset = 0) {
      r.state = 'pending';
      r.cursor = { stage: index, clip: startClip, inClip: false, id: '', baseOffset: startOffset };
      r.report('pending');
      try {
        const clips = r.plan.stages[index];
        for (let i = startClip; i < clips.length; i++) {
          const item = clips[i];
          const clipOffset = i === startClip ? startOffset : 0;
          r.cursor = { stage: index, clip: i, inClip: false, id: item.id, baseOffset: clipOffset };
          if (i > startClip) await pause(r, 500);
          if (run !== r) return;
          r.cursor = { stage: index, clip: i, inClip: true, id: item.id, baseOffset: clipOffset };
          await playFile(r, item.id, clipOffset);
          if (run !== r) return;
        }
        if (index < 2) {
          r.state = index === 0 ? 'wait1' : 'wait2';
          r.cursor = { stage: index + 1, clip: 0, inClip: false, id: '', baseOffset: 0 };
          r.report(r.state);
        } else if (index === 2) {
          await runDelay(r, 15000);
        } else {
          run = null;
          suspended = null;
          r.report('completed');
        }
      } catch (e) {
        if (run === r) {
          stop(false, false);
          r.report(e.name === 'NotAllowedError' ? 'blocked' : 'failed');
        }
      }
    }
    function normalizeResume(p, resume) {
      if (!resume || typeof resume !== 'object') return null;
      const stageIndex = resume.stage;
      if (!Number.isInteger(stageIndex) || stageIndex < 0 || stageIndex >= p.stages.length) return null;
      const clips = p.stages[stageIndex];
      if (!clips.length) return null;
      const clip = Number.isInteger(resume.clip) && resume.clip >= 0 && resume.clip < clips.length ? resume.clip : 0;
      const offset = Number.isFinite(resume.offset) && resume.offset > 0 ? resume.offset : 0;
      const delayMs = stageIndex === 3 && Number.isFinite(resume.delayMs) && resume.delayMs > 0
        ? Math.min(15000, resume.delayMs)
        : 0;
      return { stage: stageIndex, clip, offset, delayMs };
    }
    function start(c, report, resume = '') {
      const p = plan(c, media);
      if (run || p.error || !c.v2.volume) return false;
      const point = normalizeResume(p, resume);
      suspended = null;
      run = { report, plan: p, volume: c.v2.volume, state: typeof resume === 'string' ? resume : '', cursor: null };
      if (resume === 'wait1' || resume === 'wait2') {
        run.cursor = { stage: resume === 'wait1' ? 1 : 2, clip: 0, inClip: false, id: '', baseOffset: 0 };
        report(resume);
      } else if (point) {
        if (point.stage === 3 && point.delayMs > 0) runDelay(run, point.delayMs);
        else stage(run, point.stage, point.clip, point.offset);
      } else {
        stage(run, 0);
      }
      return true;
    }
    function proceed() {
      if (!run || !['wait1','wait2'].includes(run.state)) return false;
      stage(run, run.state === 'wait1' ? 1 : 2);
      return true;
    }
    return {
      start, proceed, stop, clear,
      get playing() { return !!run; },
      get waiting() { return run?.state?.startsWith('wait'); },
      get checkpoint() { return suspended; }
    };
  }
  return { catalog, groups, version, voices, identification, plan, due, scheduleStatus, fingerprint, createPlayer };
});
