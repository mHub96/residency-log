// Residency Log — formal PDF report (always in English for official use; Arabic text inside entries
// is printed with an embedded Unicode font). Uses jsPDF + AutoTable from cdnjs, cached by the service worker.
import { STR } from './i18n.js';
const E = STR.en;
const MON = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const parseD = s => { const [y,m,d] = s.split('-').map(Number); return new Date(y, m-1, d); };
const fmtD = s => { const d = parseD(s); return `${pad(d.getDate())} ${MON[d.getMonth()]} ${d.getFullYear()}`; };
const kindLabel = k => E['k_' + k];
const kindShort = k => E['k_' + k + '_s'] || E['k_' + k];
const blobToDataURL = b => new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(b); });

function loadScript(src) {
  return new Promise((res, rej) => {
    if (document.querySelector(`script[src="${src}"]`)) return res();
    const s = document.createElement('script'); s.src = src; s.onload = res;
    s.onerror = () => rej(new Error('engine')); document.head.append(s);
  });
}
async function libs() {
  await loadScript('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js');
  await loadScript('https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js');
  return window.jspdf.jsPDF;
}
async function b64(url) {
  const buf = new Uint8Array(await (await fetch(url)).arrayBuffer()); let s = '';
  for (let i = 0; i < buf.length; i += 32768) s += String.fromCharCode.apply(null, buf.subarray(i, i + 32768));
  return btoa(s);
}
const imgSize = dataURL => new Promise(r => { const i = new Image(); i.onload = () => r([i.naturalWidth || 1, i.naturalHeight || 1]); i.onerror = () => r([3, 1]); i.src = dataURL; });

// o: {items, from, to, label, supervisor, annex, declaration, reflections, sigResident, sigSupervisor}
// ctx: {profile, fileMeta(Map), slotLabel(kind, fileId) -> English label}
export async function buildPDF(o, ctx) {
  const jsPDF = await libs();
  ctx.progress?.('build', .05);
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const W = 210, H = 297, M = 18, p = ctx.profile || {}, fm = ctx.fileMeta;
  const INK = [20,24,28], DEEP = [29,43,79], MUTE = [100,106,112], RULE = [196,198,200], TINT = [240,241,244], OK = [36,104,74], BRASS = [168,132,63];

  // Unicode font only when needed (standard PDF fonts are Latin-1 only)
  const allText = JSON.stringify([p, o.supervisor, o.items.map(a => [a.title, a.description, a.reflection, a.signoff?.name, a.files.map(id => fm.get(id)?.name)])]);
  let SANS = 'helvetica', SERIF = 'times';
  if (/[^\u0000-ÿ–—‘-”•…]/.test(allText)) {
    try {
      doc.addFileToVFS('DejaVuSans.ttf', await b64('fonts/DejaVuSans.ttf')); doc.addFont('DejaVuSans.ttf', 'uni', 'normal');
      doc.addFileToVFS('DejaVuSans-Bold.ttf', await b64('fonts/DejaVuSans-Bold.ttf')); doc.addFont('DejaVuSans-Bold.ttf', 'uni', 'bold');
      doc.addFont('DejaVuSans.ttf', 'uni', 'italic');
      SANS = SERIF = 'uni';
    } catch (e) { console.warn('Unicode font unavailable', e); }
  }

  const issued = new Date();
  const hash = o.items.map(i => i.id).join('').split('').reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7);
  const ref = `RL-${ymd(issued).replace(/-/g, '')}-${String(Math.abs(hash) % 10000).padStart(4, '0')}`;
  const period = `${fmtD(o.from)} – ${fmtD(o.to)}`;
  const name = p.full_name || 'Resident';
  const verifiedN = o.items.filter(a => a.signoff?.img).length;

  // ---- Letterhead
  doc.setFillColor(...DEEP); doc.rect(0, 0, W, 5, 'F');
  doc.setFillColor(...BRASS); doc.rect(0, 5, W, .8, 'F');
  doc.setFont(SANS, 'bold'); doc.setFontSize(8.5); doc.setTextColor(...DEEP);
  doc.text('CLINICAL PHARMACY RESIDENCY PROGRAMME', M, 16, { charSpace: .6 });
  doc.setFont(SANS, 'normal'); doc.setTextColor(...MUTE);
  doc.text([p.training_center && `${p.training_center} Training Centre`, p.hospital].filter(Boolean).join('  ·  ') || ' ', M, 21);
  doc.setFontSize(8); doc.text(`Ref. ${ref}`, W - M, 16, { align: 'right' }); doc.text(`Issued ${fmtD(ymd(issued))}`, W - M, 21, { align: 'right' });
  doc.setDrawColor(...RULE); doc.setLineWidth(.3); doc.line(M, 25, W - M, 25);
  doc.setFont(SERIF, 'bold'); doc.setFontSize(21); doc.setTextColor(...INK);
  doc.text('Residency Activity Report', M, 38);
  doc.setFont(SERIF, 'italic'); doc.setFontSize(11.5); doc.setTextColor(...MUTE);
  doc.text(`Register of supervised professional activities${o.label ? ` — ${o.label}` : ''}`, M, 45);

  // ---- Particulars
  const parts = [['Resident', name], ['Training centre', p.training_center || '—'], ['Hospital', p.hospital || '—'], ['Ward / speciality', p.current_ward || '—'],
    ['Residency year', p.residency_year || '—'], ['Reporting period', period], ['Entries recorded', String(o.items.length)], ['Verified entries', `${verifiedN} of ${o.items.length}`]];
  const half = Math.ceil(parts.length / 2);
  doc.autoTable({ startY: 52, margin: { left: M, right: M }, theme: 'plain',
    body: Array.from({ length: half }, (_, i) => [parts[i][0], parts[i][1], parts[i + half]?.[0] || '', parts[i + half]?.[1] || '']),
    styles: { font: SANS, fontSize: 9, cellPadding: { top: 2.2, bottom: 2.2, left: 3, right: 3 }, textColor: INK, lineColor: RULE, lineWidth: { bottom: .2 } },
    columnStyles: { 0: { textColor: MUTE, cellWidth: 32 }, 1: { fontStyle: 'bold', cellWidth: 55 }, 2: { textColor: MUTE, cellWidth: 34 }, 3: { fontStyle: 'bold' } } });

  let y = doc.lastAutoTable.finalY + 11;
  const section = (num, title, yy) => { doc.setFont(SERIF, 'bold'); doc.setFontSize(13); doc.setTextColor(...INK); doc.text(`${num}.  ${title}`, M, yy); doc.setDrawColor(...BRASS); doc.setLineWidth(.6); doc.line(M, yy + 2, M + 14, yy + 2); return yy + 7; };

  // ---- 1. Summary
  y = section(1, 'Summary of activities', y);
  const kinds = Object.keys(ctx.kinds);
  const sum = kinds.map(k => { const it = o.items.filter(a => a.kind === k); return [kindLabel(k), String(it.length), String(it.reduce((n, a) => n + a.files.length, 0)), String(it.filter(a => a.signoff?.img).length), ctx.targets?.[k] ? String(ctx.targets[k]) : '—']; }).filter(r => r[1] !== '0');
  doc.autoTable({ startY: y, margin: { left: M, right: M }, head: [['Category', 'Entries', 'Evidence', 'Verified', 'Year target']], body: sum,
    foot: [['Total', String(o.items.length), String(o.items.reduce((n, a) => n + a.files.length, 0)), String(verifiedN), '']],
    theme: 'grid', styles: { font: SANS, fontSize: 9, cellPadding: 2.1, textColor: INK, lineColor: RULE, lineWidth: .2 },
    headStyles: { fillColor: DEEP, textColor: 255, fontStyle: 'bold' }, footStyles: { fillColor: TINT, textColor: INK, fontStyle: 'bold' },
    columnStyles: { 1: { halign: 'right', cellWidth: 22 }, 2: { halign: 'right', cellWidth: 24 }, 3: { halign: 'right', cellWidth: 22 }, 4: { halign: 'right', cellWidth: 26 } },
    didParseCell: d => { if (d.section !== 'body' && d.column.index > 0) d.cell.styles.halign = 'right'; } });

  // ---- 2. Register
  y = doc.lastAutoTable.finalY + 11;
  if (y > H - 60) { doc.addPage(); y = 30; }
  y = section(2, 'Chronological register', y);
  let ev = 0; const evRef = new Map();
  if (o.annex) for (const a of o.items) for (const id of a.files) { const r = fm.get(id); if (r?.thumb) evRef.set(id, `E${++ev}`); }
  const sigDims = new Map();
  for (const a of o.items) if (a.signoff?.img) sigDims.set(a.id, await imgSize(a.signoff.img));
  const LH = 8.5 * 0.3528 * 1.15;
  const textFor = a => { // measured with the cell font so the row is always tall enough
    const parts = [a.title, a.description]; if (o.reflections && a.reflection) parts.push(/[\u0600-\u06FF]/.test(a.reflection) ? 'Reflection:\n' + a.reflection : 'Reflection: ' + a.reflection);
    return parts.filter(Boolean).join('\n') || '—';
  };
  doc.autoTable({ startY: y, margin: { left: M, right: M, top: 30, bottom: 22 },
    head: [['#', 'Date', 'Category', 'Title, details' + (o.reflections ? ' & reflection' : ''), 'Evidence', 'Verified']],
    body: o.items.map((a, i) => {
      const files = a.files.map(id => fm.get(id)).filter(Boolean);
      const evid = files.map(r => `${evRef.get(r.id) ? evRef.get(r.id) + ' ' : ''}${r.name}`).join('\n') || '—';
      const ver = a.signoff?.img ? `\n\n\n\n\n${a.signoff.name}\n${fmtD(a.signoff.at.slice(0, 10))}` : '—';
      return [String(i + 1), fmtD(a.date), kindLabel(a.kind), textFor(a), evid, ver];
    }),
    theme: 'grid', rowPageBreak: 'avoid',
    styles: { font: SANS, fontSize: 8.5, cellPadding: 2.4, textColor: INK, lineColor: RULE, lineWidth: .2, valign: 'top', overflow: 'linebreak' },
    headStyles: { fillColor: DEEP, textColor: 255, fontStyle: 'bold' }, alternateRowStyles: { fillColor: [249,249,250] },
    columnStyles: { 0: { cellWidth: 9, halign: 'center' }, 1: { cellWidth: 21 }, 2: { cellWidth: 24 }, 3: { cellWidth: 'auto' }, 4: { cellWidth: 33, fontSize: 7.5, textColor: [70,76,82] }, 5: { cellWidth: 27, fontSize: 7.2, textColor: [70,76,82] } },
    didParseCell: d => { if (d.section === 'body' && d.column.index === 3) d.cell.styles.fontStyle = 'bold'; },
    willDrawCell: d => { if (d.section === 'body' && (d.column.index === 3 || (d.column.index === 5 && o.items[d.row.index].signoff?.img))) d.cell.text = []; },
    didDrawCell: d => {
      if (d.section !== 'body') return;
      const a = o.items[d.row.index], w = d.cell.width - d.cell.padding('horizontal');
      const tx = d.cell.x + d.cell.padding('left');
      if (d.column.index === 3) {
        let ty = d.cell.y + d.cell.padding('top') + LH * .8;
        doc.setFontSize(8.5); doc.setTextColor(...INK);
        if (a.title) { doc.setFont(SANS, 'bold'); const l = doc.splitTextToSize(a.title, w); if (/[\u0600-\u06FF]/.test(a.title)) doc.text(l, tx + w, ty, { align: 'right' }); else doc.text(l, tx, ty); ty += l.length * LH; }
        const AR = /[\u0600-\u06FF]/;
        const para = (str, color, style) => { doc.setFont(SANS, style); doc.setTextColor(...color); const l = doc.splitTextToSize(str, w); if (AR.test(str)) doc.text(l, tx + w, ty, { align: 'right' }); else doc.text(l, tx, ty); ty += l.length * LH; };
        if (a.description) para(a.description, [60,66,72], 'normal');
        if (o.reflections && a.reflection) { ty += 1; if (AR.test(a.reflection)) { para('Reflection:', BRASS, 'italic'); para(a.reflection, BRASS, 'italic'); } else para('Reflection: ' + a.reflection, BRASS, 'italic'); }
        if (!a.title && !a.description && !(o.reflections && a.reflection)) { doc.setTextColor(...MUTE); doc.text('—', tx, ty); }
      }
      if (d.column.index === 5 && a.signoff?.img) {
        const [iw, ih] = sigDims.get(a.id) || [3, 1], bw = w, bh = 9, s = Math.min(bw / iw, bh / ih);
        try { doc.addImage(a.signoff.img, 'PNG', tx, d.cell.y + d.cell.padding('top'), iw * s, ih * s, undefined, 'FAST'); } catch {}
        let ty = d.cell.y + d.cell.padding('top') + bh + 3;
        doc.setFont(SANS, 'bold'); doc.setFontSize(7.2); doc.setTextColor(...OK); doc.text('VERIFIED', tx, ty);
        doc.setFont(SANS, 'normal'); doc.setTextColor(70,76,82);
        const l = doc.splitTextToSize(a.signoff.name || '', w); doc.text(l, tx, ty + 3.2);
        doc.text(fmtD(a.signoff.at.slice(0, 10)), tx, ty + 3.2 + l.length * 3);
      }
    } });
  y = doc.lastAutoTable.finalY + 11;

  // ---- 3. Declaration
  if (o.declaration) {
    if (y > H - 96) { doc.addPage(); y = 30; }
    y = section(3, 'Declaration and endorsement', y);
    doc.setFont(SERIF, 'normal'); doc.setFontSize(10.5); doc.setTextColor(...INK);
    const decl = doc.splitTextToSize(`I, ${name}, declare that the ${o.items.length} activit${o.items.length === 1 ? 'y' : 'ies'} recorded in this report for the period ${period} were undertaken by me as part of my clinical pharmacy residency training, and that the supporting evidence referenced is authentic.`, W - 2 * M);
    doc.text(decl, M, y + 1); y += decl.length * 5 + 8;
    const colW = (W - 2 * M - 10) / 2;
    const block = async (x, who, nm, sig) => {
      doc.setFont(SANS, 'bold'); doc.setFontSize(8); doc.setTextColor(...DEEP); doc.text(who.toUpperCase(), x, y, { charSpace: .4 });
      doc.setFont(SANS, 'normal'); doc.setFontSize(9); doc.setTextColor(...MUTE);
      [['Name', nm], ['Signature', ''], ['Date', sig ? fmtD(ymd(new Date())) : '']].forEach((r, i) => {
        const yy = y + 9 + i * 11; doc.setTextColor(...MUTE); doc.text(r[0], x, yy);
        doc.setDrawColor(...RULE); doc.setLineWidth(.3); doc.line(x + 20, yy + .8, x + colW, yy + .8);
        if (r[1]) { doc.setTextColor(...INK); doc.text(r[1], x + 21, yy - .4); }
      });
      if (sig) { const [iw, ih] = await imgSize(sig), s = Math.min((colW - 22) / iw, 12 / ih); try { doc.addImage(sig, 'PNG', x + 22, y + 9 + 11 - 12 * .92, iw * s, ih * s, undefined, 'FAST'); } catch {} }
    };
    await block(M, 'Resident', name, o.sigResident); await block(M + colW + 10, 'Supervisor / preceptor', o.supervisor, o.sigSupervisor);
    y += 44;
    doc.setDrawColor(...RULE); doc.setLineDashPattern([1.2, 1.2], 0); doc.rect(W - M - 46, y - 4, 46, 26); doc.setLineDashPattern([], 0);
    doc.setFontSize(7.5); doc.setTextColor(...MUTE); doc.text('Official stamp', W - M - 23, y + 10, { align: 'center' });
    doc.text('Programme director (optional)', M, y + 4); doc.line(M + 44, y + 4.8, M + 110, y + 4.8);
  }

  // ---- Annex A: evidence previews
  if (o.annex && ev) {
    doc.addPage(); y = 30;
    y = section('Annex A', 'Evidence previews', y);
    doc.setFont(SANS, 'italic'); doc.setFontSize(8); doc.setTextColor(...MUTE);
    doc.text('Reduced previews of evidence held by the resident. Originals are available on request.', M, y); y += 6;
    const cols = 3, gap = 6, cw = (W - 2 * M - gap * (cols - 1)) / cols, ch = cw * .78, capH = 11;
    let c = 0;
    const nAnn = o.items.reduce((k, a) => k + a.files.length, 0); let kAnn = 0;
    for (const a of o.items) for (const id of a.files) {
      ctx.progress?.('build', .3 + .65 * (kAnn++ / Math.max(1, nAnn)), kAnn, nAnn); await new Promise(r => setTimeout(r, 0));
      const r = fm.get(id); if (!r?.thumb) continue;
      if (y + ch + capH > H - 24) { doc.addPage(); y = 30; c = 0; }
      const x = M + c * (cw + gap);
      doc.setFillColor(...TINT); doc.rect(x, y, cw, ch, 'F');
      try { const data = await blobToDataURL(r.thumb), iw = r.w || 4, ih = r.h || 3, s = Math.min(cw / iw, ch / ih);
        doc.addImage(data, 'JPEG', x + (cw - iw * s) / 2, y + (ch - ih * s) / 2, iw * s, ih * s, undefined, 'MEDIUM'); } catch {}
      doc.setDrawColor(...RULE); doc.setLineWidth(.2); doc.rect(x, y, cw, ch);
      doc.setFont(SANS, 'bold'); doc.setFontSize(7.5); doc.setTextColor(...INK);
      doc.text(`${evRef.get(id)}  ·  ${fmtD(a.date)}`, x, y + ch + 4);
      doc.setFont(SANS, 'normal'); doc.setTextColor(...MUTE);
      doc.text(doc.splitTextToSize(`${kindShort(a.kind)} — ${ctx.slotLabel(a, id)}`, cw)[0], x, y + ch + 8);
      c++; if (c === cols) { c = 0; y += ch + capH + 4; }
    }
  }

  // ---- Running header + footer
  const n = doc.getNumberOfPages();
  for (let i = 1; i <= n; i++) {
    doc.setPage(i);
    if (i > 1) {
      doc.setFillColor(...DEEP); doc.rect(0, 0, W, 3, 'F');
      doc.setFont(SANS, 'normal'); doc.setFontSize(7.5); doc.setTextColor(...MUTE);
      doc.text(`Residency Activity Report  ·  ${name}`, M, 13); doc.text(period, W - M, 13, { align: 'right' });
      doc.setDrawColor(...RULE); doc.setLineWidth(.2); doc.line(M, 16, W - M, 16);
    }
    doc.setDrawColor(...RULE); doc.setLineWidth(.2); doc.line(M, H - 14, W - M, H - 14);
    doc.setFont(SANS, 'normal'); doc.setFontSize(7.5); doc.setTextColor(...MUTE);
    doc.text(`Ref. ${ref}`, M, H - 9); doc.text('Generated from the resident’s on-device log', W / 2, H - 9, { align: 'center' }); doc.text(`Page ${i} of ${n}`, W - M, H - 9, { align: 'right' });
  }
  doc.setProperties({ title: `Residency Activity Report — ${name}`, subject: `Activities ${o.from} to ${o.to}`, author: name, creator: 'Residency Log' });
  return doc.output('blob');
}
