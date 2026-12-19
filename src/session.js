/* V2 configuration, portable snapshots and wall-clock examination lifecycle. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./core'));
  else root.ExamSession = factory(root.ExamCore);
})(globalThis, function (C) {
  'use strict';
  const options = {
    course: '', classes: '', titleEn: '', subtitleEn: '', language: 'zh',
    startPolicy: 'manual', broadcastEnabled: false, broadcastLanguage: 'zh',
    paperGroup: 'auto', pageCount: null, broadcastLead: 5, volume: 1
  };
  const mode = c => c.templateId === 'blank' ? 'custom' : c.templateId;
  const hasBroadcast = c => c?.templateId === 'exam' && (c.v2?.broadcastEnabled ?? true);
  const isAutomaticStart = c => c.v2.startPolicy === 'automatic';
  function stripDefaultLate(c) {
    if (!c?.events?.late || c.events.late.anchor !== 'start' || c.events.late.offset !== 20 ||
        c.events.late.label !== undefined) return c;
    const stripped = C.removeEvent(c, 'late');
    const safe =
      stripped.phases.length === c.phases.length &&
      stripped.fixed.length === c.fixed.length &&
      c.phases.every((p, i) => p.rules.length === stripped.phases[i].rules.length) &&
      c.reminders.filter(r => r.at === 'late' || /\{late\}/.test(r.text || '') || /\{late\}/.test(r.textEn || '')).every(
        r => r.id === 'late-reminder' && r.text === C.defaults.reminders[0].text && !r.textEn
      );
    return safe && !C.validate(stripped).length ? { ...c, events: stripped.events, reminders: stripped.reminders } : c;
  }
  function configure(c) {
    const exam = c.templateId === 'exam';
    const v2 = { ...options, startPolicy: exam ? 'manual' : 'automatic', broadcastEnabled: exam, ...c.v2 };
    if (!exam) {
      v2.broadcastEnabled = false;
      // The old hidden manual field never affected Quiz or Custom.
      if (c.v2?.endPolicy !== undefined) v2.startPolicy = 'automatic';
    }
    for (const key of Object.keys(v2)) if (!Object.hasOwn(options, key)) delete v2[key];
    // Only migrate the untouched former Exam preset. Preserve author edits and removals.
    const result = { ...c, v2 };
    if (exam && c.events?.final?.offset === -5 && c.events.handin?.offset === 40 &&
        ['events','phases','fixed','reminders'].every(k => JSON.stringify(c[k]) === JSON.stringify(C.defaults[k]))) {
      const upgraded = C.formalExam(C.clone(result));
      if (!C.validate(upgraded).length) return upgraded;
    }
    return stripDefaultLate(result);
  }
  function template(id, today, language = 'zh') {
    const base = C.makeTemplate(id, today);
    const c = configure(id === 'exam' ? C.formalExam(base) : base);
    c.v2.language = language;
    c.v2.broadcastLanguage = language;
    c.v2.broadcastEnabled = id === 'exam';
    if (id !== 'blank') {
      c.title = '微積分1';
      c.v2.titleEn = 'Calculus 1';
      c.v2.course = '';
    }
    return c;
  }
  function classIds(raw) {
    if (!raw.trim()) return [];
    const ids = raw.trim().split(/[\s,、，]+/);
    if (ids.length > 25 || ids.some(id => !/^\d{1,2}$/.test(id))) return null;
    const padded = ids.map(id => id.padStart(2, '0'));
    return new Set(padded).size === padded.length ? padded : null;
  }
  const scheduled = c => C.schedule(c);
  const inProgress = (c, s) => hasBroadcast(c) && s?.broadcast?.start === scheduled(c).start &&
    ['playing', 'pending', 'wait1', 'wait2', 'delay', 'interrupted', 'failed', 'blocked'].includes(s.broadcast.status);
  function validate(c) {
    const v = c?.v2;
    if (!v || typeof v !== 'object' || Array.isArray(v)) return ['設定內容不完整或格式錯誤。'];
    if (v.pageCount != null && (!Number.isInteger(v.pageCount) || v.pageCount < 1 || v.pageCount > 16))
      return ['考卷頁數請填 1 至 16 的整數，或留空。'];
    if (v.broadcastLead !== undefined && (!Number.isInteger(v.broadcastLead) || v.broadcastLead < 1 || v.broadcastLead > 1440))
      return ['廣播提前時間請填 1 至 1440 分鐘。'];
    if (Object.keys(options).some(k => {
      if (k === 'pageCount' || ['paperGroup','startPolicy','broadcastEnabled','broadcastLead'].includes(k) && v[k] === undefined) return false;
      return typeof options[k] !== typeof v[k] || typeof v[k] === 'string' && v[k].length > 100;
    })) return ['V2 設定格式錯誤。'];
    if (!['manual', 'automatic'].includes(v.startPolicy ?? options.startPolicy)) return ['請選擇開考方式。'];
    if (!['zh', 'en', 'both'].includes(v.language) || !['zh', 'en', 'both'].includes(v.broadcastLanguage) ||
      !['auto','none','1','2','3','4'].includes(v.paperGroup ?? 'auto') || !/^(?:[1234])?$/.test(v.course) || !classIds(v.classes) ||
      !Number.isFinite(v.volume) || v.volume < 0 || v.volume > 1) return ['請檢查班別、課程編號、語言及音訊設定。'];
    const core = !c.title?.trim?.() && v.course ? { ...c, title: '微積分' + v.course } : c;
    return C.validate(core);
  }
  function timeline(c, session) {
    const t = scheduled(c);
    if (session?.actualStart == null) return t;
    t.start = session.actualStart;
    t.end = session.actualEnd ?? ((session.baseEnd ?? t.start + c.duration * C.MIN) + c.extension * C.MIN);
    for (const [id, event] of Object.entries(c.events)) t[id] = t[event.anchor] + event.offset * C.MIN;
    return t;
  }
  function create(now) {
    return { id: globalThis.crypto?.randomUUID?.() || now.toString(36) + Math.random().toString(36).slice(2),
      actualStart: null, actualEnd: null, broadcastAttempted: false, broadcast: null, announcements: [] };
  }
  function snapshot(c, session, now, localize = text => text) {
    session = advance(c, session, now);
    const t = timeline(c, session);
    const waiting = session?.actualStart == null && (!isAutomaticStart(c) || now < t.start || inProgress(c, session));
    const simulatedNow = waiting ? Math.min(now, t.start - 1) : now;
    const finishedAt = session?.actualEnd ?? t.end;
    if (!waiting && session?.actualEnd !== null && session?.actualEnd !== undefined) t.end = finishedAt;
    const instant = !waiting && session?.actualEnd != null ? Math.max(now, finishedAt) : simulatedNow;
    const view = C.stateAt(c, instant, t, true, localize);
    const status = waiting ? 'waiting' : now < t.start && session?.actualEnd == null ? 'waiting' : instant >= t.end ? 'finished' : 'running';
    if (mode(c) === 'exam' || !isAutomaticStart(c)) {
      view.remaining = Math.max(0, Math.ceil(((waiting ? t.start : t.end) - now) / 1000));
      view.countdownLabel = waiting && now >= t.start ? '等待監考人員開考' : waiting ? '距離預定開始' : status === 'finished' ? '考試已結束' : '距離考試結束';
      if (waiting && now >= t.start) { view.stage = { ...view.stage, tone: 'lavender' }; view.title = localize('等待監考人員開考'); }
    }
    return { ...view, waiting, status, scheduledStart: scheduled(c).start,
      actualStart: session?.actualStart ?? (waiting ? null : t.start),
      actualEnd: status === 'finished' ? t.end : null };
  }
  function start(c, session, now) {
    if (isAutomaticStart(c) || inProgress(c, session) || !session || session.actualStart !== null || !Number.isFinite(now)) return null;
    const t = scheduled(c);
    if (now < t.admission) return null;
    return { ...session, actualStart: now, broadcastAttempted: true };
  }
  function finish(c, session, now) {
    if (!session || session.actualEnd !== null || session.actualStart === null) return session;
    const t = timeline(c, session);
    return now >= t.end ? { ...session, actualEnd: t.end } : session;
  }
  function advance(c, session, now) {
    if (session && session.actualStart === null && isAutomaticStart(c) && !inProgress(c, session)) {
      const start = scheduled(c).start;
      if (now >= start) session = { ...session, actualStart: start, broadcastAttempted: true };
    }
    return finish(c, session, now);
  }
  function timingChanged(a, b) {
    return ['templateId', 'date', 'start', 'duration', 'admission', 'admissionEnabled', 'preparationMinutes'].some(k => a[k] !== b[k]) ||
      isAutomaticStart(a) !== isAutomaticStart(b);
  }
  const maxBytes = 1024 * 1024;
  function portable(c) {
    const copy = {};
    for (const key of Object.keys(C.defaults)) copy[key] = c[key] === undefined ? C.defaults[key] : c[key];
    const pick = (object, keys) => Object.fromEntries(keys.filter(k => ['string', 'number', 'boolean'].includes(typeof object[k])).map(k => [k, object[k]]));
    copy.attendance = C.clone(C.defaults.attendance);
    copy.events = Object.fromEntries(Object.entries(c.events).map(([id, event]) => [id, pick(event, ['anchor', 'offset', 'label'])]));
    copy.fixed = c.fixed.map(r => pick(r, ['id', 'from', 'until', 'text', 'textEn']));
    copy.reminders = c.reminders.map(r => pick(r, ['id', 'at', 'minutes', 'enabled', 'text', 'textEn']));
    copy.phases = c.phases.map(p => ({ ...pick(p, ['id', 'anchor', 'offset', 'title', 'titleEn', 'tone']),
      rules: p.rules.map(r => pick(r, ['id', 'text', 'textEn', 'highlight', 'until', 'condition', 'enabled'])) }));
    copy.v2 = pick(configure(c).v2, Object.keys(options));
    return configure(copy);
  }
  function encode(c) {
    if (validate(c).length) throw new Error('請先完成有效的考試設定。');
    const bytes = new TextEncoder().encode(JSON.stringify(portable(c)));
    if (bytes.length > maxBytes) throw new Error('考試設定過長，請減少內容後再預存。');
    let binary = '';
    for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
    return 'ET2.' + btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
  }
  function decode(raw) {
    const code = raw.trim();
    if (!code.startsWith('ET2.')) throw new Error('考試代碼版本不相容。');
    try {
      if (code.length > Math.ceil(maxBytes * 4 / 3) + 4 || !/^ET2\.[\w-]+$/.test(code)) throw new Error();
      const bytes = Uint8Array.from(atob(code.slice(4).replaceAll('-', '+').replaceAll('_', '/')), c => c.charCodeAt(0));
      const data = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
      if (Object.keys(C.defaults).some(k => !Object.hasOwn(data, k)) || validate(data).length) throw new Error();
      return portable(data);
    } catch { throw new Error('考試代碼無效或內容不完整。'); }
  }
  function restoreAnnouncement(entry) {
    if (!entry || typeof entry.id !== 'string' || typeof entry.pinned !== 'boolean' ||
      !Number.isFinite(entry.created) || !Number.isFinite(entry.updated)) return null;
    let text = entry.text;
    if (text === undefined && [entry.zh, entry.en].every(value => typeof value === 'string' && value.length <= 4000)) {
      text = [...new Set([entry.zh, entry.en].filter(Boolean))].join('\n\n');
    }
    if (typeof text !== 'string' || text.length > 8002) return null;
    return { id: entry.id, pinned: entry.pinned, created: entry.created, updated: entry.updated, text };
  }
  function restore(raw) {
    const saved = JSON.parse(raw);
    const s = saved?.session;
    if (saved?.version !== 2 || !s || typeof s.id !== 'string' ||
      typeof s.broadcastAttempted !== 'boolean' || !Array.isArray(s.announcements) || s.announcements.length > 100 ||
      !['actualStart', 'actualEnd'].every(k => s[k] === null || Number.isFinite(s[k]) && Math.abs(s[k]) < 8e15)) return null;
    if (!saved.config?.v2) return null;
    if (mode(saved.config) === 'exam' && s.actualEnd !== null && !(s.actualStart !== null && s.actualStart < s.actualEnd)) return null;
    const announcements = s.announcements.map(restoreAnnouncement);
    if (announcements.includes(null)) return null;
    if (s.baseEnd != null && (!Number.isSafeInteger(s.baseEnd) || s.actualStart == null || s.baseEnd + saved.config.extension*C.MIN <= s.actualStart)) return null;
    const old = saved.config;
    if (old.templateId !== 'exam' && s.actualStart === null && s.actualEnd !== null && old.v2.endPolicy !== undefined)
      s.actualStart = scheduled(old).start;
    if (s.actualStart != null && old.templateId === 'exam' && old.v2.endPolicy === 'fixed' && s.baseEnd == null) {
      const end = C.dayEpoch(old.date) + Math.round(C.parseTime(old.v2.fixedEnd) * C.MIN);
      if (!Number.isFinite(end)) return null;
      s.baseEnd = end + (end <= scheduled(old).start ? 1440 * C.MIN : 0);
    }
    if (validate(old).length) {
      // A formerly valid fixed schedule may have had a shorter, unused duration.
      if (old.v2.endPolicy !== 'fixed' || s.baseEnd == null) return null;
      const minutes = Math.ceil((s.baseEnd - scheduled(old).start) / C.MIN);
      const migrated = { ...old, duration: minutes };
      if (validate(migrated).length) return null;
      saved.config = migrated;
    }
    const record = s.broadcast;
    let broadcast = null;
    if (hasBroadcast(old) && record && Number.isSafeInteger(record.start) &&
      ['pending', 'playing', 'completed', 'blocked', 'failed', 'stopped', 'cancelled', 'wait1', 'wait2', 'delay', 'interrupted'].includes(record.status)) {
      broadcast = { start: record.start, status: record.status };
      if (typeof record.fingerprint === 'string' && record.fingerprint.length <= 1000) broadcast.fingerprint = record.fingerprint;
      const res = record.resume;
      if (record.status === 'stopped' && res && typeof res === 'object' && Number.isInteger(res.stage) && res.stage >= 0 && res.stage <= 3) {
        broadcast.resume = {
          stage: res.stage,
          clip: Number.isInteger(res.clip) && res.clip >= 0 && res.clip < 64 ? res.clip : 0,
          offset: Number.isFinite(res.offset) && res.offset >= 0 && res.offset < 3600 ? res.offset : 0,
          delayMs: Number.isFinite(res.delayMs) && res.delayMs >= 0 && res.delayMs <= 15000 ? res.delayMs : 0
        };
      }
    }
    return { ...saved, config: configure(saved.config), session: { ...s, broadcast, announcements } };
  }
  return { configure, mode, hasBroadcast, isAutomaticStart, template, classIds, scheduled, timeline, snapshot, create, start, finish, advance, timingChanged, validate, portable, encode, decode, restore, inProgress };
});
