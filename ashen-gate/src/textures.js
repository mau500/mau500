// Texturas procedurais: trencadís, panot hexagonal, pedra, tijolo e chão.
import * as THREE from 'three';

export function rng(seed = 1) {
  let s = (seed >>> 0) || 1;
  return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
}

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export function shade(hex, amt) {
  const [r, g, b] = hexToRgb(hex);
  const f = (v) => Math.max(0, Math.min(255, Math.round(v + amt * 255)));
  return `rgb(${f(r)},${f(g)},${f(b)})`;
}

function canvas(w, h = w) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

function toTexture(c, repeat = 1) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  t.repeat.set(repeat, repeat);
  return t;
}

export const PAL = {
  guell: ['#2f6fb5', '#e8c33a', '#d9492f', '#3f9a4a', '#f2f0e6', '#e07b2a', '#7cc0d8'],
  batllo: ['#3b7fb8', '#5fb3a8', '#8fc6d9', '#d98fb0', '#e9d27a', '#4c9b6b', '#2d5f93'],
  sagrada: ['#c8342b', '#e8b83a', '#f2efe6', '#3a6fb0', '#d95f2a', '#6fae45'],
  drac: ['#3c8c4a', '#e8c33a', '#2f6fb5', '#d9492f', '#f07a2a', '#7fc0d0'],
  pavilion: ['#8a5a3a', '#f0e6d2', '#c2703a', '#6b3f28', '#e9d9b8'],
  checker: ['#2f6fb5', '#f2f0e6', '#2f6fb5', '#f2f0e6', '#7cc0d8'],
  fountain: ['#2f6fb5', '#7cc0d8', '#f2f0e6', '#3f9a4a', '#e8c33a'],
  chimney: ['#f2efe6', '#d7cfbd', '#b8ae99', '#e9e2d0', '#7aa0b8'],
};

// Mosaico de cacos cerâmicos com rejunte claro, sem emendas ao repetir.
export function trencadis(palette, { size = 256, cell = 20, grout = '#ece5d4', seed = 7, repeat = 1 } = {}) {
  const c = canvas(size);
  const g = c.getContext('2d');
  g.fillStyle = grout;
  g.fillRect(0, 0, size, size);
  const r = rng(seed);
  const polys = [];
  for (let y = 0; y < size; y += cell) {
    for (let x = 0; x < size; x += cell) {
      const cx = x + cell * (0.5 + (r() - 0.5) * 0.35);
      const cy = y + cell * (0.5 + (r() - 0.5) * 0.35);
      const n = 4 + Math.floor(r() * 3);
      const pts = [];
      const a0 = r() * Math.PI * 2;
      for (let i = 0; i < n; i++) {
        const a = a0 + (i / n) * Math.PI * 2 + (r() - 0.5) * 0.7;
        const rad = cell * (0.46 + r() * 0.2);
        pts.push([cx + Math.cos(a) * rad, cy + Math.sin(a) * rad]);
      }
      const col = palette[Math.floor(r() * palette.length)];
      polys.push({ pts, fill: shade(col, (r() - 0.5) * 0.22), hi: r() > 0.7 });
    }
  }
  g.lineWidth = 1.6;
  g.strokeStyle = grout;
  for (const ox of [-size, 0, size]) {
    for (const oy of [-size, 0, size]) {
      for (const p of polys) {
        g.beginPath();
        p.pts.forEach(([px, py], i) => (i ? g.lineTo(px + ox, py + oy) : g.moveTo(px + ox, py + oy)));
        g.closePath();
        g.fillStyle = p.fill;
        g.fill();
        g.stroke();
        if (p.hi) {
          g.fillStyle = 'rgba(255,255,255,0.18)';
          g.beginPath();
          g.arc(p.pts[0][0] * 0.6 + p.pts[2][0] * 0.4 + ox, p.pts[0][1] * 0.6 + p.pts[2][1] * 0.4 + oy, cell * 0.12, 0, Math.PI * 2);
          g.fill();
        }
      }
    }
  }
  return toTexture(c, repeat);
}

// Faixa de mosaico para a interface (data URL).
export function mosaicStripDataURL() {
  const c = canvas(64, 8);
  const g = c.getContext('2d');
  const r = rng(11);
  g.fillStyle = '#ece5d4';
  g.fillRect(0, 0, 64, 8);
  const pal = [...PAL.guell, '#86b64e'];
  let x = 0;
  while (x < 64) {
    const w = 3 + r() * 5;
    g.fillStyle = pal[Math.floor(r() * pal.length)];
    g.beginPath();
    g.moveTo(x + 0.6, 0.6 + r());
    g.lineTo(x + w - 0.4, 0.6);
    g.lineTo(x + w - 0.6 - r(), 7.4);
    g.lineTo(x + 0.4, 7.4 - r());
    g.fill();
    x += w;
  }
  return c.toDataURL();
}

// Panot hexagonal do Passeig de Gràcia: estrela-do-mar, amonite e alga.
export function panot({ size = 256, seed = 3, repeat = 1 } = {}) {
  const c = canvas(size);
  const g = c.getContext('2d');
  g.fillStyle = '#8d9892';
  g.fillRect(0, 0, size, size);
  const r = rng(seed);
  const R = size / 4;
  const h = Math.sqrt(3) * R;
  const hex = (cx, cy) => {
    g.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i;
      const px = cx + Math.cos(a) * (R - 1.5);
      const py = cy + Math.sin(a) * (R - 1.5);
      i ? g.lineTo(px, py) : g.moveTo(px, py);
    }
    g.closePath();
  };
  for (let col = -1; col < 4; col++) {
    for (let row = -1; row < 4; row++) {
      const cx = col * R * 1.5;
      const cy = row * h + (col & 1 ? h / 2 : 0);
      hex(cx, cy);
      g.fillStyle = shade('#9aa8a0', (r() - 0.5) * 0.06);
      g.fill();
      g.strokeStyle = '#5f6b66';
      g.lineWidth = 2;
      g.stroke();
      const motif = ((col + 10) + (row + 10) * 2) % 3;
      g.strokeStyle = '#84928c';
      g.fillStyle = '#8c9a94';
      g.lineWidth = 3;
      if (motif === 0) {
        g.beginPath();
        for (let i = 0; i < 10; i++) {
          const a = (Math.PI / 5) * i - Math.PI / 2;
          const rad = i % 2 ? R * 0.18 : R * 0.5;
          const px = cx + Math.cos(a) * rad;
          const py = cy + Math.sin(a) * rad;
          i ? g.lineTo(px, py) : g.moveTo(px, py);
        }
        g.closePath();
        g.fill();
      } else if (motif === 1) {
        g.beginPath();
        for (let t = 0; t < 14; t += 0.2) {
          const rad = 1.5 + t * R * 0.035;
          const px = cx + Math.cos(t) * rad;
          const py = cy + Math.sin(t) * rad;
          t ? g.lineTo(px, py) : g.moveTo(px, py);
        }
        g.stroke();
      } else {
        g.beginPath();
        g.moveTo(cx - R * 0.45, cy + R * 0.3);
        g.bezierCurveTo(cx - R * 0.1, cy - R * 0.4, cx + R * 0.1, cy + R * 0.4, cx + R * 0.45, cy - R * 0.3);
        g.stroke();
      }
    }
  }
  return toTexture(c, repeat);
}

// Ruído neutro (tons de cinza) usado como detalhe no chão.
export function noise({ size = 256, seed = 5, base = 128, spread = 70, blobs = 900, repeat = 1 } = {}) {
  const c = canvas(size);
  const g = c.getContext('2d');
  g.fillStyle = `rgb(${base},${base},${base})`;
  g.fillRect(0, 0, size, size);
  const r = rng(seed);
  for (let i = 0; i < blobs; i++) {
    const v = Math.round(base + (r() - 0.5) * spread);
    g.fillStyle = `rgba(${v},${v},${v},${0.25 + r() * 0.35})`;
    const x = r() * size, y = r() * size, rad = 1 + r() * r() * 14;
    for (const ox of [-size, 0, size]) for (const oy of [-size, 0, size]) {
      g.beginPath();
      g.arc(x + ox, y + oy, rad, 0, Math.PI * 2);
      g.fill();
    }
  }
  return toTexture(c, repeat);
}

export function stone({ size = 256, seed = 9, color = '#d8cbb0', repeat = 1 } = {}) {
  const c = canvas(size);
  const g = c.getContext('2d');
  g.fillStyle = color;
  g.fillRect(0, 0, size, size);
  const r = rng(seed);
  for (let i = 0; i < 1400; i++) {
    g.fillStyle = shade(color, (r() - 0.5) * 0.16);
    g.globalAlpha = 0.35;
    g.fillRect(r() * size, r() * size, 1 + r() * 4, 1 + r() * 2);
  }
  g.globalAlpha = 0.25;
  g.strokeStyle = shade(color, -0.2);
  for (let y = 0; y < size; y += 32) {
    g.beginPath();
    g.moveTo(0, y + r() * 3);
    g.lineTo(size, y + r() * 3);
    g.stroke();
  }
  g.globalAlpha = 1;
  return toTexture(c, repeat);
}

export function brick({ size = 256, color = '#9c5a3c', repeat = 1 } = {}) {
  const c = canvas(size);
  const g = c.getContext('2d');
  g.fillStyle = '#d9cbb3';
  g.fillRect(0, 0, size, size);
  const r = rng(21);
  const bh = 16, bw = 42;
  for (let y = 0, row = 0; y < size; y += bh, row++) {
    for (let x = row % 2 ? -bw / 2 : 0; x < size; x += bw) {
      g.fillStyle = shade(color, (r() - 0.5) * 0.14);
      g.fillRect(x + 1.5, y + 1.5, bw - 3, bh - 3);
    }
  }
  return toTexture(c, repeat);
}

// Fachada do Eixample: janelas com persianas e varandas.
export function facade({ seed = 4, color = '#c9b89c' } = {}) {
  const c = canvas(128);
  const g = c.getContext('2d');
  g.fillStyle = color;
  g.fillRect(0, 0, 128, 128);
  const r = rng(seed);
  for (let y = 8; y < 128; y += 32) {
    for (let x = 10; x < 128; x += 32) {
      g.fillStyle = r() > 0.35 ? '#3a4a44' : '#6d7f55';
      g.fillRect(x, y, 12, 20);
      g.fillStyle = '#2a2622';
      g.fillRect(x - 3, y + 20, 18, 3);
    }
  }
  return toTexture(c);
}

// Glifo de mensagem no chão.
export function glyph() {
  const c = canvas(128);
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 4, 64, 64, 62);
  grad.addColorStop(0, 'rgba(255,200,120,0.55)');
  grad.addColorStop(1, 'rgba(255,160,60,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  g.strokeStyle = 'rgba(255,214,150,0.95)';
  g.lineWidth = 3;
  g.shadowColor = '#ffb050';
  g.shadowBlur = 8;
  const r = rng(17);
  for (let i = 0; i < 5; i++) {
    g.beginPath();
    const x = 30 + i * 16;
    g.moveTo(x, 44 + r() * 8);
    g.quadraticCurveTo(x + 10 * (r() - 0.5), 64, x + 6 * (r() - 0.5), 84 - r() * 8);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
