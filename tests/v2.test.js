const { test } = require('node:test');
const assert = require('node:assert/strict');
const C = require('../src/core');
const S = require('../src/session');
const P = require('../src/presets');
const L = require('../src/localization');
const B = require('../src/broadcast');
const A = require('../src/announcements');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');

const date = '2026-12-16';
const at = time => Date.parse(date + 'T' + time + '+08:00');
function exam() {
  const config = S.template('exam', date);
  Object.assign(config, { start: '09:10', duration: 120 });
  return config;
}
function custom() {
  return Object.assign(S.template('blank', date), { title: 'Physics', date, start: '09:10', duration: 45 });
}
const newSession = () => S.create(at('08:45'));

test('setup presets are independent and Reset clears authored content', () => {
  const quiz = S.template('quiz', date);
  const blank = S.template('blank', date, 'en');
  assert.deepEqual([S.mode(blank), S.mode(quiz), S.mode(exam())], ['custom', 'quiz', 'exam']);
  assert.equal(blank.v2.language, 'en');
  assert.deepEqual([blank.title, blank.date, blank.start, blank.duration, blank.v2.course], ['', '', '', null, '']);
  assert.deepEqual([blank.events, blank.fixed, blank.phases, blank.reminders], [{}, [], [], []]);
  assert.ok(S.validate(blank).length);
  assert.deepEqual(S.validate(quiz), []);
  assert.equal(quiz.start, '17:30');
  assert.equal(S.snapshot(quiz, newSession(), at('17:30')).status, 'running');
  assert.equal(S.snapshot(custom(), newSession(), at('09:10')).status, 'running');
});

test('portable Exam Codes round-trip Unicode and omit attendance and runtime data', () => {
  for (const config of [exam(), S.template('quiz', date), custom()]) {
    config.v2.classes = '03, 10';
    config.v2.subtitleEn = '🙂 Midterm';
    config.attendance.expected = 42;
    config.attendance.manualOrder = ['expected'];
    config.activeSession = { broadcastAttempted: true };
    config.events.final = { anchor: 'end', offset: -5, credentials: 'secret' };
    const code = S.encode(config), decoded = S.decode(code);
    assert.match(code, /^ET2\.[\w-]+$/);
    assert.deepEqual(decoded, S.portable(config));
    assert.equal(decoded.attendance.expected, null);
    assert.equal(decoded.activeSession, undefined);
    assert.equal(decoded.events.final.credentials, undefined);
    assert.equal(decoded.v2.subtitleEn, '🙂 Midterm');
  }
});
test('invalid, incomplete and unsupported Exam Codes are rejected', () => {
  for (const bad of ['', 'ET3.e30', 'ET2.@@', 'ET2.e30', 'ET2._w', 'ET2.A', 'ET2.' + 'A'.repeat(1400000)]) {
    assert.throws(() => S.decode(bad));
  }
  const incomplete = S.portable(exam()); delete incomplete.attendance;
  assert.throws(() => S.decode('ET2.' + Buffer.from(JSON.stringify(incomplete)).toString('base64url')));
  assert.throws(() => S.encode(S.template('blank', date)));
});

test('legacy fixed-end configurations migrate to duration in both code routes', () => {
  const c = exam();
  const expected = C.clone(c);
  Object.assign(c.v2, { endPolicy: 'fixed', fixedEnd: '11:00' });
  assert.deepEqual(S.validate(c), []);
  assert.deepEqual(S.decode(S.encode(c)), expected);
  const prepared = P.createPreset(c, bytes => bytes.fill(0));
  assert.deepEqual(S.configure(P.decodePreset(JSON.stringify(prepared), prepared.code)), expected);
});

test('Calculus Exam remains in preparation beyond schedule until manually started', () => {
  const c = exam(), session = newSession();
  assert.equal(S.start(c, session, at('08:40')), null);
  for (const time of ['09:09:59', '09:10:00', '09:13:00', '14:40:00']) {
    const now = at(time), view = S.snapshot(c, session, now);
    assert.equal(view.status, 'waiting');
    assert.equal(view.progress, 0);
    assert.equal(view.actualStart, null);
    assert.equal(view.actualEnd, null);
    assert.ok(view.rules.some(rule => rule.includes('宣布開始')));
    assert.equal(S.finish(c, session, now), session);
  }
  const started = S.start(c, session, at('09:13'));
  const running = S.snapshot(c, started, at('09:13'));
  assert.equal(running.scheduledStart, at('09:10'));
  assert.equal(running.actualStart, at('09:13'));
  assert.equal(running.t.end, at('11:13'));
  assert.equal(running.t.handin, at('09:53'));
  assert.equal(running.remaining, 7200);
  assert.equal(S.start(c, started, at('09:14')), null);
});
test('automatic Calculus Exam starts exactly on schedule after a delayed tick', () => {
  const c = exam(), waiting = newSession();
  c.v2.startPolicy = 'automatic';
  const before = at('09:09:59'), scheduled = at('09:10');
  assert.equal(S.advance(c, waiting, before), waiting);
  assert.equal(S.snapshot(c, waiting, before).status, 'waiting');
  assert.ok(S.snapshot(c, waiting, before).rules.some(rule => rule.includes('宣布開始')));
  assert.equal(S.start(c, waiting, scheduled), null);
  const resumed = S.advance(c, waiting, at('09:13'));
  assert.equal(resumed.actualStart, scheduled);
  assert.equal(S.advance(c, resumed, at('09:14')), resumed);
  assert.equal(S.snapshot(c, waiting, scheduled).actualStart, scheduled);
  const view = S.snapshot(c, resumed, at('09:13'));
  assert.equal(view.status, 'running');
  assert.equal(view.remaining, 117 * 60);
  assert.equal(view.t.end, at('11:10'));
  assert.equal(B.due(c, waiting, before), true);
  assert.equal(B.due(c, resumed, scheduled), false);
});

test('new automatic sessions ignore a stale fixed end and recover after a late tick', () => {
  const c = exam();
  Object.assign(c.v2, { startPolicy: 'automatic', endPolicy: 'fixed', fixedEnd: '11:00' });
  c.extension = 5;
  const session = S.advance(c, newSession(), at('11:30'));
  assert.equal(session.actualStart, at('09:10'));
  assert.equal(session.actualEnd, at('11:15'));
  const saved = S.restore(JSON.stringify({ version: 2, config: c, session }));
  assert.equal(S.snapshot(saved.config, saved.session, at('11:31')).status, 'finished');
  assert.equal(S.decode(S.encode(c)).v2.startPolicy, 'automatic');
});

test('previous settings remain manual and only valid start policies are accepted', () => {
  const c = exam(), session = newSession();
  assert.equal(c.v2.startPolicy, 'manual');
  const old = C.clone(c);
  delete old.v2.startPolicy;
  assert.deepEqual(S.validate(old), []);
  const restored = S.restore(JSON.stringify({ version: 2, config: old, session }));
  assert.equal(restored.config.v2.startPolicy, 'manual');
  const oldCode = 'ET2.' + Buffer.from(JSON.stringify(old)).toString('base64url');
  assert.equal(S.decode(oldCode).v2.startPolicy, 'manual');
  assert.equal(S.advance(old, session, at('09:13')), session);
  assert.equal(S.timingChanged(old, c), false);
  c.v2.startPolicy = 'automatic';
  assert.equal(S.timingChanged(old, c), true);
  for (const invalid of [null, 'auto', 1]) {
    c.v2.startPolicy = invalid;
    assert.ok(S.validate(c).length);
  }
});

test('wall-clock jumps, extensions and refresh produce the same actual finish', () => {
  const c = exam(), session = S.start(c, newSession(), at('09:13'));
  c.extension = 10;
  assert.equal(S.snapshot(c, session, at('10:27:11')).remaining, 3349);
  const restored = S.restore(JSON.stringify({ version: 2, config: c, session }));
  assert.deepEqual(restored.session, session);
  assert.equal(S.finish(c, session, at('11:22:59')), session);
  const done = S.finish(c, session, at('12:00'));
  assert.equal(done.actualEnd, at('11:23'));
  assert.equal(S.snapshot(c, done, at('10:00')).status, 'finished');
  assert.equal(S.restore(JSON.stringify({ version: 2, config: c, session: { ...done, actualStart: null } })), null);
});

test('restoring an active legacy exam preserves the fixed end even across midnight and extensions', () => {
  const c = exam();
  Object.assign(c.v2, { endPolicy: 'fixed', fixedEnd: '11:00' });
  const session = S.start(c, newSession(), at('10:30'));
  const load = (config, session) => S.restore(JSON.stringify({version:2,config,session}));
  const old = load(c, session);
  assert.equal(S.timeline(old.config, old.session).end, at('11:00'));
  old.config.extension += 5;
  const restored = load(old.config, old.session);
  assert.equal(S.timeline(restored.config, restored.session).end, at('11:05'));
  c.start = '23:20'; c.admission = '23:00'; c.v2.fixedEnd = '01:50';
  const late = load(c, S.start(c,newSession(),at('23:32')));
  assert.equal(S.timeline(late.config,late.session).end,Date.parse('2026-12-17T01:50+08:00'));
});

test('exact Chinese display and speech formatting and English section grammar', () => {
  const c = exam();
  assert.equal(L.course(c, 'zh'), '微積分1');
  assert.equal(L.course(c, 'zh', true), '微積分一');
  c.v2.course = '2';
  assert.equal(L.course(c, 'zh'), '微積分2');
  assert.equal(L.course(c, 'zh', true), '微積分二');
  for (const [raw, display, speech, english] of [
    ['3', '03班', '零三班', 'Section zero three'],
    ['1,2', '01、02班', '零一班及零二班', 'Sections zero one and zero two'],
    ['1、03 5', '01、03、05班', '零一班、零三班及零五班', 'Sections zero one, zero three and zero five'],
    ['10', '10班', '一零班', 'Section one zero']
  ]) {
    c.v2.classes = raw;
    assert.equal(L.classes(c, 'zh'), display);
    assert.equal(L.classes(c, 'zh', true), speech);
    assert.equal(L.classes(c, 'en', true), english);
  }
  c.v2.classes = '3, 03';
  assert.ok(S.validate(c).length);
});
test('calculus presets populate editable bilingual titles directly and retain legacy course compatibility', () => {
  for (const mode of ['exam', 'quiz']) {
    const c = S.template(mode, date);
    assert.equal(c.title, '微積分1');
    assert.equal(c.v2.titleEn, 'Calculus 1');
    assert.equal(c.v2.course, '');
    assert.equal(L.course(c, 'zh'), '微積分1');
    assert.equal(L.course(c, 'zh', true), '微積分一');
    assert.equal(L.course(c, 'en'), 'Calculus 1');
    c.title = '微積分2';
    c.v2.titleEn = 'Calculus 2';
    assert.equal(L.course(c, 'zh'), '微積分2');
    assert.equal(L.course(c, 'zh', true), '微積分二');
    assert.equal(L.course(c, 'en'), 'Calculus 2');
    c.title = '工程微積分';
    c.v2.titleEn = 'Engineering Calculus';
    assert.equal(L.course(c, 'zh'), '工程微積分');
    assert.equal(L.course(c, 'en'), 'Engineering Calculus');
    c.v2.course = '2';
    assert.equal(L.course(c, 'zh'), '工程微積分2');
    assert.equal(L.course(c, 'zh', true), '工程微積分二');
    assert.equal(L.course(c, 'en'), 'Engineering Calculus 2');
  }
  const enExam = S.template('exam', date, 'en');
  assert.equal(enExam.v2.language, 'en');
  assert.equal(enExam.v2.broadcastLanguage, 'en');
});
test('Quiz and Custom cannot enable formal audio through saved data', () => {
  assert.ok(S.hasBroadcast(exam()));
  for (const c of [custom(), S.template('quiz',date)]) {
    c.v2.broadcastEnabled = true;
    assert.equal(S.hasBroadcast(c),false);
    assert.equal(S.decode(S.encode(c)).v2.broadcastEnabled,false);
    assert.equal(B.plan(c).error,'disabled');
  }
});

test('projection can switch language without changing regulation tokens', () => {
  const c = exam(), session = S.start(c, newSession(), at('09:13'));
  const view = S.snapshot(c, session, at('09:14'), text => L.display(text, 'en'));
  assert.ok(view.rules.includes('You may hand in your paper and leave from 09:53.'));
  assert.equal(L.display('這是自訂規則', 'en'), '這是自訂規則');
  assert.equal(L.display('期中考試', 'both'), '期中考試 / Midterm Examination');
});
test('broadcast uses the five-minute window, including late entry, and attempts only once', () => {
  const c = exam(), session = newSession();
  assert.equal(B.due(c, session, at('09:04:59')), false);
  assert.equal(B.due(c, session, at('09:05')), true);
  assert.equal(B.due(c, session, at('09:09:58')), true);
  assert.equal(B.due(c, session, at('09:10')), false);
  assert.equal(B.due(c, { ...session, broadcastAttempted: true }, at('09:08')), false);
  assert.equal(B.due(c, S.start(c, session, at('09:07')), at('09:08')), false);
  assert.equal(B.due(S.template('quiz', date), session, at('09:07')), false);
  assert.deepEqual(B.plan(custom()).stages, []);
});

test('announcement ordering and persisted edits retain one text field and timestamps', () => {
  const config = exam(), session = newSession();
  const first = { id: 'a', pinned: true, text: '更正 $x^2$', created: at('09:14'), updated: at('09:15') };
  session.announcements = [first, { ...first, id: 'b', pinned: false, created: at('09:16') }];
  const copy = S.restore(JSON.stringify({ version: 2, config, session }));
  assert.deepEqual(A.ordered(copy.session.announcements), session.announcements);
  assert.equal(S.encode(config).includes('Session'), false);
});
test('older bilingual announcements migrate without dropping content, pins or timestamps', () => {
  const config = exam(), session = newSession();
  const metadata = { id: 'a', pinned: true, created: at('09:14'), updated: at('09:15') };
  const zh = '中'.repeat(4000), en = 'E'.repeat(4000);
  session.announcements = [
    { ...metadata, kind: 'important', zh, en },
    { ...metadata, id: 'b', kind: 'general', zh: '2026', en: '2026' },
    { ...metadata, id: 'c', kind: 'correction', zh: '', en: 'English only' }
  ];
  const restored = S.restore(JSON.stringify({ version: 2, config, session }));
  assert.deepEqual(restored.session.announcements, [
    { ...metadata, text: zh + '\n\n' + en },
    { ...metadata, id: 'b', text: '2026' },
    { ...metadata, id: 'c', text: 'English only' }
  ]);
  assert.deepEqual(S.restore(JSON.stringify(restored)), restored);
});
test('announcement delimiters and offline KaTeX handle malformed TeX and leave HTML inert', () => {
  const window = {};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../src/vendor/katex.js'), 'utf8'), { window, console });
  const renderer = window.katex;
  assert.equal(renderer.version, '0.18.10');
  const parts = A.segments(String.raw`$\frac{1}{2}$ $$x^2$$ \(a\) \[b\] <b> $oops`);
  assert.deepEqual(parts.filter(part => part.formula).map(part => part.display), [false, true, false, true]);
  assert.ok(parts.some(part => part.text.includes('<b>') && !part.formula));
  assert.ok(parts.some(part => part.error));
  assert.match(renderer.renderToString(parts[0].formula, { output: 'mathml' }), /<mfrac>/);
  assert.throws(() => renderer.renderToString('\\frac{1}', { throwOnError: true }));
  assert.doesNotMatch(renderer.renderToString(String.raw`\href{https://example.com}{link}`, { output: 'mathml', trust: false }), /href=|<a\b/);
});

test('authored regulations are preserved and never added to official recordings', () => {
  const c = exam();
  c.fixed.push({ id: 'custom', from: 'admission', until: 'end', text: '離場請走左側' });
  c.v2.broadcastLanguage = 'en';
  c.fixed.at(-1).textEn = 'Use the left exit.';
  assert.doesNotMatch(JSON.stringify(B.plan(c)), /Use the left exit|離場請走左側/);
  const exported = S.decode(S.encode(c)), waiting = newSession();
  const view = S.snapshot(exported, waiting, at('09:08'), (zh, en) => L.display(zh, 'both', en));
  assert.ok(view.fixed.includes('離場請走左側 / Use the left exit.'));
});
test('simulated late start and completion leave the live session waiting', () => {
  const c = exam(), live = newSession();
  const trial = S.start(c, S.create(at('09:04')), at('09:13'));
  const done = S.finish(c, trial, at('11:15'));
  assert.equal(done.actualEnd, at('11:13'));
  assert.equal(S.snapshot(c, live, at('11:15')).status, 'waiting');
  assert.equal(live.broadcastAttempted, false);
});
