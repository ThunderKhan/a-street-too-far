import type { ReceiptData } from '../game/gameTypes';
import { fmtClock, fmtSeconds } from '../game/gameTypes';
import { ROADS } from '../game/worldData';

/** Renders the finished receipt (with its route comparison) to a PNG and downloads it. */
export async function downloadReceiptImage(r: ReceiptData): Promise<boolean> {
  try {
    if (document.fonts?.ready) await Promise.race([document.fonts.ready, new Promise((res) => setTimeout(res, 900))]);
    const W = 900; const H = 1360;
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const ctx = c.getContext('2d');
    if (!ctx) return false;
    ctx.fillStyle = '#f5ead4'; ctx.fillRect(0, 0, W, H);
    // paper grain + faint ruling
    ctx.strokeStyle = 'rgba(90,65,45,0.06)'; ctx.lineWidth = 1;
    for (let y = 24; y < H; y += 9) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    // torn paper edges
    ctx.fillStyle = '#26201b';
    for (let x = 0; x < W; x += 18) {
      ctx.beginPath(); ctx.arc(x + 9, 0, 9, 0, Math.PI); ctx.fill();
      ctx.beginPath(); ctx.arc(x + 9, H, 9, 0, Math.PI * 2, true); ctx.fill();
    }
    const T = (text: string, x: number, y: number, size: number, weight = 700, font = '"Baloo 2", sans-serif', color = '#2d1f17', align: CanvasTextAlign = 'left', maxW?: number) => {
      let s = size;
      ctx.font = `${weight} ${s}px ${font}`;
      if (maxW) while (ctx.measureText(text).width > maxW && s > size * 0.55) { s -= 1; ctx.font = `${weight} ${s}px ${font}`; }
      ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'alphabetic'; ctx.fillText(text, x, y);
    };
    const dash = (y: number) => { ctx.strokeStyle = '#7f6a55'; ctx.setLineDash([9, 7]); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(54, y); ctx.lineTo(W - 54, y); ctx.stroke(); ctx.setLineDash([]); };
    T('DAAK', 56, 92, 46, 800, '"Baloo 2", sans-serif', '#c85f2a');
    T('A STREET TOO FAR', W - 56, 88, 30, 800, '"Baloo 2", sans-serif', '#2d1f17', 'right');
    T('DELIVERY RECEIPT', 56, 138, 26, 700, '"Baloo 2", sans-serif', '#7d5a3e');
    T(`ORDER #${r.orderNo}`, W - 56, 138, 26, 800, '"Baloo 2", sans-serif', '#2d1f17', 'right');
    dash(162);
    T(r.title.toUpperCase(), 56, 206, 36, 800, '"Baloo 2", sans-serif', '#2d1f17', 'left', W - 112);
    T(`Customer: ${r.customerName}`, 56, 246, 24, 700, '"Baloo 2", sans-serif', '#513b2c');
    T(`Address: ${r.placeLabel}`, 56, 278, 21, 600, '"Baloo 2", sans-serif', '#513b2c', 'left', W - 112);
    const late = r.late ? ` · LATE by ${fmtSeconds(r.timeTaken - r.parSeconds)}` : '';
    T(`Time taken: ${fmtClock(r.timeTaken)}   ·   Expected by ${fmtClock(r.parSeconds)}${late}`, 56, 312, 21, 700, '"Baloo 2", sans-serif', r.late ? '#9d3d2c' : '#2f604f', 'left', W - 112);
    dash(334);
    // left: stats and quote, right: route map
    const lx = 56; const sx = 322; const sy = 372;
    T('ACTUAL DISTANCE', lx, sy + 18, 16, 700, '"Baloo 2", sans-serif', '#806750');
    T(`${Math.round(r.actualDistance)} m`, sx, sy + 18, 22, 800, '"Baloo 2", sans-serif', '#2d1f17', 'right', 220);
    T('DISTANCE TRAVELLED', lx, sy + 58, 16, 700, '"Baloo 2", sans-serif', '#806750');
    T(r.travelled >= 1000 ? `${(r.travelled / 1000).toFixed(2)} km` : `${Math.round(r.travelled)} m`, sx, sy + 58, 22, 800, '"Baloo 2", sans-serif', '#2d1f17', 'right', 220);
    T('WRONG TURNS', lx, sy + 98, 16, 700, '"Baloo 2", sans-serif', '#806750');
    T(`${r.wrongTurns}`, sx, sy + 98, 22, 800, '"Baloo 2", sans-serif', '#2d1f17', 'right');
    T('WRONG GATES TRIED', lx, sy + 138, 16, 700, '"Baloo 2", sans-serif', '#806750');
    T(`${r.wrongGates}`, sx, sy + 138, 22, 800, '"Baloo 2", sans-serif', '#2d1f17', 'right');
    T('PHONE CALLS', lx, sy + 178, 16, 700, '"Baloo 2", sans-serif', '#806750');
    T(`${r.calls}`, sx, sy + 178, 22, 800, '"Baloo 2", sans-serif', '#2d1f17', 'right');
    T('CUSTOMER RATING', lx, sy + 230, 16, 700, '"Baloo 2", sans-serif', '#806750');
    const stars = '★★★★★'.slice(0, r.stars) + '☆☆☆☆☆'.slice(0, 5 - r.stars);
    T(stars, sx, sy + 234, 28, 800, '"Baloo 2", sans-serif', '#cf7d26', 'right', 220);
    // route map
    const mx = 358; const my = 356; const mw = 486; const mh = 308;
    ctx.fillStyle = '#eddfc6'; ctx.fillRect(mx, my, mw, mh);
    ctx.strokeStyle = '#6c5642'; ctx.lineWidth = 2.5; ctx.strokeRect(mx, my, mw, mh);
    T('YOUR DETOUR MAP', mx + 14, my + 26, 19, 800, '"Baloo 2", sans-serif', '#d75d28');
    const bx = -104; const bz = -90; const bw = 204; const bh = 176;
    const scl = Math.min((mw - 26) / bw, (mh - 52) / bh) * 0.93;
    const ox = mx + 13 + ((mw - 26) - bw * scl) / 2; const oy = my + 36 + ((mh - 52) - bh * scl) / 2;
    const pt = (p: { x: number; z: number }) => `${ox + (p.x - bx) * scl},${oy + (p.z - bz) * scl}`;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const rd of ROADS) {
      ctx.strokeStyle = rd.kind === 'main' ? '#a38f76' : '#bfae97'; ctx.lineWidth = rd.kind === 'main' ? 5.5 : 3.5;
      ctx.beginPath(); rd.points.forEach((p, i) => { const q = pt(p); if (i === 0) ctx.moveTo(+q.split(',')[0], +q.split(',')[1]); else ctx.lineTo(+q.split(',')[0], +q.split(',')[1]); }); ctx.stroke();
    }
    if (r.shortestRoute.length > 1) {
      ctx.strokeStyle = '#2f5b73'; ctx.lineWidth = 3; ctx.setLineDash([7, 6]); ctx.beginPath();
      r.shortestRoute.forEach((p, i) => { const q = pt(p); if (i === 0) ctx.moveTo(+q.split(',')[0], +q.split(',')[1]); else ctx.lineTo(+q.split(',')[0], +q.split(',')[1]); }); ctx.stroke(); ctx.setLineDash([]);
    }
    if (r.actualRoute.length > 1) {
      ctx.strokeStyle = '#dd5e2a'; ctx.lineWidth = 3.6; ctx.beginPath();
      r.actualRoute.forEach((p, i) => { const q = pt(p); if (i === 0) ctx.moveTo(+q.split(',')[0], +q.split(',')[1]); else ctx.lineTo(+q.split(',')[0], +q.split(',')[1]); }); ctx.stroke();
    }
    const dest = r.shortestRoute[r.shortestRoute.length - 1] ?? r.actualRoute[r.actualRoute.length - 1];
    if (dest) { const q = pt(dest).split(','); ctx.fillStyle = '#e9a13e'; ctx.strokeStyle = '#35241b'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(+q[0], +q[1], 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
    T('Shortest road route: dashed  ·  Your route: solid', mx + 16, my + mh - 12, 16, 700, '"Baloo 2", sans-serif', '#514030');
    // quote
    ctx.fillStyle = '#f0e0c5'; ctx.fillRect(56, 704, W - 112, 86);
    ctx.strokeStyle = '#cbb28e'; ctx.lineWidth = 2; ctx.strokeRect(56, 704, W - 112, 86);
    ctx.font = '700 27px "Caveat", cursive'; ctx.fillStyle = '#5c3b28'; ctx.textAlign = 'left';
    const quote = `“${r.quote}”`;
    const words = quote.split(' '); let line = ''; let ly = 742; ctx.font = '700 28px "Caveat", cursive';
    for (const w of words) { const cand = line ? `${line} ${w}` : w; if (ctx.measureText(cand).width > W - 164 && line) { ctx.fillText(line, 78, ly); line = w; ly += 34; } else line = cand; }
    ctx.fillText(line, 78, ly);
    T('— ' + r.customerName, W - 78, 770, 20, 700, '"Baloo 2", sans-serif', '#806750', 'right');
    // money / xp
    dash(822);
    T(`DAAK wallet  +₹${r.payout}`, 56, 870, 30, 800, '"Baloo 2", sans-serif', '#2f5f4c');
    T(`XP +${r.xpGained}   ·   Level ${r.level} — ${r.levelTitle}`, W - 56, 870, 23, 700, '"Baloo 2", sans-serif', '#2d1f17', 'right');
    T(`Streak: ${r.streak} successful delivery${r.streak === 1 ? '' : 's'} in a row  ·  Shift total: ₹${r.coinsTotal} / ${r.xpTotal} XP`, 56, 904, 20, 600, '"Baloo 2", sans-serif', '#5d4836', 'left', W - 112);
    if (r.unlockedPaints.length || r.unlockedPerks.length) {
      const bits = [...r.unlockedPaints.map((p) => `Paint unlocked: ${p.name}`), ...r.unlockedPerks.map((p) => `${p.name}: ${p.description}`)];
      T('Unlocked: ' + bits.join('  ·  '), 56, 940, 19, 700, '"Baloo 2", sans-serif', '#9c4a28', 'left', W - 112);
    }
    if (r.rush) {
      T('RUSH HOUR — 5 minute shift', 56, 980, 24, 800, '"Baloo 2", sans-serif', '#2d1f17');
      r.rush.log.forEach((d, i) => T(`${i + 1}. #${d.orderNo} ${d.customer} — ${'★'.repeat(d.stars)} · ${fmtClock(d.seconds)}`, 64, 1014 + i * 28, 20, 600, '"Baloo 2", sans-serif', '#5b4534', 'left', W - 112));
    }
    dash(H - 126);
    T('The address is correct. Everything else is wrong.', 56, H - 88, 22, 700, '"Caveat", cursive', '#5f4734');
    T('A STREET TOO FAR  ·  SHANTI NAGAR', W - 56, H - 88, 18, 800, '"Baloo 2", sans-serif', '#b3512e', 'right');
    const blob = await new Promise<Blob | null>((resolve) => c.toBlob(resolve, 'image/png'));
    if (!blob) return false;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `bhaiya-kahan-ho-receipt-${r.orderNo === 'RUSH' ? 'rush-hour' : r.orderNo}.png`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    return true;
  } catch {
    return false;
  }
}
