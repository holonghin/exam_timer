(() => {
  'use strict';
  const C = window.ExamCore, P = window.ExamPresets, $ = id => document.getElementById(id);
  const S = window.ExamSession, L = window.ExamLocale, B = window.ExamBroadcast, A = window.ExamAnnouncements;
  const KEY = 'calculus-exam-timer.v1';
  const SESSION_KEY = KEY + '.session.v2';
  const TIMER_PREFIX = KEY + '.timer.';
  const ACTIVE_KEY = KEY + '.active';
  const timers = new Map();
  const timerKey = id => TIMER_PREFIX + id;
  const PENDING_KEY = KEY + '.prepared';
  const LANG_KEY = KEY + '.lang';
  const VIEW_KEY = KEY + '.view';
  const seasonalIcon = window.SeasonalIcon.mount($('seasonal-icon'));

  let editingLegacy = false;
  let session = null, setup = true, view = 'home', importedReview = false, lifecycle = '';
  let config = C.clone(C.defaults), draft, configRevision = 0, simulation = null, toastTimer;
  let preparedExam = null, loadSerial = 0, activeLoad = 0, publishSerial = 0;
  let lastCodeError = '', storageFailed = false;
  let storageMessage = '設定儲存在此裝置';

  function draftFromLegacy() {
    try { return localStorage.getItem(KEY); } catch { return null; }
  }

  try {
    const saved = localStorage.getItem(KEY);
    if (saved) {
      const parsed = C.upgrade(JSON.parse(saved));
      if (S.validate(S.configure(parsed)).length) storageMessage = '舊設定無效，已載入預設';
      else {
        config = parsed;
        if (JSON.stringify(parsed) !== saved) {
          try { localStorage.setItem(KEY, JSON.stringify(parsed)); }
          catch { storageMessage = '設定已升級但無法儲存；請匯出備份'; storageFailed = true; }
        }
      }
    }
  } catch { storageMessage = '無法讀取儲存設定；請匯出備份'; storageFailed = true; }

  let legacyFound = !storageFailed && storageMessage === '設定儲存在此裝置' && Boolean(draftFromLegacy());
  config = S.configure(config);
  const legacyConfig = legacyFound ? config : null;

  let restoredOnBoot = false;
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key?.startsWith(TIMER_PREFIX)) continue;
      try {
        const saved = S.restore(localStorage.getItem(key));
        if (saved && key === timerKey(saved.session.id)) timers.set(saved.session.id, saved);
      } catch { /* Other saved timers are still usable. */ }
    }
    const old = S.restore(localStorage.getItem(SESSION_KEY));
    if (old) {
      if (!timers.has(old.session.id)) {
        timers.set(old.session.id, old);
        localStorage.setItem(timerKey(old.session.id), JSON.stringify(old));
      }
      localStorage.removeItem(SESSION_KEY);
      localStorage.removeItem(KEY);
      legacyFound = false;
    }
    let activeId = sessionStorage.getItem(ACTIVE_KEY);
    if (!activeId && old && sessionStorage.getItem(VIEW_KEY) === 'timer') activeId = old.session.id;
    const restored = timers.get(activeId);
    if (restored) {
      config = restored.config;
      session = restored.session;
      restoredOnBoot = true;
    }
  } catch { storageMessage = '無法讀取儲存設定；請匯出備份'; storageFailed = true; }

  let uiLang = config.v2.language === 'en' ? 'en' : 'zh';
  try {
    const savedLang = localStorage.getItem(LANG_KEY);
    if (savedLang === 'zh' || savedLang === 'en') uiLang = savedLang;
  } catch { /* Default to config language when storage is restricted. */ }

  const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
  const reducedMotion = motionPreference.matches;
  const pageTurner = window.ExamMascot.createPageTurner({
    onTurn: () => $('mascot-slot').classList.add('is-turning'),
    onRest: () => $('mascot-slot').classList.remove('is-turning')
  });
  const dozer = window.ExamMascot.createDozer({
    onSleep: () => $('mascot-slot').classList.add('is-dozing'),
    onWake: () => $('mascot-slot').classList.remove('is-dozing')
  });
  const pageSheet = document.querySelector('.mascot-page');
  pageSheet.addEventListener('animationend', event => {
    if (event.animationName === 'mascot-page-turn') pageTurner.complete();
  });
  function syncMascot(times, instant) {
    const pose = window.ExamMascot.poseAt(times, instant);
    $('mascot-slot').dataset.state = pose;
    const animated = config.mascotVisible && config.mascotAnimated && !motionPreference.matches && !document.hidden;
    pageTurner.setEnabled(['reading', 'relaxed', 'focused'].includes(pose) && animated);
    dozer.setEnabled(pose === 'waiting' && animated);
  }
  motionPreference.addEventListener('change', () => syncMascot(S.timeline(config, currentSession()), now()));
  window.addEventListener('pagehide', () => { pageTurner.dispose(); dozer.dispose(); });

  let signature = '';
  const uid = () => 'item-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
  const ui = text => L.display(text, uiLang);
  const node = (tag, className, text) => {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined) el.textContent = ui(text);
    return el;
  };
  const button = (text, fn, className) => {
    const b = node('button', className, text);
    b.type = 'button';
    b.addEventListener('click', fn);
    return b;
  };

  function toast(text) {
    $('toast').textContent = ui(text);
    $('toast').hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => $('toast').hidden = true, 4000);
  }

  function updateSaveStatus() {
    const el = $('save-status');
    el.textContent = ui(storageMessage);
    el.hidden = !storageFailed;
    el.classList.toggle('danger', storageFailed);
  }

  function persist() {
    if (!session) return;
    const saved = { version: 2, config, session };
    timers.set(session.id, saved);
    try {
      localStorage.setItem(timerKey(session.id), JSON.stringify(saved));
      storageMessage = '設定已儲存在此裝置';
      storageFailed = false;
    } catch {
      storageMessage = '設定已套用，但無法儲存；請匯出備份';
      storageFailed = true;
    }
    updateSaveStatus();
  }

  function now() {
    return simulation ? simulation.epoch + (performance.now() - simulation.base) * simulation.speed : Date.now();
  }
  function currentSession() {
    return simulation ? simulation.session : session;
  }

  function normalizeCourseTitle(target) {
    if (target?.v2?.course) {
      target.title = L.course(target, 'zh');
      if (target.v2.titleEn.trim() || /^微積分/.test(target.title)) {
        target.v2.titleEn = L.course(target, 'en');
      }
      target.v2.course = '';
    }
  }

  function renderHomeClock() {
    const realNow = Date.now(), p = C.parts(realNow);
    $('home-clock-hm').textContent = C.hhmm(realNow);
    $('home-clock-sec').textContent = String(p.s).padStart(2, '0');
    $('home-date').textContent = new Intl.DateTimeFormat(uiLang === 'en' ? 'en-GB' : 'zh-TW', {
      timeZone: 'Asia/Taipei',
      dateStyle: 'full'
    }).format(realNow);
  }

  function metadata() {
    $('mascot-slot').hidden = !config.mascotVisible;
    $('mascot-slot').classList.toggle('is-still', !config.mascotAnimated);
    const lang = config.v2.language;
    const projUi = lang === 'en' ? 'en' : lang === 'both' ? 'both' : 'zh';
    const projLabel = text => L.display(text, projUi);
    const content = (zh, en) => lang === 'en' ? en : lang === 'both' && zh !== en && zh && en ? zh + ' / ' + en : zh || en;

    $('clock-mode').textContent = projLabel(simulation ? '模擬時間' : '現在時間');
    $('rules-heading').textContent = projLabel('考試須知');
    $('announcement-heading-label').textContent = projLabel('即時公告');
    $('fixed-heading-label').textContent = projLabel('請一起遵守');
    $('current-heading-label').textContent = projLabel('目前提醒');
    $('timeline-heading-label').textContent = projLabel('考試進度');
    $('now-label').textContent = projLabel('現在');
    $('start-node-label').textContent = projLabel('開始');
    $('end-node-label').textContent = projLabel('結束');

    $('exam-title').textContent = content(L.course(config, 'zh'), L.course(config, 'en'));
    $('exam-subtitle').textContent = content(config.subtitle, config.v2.subtitleEn || L.en(config.subtitle));
    $('exam-subtitle').hidden = !$('exam-subtitle').textContent.trim();
    document.title = [$('exam-title').textContent, $('exam-subtitle').textContent, ui('考試計時器')].filter(Boolean).join(' · ');
    $('exam-date').textContent = new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : 'zh-TW', { timeZone: 'Asia/Taipei', dateStyle: 'full' }).format(C.dayEpoch(config.date));

    const classValue = content(L.classes(config, 'zh'), L.classes(config, 'en'));
    const hasNumericClasses = Boolean(S.classIds(config.v2.classes)?.length);
    $('exam-class').textContent = hasNumericClasses ? classValue : ui('班別') + ' · ' + (classValue || ui('未設定'));
    $('exam-room').textContent = ui('考場') + ' · ' + (config.room || ui('未設定'));
    $('exam-teacher').textContent = ui('老師') + ' · ' + (config.teacher || ui('未設定'));
    $('exam-class').hidden = !config.showClass || !classValue;
    $('exam-room').hidden = !config.showRoom || !config.room.trim();
    $('exam-teacher').hidden = !config.showTeacher || !config.teacher.trim();

    const statistics = [];
    if (config.showQuestions && config.questionCount !== null) {
      statistics.push(uiLang === 'en' ? config.questionCount + ' questions' : '共 ' + config.questionCount + ' 大題');
    }
    if (config.showAttendance) {
      for (const [key, label] of [['expected', '應到'], ['present', '實到'], ['absent', '缺考']]) {
        if (config.attendance[key] !== null) statistics.push(ui(label) + ' ' + config.attendance[key]);
      }
    }
    if (config.v2.pageCount != null) {
      const n = config.v2.pageCount;
      statistics.push(content('考卷：' + n + ' 頁', 'Pages: ' + n));
    }
    $('exam-statistics').replaceChildren(...statistics.map(text => node('span', '', text)));
    $('exam-statistics').hidden = !statistics.length;
    updateSaveStatus();

    const t = S.timeline(config, currentSession()), total = t.end - t.start;
    $('exam-range').textContent = C.timeLabel(t.start, config.date) + ' — ' + C.timeLabel(t.end, config.date);
    $('display-start').textContent = C.timeLabel(t.start, config.date);
    $('display-end').textContent = C.timeLabel(t.end, config.date);

    ['start', 'handin', 'end'].forEach(id => {
      $('time-' + id).textContent = Number.isFinite(t[id]) && (id !== 'handin' || t.handin < t.end) ? C.timeLabel(t[id], config.date) : '';
    });
    $('handin-node').hidden = !(t.handin > t.start && t.handin < t.end);
    $('handin-node').querySelector('span').firstChild.textContent = projLabel(config.events.handin?.label || '可交卷');
    if (Number.isFinite(t.handin)) $('handin-node').style.left = ((t.handin - t.start) / total * 100) + '%';
    $('timeline').classList.toggle('crowded', Number.isFinite(t.handin) && ((t.handin - t.start) / total < .18 || (t.handin - t.start) / total > .82));

    const seg = $('timeline-segments');
    seg.replaceChildren();
    const bounds = [t.start, t.handin, t.final, t.end].filter(at => Number.isFinite(at) && at >= t.start && at <= t.end).sort((a, b) => a - b);
    bounds.slice(0, -1).forEach((at, i) => {
      const color = Number.isFinite(t.final) && at >= t.final ? 'peach' : Number.isFinite(t.handin) && at < t.handin ? 'rose' : 'sage';
      const s = node('span', color);
      s.style.width = (bounds[i + 1] - at) / total * 100 + '%';
      seg.append(s);
    });

    $('phase-ticks').replaceChildren();
    for (const p of C.phases(config, t)) {
      if (p.at > t.start && p.at < t.end && p.at !== t.handin) {
        const tick = node('i', 'phase-tick');
        tick.style.left = (p.at - t.start) / total * 100 + '%';
        tick.title = L.translateContent(p.title, lang, config, t, C) + ' · ' + C.timeLabel(p.at, config.date);
        $('phase-ticks').append(tick);
      }
    }

    const extra = $('extra-timepoints');
    extra.replaceChildren();
    for (const id of Object.keys(config.events)) {
      if (t[id] > t.start && t[id] < t.end && !['handin', 'final'].includes(id)) {
        const tick = node('i', 'phase-tick event-tick');
        tick.style.left = (t[id] - t.start) / total * 100 + '%';
        tick.title = C.eventName(config, id) + ' · ' + C.timeLabel(t[id], config.date);
        $('phase-ticks').append(tick);
      }
      if (!['late', 'handin', 'half', 'final', 'five'].includes(id)) {
        extra.append(node('span', '', C.timeLabel(t[id], config.date) + ' ' + C.eventName(config, id)));
      }
    }
    extra.hidden = !extra.childElementCount;
    requestAnimationFrame(fitTimelineLabels);
    signature = '';
    if (!setup) { renderAnnouncements(); render(); }
  }

  function fitTimelineLabels() {
    if ($('handin-node').hidden) { $('timeline').classList.remove('crowded'); return; }
    const a = $('time-start').getBoundingClientRect(), b = $('time-handin').getBoundingClientRect(), c = $('time-end').getBoundingClientRect();
    $('timeline').classList.toggle('crowded', a.right + 12 > b.left || b.right + 12 > c.left);
  }
  new ResizeObserver(fitTimelineLabels).observe($('timeline'));

  function list(items, el, numbered = false) {
    let ruleNumber = 0;
    const noticeText = L.display('請留意', config.v2.language);
    el.replaceChildren(...items.map(item => {
      const text = typeof item === 'string' ? item : item.text;
      const highlight = typeof item === 'object' && item.highlight;
      const li = document.createElement('li');
      if (highlight) {
        li.className = 'rule-notice';
        const badge = document.createElement('span');
        badge.className = 'notice-label';
        badge.textContent = noticeText;
        li.append(badge);
      } else if (numbered) {
        const num = document.createElement('span');
        num.className = 'rule-number';
        num.textContent = String(++ruleNumber).padStart(2, '0');
        li.append(num);
      }
      li.append(document.createTextNode(text));
      return li;
    }));
  }

  function render() {
    if (view === 'home') {
      renderHomeClock();
      if (Date.now() >= nextHomeRefresh) {
        nextHomeRefresh = Date.now() + 1000;
        renderHomeResume();
      }
      return;
    }
    if (setup) return;
    const instant = now(), active = currentSession(), updated = S.advance(config, active, instant);
    if (updated !== active) {
      if (simulation) simulation.session = updated;
      else { session = updated; persist(); metadata(); return; }
    }
    const projLang = config.v2.language;
    const s = S.snapshot(config, updated, instant, (text, alternate) => L.display(text, projLang, alternate));
    const p = C.parts(instant);
    if (s.status !== lifecycle && s.status !== 'waiting' && player.playing) player.stop();
    if (s.status !== lifecycle) lastFingerprint = '';
    lifecycle = s.status;
    syncMascot(s.t, s.waiting ? Math.min(instant, s.t.start - 1) : s.status === 'finished' ? Math.max(s.t.end, instant) : instant);
    updateLifecycle(s, instant);
    tickBroadcast(instant);

    $('clock-hm').textContent = C.hhmm(instant);
    $('clock-sec').textContent = String(p.s).padStart(2, '0');
    seasonalIcon.update(C.dayEpoch(config.date));

    const labelMode = projLang === 'both' ? 'both' : uiLang;
    const cdLabel = s.countdownLabel === '等待監考人員開考' ? '剩餘時間' : s.countdownLabel;
    $('countdown-label').textContent = L.display(cdLabel, labelMode);
    $('countdown').textContent = s.status === 'finished' ? '00:00' : C.durationText(s.remaining);

    $('now-marker').style.left = s.progress * 100 + '%';
    $('timeline-elapsed').style.width = s.progress * 100 + '%';
    $('timeline').setAttribute('aria-valuenow', Math.round(s.progress * 100));
    $('progress-caption').textContent = s.status === 'waiting' ? ui('尚未開始') : s.status === 'finished' ? ui('已完成') : Math.floor(s.progress * 100) + '%';

    const nextSig = JSON.stringify([configRevision, uiLang, projLang, s.stage.id, s.fixed, s.rules, s.reminders, s.title]);
    if (signature !== nextSig) {
      signature = nextSig;
      $('status').className = 'status-pill ' + s.stage.tone;
      $('status-text').textContent = s.title;
      $('phase-chip').textContent = s.title;
      $('fixed-section').hidden = !s.fixed.length;
      list(s.fixed, $('fixed-rules'));
      list(s.ruleItems, $('stage-rules'), true);
      resetRoller(rollers[0]);
      fixedPager.index = 0;
      $('reminder-banner').hidden = !s.reminders.length;
      $('reminder-banner').textContent = s.reminders.join('　');
      if (!motionPreference.matches) $('stage-rules').animate([{opacity:.2},{opacity:1}], {duration:200});
      requestAnimationFrame(measureScroll);
    }
    if (simulation) {
      $('simulation-summary').textContent = p.date.replaceAll('-', '/') + ' · ' + (simulation.speed ? simulation.speed + '×' : ui('已暫停'));
    }
  }

  // Keep general rules in whole-item pages. Their dwell time reflects the visible text.
  const fixedPager = {
    viewport: $('fixed-section'), list: $('fixed-rules'), pages: [], index: 0, next: 0
  };
  function readTime(elements) {
    const text = elements.map(item => item.textContent).join(' ');
    const han = (text.match(/\p{Script=Han}/gu) || []).length;
    const other = (text.replace(/[\p{Script=Han}\s]/gu, '').match(/[\p{L}\p{N}]/gu) || []).length;
    return Math.max(7000, Math.min(45000, 3000 + han * 205 + other * 55));
  }
  function showFixedPage(index) {
    const p = fixedPager;
    p.index = index;
    p.pages.forEach((page, number) => {
      for (const item of page) item.hidden = number !== index;
    });
    p.viewport.scrollTop = 0;
    p.next = performance.now() + readTime(p.pages[index]);
  }
  function measureScroll() {
    const p = fixedPager, { viewport, list } = p;
    const previousIndex = p.index;
    p.pages = [];
    viewport.removeAttribute('data-paged');
    for (const li of list.children) li.hidden = false;
    if (!config.autoScroll || motionPreference.matches || !viewport.clientHeight ||
        viewport.scrollHeight <= viewport.clientHeight + 2 || list.childElementCount < 2) return;
    const height = viewport.clientHeight - (list.getBoundingClientRect().top - viewport.getBoundingClientRect().top) - viewport.scrollTop;
    let top = 0;
    for (const li of list.children) {
      const box = li.getBoundingClientRect();
      if (!p.pages.length || box.bottom > top + height + 1) {
        p.pages.push([]);
        top = box.top;
      }
      p.pages.at(-1).push(li);
    }
    if (p.pages.length < 2) return;
    viewport.dataset.paged = 'true';
    showFixedPage(Math.min(previousIndex, p.pages.length - 1));
  }
  function nextFixedPage() {
    const p = fixedPager, pages = p.pages;
    p.next = Infinity;
    p.viewport.animate([{ opacity: 1 }, { opacity: 0 }, { opacity: 1 }], { duration: 200 });
    setTimeout(() => {
      if (p.pages === pages) showFixedPage((p.index + 1) % pages.length);
    }, 100);
  }
  motionPreference.addEventListener('change', measureScroll);
  new ResizeObserver(measureScroll).observe(fixedPager.viewport);
  fixedPager.viewport.tabIndex = 0;
  fixedPager.viewport.addEventListener('keydown', event => {
    if (event.key === 'ArrowRight' && fixedPager.pages.length > 1) {
      event.preventDefault();
      nextFixedPage();
    }
  });
  fixedPager.viewport.addEventListener('wheel', () => {
    if (fixedPager.pages.length > 1) fixedPager.next = performance.now() + readTime(fixedPager.pages[fixedPager.index]);
  }, { passive: true });

  // Current reminders and announcements scroll as independent, continuous lists.
  const rollers = [$('scroll-viewport'), $('announcement-list')].map(viewport => {
    const rail = viewport.parentElement?.querySelector('.roll-rail') || null;
    const thumb = rail?.querySelector('.roll-thumb') || null;
    return { viewport, rail, thumb, position: 0, holdUntil: 0, atBottom: false, paused: false };
  });
  function syncRollerUI(roller) {
    const { viewport, rail, thumb } = roller;
    const client = viewport.clientHeight, total = viewport.scrollHeight;
    const limit = total - client;
    const editorOpen = viewport === $('announcement-list') && !$('announcement-form').hidden;
    if (!client || limit <= 2 || editorOpen) {
      viewport.removeAttribute('data-overflow');
      viewport.removeAttribute('data-fade');
      if (rail) rail.hidden = true;
      return;
    }
    viewport.dataset.overflow = 'true';
    const scrollTop = viewport.scrollTop;
    const top = scrollTop > 3;
    const bottom = scrollTop < limit - 3;
    viewport.dataset.fade = top && bottom ? 'both' : top ? 'top' : bottom ? 'bottom' : '';
    if (rail && thumb) {
      rail.hidden = false;
      const trackHeight = rail.clientHeight || Math.max(0, client - 8);
      const thumbHeight = Math.max(22, Math.round(trackHeight * (client / total)));
      const travel = Math.max(0, trackHeight - thumbHeight);
      const ratio = Math.min(1, Math.max(0, scrollTop / limit));
      thumb.style.height = thumbHeight + 'px';
      thumb.style.transform = `translateY(${(travel * ratio).toFixed(1)}px)`;
    }
  }
  function resetRoller(roller, looped = false) {
    roller.position = roller.viewport.scrollTop = 0;
    roller.holdUntil = performance.now() + 2400;
    roller.atBottom = false;
    if (looped && !motionPreference.matches) {
      (roller.viewport.firstElementChild || roller.viewport).animate(
        [{ opacity: .32 }, { opacity: 1 }],
        { duration: 240, easing: 'ease-out' }
      );
    }
    requestAnimationFrame(() => syncRollerUI(roller));
  }
  const rollerObserver = new ResizeObserver(() => {
    for (const roller of rollers) syncRollerUI(roller);
  });
  for (const roller of rollers) {
    rollerObserver.observe(roller.viewport);
    roller.viewport.addEventListener('scroll', () => syncRollerUI(roller), { passive: true });
    for (const event of ['wheel', 'touchstart', 'pointerdown']) {
      roller.viewport.addEventListener(event, () => {
        roller.holdUntil = performance.now() + 5000;
        roller.paused = true;
      }, { passive: true });
    }
    if (roller.rail) {
      roller.rail.addEventListener('pointerdown', event => {
        event.preventDefault();
        roller.holdUntil = performance.now() + 5000;
        roller.paused = true;
        roller.rail.setPointerCapture?.(event.pointerId);
        const move = e => {
          const rect = roller.rail.getBoundingClientRect();
          const thumbH = roller.thumb?.offsetHeight || 22;
          const travel = Math.max(1, rect.height - thumbH);
          const ratio = Math.min(1, Math.max(0, (e.clientY - rect.top - thumbH / 2) / travel));
          const limit = Math.max(0, roller.viewport.scrollHeight - roller.viewport.clientHeight);
          roller.position = roller.viewport.scrollTop = ratio * limit;
          roller.holdUntil = performance.now() + 5000;
          roller.paused = true;
          syncRollerUI(roller);
        };
        move(event);
        const stopDrag = () => {
          roller.rail.removeEventListener('pointermove', move);
          roller.rail.removeEventListener('pointerup', stopDrag);
          roller.rail.removeEventListener('pointercancel', stopDrag);
        };
        roller.rail.addEventListener('pointermove', move);
        roller.rail.addEventListener('pointerup', stopDrag);
        roller.rail.addEventListener('pointercancel', stopDrag);
      });
    }
  }
  let previousScrollTick = performance.now();
  setInterval(() => {
    const instant = performance.now();
    const elapsed = Math.min(instant - previousScrollTick, 100);
    previousScrollTick = instant;
    if (fixedPager.pages.length && (!config.autoScroll || motionPreference.matches)) measureScroll();
    if (setup || !config.autoScroll || document.hidden || motionPreference.matches || $('settings-dialog').open) return;
    const p = fixedPager;
    if (p.pages.length > 1 && instant >= p.next && !p.viewport.matches(':hover,:focus-within')) nextFixedPage();
    for (const roller of rollers) {
      const { viewport } = roller;
      const limit = viewport.scrollHeight - viewport.clientHeight;
      if (!viewport.clientHeight || limit <= 2 || viewport.matches(':hover,:focus-within') ||
          !editor.hidden && viewport === $('announcement-list')) {
        roller.paused = true;
        continue;
      }
      if (roller.paused) {
        roller.position = viewport.scrollTop;
        roller.atBottom = roller.position >= limit - 1;
        roller.holdUntil = Math.max(roller.holdUntil, instant + 1600);
        roller.paused = false;
      }
      if (instant < roller.holdUntil) continue;
      if (roller.atBottom) {
        resetRoller(roller, true);
      } else {
        roller.position = Math.min(limit, roller.position + config.scrollSpeed * elapsed / 1000);
        viewport.scrollTop = roller.position;
        syncRollerUI(roller);
        if (roller.position >= limit) {
          roller.atBottom = true;
          roller.holdUntil = instant + 3200;
        }
      }
    }
  }, 50);

  async function fullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      toast('此瀏覽器不支援網頁全螢幕，請使用瀏覽器的全螢幕功能。');
    }
  }
  function syncFullscreenControl() {
    const active = Boolean(document.fullscreenElement), control = $('fullscreen');
    const label = ui(active ? '離開全螢幕' : '進入全螢幕');
    $('fullscreen-expand').toggleAttribute('hidden', active);
    $('fullscreen-shrink').toggleAttribute('hidden', !active);
    control.toggleAttribute('data-active', active);
    control.setAttribute('aria-label', label);
    control.title = label + ' (F)';
  }
  $('fullscreen').onclick = fullscreen;
  document.addEventListener('fullscreenchange', syncFullscreenControl);
  document.addEventListener('keydown', e => {
    if (e.key.toLowerCase() === 'f' && !e.ctrlKey && !e.altKey && !e.metaKey && !setup && !document.querySelector('dialog[open]') && !/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) {
      e.preventDefault();
      fullscreen();
    }
  });

  const form = $('settings-form');
  const shell = document.querySelector('.app-shell');
  const fields = [
    ...Object.keys(S.configure({}).v2).filter(name => name !== 'course'),
    'title', 'subtitle', 'className', 'room', 'teacher', 'questionCount',
    'date', 'admission', 'admissionEnabled', 'start', 'duration', 'extension', 'preparationMinutes',
    'showClass', 'showRoom', 'showTeacher', 'showQuestions', 'showAttendance',
    'autoScroll', 'scrollSpeed', 'mascotVisible', 'mascotAnimated'
  ];

  function updateAccordionSummaries() {
    if (!draft) return;
    const hallActive = [];
    if (draft.showRoom) hallActive.push(ui('考場'));
    if (draft.showTeacher) hallActive.push(ui('老師'));
    if (draft.showQuestions) hallActive.push(ui('大題數'));
    if (draft.showClass) hallActive.push(ui('班別'));
    if (draft.showAttendance) hallActive.push(ui('應到、實到與缺考人數'));
    $('hall-summary-meta').textContent = hallActive.join(' · ');

    $('rules-summary-meta').textContent = uiLang === 'en'
      ? `${draft.fixed.length} general · ${draft.phases.length} stages`
      : `${draft.fixed.length} 條固定規則 · ${draft.phases.length} 個階段`;

    if (!S.hasBroadcast(draft)) {
      $('broadcast-summary-meta').textContent = ui('未啟用');
    } else {
      const bLang = draft.v2.broadcastLanguage === 'en' ? 'English' : draft.v2.broadcastLanguage === 'both' ? '中文+English' : '中文';
      $('broadcast-summary-meta').textContent = `${ui('已啟用')} · ${bLang} · ${ui('音量')} ${Math.round(draft.v2.volume * 100)}`;
    }
  }

  function fillFields() {
    normalizeCourseTitle(draft);
    for (const name of fields) {
      const input = form.elements.namedItem(name);
      if (!input) continue;
      const values = Object.hasOwn(draft.v2, name) ? draft.v2 : draft;
      if (input.type === 'checkbox') input.checked = Boolean(values[name]);
      else input.value = name === 'volume' ? Math.round(values[name] * 100) : values[name] ?? '';
    }
    updateSetupFields();
    $('admission-field').hidden = !draft.admissionEnabled;
    $('preparation-field').hidden = draft.admissionEnabled;
    updateOptionalFields();
    const live = setup ? null : S.advance(config, session, Date.now());
    const timingLocked = live?.actualStart != null;
    for (const name of ['date', 'start', 'duration', 'startPolicy', 'admissionEnabled', 'admission', 'preparationMinutes']) {
      form.elements.namedItem(name).disabled = timingLocked;
    }
    form.elements.namedItem('extension').disabled = live?.actualEnd != null;
    $('shift-group').hidden = timingLocked;
    fillAttendance();
    updateAccordionSummaries();
  }

  function updateOptionalFields() {
    const options = {
      showClass: ['className'],
      showRoom: ['room'],
      showTeacher: ['teacher'],
      showQuestions: ['questionCount'],
      showAttendance: ['attendance-expected', 'attendance-present', 'attendance-absent']
    };
    for (const [flag, names] of Object.entries(options)) {
      const enabled = draft[flag];
      form.elements.namedItem(flag).closest('label').classList.toggle('muted-field', !enabled);
      for (const name of names) {
        const input = form.elements.namedItem(name) || $(name);
        input.disabled = !enabled;
        (input.closest('label') || input.parentElement).classList.toggle('muted-field', !enabled);
      }
    }
  }

  function fillAttendance() {
    for (const key of ['expected', 'present', 'absent']) $('attendance-' + key).value = draft.attendance[key] ?? '';
    const errors = C.attendanceErrors(draft.attendance);
    $('attendance-help').textContent = errors.map(ui).join(' ');
    $('attendance-help').hidden = !errors.length;
    $('attendance-help').classList.toggle('danger', !!errors.length);
  }
  for (const key of ['expected', 'present', 'absent']) {
    $('attendance-' + key).addEventListener('input', event => {
      draft.attendance = C.editAttendance(draft.attendance, key, event.target.value).value;
      fillAttendance();
      dirtyNote();
    });
  }

  for (const name of fields) {
    const input = form.elements.namedItem(name);
    if (!input) continue;
    input.addEventListener('input', () => {
      if (name === 'questionCount') {
        const parsed = C.parseCount(input.value);
        draft[name] = Number.isNaN(parsed) ? input.value : parsed;
      } else if (name === 'pageCount') {
        draft.v2.pageCount = input.validity.badInput ? -1 : input.value === '' ? null : Number(input.value);
      } else if (name === 'volume') {
        draft.v2.volume = Number(input.value) / 100;
      } else {
        (Object.hasOwn(draft.v2, name) ? draft.v2 : draft)[name] =
          input.type === 'checkbox' ? input.checked :
          input.type === 'number' ? (input.value === '' && name === 'duration' ? null : Number(input.value)) :
          input.value;
      }
      if (name === 'admissionEnabled') {
        $('admission-field').hidden = !draft.admissionEnabled;
        $('preparation-field').hidden = draft.admissionEnabled;
      }
      if (name.startsWith('show')) updateOptionalFields();
      if (name === 'language') {
        if (draft.v2.language === 'zh' || draft.v2.language === 'en') {
          setInterfaceLanguage(draft.v2.language);
          return;
        }
        draft.v2.broadcastLanguage = 'both';
        form.elements.namedItem('broadcastLanguage').value = 'both';
      }
      updateSetupFields();
      updatePreview();
      updateAccordionSummaries();
      dirtyNote();
    });
  }

  function dirtyNote() {
    if (setup) { $('draft-note').textContent = ''; return; }
    $('draft-note').textContent = JSON.stringify(draft) === JSON.stringify(config) ? '' : ui('尚未套用');
  }
  function showErrors(errors) {
    $('settings-errors').textContent = errors.map(ui).join('\n');
    $('settings-errors').hidden = !errors.length;
    if (errors.length) $('settings-errors').scrollIntoView({ block: 'nearest' });
  }

  function openSettings() {
    draft = C.clone(config);
    fillFields();
    renderEditors();
    updatePreview();
    dirtyNote();
    showErrors([]);
    $('details-hall').open = Boolean(draft.showAttendance || draft.showRoom || draft.showTeacher || draft.showQuestions || draft.showClass);
    $('details-rules').open = false;
    $('details-broadcast').open = false;
    $('details-advanced').open = false;
    const p = C.parts(now());
    $('sim-datetime').value = p.date + 'T' + C.hhmm(now()) + ':' + String(p.s).padStart(2, '0');
    renderJumps();
    $('settings-dialog').showModal();
  }
  $('settings-open').onclick = openSettings;
  $('settings-close').onclick = $('settings-cancel').onclick = () => $('settings-dialog').close();
  $('settings-dialog').addEventListener('close', () => {
    if (testingAudio) player.stop(true, false);
    localize(uiLang);
  });

  form.onsubmit = event => {
    event.preventDefault();
    const creating = setup;
    const errors = S.validate(draft);
    if (errors.length) { showErrors(errors); return; }
    const live = session ? S.snapshot(config, session, Date.now()) : null;
    if (!setup && session && (session.actualStart !== null || live.actualStart !== null || live.actualEnd !== null) &&
      (S.timingChanged(config, draft) || draft.extension < config.extension || live.status === 'finished' && draft.extension !== config.extension)) {
      showErrors(['考試開始後只能增加延長時間；結束後時程鎖定。']);
      return;
    }
    if (!setup && simulation?.session.actualStart != null && S.timingChanged(config, draft)) {
      showErrors(['請先退出模擬再調整考試時程。']);
      return;
    }
    if (testingAudio) player.stop(true, false);
    const previous = config;
    config = C.clone(draft);
    configRevision++;
    if (setup) {
      cancelAnnouncement();
      invalidateAudio('reset');
      lastFingerprint = '';
      session = S.create(Date.now());
      persist();
      if (!storageFailed && legacyFound && editingLegacy) {
        try { localStorage.removeItem(KEY); legacyFound = false; } catch {}
      }
      editingLegacy = false;
      showTimer();
    } else {
      if (B.fingerprint(previous) !== B.fingerprint(config)) invalidateAudio('config');
      else renderAudio();
      $('settings-dialog').close();
    }
    if (!creating) persist();
    metadata();
    if (storageFailed) toast(storageMessage);
    if (P.requestedCode(location.href) !== null) {
      try { history.replaceState(null, '', location.pathname + location.search); }
      catch { /* The active settings still apply if history is restricted. */ }
    }
  };

  function labeled(label, control) { const l = node('label', '', label); l.append(control); return l; }
  function input(value, fn, type = 'text') {
    const el = node('input');
    el.type = type;
    el.value = value;
    el.addEventListener('input', () => { fn(type === 'number' ? Number(el.value) : el.value); dirtyNote(); updatePreview(); });
    return el;
  }
  function textarea(value, fn, label) {
    const el = node('textarea');
    el.value = value;
    el.rows = 2;
    el.setAttribute('aria-label', ui(label));
    el.addEventListener('input', () => { fn(el.value); dirtyNote(); });
    return el;
  }
  function select(value, values, fn, label) {
    const el = node('select');
    if (label) el.setAttribute('aria-label', ui(label));
    for (const [v, text] of values) {
      const opt = node('option', '', text);
      opt.value = v;
      el.append(opt);
    }
    el.value = value;
    el.onchange = () => { fn(el.value); dirtyNote(); updatePreview(); };
    return el;
  }
  const anchorOptions = () => C.getAnchors(draft).map(k => [k, C.eventName(draft, k)]);
  const colorOptions = [['sage', '鼠尾草綠'], ['rose', '赤陶紅'], ['peach', '琥珀米'], ['lavender', '石板藍']];
  function deleteButton(array, index, rerender) {
    return button('刪除', () => { array.splice(index, 1); rerender(); updateAccordionSummaries(); dirtyNote(); updatePreview(); }, 'danger');
  }

  function renderEvents() {
    $('event-editors').replaceChildren();
    for (const id of Object.keys(draft.events)) {
      const row = node('div', 'event-row');
      row.append(labeled('節點名稱', input(C.eventName(draft, id), v => draft.events[id].label = v)));
      row.append(labeled('時間基準', select(draft.events[id].anchor, [['admission', '開放入場'], ['start', '考試開始'], ['end', '考試結束']], v => draft.events[id].anchor = v)));
      row.append(labeled('相差分鐘', input(draft.events[id].offset, v => draft.events[id].offset = v, 'number')));
      const actions = node('div', 'event-actions');
      actions.append(node('code', '', '{' + id + '}'), button('刪除節點', () => {
        const label = C.eventName(draft, id), before = draft, next = C.removeEvent(draft, id);
        const countRules = c => c.fixed.length + c.phases.reduce((n, p) => n + p.rules.length, 0);
        const dp = before.phases.length - next.phases.length;
        const dr = countRules(before) - countRules(next);
        const dm = before.reminders.length - next.reminders.length;
        draft = next;
        renderEditors();
        updatePreview();
        updateAccordionSummaries();
        dirtyNote();
        toast(uiLang === 'en'
          ? `Removed "${label}" (${dp} stages, ${dr} regulations, ${dm} reminders).`
          : `草稿已刪除「${label}」及 ${dp} 個階段、${dr} 條規則、${dm} 個提醒；套用後生效。`);
      }, 'danger'));
      row.append(actions);
      $('event-editors').append(row);
    }
  }

  function englishText(record) {
    return labeled('英文文案（選填）', textarea(record.textEn || '', value => {
      if (value.trim()) record.textEn = value; else delete record.textEn;
      updatePreview();
    }, '英文文案（選填）'));
  }

  function renderFixed() {
    $('fixed-editors').replaceChildren();
    draft.fixed.forEach((rule, i) => {
      const card = node('div', 'editor-card');
      card.append(textarea(rule.text, v => rule.text = v, '固定規則 ' + (i + 1)), englishText(rule));
      const grid = node('div', 'field-grid');
      grid.append(
        labeled('開始顯示', select(rule.from, anchorOptions(), v => rule.from = v)),
        labeled('停止顯示', select(rule.until, anchorOptions(), v => rule.until = v))
      );
      card.append(grid);
      const row = node('div', 'delete-row');
      row.append(node('span', '', '固定規則 ' + (i + 1)), deleteButton(draft.fixed, i, renderFixed));
      card.append(row);
      $('fixed-editors').append(card);
    });
  }

  function renderPhaseRules(p, container) {
    container.replaceChildren();
    p.rules.forEach((r, i) => {
      const row = node('div', 'rule-editor');
      row.append(textarea(r.text, v => r.text = v, '階段規則 ' + (i + 1)), englishText(r));
      const controls = node('div', 'rule-controls');
      const highlight = node('input');
      highlight.type = 'checkbox';
      highlight.checked = !!r.highlight;
      highlight.onchange = () => { r.highlight = highlight.checked; dirtyNote(); };
      const highlightLabel = node('label', 'check');
      highlightLabel.append(highlight, document.createTextNode(ui('強調這條規則')));
      controls.append(highlightLabel);
      const up = button('上移', () => { [p.rules[i - 1], p.rules[i]] = [p.rules[i], p.rules[i - 1]]; renderPhaseRules(p, container); dirtyNote(); });
      up.disabled = i === 0;
      const down = button('下移', () => { [p.rules[i + 1], p.rules[i]] = [p.rules[i], p.rules[i + 1]]; renderPhaseRules(p, container); dirtyNote(); });
      down.disabled = i === p.rules.length - 1;
      controls.append(up, down, deleteButton(p.rules, i, () => renderPhaseRules(p, container)));
      row.append(controls);
      container.append(row);
    });
    container.append(button('＋ 新增這個階段的規則', () => { p.rules.push({ text: '請輸入規則內容。' }); renderPhaseRules(p, container); dirtyNote(); }));
  }

  function renderPhases(openId) {
    $('phase-editors').replaceChildren();
    draft.phases.forEach((p, i) => {
      const card = node('details', 'editor-card');
      card.open = p.id === openId;
      const summary = node('summary', '', p.title);
      card.append(summary);
      const grid = node('div', 'field-grid');
      grid.append(
        labeled('階段名稱', input(p.title, v => { p.title = v; summary.textContent = v; })),
        labeled('顏色', select(p.tone, colorOptions, v => p.tone = v)),
        labeled('開始基準', select(p.anchor, anchorOptions(), v => p.anchor = v)),
        labeled('相差分鐘', input(p.offset, v => p.offset = v, 'number')),
        labeled('英文階段名稱（選填）', input(p.titleEn || '', value => {
          if (value.trim()) p.titleEn = value; else delete p.titleEn;
        }))
      );
      card.append(grid);
      const rules = node('div', 'phase-rules');
      renderPhaseRules(p, rules);
      card.append(rules);
      const row = node('div', 'delete-row');
      row.append(node('span', '', '開始後持續至下一階段'), deleteButton(draft.phases, i, renderPhases));
      card.append(row);
      $('phase-editors').append(card);
    });
  }

  function renderReminders() {
    $('reminder-editors').replaceChildren();
    draft.reminders.forEach((r, i) => {
      const card = node('div', 'editor-card');
      card.append(textarea(r.text, v => r.text = v, '定時提醒 ' + (i + 1)), englishText(r));
      const grid = node('div', 'field-grid');
      grid.append(
        labeled('顯示時間', select(r.at, anchorOptions(), v => r.at = v)),
        labeled('顯示長度（分鐘）', input(r.minutes, v => r.minutes = v, 'number'))
      );
      card.append(grid);
      const row = node('div', 'delete-row');
      const check = node('input');
      check.type = 'checkbox';
      check.checked = r.enabled;
      check.onchange = () => { r.enabled = check.checked; dirtyNote(); };
      const label = node('label', 'check');
      label.append(check, document.createTextNode(ui('啟用提醒')));
      row.append(label, deleteButton(draft.reminders, i, renderReminders));
      card.append(row);
      $('reminder-editors').append(card);
    });
  }

  function renderEditors() {
    if (!draft) return;
    renderEvents();
    renderFixed();
    renderPhases();
    renderReminders();
    updateAccordionSummaries();
  }

  $('add-event').onclick = () => {
    if (Object.keys(draft.events).length >= 40) { showErrors(['最多可設定 40 個時間節點。']); return; }
    draft.events[uid()] = { label: '自訂節點', anchor: 'start', offset: 60 };
    renderEvents();
    updatePreview();
    dirtyNote();
  };
  $('add-fixed').onclick = () => {
    draft.fixed.push({ id: uid(), from: 'start', until: 'end', text: '請輸入規則內容。' });
    renderFixed();
    updateAccordionSummaries();
    dirtyNote();
  };
  $('add-phase').onclick = () => {
    const t = S.scheduled(draft), occupied = new Set(C.phases(draft).map(p => p.at));
    let offset = 1;
    while (occupied.has(t.start + offset * C.MIN)) offset++;
    const p = { id: uid(), title: '自訂階段', anchor: 'start', offset, tone: 'sage', rules: [{ text: '請輸入這個階段的提醒。' }] };
    draft.phases.push(p);
    renderPhases(p.id);
    updateAccordionSummaries();
    dirtyNote();
  };
  $('add-reminder').onclick = () => {
    draft.reminders.push({ id: uid(), at: 'start', minutes: 2, enabled: true, text: '請輸入提醒內容。' });
    renderReminders();
    dirtyNote();
  };

  function updatePreview() {
    if (!draft) return;
    const target = $('schedule-preview');
    target.replaceChildren();
    updateAudioPreview();
    try {
      const t = S.timeline(draft, setup ? null : currentSession()), before = S.timeline(config, currentSession());
      if (Object.values(t).some(v => !Number.isFinite(v))) throw new Error();
      for (const id of C.getAnchors(draft).sort((a, b) => t[a] - t[b])) {
        const row = node('span', 'preview-item');
        row.append(node('span', '', C.eventName(draft, id)));
        if (!setup && Number.isFinite(before[id]) && before[id] !== t[id]) {
          row.append(node('small', '', C.timeLabel(before[id], config.date) + ' →'));
        }
        row.append(node('strong', '', C.timeLabel(t[id], draft.date)));
        target.append(row);
      }
      const errors = S.validate(draft);
      if (errors.length) target.append(node('p', 'help danger', errors.map(ui).join(' ')));
    } catch {
      target.append(node('p', 'help', '請填入完整日期與時間，以預覽時程。'));
    }
  }

  document.querySelectorAll('[data-shift]').forEach(b => b.onclick = () => {
    shiftDraft(Number(b.dataset.shift) * 60);
  });
  function shiftDraft(seconds) {
    try { draft = C.shiftStart(draft, seconds); fillFields(); updatePreview(); dirtyNote(); }
    catch (error) { showErrors([error.message]); }
  }
  function customShift(sign) {
    const minutes = C.parseCount($('shift-minutes').value), seconds = C.parseCount($('shift-seconds').value);
    if (!Number.isInteger(minutes) || !Number.isInteger(seconds) || minutes > 1439 || seconds > 59 || minutes * 60 + seconds === 0) {
      showErrors(['請輸入非負整數分鐘及 0–59 秒，合計至少 1 秒。']);
      return;
    }
    shiftDraft(sign * (minutes * 60 + seconds));
  }
  $('shift-back').onclick = () => customShift(-1);
  $('shift-forward').onclick = () => customShift(1);

  function loadTemplate(id) {
    if (!setup) return;
    const targetLang = draft.v2.language === 'both' ? 'both' : uiLang;
    draft = S.template(id, draft.date || C.parts(Date.now()).date, targetLang);
    fillFields();
    renderEditors();
    updatePreview();
    dirtyNote();
    showErrors([]);
  }
  document.querySelectorAll('[data-template]').forEach(btn => btn.onclick = () => loadTemplate(btn.dataset.template));

  function downloadFile(file, type) {
    const url = URL.createObjectURL(new Blob([file.contents], { type }));
    const a = node('a');
    a.href = url;
    a.download = file.filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  $('prepare-exam').onclick = () => {
    if (!setup) return;
    const errors = S.validate(draft);
    if (errors.length) { showErrors(errors); return; }
    try {
      const snapshot = S.portable(draft);
      if (!preparedExam) {
        try {
          const saved = JSON.parse(localStorage.getItem(PENDING_KEY));
          if (saved && P.sameConfig(P.decodePreset(JSON.stringify(saved), saved.code), snapshot)) preparedExam = saved;
        } catch { /* A previous preparation is optional. */ }
      }
      if (!preparedExam || !P.sameConfig(preparedExam.config, snapshot)) preparedExam = P.createPreset(snapshot);
      try { localStorage.setItem(PENDING_KEY, JSON.stringify(preparedExam)); } catch { /* The open preparation remains usable. */ }
      const file = P.publication(preparedExam), t = S.scheduled(snapshot);
      const language = uiLang === 'en' ? 'en' : 'zh';
      const title = language === 'en' ? snapshot.v2.subtitleEn || L.en(snapshot.subtitle) : snapshot.subtitle;
      $('prepared-code').textContent = preparedExam.code;
      $('prepared-summary').textContent = [L.course(snapshot, language), title].filter(Boolean).join(' ') + ' · ' +
        snapshot.date.replaceAll('-', '/') + ' · ' + C.timeLabel(t.start, snapshot.date) + '–' + C.timeLabel(t.end, snapshot.date);
      $('publish-github').href = file.url;
      $('publish-help').textContent = ui(file.mode === 'editor' ? '到 GitHub 按「Commit changes」儲存，再回來確認。' : '先下載考試檔，再到 GitHub 上傳至 exams 資料夾並儲存。');
      $('publish-state').textContent = ui('尚未確認發布（儲存至 GitHub 並確認後，才可在其他電腦載入）');
      $('publish-state').className = 'publish-state';
      publishSerial++;
      $('publish-check').disabled = false;
      $('prepared-link').textContent = '';
      $('prepared-link').removeAttribute('href');
      $('prepared-link').hidden = true;
      $('publish-dialog').showModal();
    } catch (error) { showErrors([error.message]); }
  };
  $('prepared-download').onclick = () => downloadFile(P.publication(preparedExam), 'application/json');
  $('publish-close').onclick = () => $('publish-dialog').close();
  $('publish-dialog').addEventListener('close', () => { publishSerial++; $('publish-check').disabled = false; });
  $('publish-check').onclick = async () => {
    const preset = preparedExam, btn = $('publish-check'), request = ++publishSerial;
    btn.disabled = true;
    $('publish-state').textContent = ui('正在確認發布…');
    $('publish-state').className = 'publish-state';
    try {
      const url = await P.verifyPublication(preset);
      if (request !== publishSerial || !$('publish-dialog').open) return;
      $('publish-state').textContent = ui('已可在考場使用');
      $('publish-state').className = 'publish-state ready';
      const link = $('prepared-link');
      link.href = url;
      link.textContent = ui('開啟這場考試');
      link.hidden = false;
    } catch (error) {
      if (request === publishSerial) {
        $('publish-state').textContent = ui(error.message);
        $('publish-state').className = 'publish-state danger';
      }
    } finally {
      if (request === publishSerial) btn.disabled = false;
    }
  };

  /* Import Timer Page Workflow */
  let backupMode = false;
  function restoreLoadUI() {
    $('preset-loading').hidden = true;
    $('load-code-submit').disabled = $('switch-code-format').disabled = false;
    $('load-code-submit').textContent = ui('載入設定');
  }
  function cancelLoad() { loadSerial++; activeLoad = 0; restoreLoadUI(); }
  function selectCodeFormat(backup) {
    backupMode = Boolean(backup);
    $('short-code-field').hidden = backupMode;
    $('backup-code-field').hidden = !backupMode;
    $('backup-code-help').hidden = !backupMode;
    $('switch-code-format').textContent = ui(backupMode ? '改用 6 碼考試代碼' : '改用離線備份代碼 (ET2.)');
    return $(backupMode ? 'backup-code-input' : 'exam-code-input');
  }
  $('switch-code-format').onclick = () => {
    lastCodeError = '';
    $('exam-code-error').hidden = true;
    selectCodeFormat(!backupMode).focus();
  };

  async function loadExamCode(raw, startup = false) {
    const request = ++loadSerial;
    activeLoad = request;
    lastCodeError = '';
    $('exam-code-error').hidden = true;
    $('load-code-submit').disabled = $('switch-code-format').disabled = true;
    $('load-code-submit').textContent = ui('正在載入考試…');
    if (startup) $('preset-loading').hidden = false;
    try {
      const code = raw.trim();
      const saved = /^ET\d*\./i.test(code) ? S.decode(code) : S.configure(await P.load(location.href, code));
      if (request !== loadSerial) return;
      activeLoad = 0;
      if (saved.v2.language === 'en' || saved.v2.language === 'zh') {
        uiLang = saved.v2.language;
        try { localStorage.setItem(LANG_KEY, uiLang); } catch {}
      }
      showSetup(saved, true);
    } catch (error) {
      if (request !== loadSerial) return;
      if (startup || view !== 'import') showImport(raw);
      lastCodeError = error.message;
      $('exam-code-error').textContent = ui(lastCodeError);
      $('exam-code-error').hidden = false;
    } finally {
      if (request === loadSerial) { activeLoad = 0; restoreLoadUI(); }
    }
  }
  $('load-code-form').onsubmit = event => {
    event.preventDefault();
    const field = $(backupMode ? 'backup-code-input' : 'exam-code-input');
    const raw = field.value.trim();
    if (!backupMode && /^ET\d*\./i.test(raw)) {
      selectCodeFormat(true).value = raw;
    }
    loadExamCode(raw);
  };

  /* Time Simulation (Inside Advanced Settings) */
  function buildSimulatedSession(epoch, { restartBroadcast = false, anchorId = '' } = {}) {
    if (restartBroadcast) return S.create(epoch);
    const source = simulation ? simulation.session : session;
    const base = S.create(epoch);
    if (source?.announcements?.length) base.announcements = C.clone(source.announcements);
    const activeStart = source?.actualStart ?? null;
    if (activeStart !== null && epoch >= activeStart) {
      base.actualStart = activeStart;
      if (source.baseEnd != null) base.baseEnd = source.baseEnd;
      base.broadcastAttempted = true;
      return S.finish(config, base, epoch);
    }
    if (anchorId && anchorId !== 'admission' && anchorId !== 'start') {
      const scheduledStart = S.scheduled(config).start;
      if (Number.isFinite(scheduledStart) && epoch >= scheduledStart) {
        base.actualStart = scheduledStart;
        base.broadcastAttempted = true;
        return S.finish(config, base, epoch);
      }
    }
    return base;
  }
  function startSimulation(epoch, speed, options = {}) {
    const opts = typeof options === 'boolean' ? { restartBroadcast: options } : options;
    if (!Number.isFinite(epoch)) { showErrors(['請選擇有效模擬日期與時間。']); return; }
    if (!simulation && S.inProgress(config, session)) {
      showErrors(['請先完成或停止正式廣播，再進入模擬。']);
      return;
    }
    invalidateAudio();
    cancelAnnouncement();
    simulation = {
      session: buildSimulatedSession(epoch, opts),
      epoch,
      base: performance.now(),
      speed,
      resumeSpeed: speed || 1,
      audio: $('sim-audio').checked
    };
    lifecycle = '';
    metadata();
    document.body.classList.add('simulating');
    $('simulation-banner').hidden = false;
    $('clock-mode').textContent = L.display('模擬時間', config.v2.language);
    $('sim-pause').textContent = ui(speed ? '暫停' : '播放');
    $('settings-dialog').close();
    render();
  }
  function stopSimulation() {
    cancelAnnouncement();
    invalidateAudio();
    simulation = null;
    audioStatus = '';
    lifecycle = '';
    document.body.classList.remove('simulating');
    $('simulation-banner').hidden = true;
    $('clock-mode').textContent = L.display('現在時間', config.v2.language);
    metadata();
  }
  function simulationAllowed() {
    if (JSON.stringify(draft) !== JSON.stringify(config)) {
      showErrors(['有尚未套用的修改。請先套用設定，再重新開啟模擬測試。']);
      return false;
    }
    return true;
  }
  $('sim-start').onclick = () => {
    if (simulationAllowed()) startSimulation(Date.parse($('sim-datetime').value + '+08:00'), Number($('sim-speed').value));
  };
  $('sim-exit').onclick = stopSimulation;
  $('sim-real').onclick = () => { stopSimulation(); $('settings-dialog').close(); };
  $('sim-pause').onclick = () => {
    if (!simulation) return;
    const epoch = now(), speed = simulation.speed ? 0 : simulation.resumeSpeed;
    if (simulation.speed) simulation.resumeSpeed = simulation.speed;
    simulation.epoch = epoch;
    simulation.base = performance.now();
    simulation.speed = speed;
    $('sim-pause').textContent = ui(speed ? '暫停' : '播放');
    render();
  };
  function renderJumps() {
    $('sim-jumps').replaceChildren();
    const t = S.timeline(config, currentSession());
    $('sim-audio-option').hidden = !S.hasBroadcast(config);
    if (S.hasBroadcast(config)) {
      $('sim-jumps').append(button('跳到廣播時間', () => {
        if (simulationAllowed()) startSimulation(S.scheduled(config).start - config.v2.broadcastLead * C.MIN, Number($('sim-speed').value), { restartBroadcast: true });
      }));
    }
    for (const id of C.getAnchors(config).sort((a, b) => t[a] - t[b])) {
      $('sim-jumps').append(button(C.timeLabel(t[id], config.date) + ' ' + C.eventName(config, id), () => {
        if (simulationAllowed()) startSimulation(t[id], Number($('sim-speed').value), { anchorId: id });
      }));
    }
  }

  document.addEventListener('visibilitychange', () => {
    syncMascot(S.timeline(config, currentSession()), now());
    if (!document.hidden) render();
  });
  window.addEventListener('pageshow', render);
  window.addEventListener('hashchange', () => {
    const code = P.requestedCode(location.href);
    if (code === null) cancelLoad();
    else loadExamCode(code, true);
  });

  /* Global Localization */
  const staticStrings = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n; (n = walker.nextNode());) {
    if (!n.parentElement.closest('script,style,svg,[data-no-localize]') && /[\u3400-\u9fff]/.test(n.data)) {
      staticStrings.push([n, n.data]);
    }
  }
  const staticAttributes = [...document.querySelectorAll('[aria-label],[title],[placeholder]')].flatMap(el =>
    ['aria-label', 'title', 'placeholder']
      .filter(name => !el.closest('[data-no-localize]') && /[\u3400-\u9fff]/.test(el.getAttribute(name) || ''))
      .map(name => [el, name, el.getAttribute(name)])
  );

  function syncLangButtons() {
    document.querySelectorAll('.lang-switch [data-lang]').forEach(btn => {
      btn.setAttribute('aria-pressed', String(btn.dataset.lang === uiLang));
    });
  }

  let homeSignature = '', nextHomeRefresh = 0;
  function renderHomeResume() {
    $('resume-exam').hidden = !session;
    $('import-resume').hidden = !session;
    if (view !== 'home') return;
    const instant = Date.now();
    const entries = Array.from(timers.values(), ({config: item, session: timer}) => {
      const advanced = S.advance(item, timer, instant);
      const t = S.timeline(item, advanced);
      const state = advanced.actualEnd !== null ? '已結束' : advanced.actualStart !== null ? '進行中' : '等候開考';
      return { item, id: timer.id, state, t };
    }).sort((a, b) => a.t.start - b.t.start);
    if (legacyFound && legacyConfig) entries.push({
      item: legacyConfig, id: null, state: '開啟已存設定', t: S.scheduled(legacyConfig)
    });
    const rows = entries.map(({item, id, state, t}) => {
      const subtitle = uiLang === 'en' ? item.v2.subtitleEn || L.en(item.subtitle) : item.subtitle;
      return { id, state, name: [L.course(item, uiLang), subtitle].filter(Boolean).join(' · '),
        time: [item.date, Number.isFinite(t.start) && Number.isFinite(t.end) ?
          C.timeLabel(t.start, item.date) + ' – ' + C.timeLabel(t.end, item.date) : ''].filter(Boolean).join(' · ') };
    });
    const next = JSON.stringify([uiLang, rows]);
    if (next === homeSignature) return;
    homeSignature = next;
    const host = $('home-resume');
    host.hidden = !rows.length;
    host.replaceChildren(...rows.map(({id, state, name, time}) => {
      const row = node('div', 'home-resume');
      row.dataset.timerId = id || '';
      const info = node('div', 'home-resume-info'), actions = node('div', 'home-resume-actions');
      info.append(node('strong', '', name), node('span', 'resume-badge', state), node('span', 'home-resume-time', time));
      const open = button(id ? '繼續目前考試' : '開啟已存設定', () => {
        if (!id && legacyFound) {
          showSetup(C.clone(legacyConfig), true);
          editingLegacy = true;
          return;
        }
        const saved = timers.get(id);
        if (!saved) return;
        session = C.clone(saved.session);
        config = C.clone(saved.config);
        showTimer();
      }, 'secondary-strong');
      const remove = button('刪除', () => {
        try { localStorage.removeItem(id ? timerKey(id) : KEY); }
        catch { toast('設定已套用，但無法儲存；請匯出備份'); return; }
        if (!id) legacyFound = false;
        else timers.delete(id);
        if (session?.id === id) session = null;
        renderHomeResume();
      }, 'danger');
      actions.append(open, remove);
      row.append(info, actions);
      return row;
    }));
  }

  function localize(language = uiLang) {
    const isEn = language === 'en';
    document.documentElement.lang = isEn ? 'en-GB' : 'zh-Hant';
    const label = text => isEn ? L.en(text.trim()) : text;
    for (const [n, raw] of staticStrings) n.data = label(raw);
    for (const [el, name, raw] of staticAttributes) el.setAttribute(name, label(raw));
    $('settings-title').textContent = label(!setup ? '考場設定' : importedReview ? '檢視匯入設定' : '製作計時器');
    $('settings-apply').textContent = label(setup ? '進入計時器' : '套用設定');
    $('clock-mode').textContent = L.display(simulation ? '模擬時間' : '現在時間', setup ? uiLang : config.v2.language);
    syncFullscreenControl();
    $('switch-code-format').textContent = label(backupMode ? '改用 6 碼考試代碼' : '改用離線備份代碼 (ET2.)');
    if (lastCodeError && !$('exam-code-error').hidden) $('exam-code-error').textContent = label(lastCodeError);
    syncLangButtons();
    renderHomeClock();
    renderHomeResume();
    updateSaveStatus();
    if (view === 'home' || view === 'import' || view === 'create') {
      document.title = label('考試計時器');
    }
  }

  function setInterfaceLanguage(next) {
    if (next !== 'zh' && next !== 'en') return;
    uiLang = next;
    try { localStorage.setItem(LANG_KEY, uiLang); } catch {}

    if (draft) {
      if (draft.v2.language !== 'both') {
        draft.v2.language = uiLang;
        form.elements.namedItem('language').value = uiLang;
      }
      draft.v2.broadcastLanguage = uiLang;
      form.elements.namedItem('broadcastLanguage').value = uiLang;
    }

    if (!setup && !$('settings-dialog').open) {
      const previous = C.clone(config);
      if (!setup && !$('settings-dialog').open && config.v2.language !== 'both') {
        config.v2.language = uiLang;
      }
      config.v2.broadcastLanguage = uiLang;
      configRevision++;
      if (!setup && B.fingerprint(previous) !== B.fingerprint(config)) invalidateAudio('config');
      persist();
    }

    localize(uiLang);
    if (draft) {
      fillAttendance();
      renderEditors();
      updatePreview();
      dirtyNote();
    }
    if (!setup) {
      renderJumps();
      metadata();
      renderAudio();
      renderAnnouncements();
    }
  }
  document.querySelectorAll('.lang-switch [data-lang]').forEach(btn => {
    btn.onclick = () => setInterfaceLanguage(btn.dataset.lang);
  });

  /* View Transitions: Home / Create / Import / Timer */
  function rememberView(next) {
    view = next;
    try { sessionStorage.setItem(VIEW_KEY, next); } catch {}
  }

  function showHome() {
    if ($('settings-dialog').open) $('settings-dialog').close();
    if (activeLoad) cancelLoad();
    invalidateAudio('leave');
    simulation = null;
    lifecycle = '';
    document.body.classList.remove('simulating');
    $('simulation-banner').hidden = true;
    setup = true;
    rememberView('home');
    shell.hidden = true;
    $('setup-page').hidden = true;
    $('import-page').hidden = true;
    $('home-page').hidden = false;
    localize(uiLang);
  }

  function showImport(raw = '', forceBackup = false) {
    if ($('settings-dialog').open) $('settings-dialog').close();
    invalidateAudio('leave');
    simulation = null;
    lifecycle = '';
    document.body.classList.remove('simulating');
    $('simulation-banner').hidden = true;
    setup = true;
    rememberView('import');
    shell.hidden = true;
    $('home-page').hidden = true;
    $('setup-page').hidden = true;
    $('import-page').hidden = false;
    $('exam-code-input').value = $('backup-code-input').value = '';
    const field = selectCodeFormat(forceBackup || /^ET\d*\./i.test(raw.trim()));
    field.value = raw;
    lastCodeError = '';
    $('exam-code-error').hidden = true;
    localize(uiLang);
    field.focus();
  }

  function showSetup(initial, fromImport = false) {
    if (!setup && $('settings-dialog').open) return;
    editingLegacy = false;
    if ($('settings-dialog').open) $('settings-dialog').close();
    if (activeLoad) cancelLoad();
    invalidateAudio('leave');
    simulation = null;
    lifecycle = '';
    document.body.classList.remove('simulating');
    $('simulation-banner').hidden = true;
    setup = true;
    importedReview = Boolean(fromImport);
    rememberView('create');
    draft = C.clone(initial);
    normalizeCourseTitle(draft);
    if (!importedReview && draft.v2.language !== 'both') {
      draft.v2.language = uiLang;
      draft.v2.broadcastLanguage = uiLang;
    }
    shell.hidden = true;
    $('home-page').hidden = true;
    $('import-page').hidden = true;
    $('setup-page').hidden = false;
    $('import-review-banner').hidden = !importedReview;
    $('setup-form-host').append(form);
    $('settings-close').hidden = $('settings-cancel').hidden = $('simulation-subsection').hidden = true;
    $('setup-modes').hidden = $('prepare-exam').hidden = false;
    $('details-hall').open = Boolean(draft.showAttendance || draft.showRoom || draft.showTeacher || draft.showQuestions || draft.showClass);
    $('details-rules').open = false;
    $('details-broadcast').open = false;
    $('details-advanced').open = false;
    localize(uiLang);
    fillFields();
    renderEditors();
    updatePreview();
    dirtyNote();
    showErrors([]);
  }

  function showTimer() {
    if (!session) return;
    setup = false;
    configRevision++;
    signature = '';
    cancelAnnouncement();
    try { sessionStorage.setItem(ACTIVE_KEY, session.id); } catch {}
    importedReview = false;
    lifecycle = '';
    rememberView('timer');
    $('home-page').hidden = true;
    $('import-page').hidden = true;
    $('setup-page').hidden = true;
    $('settings-dialog').append(form);
    shell.hidden = false;
    $('settings-close').hidden = $('settings-cancel').hidden = $('simulation-subsection').hidden = false;
    $('setup-modes').hidden = $('prepare-exam').hidden = true;
    localize(uiLang);
    metadata();
  }

  function updateSetupFields() {
    const exam = S.mode(draft) === 'exam';
    $('details-broadcast').hidden = !exam;
    $('broadcast-config-body').hidden = !S.hasBroadcast(draft);
    for (const el of document.querySelectorAll('[data-template]')) {
      el.setAttribute('aria-pressed', String(el.dataset.template === draft.templateId));
    }
  }

  $('home-create').onclick = () => showSetup(S.template('blank', '', uiLang), false);
  $('home-quick-quiz').onclick = () => showSetup(S.template('quiz', C.parts(Date.now()).date, uiLang), false);
  $('home-quick-exam').onclick = () => showSetup(S.template('exam', C.parts(Date.now()).date, uiLang), false);
  $('home-import').onclick = () => showImport('', false);
  $('setup-back').onclick = showHome;
  $('import-back').onclick = showHome;
  $('new-exam').onclick = showHome;
  $('resume-exam').onclick = showTimer;
  $('import-resume').onclick = showTimer;
  $('reset-setup').onclick = () => { if (setup) showSetup(S.template('blank', '', draft.v2.language)); };

  $('portable-export').onclick = () => {
    const errors = S.validate(draft);
    if (errors.length) { showErrors(errors); return; }
    try { $('portable-code').value = S.encode(draft); $('portable-dialog').showModal(); }
    catch (error) { showErrors([error.message]); }
  };
  $('copy-code').onclick = async () => {
    const code = $('portable-code');
    code.focus();
    code.select();
    try {
      if (navigator.clipboard) await navigator.clipboard.writeText(code.value);
      else if (!document.execCommand('copy')) throw new Error();
      toast('已複製考試代碼');
    } catch { toast('請複製已選取的代碼。'); }
  };

  function updateLifecycle(s, instant) {
    const exam = S.mode(config) === 'exam', hasBcast = S.hasBroadcast(config), scheduled = S.scheduled(config);
    $('manual-start').hidden = S.isAutomaticStart(config) || s.status !== 'waiting';
    $('manual-start').disabled = instant < scheduled.admission || S.inProgress(config, currentSession());
    $('exam-extend').hidden = s.status === 'finished';
    $('broadcast-open').hidden = !hasBcast || s.status !== 'waiting';
    if (!hasBcast || s.status !== 'waiting') $('broadcast-notice').hidden = true;

    const labelLang = config.v2.language === 'both' ? 'both' : uiLang;
    const when = timestamp => timestamp == null ? '—' : C.timeLabel(timestamp, config.date);
    if (exam || !S.isAutomaticStart(config)) {
      const started = s.actualStart !== null;
      $('schedule-start-label').textContent = L.display(started ? '實際開始' : '預定開始', labelLang);
      $('schedule-end-label').textContent = L.display(s.actualEnd === null ? '預計結束' : '實際結束', labelLang);
      $('display-start').textContent = when(started ? s.actualStart : s.scheduledStart);
      $('display-end').textContent = when(s.actualEnd ?? s.t.end);
      const shiftedFromSchedule = started && s.actualStart !== s.scheduledStart;
      $('manual-timepoints').hidden = !shiftedFromSchedule;
      $('manual-timepoints').textContent = shiftedFromSchedule ? ui('預定開始') + ' ' + when(s.scheduledStart) : '';
    } else {
      $('schedule-start-label').textContent = L.display('開始時間', labelLang);
      $('schedule-end-label').textContent = L.display('結束時間', labelLang);
      $('display-start').textContent = when(s.t.start);
      $('display-end').textContent = when(s.t.end);
      $('manual-timepoints').hidden = true;
    }
  }

  function applyStart(active) {
    const started = S.start(config, active, now());
    if (!started) return;
    if (player.playing) player.stop(false);
    if (simulation) simulation.session = started;
    else { session = started; persist(); }
    $('setup-modes').hidden = true;
    metadata();
  }
  $('manual-start').onclick = () => {
    const next = S.start(config, currentSession(), now());
    if (!next) return;
    if (simulation) { applyStart(simulation.session); return; }
    lockedAction('start', () => {
      if (setup || simulation) return;
      try {
        const latest = S.restore(localStorage.getItem(timerKey(session.id)));
        if (latest && latest.session.id !== session.id) return;
        if (latest) { session = latest.session; config = latest.config; }
      } catch { /* The current session remains usable with storage blocked. */ }
      applyStart(session);
    });
  };
  $('exam-extend').onclick = () => {
    openSettings();
    const ext = form.elements.namedItem('extension');
    ext.focus();
    ext.select?.();
  };

  function lockedAction(name, action) {
    if (!navigator.locks) { action(); return; }
    navigator.locks.request(timerKey(session.id) + '.' + name, { ifAvailable: true }, lock => { if (lock) action(); }).catch(() => action());
  }

  const media = /* INLINE_OFFICIAL_AUDIO */ {};
  const player = B.createPlayer({ audio: new Audio(), media });
  let testingAudio = false, audioStatus = '', lastFingerprint = '', checkpointFingerprint = '';
  let interruptedTimer = null, interruptedKey = '';
  function clearInterruptedTimer() {
    if (interruptedTimer) {
      clearTimeout(interruptedTimer);
      interruptedTimer = null;
    }
    interruptedKey = '';
  }
  function scheduleInterruptedDismiss(target) {
    if (!target) return;
    const start = S.scheduled(config).start;
    const key = (simulation ? 'sim:' : '') + target.id + ':' + start;
    if (interruptedTimer && interruptedKey === key) return;
    clearInterruptedTimer();
    interruptedKey = key;
    const simulated = simulation;
    interruptedTimer = setTimeout(() => {
      interruptedTimer = null;
      interruptedKey = '';
      const current = currentSession();
      if (setup || lifecycle !== 'waiting' || simulated !== simulation || current?.id !== target.id) return;
      if (player.playing && !testingAudio) return;
      const curStatus = B.scheduleStatus(config, current);
      if (!['interrupted', 'failed', 'playing', 'pending', 'delay'].includes(curStatus)) return;
      current.broadcast = { start: S.scheduled(config).start, status: 'cancelled', fingerprint: B.fingerprint(config) };
      current.broadcastAttempted = true;
      audioStatus = '';
      if (!simulated) persist();
      renderAudio();
    }, 4500);
  }
  const messages = {
    course: '請確認課程為微積分 1 至 4，且中英文一致。請人工宣讀。',
    group: '請選擇考卷班組或只讀課程。', timing: '交卷時程與錄音不符，請人工宣讀。',
    pages: '考卷頁數請填 1 至 16 的整數，或留空。', missing: '目前選擇的設定無預錄廣播，可繼續使用計時器。',
    pending: '正在等候音訊開始', playing: '廣播播放中', stopped: '廣播已停止', cancelled: '',
    wait1: '確認已入座並收妥物品。', wait2: '確認考卷無誤。', delay: '',
    completed: '廣播已結束，請由監考人員宣布開始。', blocked: '瀏覽器限制自動播放，請按播放。',
    failed: '廣播中斷，請重播或停止。', interrupted: '廣播中斷，請重播或停止。', muted: '廣播音量為 0，請調高音量。',
    dryRun: '模擬已到廣播時間。請在進階設定勾選「模擬中實際播放廣播」，再按「跳到廣播時間」。'
  };
  function audioInfo(c, plan) {
    const problem = plan.error || (!c.v2.volume && 'muted');
    const result = problem ? ui(messages[problem]) : ui('預計秒數（不含人工等候）') + ' ' + Math.ceil(plan.duration) +
      (plan.duration > c.v2.broadcastLead*60 ? ' · ' + ui('預計超過廣播提前時間。') : '');
    return [plan.group && ui(B.groups[plan.group-1][0]), result].filter(Boolean).join(' · ');
  }
  function updateAudioPreview() {
    if (testingAudio) player.stop(true, false);
    if (!S.hasBroadcast(draft)) return;
    const plan = B.plan(draft, media);
    $('draft-script').textContent = plan.stages.flat().filter(item => item.text).map(item => item.text).join('\n\n');
    $('draft-audio-info').textContent = audioInfo(draft, plan);
    $('test-broadcast-audio').disabled = !!plan.error || !draft.v2.volume || player.playing;
    $('test-broadcast-status').textContent = '';
  }
  $('test-broadcast-audio').onclick = () => {
    if (testingAudio) { player.stop(true, false); return; }
    if (player.playing || !S.hasBroadcast(draft)) return;
    player.start(draft, status => {
      testingAudio = player.playing;
      $('test-broadcast-status').textContent = ui(messages[status]);
      $('test-continue').hidden = !player.waiting;
      $('test-broadcast-audio').textContent = ui(testingAudio ? '停止' : '試聽');
    });
  };
  $('test-continue').onclick = () => { if (testingAudio) player.proceed(); };
  function invalidateAudio(reason = 'reset') {
    clearInterruptedTimer();
    if (reason === 'leave' && !simulation && player.playing && !testingAudio) {
      player.stop(true, true);
    } else if (reason === 'config' && !testingAudio) {
      player.stop(true, false);
      checkpointFingerprint = '';
    } else {
      player.stop(false, false);
      checkpointFingerprint = '';
    }
    audioStatus = '';
    lastFingerprint = '';
  }
  function renderAudio() {
    const enabled = !setup && S.hasBroadcast(config) && lifecycle === 'waiting';
    $('broadcast-open').hidden = !enabled;
    $('broadcast-notice').hidden = !enabled;
    if (!enabled) { clearInterruptedTimer(); return; }
    const plan = B.plan(config, media), target = currentSession();
    const waiting = player.waiting && !testingAudio;
    const active = player.playing && !testingAudio;
    const status = B.scheduleStatus(config, target);
    const canStop = active || S.inProgress(config, target);
    const isStopped = !active && status === 'stopped';
    const isCancelled = !active && status === 'cancelled';
    const isInterrupted = !active && !isCancelled && (
      status === 'interrupted' || status === 'failed' || (canStop && status !== 'blocked')
    );
    if (isInterrupted) scheduleInterruptedDismiss(target);
    else clearInterruptedTimer();
    const canResume = isStopped && !plan.error && Boolean(config.v2.volume);
    $('broadcast-open').disabled = active || !!plan.error || !config.v2.volume;
    $('broadcast-open').textContent = ui(plan.error ? '廣播無法播放' : simulation && !simulation.audio ? '模擬廣播（無聲）' : '播放廣播');
    $('broadcast-open').title = audioInfo(config, plan);
    $('broadcast-continue').hidden = !(waiting || canResume);
    $('broadcast-stop').hidden = !canStop;
    $('broadcast-cancel').hidden = !isStopped;
    $('broadcast-notice').dataset.status = isStopped ? 'stopped' : active || waiting ? 'active' : status;
    const note = isCancelled ? '' :
      audioStatus || (canStop && !active && status !== 'blocked' ? messages.interrupted : '') ||
      (plan.error ? messages[plan.error] : !config.v2.volume ? messages.muted : messages[status] || '');
    $('broadcast-status').textContent = ui(note);
    $('broadcast-notice').hidden = !note && !canStop && !isStopped;
  }
  function resumePoint(target) {
    const fp = B.fingerprint(config);
    if (player.checkpoint && checkpointFingerprint === fp) return player.checkpoint;
    const record = target?.broadcast;
    if (record?.start === S.scheduled(config).start && record.fingerprint === fp && record.resume) {
      return record.resume;
    }
    return '';
  }
  function startBroadcast(resume = '') {
    if (setup || player.playing || lifecycle !== 'waiting' || !S.hasBroadcast(config) ||
        currentSession()?.actualStart !== null) return;
    clearInterruptedTimer();
    const target = currentSession(), simulated = simulation;
    const fingerprint = B.fingerprint(config), start = S.scheduled(config).start;
    if (!resume) {
      player.clear();
      checkpointFingerprint = '';
    }
    player.start(config, status => {
      const current = currentSession();
      if (simulated !== simulation || current?.id !== target.id) return;
      audioStatus = messages[status];
      if (status === 'stopped' && player.checkpoint) checkpointFingerprint = fingerprint;
      else if (status !== 'stopped') checkpointFingerprint = '';
      current.broadcast = status === 'stopped' && player.checkpoint
        ? { start, status, fingerprint, resume: player.checkpoint }
        : { start, status, fingerprint };
      current.broadcastAttempted = true;
      if (!simulated) persist();
      renderAudio();
    }, resume);
  }
  $('broadcast-open').onclick = () => {
    if (simulation && !simulation.audio) { toast(messages.dryRun); return; }
    if (simulation) { startBroadcast(); return; }
    lockedAction('broadcast', () => {
      try {
        const latest = S.restore(localStorage.getItem(timerKey(session.id)));
        if (latest && (latest.session.id !== session?.id || latest.session.actualStart != null ||
          latest.session.broadcast?.status !== session.broadcast?.status || B.fingerprint(latest.config) !== B.fingerprint(config))) return;
      } catch { /* Manual playback also works without storage. */ }
      startBroadcast();
    });
  };
  $('broadcast-continue').onclick = () => {
    if (testingAudio) return;
    if (player.waiting) { player.proceed(); return; }
    if (B.scheduleStatus(config, currentSession()) !== 'stopped') return;
    if (simulation && !simulation.audio) { toast(messages.dryRun); return; }
    if (simulation) { startBroadcast(resumePoint(simulation.session)); return; }
    lockedAction('broadcast', () => {
      try {
        const latest = S.restore(localStorage.getItem(timerKey(session.id)));
        if (latest && (latest.session.id !== session?.id || latest.session.actualStart != null ||
          latest.session.broadcast?.status !== 'stopped' || B.fingerprint(latest.config) !== B.fingerprint(config))) return;
        if (latest) session = latest.session;
      } catch { /* Manual resume also works without storage. */ }
      startBroadcast(resumePoint(session));
    });
  };
  $('broadcast-stop').onclick = () => {
    clearInterruptedTimer();
    if (player.playing && !testingAudio) player.stop(true, true);
    else {
      player.clear();
      checkpointFingerprint = '';
      const target = currentSession();
      target.broadcast = { start: S.scheduled(config).start, status: 'stopped', fingerprint: B.fingerprint(config) };
      if (!simulation) persist();
    }
    audioStatus = '';
    renderAudio();
  };
  $('broadcast-cancel').onclick = () => {
    clearInterruptedTimer();
    if (player.playing && !testingAudio) player.stop(false, false);
    player.clear();
    checkpointFingerprint = '';
    const target = currentSession();
    if (target) {
      target.broadcast = { start: S.scheduled(config).start, status: 'cancelled', fingerprint: B.fingerprint(config) };
      target.broadcastAttempted = true;
      if (!simulation) persist();
    }
    audioStatus = '';
    renderAudio();
  };
  function tickBroadcast(instant) {
    if (!S.hasBroadcast(config) || lifecycle !== 'waiting') return;
    const target = currentSession(), fingerprint = B.fingerprint(config);
    if (lastFingerprint !== fingerprint) {
      lastFingerprint = fingerprint;
      const record = target.broadcast;
      if (record?.fingerprint === fingerprint && ['wait1','wait2'].includes(record.status) && !player.playing &&
        (!simulation || simulation.audio)) startBroadcast(record.status);
      renderAudio();
    }
    if (player.playing || document.hidden || !B.due(config, target, instant)) return;
    if (!config.v2.volume || B.plan(config,media).error) return;
    if (simulation && !simulation.audio) {
      if (!simulation.reachedBroadcast) {
        simulation.reachedBroadcast = true;
        audioStatus = messages.dryRun;
        renderAudio();
      }
      return;
    }
    if (simulation) { startBroadcast(); return; }
    lockedAction('broadcast', () => {
      if (setup || simulation || player.playing || !B.due(config, session, Date.now())) return;
      try {
        const latest = S.restore(localStorage.getItem(timerKey(session.id)));
        if (latest && (latest.session.id !== session.id || !B.due(latest.config, latest.session, Date.now()) ||
          B.fingerprint(latest.config) !== fingerprint)) return;
      } catch { /* Storage may be unavailable. */ }
      startBroadcast();
    });
  }

  let announcementId = null;
  const editor = $('announcement-form');
  function renderAnnouncements() {
    const list = $('announcement-list');
    list.replaceChildren();
    const entries = A.ordered(currentSession()?.announcements || []);
    resetRoller(rollers[1]);
    $('announcement-section').hidden = editor.hidden && !entries.length;
    for (const entry of entries) {
      const card = node('article', 'announcement');
      card.classList.toggle('pinned', entry.pinned);
      const stamp = C.timeLabel(entry.updated, config.date);
      const content = node('div', 'announcement-text');
      if (!A.render(content, entry.text, window.katex)) card.title = ui('公式格式有誤，會顯示原始文字。');
      card.append(node('strong', '', stamp + (entry.pinned ? ' · ' + ui('已置頂') : '')), content);
      card.tabIndex = 0;
      card.title ||= ui('編輯公告');
      card.onclick = () => editAnnouncement(entry);
      card.onkeydown = e => {
        if (['Enter',' '].includes(e.key)) { e.preventDefault(); editAnnouncement(entry); }
      };
      list.append(card);
    }
    requestAnimationFrame(() => syncRollerUI(rollers[1]));
  }
  function cancelAnnouncement() {
    editor.hidden = true;
    editor.reset();
    announcementId = null;
    renderAnnouncements();
  }
  function editAnnouncement(entry) {
    announcementId = entry?.id ?? null;
    $('announcement-pin').checked = entry?.pinned ?? false;
    $('announcement-delete').hidden = !entry;
    $('announcement-error').textContent = '';
    $('announcement-text').value = entry?.text ?? '';
    editor.hidden = false;
    $('announcement-section').scrollTop = 0;
    $('announcement-section').hidden = false;
    syncRollerUI(rollers[1]);
    $('announcement-text').focus();
  }
  $('announcement-open').onclick = () => editAnnouncement();
  $('announcement-delete').onclick = () => {
    const target = currentSession();
    target.announcements = target.announcements.filter(item => item.id !== announcementId);
    if (!simulation) persist();
    cancelAnnouncement();
  };
  $('announcement-cancel').onclick = cancelAnnouncement;
  editor.onkeydown = e => {
    if (e.isComposing || e.keyCode === 229) return;
    if (e.key === 'Escape') { e.preventDefault(); cancelAnnouncement(); }
    if (e.key === 'Enter' && e.target === $('announcement-text') && !e.shiftKey) {
      e.preventDefault();
      editor.requestSubmit();
    }
  };
  document.addEventListener('keydown', e => {
    if (e.key.toLowerCase() === 'a' && !e.ctrlKey && !e.altKey && !e.metaKey && !setup && !document.querySelector('dialog[open]') &&
        !/INPUT|TEXTAREA|SELECT/.test(e.target.tagName) && editor.hidden) {
      e.preventDefault();
      editAnnouncement();
    }
  });
  $('announcement-form').onsubmit = event => {
    event.preventDefault();
    const text = $('announcement-text').value.trim();
    const announcements = currentSession().announcements;
    const before = announcements.find(entry => entry.id === announcementId);
    if (!text) { $('announcement-error').textContent = ui('請輸入公告內容。'); return; }
    if (!before && announcements.length >= 100) { $('announcement-error').textContent = ui('最多可保留 100 則公告。'); return; }
    const instant = now();
    const updates = { text, pinned: $('announcement-pin').checked, updated: instant };
    if (announcementId !== null && !before) { cancelAnnouncement(); return; }
    if (before) Object.assign(before, updates);
    else announcements.push({ ...updates, id: uid(), created: instant });
    if (!simulation) persist();
    cancelAnnouncement();
  };

  window.addEventListener('storage', event => {
    if (!event.key?.startsWith(TIMER_PREFIX)) return;
    const id = event.key.slice(TIMER_PREFIX.length);
    if (!event.newValue) {
      timers.delete(id);
      if (session?.id === id) {
        player.stop(false);
        session = null;
        if (!setup) showHome();
      }
      renderHomeResume();
      return;
    }
    try {
      const saved = S.restore(event.newValue);
      if (!saved || saved.session.id !== id) return;
      timers.set(id, saved);
      if (session?.id === id) {
        if (B.fingerprint(config) !== B.fingerprint(saved.config) || ['stopped', 'cancelled'].includes(saved.session.broadcast?.status)) {
          player.stop(false, false);
          checkpointFingerprint = lastFingerprint = audioStatus = '';
        }
        session = saved.session;
        config = saved.config;
        configRevision++;
        if (!setup) { localize(uiLang); metadata(); }
      }
      renderHomeResume();
    } catch { /* Ignore incomplete storage writes from another page. */ }
  });

  let resumeDirectly = false;
  try { resumeDirectly = restoredOnBoot && sessionStorage.getItem(VIEW_KEY) === 'timer'; } catch {}
  draft = S.template('blank', '', uiLang);
  if (resumeDirectly) showTimer();
  else showHome();

  setInterval(render, 200);
  const requested = P.requestedCode(location.href);
  if (requested !== null) loadExamCode(requested, true);
})();
