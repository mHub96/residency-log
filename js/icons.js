// Residency Log — icon set (24px, stroke based). Each icon carries a default micro-animation (data-a),
// played by motion.css when the element it sits in is pressed or activated.
const P = {
  log:      ['book', '<path d="M5 4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.5A1.5 1.5 0 0 0 5 19.5z"/><path d="M5 19.5A1.5 1.5 0 0 0 6.5 21H19"/><path class="pg" d="M9 7.5h6M9 11h4"/>'],
  calendar: ['flip', '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/><path class="pg" d="M8 13.5h3v3H8z"/>'],
  target:   ['pulse', '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.8"/><circle class="dot" cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"/>'],
  more:     ['bounce', '<circle cx="12" cy="8" r="3.8"/><path d="M4.5 20.5a7.5 7.5 0 0 1 15 0"/>'],
  plus:     ['turn', '<path d="M12 5v14M5 12h14"/>'],
  search:   ['wiggle', '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4-4"/>'],
  gear:     ['spin', '<circle cx="12" cy="12" r="3"/><path d="M12 2.8v2.4M12 18.8v2.4M4.2 7.5l2.1 1.2M17.7 15.3l2.1 1.2M4.2 16.5l2.1-1.2M17.7 8.7l2.1-1.2"/><circle cx="12" cy="12" r="7"/>'],
  download: ['drop', '<path class="ar" d="M12 3.5v11M7.5 10l4.5 4.5 4.5-4.5"/><path d="M5 20h14"/>'],
  upload:   ['rise', '<path class="ar" d="M12 15V4M7.5 8.5 12 4l4.5 4.5"/><path d="M5 20h14"/>'],
  share:    ['pulse', '<circle class="dot" cx="18" cy="5.5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle class="dot" cx="18" cy="18.5" r="2.5"/><path d="m8.2 13.2 7.6 4.1M15.8 6.7l-7.6 4.1"/>'],
  trash:    ['lift', '<path class="lid" d="M3.5 6.5h17M9 6.5V4.2h6v2.3"/><path d="M5.5 6.5 6.6 19a2 2 0 0 0 2 1.8h6.8a2 2 0 0 0 2-1.8l1.1-12.5"/><path d="M10 11v5.5M14 11v5.5"/>'],
  edit:     ['tilt', '<path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>'],
  check:    ['draw', '<path class="stroke" d="m5 12.5 4.5 4.5L19 7.5"/>'],
  x:        ['twist', '<path d="M17.5 6.5l-11 11M6.5 6.5l11 11"/>'],
  chevL:    ['nudgeL', '<path d="m14.5 18-6-6 6-6"/>'],
  chevR:    ['nudgeR', '<path d="m9.5 18 6-6-6-6"/>'],
  image:    ['pop', '<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><circle cx="9" cy="10" r="1.8"/><path d="m20.5 16-5-5-8.5 8.5"/>'],
  file:     ['pop', '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/>'],
  report:   ['drop', '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path class="ar" d="M12 11v6M9.5 14.5 12 17l2.5-2.5"/>'],
  sign:     ['tilt', '<path class="stroke" d="M3 16.5c2.6 0 3.6-6 5.6-6s1 5.2 3 5.2 2-3 4-3 2.2 2 5.4 2"/><path d="M3 20.5h18"/>'],
  globe:    ['spin', '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5a13 13 0 0 1 0 17M12 3.5a13 13 0 0 0 0 17"/>'],
  palette:  ['wiggle', '<path d="M12 3.5a8.5 8.5 0 1 0 0 17c1 0 1.8-.8 1.8-1.8 0-.5-.2-.9-.5-1.2-.3-.3-.5-.7-.5-1.2 0-1 .8-1.8 1.8-1.8h2.1a4.3 4.3 0 0 0 4.3-4.3c0-3.7-4-6.7-9-6.7z"/><circle cx="7.6" cy="11" r="1" fill="currentColor"/><circle cx="10.2" cy="7.3" r="1" fill="currentColor"/><circle cx="14.8" cy="7.3" r="1" fill="currentColor"/>'],
  backup:   ['bounce', '<ellipse cx="12" cy="5.5" rx="7.5" ry="2.8"/><path d="M4.5 5.5v6c0 1.5 3.4 2.8 7.5 2.8s7.5-1.3 7.5-2.8v-6M4.5 11.5v6c0 1.5 3.4 2.8 7.5 2.8s7.5-1.3 7.5-2.8v-6"/>'],
  shield:   ['pop', '<path d="M12 3 5 6v5.5c0 4.4 3 7.9 7 9.5 4-1.6 7-5.1 7-9.5V6z"/><path class="stroke" d="m9 12 2.2 2.2L15.5 10"/>'],
  bulb:     ['glow', '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.8 10.6c.6.6.8 1.3.8 2.4h6c0-1.1.2-1.8.8-2.4A6 6 0 0 0 12 3z"/>'],
  install:  ['drop', '<rect x="6.5" y="2.5" width="11" height="19" rx="2.5"/><path class="ar" d="M12 7v7M9.3 11.3 12 14l2.7-2.7"/>'],
  sun:      ['spin', '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6 6 6M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4"/>'],
  moon:     ['tilt', '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>'],
  auto:     ['spin', '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5v17a8.5 8.5 0 0 0 0-17z" fill="currentColor" stroke="none"/>'],
  zoomOut:  ['wiggle', '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4-4M8 11h6"/>'],
  link:     ['pop', '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>'],
  undo:     ['nudgeL', '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>'],
  eraser:   ['wiggle', '<path d="m7 21-4-4 10-10 7 7-6 7z"/><path d="M9.5 10.5 16.5 17.5M7 21h13"/>'],
  user:     ['bounce', '<circle cx="12" cy="8" r="3.8"/><path d="M4.5 20.5a7.5 7.5 0 0 1 15 0"/>'],
  info:     ['pop', '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5M12 7.8v.1"/>'],
  stamp:    ['pop', '<path d="M9 3.5h6l-1 7h-4z"/><path d="M5 14.5h14v3H5zM6.5 20.5h11"/>'],
  sparkCat: ['wiggle', '<path d="M5 20v-8.5L3.5 4.5l5 3.2a8 8 0 0 1 7 0l5-3.2-1.5 7V20"/><path d="M5 20h14"/><circle cx="9.5" cy="13" r="1" fill="currentColor"/><circle cx="14.5" cy="13" r="1" fill="currentColor"/><path d="M11 16.2h2l-1 1z"/>'],
  sound:    ['pulse', '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path class="dot" d="M15.5 9a4 4 0 0 1 0 6"/><path d="M18 6.5a7.5 7.5 0 0 1 0 11"/>'],
  paw:      ['bounce', '<ellipse cx="12" cy="15.5" rx="4.6" ry="3.8"/><circle cx="6.2" cy="10.5" r="1.9"/><circle cx="9.6" cy="6.8" r="1.9"/><circle cx="14.4" cy="6.8" r="1.9"/><circle cx="17.8" cy="10.5" r="1.9"/>'],
  // categories
  attendance:     ['bounce', '<circle cx="9.5" cy="8" r="3.6"/><path d="M3 20a6.5 6.5 0 0 1 13 0"/><path class="stroke" d="m15.5 11.2 2 2 4-4"/>'],
  lecture:        ['bounce', '<rect x="2.5" y="3.5" width="19" height="12.5" rx="1.8"/><path d="M8 21h8M12 16v5"/><path class="pg" d="M6.5 8h7M6.5 11h10"/>'],
  poster:         ['bounce', '<rect x="5" y="2.5" width="14" height="19" rx="1.8"/><path class="pg" d="M8.5 6.5h7M8.5 10h7M8.5 13.5h4"/><circle class="dot" cx="15" cy="17.5" r="1.2" fill="currentColor" stroke="none"/>'],
  clinical_note:  ['bounce', '<path d="M9 2.5h6v3.5H9z"/><path d="M15.5 4H18a2 2 0 0 1 2 2v13.5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2.5"/><path class="pg" d="M12 10.5v6M9 13.5h6"/>'],
  attended_event: ['bounce', '<path d="M3 8.5a2 2 0 0 0 2-2h14a2 2 0 0 0 2 2v2a2 2 0 0 0 0 3.5v2a2 2 0 0 0-2 2H5a2 2 0 0 0-2-2V14a2 2 0 0 0 0-3.5z"/><path d="M14 6.5v11" stroke-dasharray="1.6 2"/>'],
  other:          ['glow', '<path d="M12 3.5 13.7 8l4.5 1.7-4.5 1.7L12 16l-1.7-4.6L5.8 9.7 10.3 8z"/><path d="m18.5 15 .8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/>']
};

export function icon(name, cls = '', anim) {
  const p = P[name] || P.info;
  return `<svg class="ic ${cls}" data-a="${anim || p[0]}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p[1]}</svg>`;
}
export const ICON_NAMES = Object.keys(P);
