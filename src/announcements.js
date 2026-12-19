(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ExamAnnouncements = factory();
})(globalThis, function () {
  'use strict';
  function segments(text) {
    const parts = [];
    const delimiter = /\\[\\$]|(\$\$|\$|\\\(|\\\[)/g;
    const closing = { '$': '$', '$$': '$$', '\\(': '\\)', '\\[': '\\]' };
    let from = 0;
    for (let match; (match = delimiter.exec(text));) {
      if (!match[1]) continue;
      if (match.index > from) parts.push({ text: text.slice(from, match.index) });
      const begin = delimiter.lastIndex, end = closing[match[1]];
      let at = text.indexOf(end, begin);
      while (at >= 0 && text[at - 1] === '\\' && end.startsWith('$')) at = text.indexOf(end, at + end.length);
      if (at < 0 || end === '$' && text.slice(begin, at).includes('\n')) {
        parts.push({ text: match[1], error: true }); from = begin; continue;
      }
      from = at + end.length; delimiter.lastIndex = from;
      parts.push({ formula: text.slice(begin, at), text: text.slice(match.index, from), display: end === '$$' || end === '\\]' });
    }
    if (from < text.length) parts.push({ text: text.slice(from) });
    return parts;
  }
  function render(element, text, katex) {
    const doc = element.ownerDocument;
    element.replaceChildren();
    let valid = true;
    for (const part of segments(text)) {
      if (part.formula === undefined && !part.error) { element.append(doc.createTextNode(part.text)); continue; }
      const span = doc.createElement(part.display ? 'div' : 'span');
      try {
        if (part.error || !part.formula.trim()) throw new Error();
        katex.render(part.formula, span, { output: 'mathml', displayMode: part.display, trust: false, throwOnError: true, maxExpand: 500, maxSize: 10, strict: 'error' });
        if (span.querySelector('merror')) throw new Error();
      } catch {
        span.textContent = part.text; span.className = 'invalid-math'; valid = false;
      }
      element.append(span);
    }
    return valid;
  }
  function ordered(list) {
    return [...list].sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.created - a.created);
  }
  return { segments, render, ordered };
});
