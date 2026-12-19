const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const L = require('../src/localization');
const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const template = fs.readFileSync(path.join(root, 'src/index.template.html'), 'utf8');

test('standalone and offline deliverables are identical and have no external resources', () => {
  assert.equal(html, fs.readFileSync(path.join(root, 'offline.html'), 'utf8'));
  assert.doesNotMatch(html, /\b(?:src|href)\s*=\s*["'](?:https?:)?\/\//i);
  assert.doesNotMatch(html, /@import|url\(\s*["']?https?:|\bXMLHttpRequest\b/);
  assert.doesNotMatch(html, /INLINE_(?:STYLE|CORE|PRESETS|MASCOT|SEASONAL|APP)/);
});

test('all bundled scripts parse and every static element id is unique', () => {
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  assert.equal(scripts.length, 10);
  scripts.forEach((m, i) => new vm.Script(m[1], { filename: 'inline-' + i + '.js' }));
  const markup = html.split('<script>')[0];
  const ids = [...markup.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]);
  assert.equal(ids.length, new Set(ids).size);
});

test('build output is synchronized with sources', () => {
  assert.equal(html.replace(/\r\n/g, '\n'), require('../scripts/build')());
});

test('dedicated home page provides live clock, Create/Import actions, quick presets, and session resume + delete', () => {
  const home = html.match(/<main id="home-page"[^>]*>([\s\S]*?)<\/main>/)[1];
  assert.match(home, /id="home-clock-hm"/);
  assert.match(home, /id="home-create"[^>]*>製作計時器<\/button>/);
  assert.match(home, /id="home-import"[^>]*>匯入計時器<\/button>/);
  assert.match(home, /id="home-quick-quiz"[^>]*>Calculus Quiz<\/button>/);
  assert.match(home, /id="home-quick-exam"[^>]*>Calculus Exam<\/button>/);
  assert.match(home, /id="home-resume"[^>]*hidden/);
  assert.match(html, /row\.dataset\.timerId = id/);
  assert.match(html, /button\(id \? '繼續目前考試'/);
  assert.match(html, /const remove = button\('刪除'/);
  assert.match(home, /class="lang-switch"/);
  assert.doesNotMatch(home, /<(?:input|select|textarea)\b/);
});

test('setup offers only the two presets and Reset, omits course number dropdown, and avoids browser confirm/alert popups', () => {
  const picker = html.match(/<div class="template-picker"[^>]*>(.*?)<\/div>/s)[1];
  const buttons = [...picker.matchAll(/<button[^>]*>([^<]*)<\/button>/g)].map(match => match[1]);
  assert.deepEqual(buttons, ['Calculus Quiz', 'Calculus Exam', 'Reset']);
  assert.doesNotMatch(picker, /Custom|自訂/i);
  assert.match(html, /\$\('reset-setup'\)\.onclick = \(\) => \{ if \(setup\) showSetup\(S\.template\('blank'/);
  assert.match(html, /\$\('setup-modes'\)\.hidden = \$\('prepare-exam'\)\.hidden = true/);
  const markup = html.split('<script>')[0];
  assert.doesNotMatch(markup, /name="course"/);
  assert.doesNotMatch(markup, /class="scroll-footer"|id="scroll-toggle"|id="scroll-hint"/);
  const appSource = fs.readFileSync(path.join(root, 'src/app.js'), 'utf8');
  assert.doesNotMatch(appSource, /\b(?:window\.)?(?:confirm|alert)\s*\(/);
});

test('dedicated import page and settings expose six-character workflow with secondary ET2. offline backup', () => {
  const importPage = html.match(/<main id="import-page"[^>]*>([\s\S]*?)<\/main>/)[1];
  assert.match(importPage, /<form id="load-code-form"/);
  assert.match(importPage, /<input id="exam-code-input"[^>]*type="text"/);
  assert.match(importPage, /<label id="backup-code-field" hidden>[^<]*<textarea id="backup-code-input"/);
  assert.match(importPage, /id="switch-code-format"/);
  const form = html.match(/<form id="settings-form"[^>]*>([\s\S]*?)<\/form>/)[1];
  assert.match(form, /id="prepare-exam">產生 6 碼考試代碼/);
  const advanced = html.match(/<section data-panel="advanced"[^>]*>([\s\S]*?)<\/section>/)[1];
  assert.match(advanced, /id="portable-export">匯出離線備份代碼/);
  assert.match(html, /const snapshot = S\.portable\(draft\);/);
});

test('standalone local JSON controls are omitted from UI and simulation resides in Advanced Settings', () => {
  const markup = html.split('<script>')[0];
  assert.doesNotMatch(markup, /id="export-config"|id="import-config"|id="import-file"/);
  const advanced = html.match(/<section data-panel="advanced"[^>]*>([\s\S]*?)<\/section>/)[1];
  assert.match(advanced, /id="simulation-subsection"/);
  assert.match(advanced, /id="sim-datetime"/);
  assert.match(advanced, /id="sim-start"/);
});

test('all timers expose start policy and page count without a fixed-end dropdown', () => {
  assert.match(template, /id="start-policy-field">開考方式<select name="startPolicy"><option value="manual">監考人員手動開始<\/option><option value="automatic">到預定時間自動開始/);
  assert.match(template, /name="pageCount" type="number" min="1" max="16"/);
  assert.doesNotMatch(template,/name="(?:endPolicy|fixedEnd)"/);
});
test('only Exam has prerecorded controls and simulation explicitly opts into sound', () => {
  assert.match(html, /\$\('details-broadcast'\).hidden = !exam/);
  for (const field of ['broadcastLanguage','paperGroup','broadcastLead','broadcastEnabled','volume'])
    assert.ok(template.includes('name="'+field+'"'));
  assert.match(template, /id="sim-audio"/);
  assert.doesNotMatch(html, /speechSynthesis|SpeechSynthesisUtterance|id="broadcast-dialog"|name="voiceZh"|name="voiceEn"/);
  assert.ok(template.includes('id="broadcast-continue"'));
  assert.ok(template.includes('id="broadcast-stop"'));
  assert.ok(template.includes('id="broadcast-cancel"'));
});

test('fullscreen icon button is integrated into top-right header-actions and follows native fullscreen changes', () => {
  const projection = html.match(/<div class="app-shell" hidden>([\s\S]*?)<div id="toast"/)[1];
  const headerActions = projection.match(/<div class="header-actions">([\s\S]*?)<\/header>/)[1];
  assert.match(headerActions, /<button[^>]*id="fullscreen"[^>]*fullscreen-toggle/);
  assert.doesNotMatch(projection, /<\/main>\s*<button[^>]*id="fullscreen"/);
  assert.match(projection, /<svg id="fullscreen-shrink"[^>]* hidden>/);
  assert.doesNotMatch(html, /\.fullscreen-toggle\s*\{[^}]*position:\s*fixed/);
  assert.match(html, /class="roll-rail"/);
  assert.match(html, /\.scroll-viewport::-webkit-scrollbar\s*\{[\s\S]*?display:\s*none/);
  assert.match(html, /data-fade="both"/);
  const buttons = Object.fromEntries(['fullscreen', 'fullscreen-expand', 'fullscreen-shrink'].map(id => [id, {
    setAttribute(key, value) { this[key] = value; },
    toggleAttribute(key, value) { this[key] = value; }
  }]));
  const document = { fullscreenElement: null, addEventListener(type, listener) { this[type] = listener; } };
  const app = fs.readFileSync(path.join(root, 'src/app.js'), 'utf8');
  vm.runInNewContext(app.slice(app.indexOf('  function syncFullscreenControl('), app.indexOf("  document.addEventListener('keydown'")), {
    $: id => buttons[id], ui: value => value, fullscreen() {}, document
  });
  document.fullscreenElement = {};
  document.fullscreenchange();
  assert.equal(buttons['fullscreen-expand'].hidden, true);
  assert.equal(buttons['fullscreen-shrink'].hidden, false);
  assert.equal(buttons.fullscreen['data-active'], true);
  assert.equal(buttons.fullscreen['aria-label'], '離開全螢幕');
  document.fullscreenElement = null;
  document.fullscreenchange();
  assert.equal(buttons['fullscreen-expand'].hidden, false);
  assert.equal(buttons['fullscreen-shrink'].hidden, true);
  assert.equal(buttons.fullscreen['data-active'], false);
});
test('general rules page by whole items while the current rules and announcements can roll', () => {
  const source = fs.readFileSync(path.join(root,'src/app.js'),'utf8');
  assert.doesNotMatch(source,/animateScroll|cloneNode\(true\)|scrollPosition \+=/);
  assert.match(source,/motionPreference.matches/);
  assert.match(source,/duration:200/);
  assert.match(source, /\[\$\('scroll-viewport'\), \$\('announcement-list'\)\]/);
  assert.match(source, /readTime\(p\.pages\[index\]\)/);
  assert.doesNotMatch(template,/id="announcement-dialog"|name="scrollSpeed"/);
});
test('announcement editor has one text field and keeps the pin control', () => {
  const form = html.match(/<form id="announcement-form" hidden>([\s\S]*?)<\/form>/)[1];
  assert.equal((form.match(/<textarea\b/g) || []).length, 1);
  assert.match(form, /<textarea id="announcement-text"/);
  assert.match(form, /<input type="checkbox" id="announcement-pin">/);
  assert.doesNotMatch(form, /<select\b/);
});

test('visible header contains Chinese numeric defaults and projection retains mandatory two-column structure', () => {
  const header = html.match(/<header class="topbar">([\s\S]*?)<\/header>/)[1];
  assert.doesNotMatch(header, /CALCULUS|EXAM DAY/);
  assert.match(header, /id="exam-title">微積分1<\/span>/);
  assert.match(header, /id="exam-subtitle">期中考試<\/span>/);
  const layout = html.match(/<main class="layout">([\s\S]*?)<\/main>/)[1];
  assert.match(layout, /<section class="clock-card panel"/);
  assert.match(layout, /<aside class="rules-card panel"/);
  assert.match(layout, /id="display-start"/);
  assert.match(layout, /id="display-end"/);
});

test('every static Chinese UI string and accessible attribute in template has an English translation', () => {
  const cleaned = template
    .replace(/<head>[\s\S]*?<\/head>/, '')
    .replace(/<svg[\s\S]*?<\/svg>/g, '')
    .replace(/<script[\s\S]*?<\/script>/g, '')
    .replace(/<div class="lang-switch" data-no-localize[\s\S]*?<\/div>/g, '');
  const intentional = new Set(['中文', '中文+English', '2026/10/31（六）']);
  for (const [, raw] of cleaned.matchAll(/>([^<>]*[\u3400-\u9fff][^<>]*)</g)) {
    const text = raw.trim();
    if (!text || intentional.has(text)) continue;
    const translated = L.en(text);
    assert.notEqual(translated, text, 'Missing English translation for text node: ' + text);
    assert.doesNotMatch(translated, /[\u3400-\u9fff]/, 'Untranslated CJK in: ' + text + ' -> ' + translated);
  }
  for (const [, attr] of cleaned.matchAll(/\b(?:aria-label|title|placeholder)="([^"]*[\u3400-\u9fff][^"]*)"/g)) {
    const translated = L.en(attr.trim());
    assert.notEqual(translated, attr.trim(), 'Missing English translation for attribute: ' + attr);
    assert.doesNotMatch(translated, /[\u3400-\u9fff]/, 'Untranslated CJK in attribute: ' + attr + ' -> ' + translated);
  }
});
