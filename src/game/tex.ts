import * as THREE from 'three';

/** Canvas helpers — all game art is original and generated at runtime. */

export const FONT_DISPLAY = '"Baloo 2", "Arial Black", Impact, sans-serif';
export const FONT_HAND = '"Caveat", "Comic Sans MS", cursive';

export function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

export function canvasTexture(w: number, h: number, draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void): THREE.CanvasTexture {
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d')!;
  draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

export function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

export function fitFont(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, startPx: number, minPx: number, family: string, weight = 800) {
  let px = startPx;
  while (px > minPx) {
    ctx.font = `${weight} ${px}px ${family}`;
    if (ctx.measureText(text).width <= maxWidth) break;
    px -= 2;
  }
  ctx.font = `${weight} ${px}px ${family}`;
  return px;
}

export function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const paragraphs = text.split('\n');
  const out: string[] = [];
  for (const p of paragraphs) {
    const words = p.split(/\s+/).filter(Boolean);
    if (!words.length) {
      out.push('');
      continue;
    }
    let line = '';
    for (const w of words) {
      const candidate = line ? `${line} ${w}` : w;
      if (ctx.measureText(candidate).width > maxWidth && line) {
        out.push(line);
        line = w;
      } else {
        line = candidate;
      }
    }
    if (line) out.push(line);
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Painted signboards                                                  */
/* ------------------------------------------------------------------ */

export interface SignSpec {
  line1: string;
  line2?: string;
  top?: string;
  bottom?: string;
  bg: string;
  fg: string;
  accent: string;
  /** rough brush-dab seed */
  seed?: number;
}

export function signTexture(spec: SignSpec): THREE.CanvasTexture {
  return canvasTexture(640, 320, (ctx, w, h) => {
    ctx.fillStyle = spec.bg;
    ctx.fillRect(0, 0, w, h);
    // sun-bleached paint patches
    let s = (spec.seed ?? 1) * 9301 + 49297;
    const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
    for (let i = 0; i < 46; i++) {
      ctx.globalAlpha = 0.035 + rnd() * 0.05;
      ctx.fillStyle = rnd() > 0.5 ? '#ffffff' : '#2b1b12';
      const r = 8 + rnd() * 34;
      ctx.beginPath();
      ctx.ellipse(rnd() * w, rnd() * h, r, r * (0.4 + rnd()), rnd() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // hand-painted double border
    ctx.strokeStyle = spec.accent;
    ctx.lineWidth = 16;
    ctx.strokeRect(12, 12, w - 24, h - 24);
    ctx.strokeStyle = spec.fg;
    ctx.lineWidth = 3;
    ctx.strokeRect(29, 29, w - 58, h - 58);
    // corner nail heads
    for (const [x, y] of [[24, 24], [w - 24, 24], [24, h - 24], [w - 24, h - 24]]) {
      ctx.fillStyle = '#3a2a1e';
      ctx.beginPath();
      ctx.arc(x, y, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.45)';
      ctx.beginPath();
      ctx.arc(x - 1.5, y - 1.5, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    let cy = h * 0.5;
    if (spec.top) {
      ctx.fillStyle = spec.fg;
      ctx.globalAlpha = 0.85;
      fitFont(ctx, spec.top, w - 150, 26, 15, FONT_DISPLAY, 700);
      ctx.fillText(spec.top, w / 2, 72);
      ctx.globalAlpha = 1;
      cy += 24;
    } else {
      cy -= 22;
    }
    ctx.save();
    ctx.translate(w / 2, cy);
    ctx.rotate(-0.012);
    ctx.fillStyle = 'rgba(30,18,10,.38)';
    fitFont(ctx, spec.line1, w - 100, 92, 34, FONT_DISPLAY, 800);
    ctx.fillText(spec.line1, 4, 5);
    ctx.fillStyle = spec.fg;
    fitFont(ctx, spec.line1, w - 100, 92, 34, FONT_DISPLAY, 800);
    ctx.fillText(spec.line1, 0, 0);
    if (spec.line2) {
      ctx.fillStyle = spec.accent;
      fitFont(ctx, spec.line2, w - 130, 42, 20, FONT_DISPLAY, 700);
      ctx.fillText(spec.line2, 0, 56);
    }
    ctx.restore();
    if (spec.bottom) {
      ctx.fillStyle = spec.fg;
      ctx.globalAlpha = 0.8;
      fitFont(ctx, spec.bottom, w - 150, 23, 13, FONT_DISPLAY, 600);
      ctx.fillText(spec.bottom, w / 2, h - 58);
      ctx.globalAlpha = 1;
    }
    // dangling marigold dot or sign-painter flourish
    ctx.fillStyle = spec.accent;
    ctx.beginPath();
    ctx.arc(w - 70, h - 58, 7, 0, Math.PI * 2);
    ctx.fill();
  });
}

export function textPlate(text: string, bg: string, fg: string, opts: { w?: number; h?: number; border?: string; font?: string; weight?: number; size?: number; marks?: string } = {}): THREE.CanvasTexture {
  const w = opts.w ?? 256;
  const h = opts.h ?? 128;
  return canvasTexture(w, h, (ctx) => {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    if (opts.border) {
      ctx.strokeStyle = opts.border;
      ctx.lineWidth = Math.max(5, Math.round(h * 0.08));
      ctx.strokeRect(3, 3, w - 6, h - 6);
    }
    ctx.fillStyle = fg;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const lines = text.split('\n');
    const lineH = h / (lines.length + 0.45);
    lines.forEach((line, i) => {
      const font = opts.font ?? FONT_DISPLAY;
      const weight = opts.weight ?? 800;
      if (opts.size) ctx.font = `${weight} ${Math.round(h * opts.size)}px ${font}`;
      else fitFont(ctx, line, w * 0.88, Math.round(lineH * 0.9), Math.round(lineH * 0.35), font, weight);
      ctx.fillText(line, w / 2, h / 2 + (i - (lines.length - 1) / 2) * lineH);
    });
    if (opts.marks) {
      ctx.globalAlpha = 0.25;
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.arc(w * 0.86, h * 0.16, w * 0.025, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  });
}

/* ------------------------------------------------------------------ */
/* Soft sprites                                                        */
/* ------------------------------------------------------------------ */

export function glowTexture(inner = 'rgba(255,236,182,1)', outer = 'rgba(255,170,70,0)'): THREE.CanvasTexture {
  return canvasTexture(128, 128, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, inner);
    g.addColorStop(0.28, inner.replace(/[\d.]+\)$/, '0.6)'));
    g.addColorStop(1, outer);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
}

export function softDiscTexture(color = 'rgba(0,0,0,0.5)', mid = 'rgba(0,0,0,0.22)'): THREE.CanvasTexture {
  return canvasTexture(128, 128, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2);
    g.addColorStop(0, color);
    g.addColorStop(0.55, mid);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
}

export function dustTexture(): THREE.CanvasTexture {
  return canvasTexture(96, 96, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(236,214,176,0.9)');
    g.addColorStop(0.5, 'rgba(213,184,140,0.42)');
    g.addColorStop(1, 'rgba(200,170,130,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
}

export function steamTexture(): THREE.CanvasTexture {
  return canvasTexture(96, 160, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h * 0.7, 2, w / 2, h * 0.55, w * 0.6);
    g.addColorStop(0, 'rgba(255,248,236,0.85)');
    g.addColorStop(0.5, 'rgba(255,244,228,0.3)');
    g.addColorStop(1, 'rgba(255,244,228,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(w / 2, h / 2, w * 0.42, h * 0.46, 0, 0, Math.PI * 2);
    ctx.fill();
  });
}

export function stripesTexture(colors: string[], stripes = 6, vertical = true): THREE.CanvasTexture {
  return canvasTexture(64, 128, (ctx, w, h) => {
    const n = colors.length * stripes;
    for (let i = 0; i < n; i++) {
      ctx.fillStyle = colors[i % colors.length];
      if (vertical) ctx.fillRect((i / n) * w, 0, w / n + 1, h);
      else ctx.fillRect(0, (i / n) * h, w, h / n + 1);
    }
  });
}

const POSTERS = [
  { bg: '#e9c96a', a: '#b3392f', t1: 'DAAK', t2: 'Tick tick. Ghar tak.', fg: '#2b3a3a' },
  { bg: '#2f6f73', a: '#f0cc74', t1: 'SHARMA', t2: 'CHAI · ₹12', fg: '#f8ead0' },
  { bg: '#d98a63', a: '#22415c', t1: 'SHUBH', t2: 'YATRA', fg: '#fff3dd' },
  { bg: '#e6d5b5', a: '#b9473d', t1: 'CYCLE', t2: 'REPAIR · 25 saal', fg: '#2a2a2a' },
  { bg: '#9db893', a: '#f1d890', t1: 'SWACHH', t2: 'SHANTI NAGAR', fg: '#1d3b3d' },
  { bg: '#f0b04b', a: '#7b2f2f', t1: 'MOCHI', t2: 'SILAI CENTRE', fg: '#37241d' },
];

export function posterTexture(index: number): THREE.CanvasTexture {
  const p = POSTERS[index % POSTERS.length];
  return canvasTexture(256, 384, (ctx, w, h) => {
    ctx.fillStyle = p.bg;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = p.a;
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.38, w * 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = p.fg;
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, w - 16, h - 16);
    ctx.textAlign = 'center';
    ctx.fillStyle = p.fg;
    ctx.save();
    ctx.translate(w / 2, h * 0.38);
    ctx.rotate(-0.08);
    ctx.font = `800 68px ${FONT_DISPLAY}`;
    ctx.fillText(p.t1, 0, 8);
    ctx.restore();
    ctx.font = `700 27px ${FONT_DISPLAY}`;
    ctx.fillText(p.t2, w / 2, h * 0.8);
    ctx.font = `600 18px ${FONT_DISPLAY}`;
    ctx.fillStyle = p.a;
    ctx.fillText('SHANTI NAGAR', w / 2, h * 0.92);
  });
}

/* ------------------------------------------------------------------ */
/* In-world speech bubbles                                             */
/* ------------------------------------------------------------------ */

export interface BubbleTexture {
  texture: THREE.CanvasTexture;
  aspect: number;
}

export function bubbleTexture(text: string, speaker?: string, tone: 'cream' | 'yellow' | 'white' = 'cream'): BubbleTexture {
  const W = 640;
  const measure = makeCanvas(W, 64).getContext('2d')!;
  measure.font = `700 38px ${FONT_DISPLAY}`;
  const lines = wrapText(measure, text, W - 96);
  const lineH = 48;
  const padTop = speaker ? 64 : 32;
  const padBottom = 34;
  const tail = 28;
  const H = padTop + lines.length * lineH + padBottom + tail;
  const tex = canvasTexture(W, H, (ctx) => {
    ctx.clearRect(0, 0, W, H);
    const bg = tone === 'yellow' ? '#f5d680' : tone === 'white' ? '#fbf5e8' : '#fff3dc';
    // tail
    ctx.fillStyle = 'rgba(48,30,18,0.28)';
    rr(ctx, 8, 10, W - 16, H - tail - 6, 30);
    ctx.fill();
    ctx.fillStyle = bg;
    rr(ctx, 5, 3, W - 16, H - tail - 12, 30);
    ctx.fill();
    ctx.strokeStyle = '#4b2e1f';
    ctx.lineWidth = 5;
    rr(ctx, 5, 3, W - 16, H - tail - 12, 30);
    ctx.stroke();
    // tail triangle
    ctx.beginPath();
    ctx.moveTo(86, H - tail - 22);
    ctx.lineTo(132, H - tail - 22);
    ctx.lineTo(96, H - 10);
    ctx.closePath();
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.strokeStyle = '#4b2e1f';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(86, H - tail - 20);
    ctx.lineTo(96, H - 10);
    ctx.lineTo(132, H - tail - 20);
    ctx.stroke();
    ctx.fillStyle = bg;
    ctx.fillRect(88, H - tail - 25, 42, 10);
    // speaker tag
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    if (speaker) {
      ctx.font = `800 22px ${FONT_DISPLAY}`;
      ctx.fillStyle = '#b9542a';
      ctx.fillText(speaker.toUpperCase(), 40, 38);
    }
    ctx.fillStyle = '#2e2118';
    ctx.font = `700 38px ${FONT_DISPLAY}`;
    lines.forEach((line, i) => ctx.fillText(line, 40, padTop + i * lineH + lineH * 0.45));
  });
  return { texture: tex, aspect: W / H };
}

/** Draws the small drawn-map symbols in the SVG minimap (no external images). */
export const MAP_ICON_GLYPH: Record<string, string> = {
  hub: 'D', shop: 'S', house: 'G', apartment: 'A', market: 'M', temple: 'T', site: 'X', tower: 'W', school: 'S', venue: 'R',
};
