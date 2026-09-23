// Interface: barras, contadores, avisos, faixas e menus navegáveis.
import * as THREE from 'three';
import { mosaicStripDataURL } from './textures.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export class HUD {
  constructor(G) {
    this.G = G;
    document.documentElement.style.setProperty('--mosaic', `url(${mosaicStripDataURL()})`);
    this.el = {
      hud: $('hud'), hp: $('hpBar'), st: $('stBar'), eco: $('ecoPct'), ecoFill: $('ecoFill'),
      flask: $('flaskN'), seed: $('seedN'), shard: $('shardN'), seiva: $('seivaN'), gain: $('seivaGain'),
      prompt: $('prompt'), boss: $('boss'), bossName: $('bossName'), bossBar: $('bossBar'),
      lock: $('lockon'), ebars: $('enemyBars'), toasts: $('toasts'),
      banner: $('banner'), bTitle: $('bannerTitle'), bSub: $('bannerSub'), fade: $('fade'), panel: $('panel'),
    };
    this.hurtEl = document.createElement('div');
    Object.assign(this.hurtEl.style, { position: 'fixed', inset: '0', pointerEvents: 'none', boxShadow: 'inset 0 0 160px rgba(150,20,10,0.9)', opacity: '0', transition: 'opacity .5s' });
    document.body.appendChild(this.hurtEl);
    this.shownSeiva = 0;
    this.lastHp = 1;
    this.lagHp = 1;
    this.lagBoss = 1;
    this.menu = null;
    this.ebarPool = [];
    this.v = new THREE.Vector3();
    this.bannerTimer = null;
  }

  show(on) { this.el.hud.hidden = !on; }

  hurt() {
    this.hurtEl.style.transition = 'none';
    this.hurtEl.style.opacity = '0.8';
    requestAnimationFrame(() => { this.hurtEl.style.transition = 'opacity .6s'; this.hurtEl.style.opacity = '0'; });
  }

  toast(text) {
    const d = document.createElement('div');
    d.className = 'toast';
    d.textContent = text;
    this.el.toasts.appendChild(d);
    while (this.el.toasts.children.length > 4) this.el.toasts.firstChild.remove();
    setTimeout(() => d.classList.add('out'), 3200);
    setTimeout(() => d.remove(), 3800);
  }

  banner(title, sub = '', cls = '') {
    const b = this.el.banner;
    this.el.bTitle.textContent = title;
    this.el.bSub.textContent = sub;
    b.className = '';
    void b.offsetWidth;
    b.className = `show ${cls}`;
  }

  fade(on) { this.el.fade.style.opacity = on ? '1' : '0'; }

  seivaGain(n) {
    const g = this.el.gain;
    g.textContent = `+${n}`;
    g.style.opacity = '1';
    clearTimeout(this.gainT);
    this.gainT = setTimeout(() => (g.style.opacity = '0'), 1400);
  }

  showBoss(name) { this.el.boss.hidden = false; this.el.bossName.textContent = name; this.lagBoss = 1; }
  hideBoss() { this.el.boss.hidden = true; }

  setPrompt(text, key = 'E') {
    const p = this.el.prompt;
    if (!text) { if (!p.hidden) p.hidden = true; this.promptText = null; return; }
    if (this.promptText === text && !p.hidden) return;
    this.promptText = text;
    const k = this.G.input.lastDevice === 'pad' ? 'A' : this.G.input.touch ? 'USAR' : key;
    p.innerHTML = `<kbd>${k}</kbd>${esc(text)}`;
    p.hidden = false;
  }

  update(dt) {
    const G = this.G, P = G.player, S = G.state, st = G.stats();
    const e = this.el;
    const hpW = Math.min(Math.round(st.maxHp * 2.4), innerWidth * 0.55);
    e.hp.style.width = hpW + 'px';
    const hpF = P.hp / st.maxHp;
    if (hpF < this.lagHp) this.lagHp = Math.max(hpF, this.lagHp - dt * 0.35); else this.lagHp = hpF;
    e.hp.children[1].style.width = `calc(${(hpF * 100).toFixed(1)}% - 2px)`;
    e.hp.children[0].style.width = `calc(${(this.lagHp * 100).toFixed(1)}% - 2px)`;
    e.st.style.width = Math.min(Math.round(st.maxSt * 2.0), innerWidth * 0.45) + 'px';
    e.st.children[0].style.width = `calc(${Math.max(0, (P.stamina / st.maxSt) * 100).toFixed(1)}% - 2px)`;
    e.flask.textContent = P.flasks;
    e.seed.textContent = S.seeds;
    e.shard.textContent = S.shards;
    if (this.shownSeiva !== S.seiva) {
      const d = S.seiva - this.shownSeiva;
      this.shownSeiva += Math.abs(d) < 3 ? d : Math.round(d * Math.min(1, dt * 6));
      e.seiva.textContent = this.shownSeiva.toLocaleString('pt-BR');
    }
    const eco = Math.round(G.eco() * 100);
    if (this.shownEco !== eco) {
      this.shownEco = eco;
      e.eco.textContent = eco + '%';
      e.ecoFill.style.width = eco + '%';
    }

    const B = G.enemies.activeBoss;
    if (B && B.alive) {
      const f = B.hp / B.maxHp;
      if (f < this.lagBoss) this.lagBoss = Math.max(f, this.lagBoss - dt * 0.25); else this.lagBoss = f;
      e.bossBar.children[1].style.width = `calc(${(f * 100).toFixed(2)}% - 2px)`;
      e.bossBar.children[0].style.width = `calc(${(this.lagBoss * 100).toFixed(2)}% - 2px)`;
    }

    // retícula de mira
    const L = P.lock;
    if (L && L.alive) {
      const s = this.project(L.pos.x, (L.lockHeight ?? 1.4) * 0.75 + (L.m.root.position.y > 1 ? L.m.root.position.y - 1 : 0), L.pos.z);
      if (s) { e.lock.hidden = false; e.lock.style.left = s.x + 'px'; e.lock.style.top = s.y + 'px'; } else e.lock.hidden = true;
    } else e.lock.hidden = true;

    // barras de vida dos inimigos atingidos recentemente
    let used = 0;
    for (const en of G.enemies.all()) {
      if (en.boss || !en.alive || en.hidden || G.time - en.lastHit > 5) continue;
      const s = this.project(en.pos.x, en.lockHeight + 0.9, en.pos.z);
      if (!s) continue;
      let bar = this.ebarPool[used];
      if (!bar) { bar = document.createElement('div'); bar.className = 'eb'; bar.appendChild(document.createElement('i')); e.ebars.appendChild(bar); this.ebarPool.push(bar); }
      bar.hidden = false;
      bar.style.left = s.x + 'px'; bar.style.top = s.y + 'px';
      bar.firstChild.style.width = (en.hp / en.maxHp) * 100 + '%';
      used++;
    }
    for (let i = used; i < this.ebarPool.length; i++) this.ebarPool[i].hidden = true;
  }

  project(x, y, z) {
    const v = this.v.set(x, y, z).project(this.G.camera);
    if (v.z > 1 || v.z < -1) return null;
    return { x: (v.x * 0.5 + 0.5) * innerWidth, y: (-v.y * 0.5 + 0.5) * innerHeight };
  }

  // ---------------- painéis e menus ----------------
  // opts: {title, sub, body(html), items:[{label,right,disabled,action}], back:fn, wide}
  open(opts) {
    const p = this.el.panel;
    const items = opts.items || [];
    p.innerHTML = `
      ${opts.title ? `<h3>${esc(opts.title)}</h3>` : ''}
      ${opts.sub ? `<p class="sub">${esc(opts.sub)}</p>` : ''}
      <div class="mosaic-rule"></div>
      ${opts.body || ''}
      <div class="menu" role="menu">${items.map((it, i) => `<button id="mi-${i}" role="menuitem" ${it.disabled ? 'disabled' : ''}><span>${esc(it.label)}</span>${it.right != null ? `<span class="r">${esc(it.right)}</span>` : ''}</button>`).join('')}</div>
      ${opts.foot ? `<p class="foot">${opts.foot}</p>` : ''}`;
    p.hidden = false;
    this.menu = { ...opts, items, sel: Math.max(0, items.findIndex((it) => !it.disabled)) };
    items.forEach((it, i) => {
      const b = $(`mi-${i}`);
      b.addEventListener('click', () => this.activate(i));
      b.addEventListener('mouseenter', () => this.select(i));
    });
    this.select(this.menu.sel);
  }

  close() {
    this.el.panel.hidden = true;
    this.menu = null;
  }

  select(i) {
    if (!this.menu) return;
    const items = this.menu.items;
    if (!items.length) return;
    this.menu.sel = i;
    items.forEach((_, j) => $(`mi-${j}`)?.classList.toggle('sel', j === i));
  }

  move(dir) {
    if (!this.menu || !this.menu.items.length) return;
    const n = this.menu.items.length;
    let i = this.menu.sel;
    for (let k = 0; k < n; k++) {
      i = (i + dir + n) % n;
      if (!this.menu.items[i].disabled) break;
    }
    this.select(i);
    this.G.audio.ui();
  }

  activate(i = this.menu?.sel) {
    if (!this.menu) return;
    const it = this.menu.items[i];
    if (!it || it.disabled) return;
    this.G.audio.uiOk();
    it.action();
  }

  back() {
    if (!this.menu) return;
    if (this.menu.back) { this.G.audio.ui(); this.menu.back(); }
  }

  // Teclado dentro dos menus. Retorna true se consumiu a tecla.
  key(e) {
    if (!this.menu) return false;
    const c = e.code;
    if (c === 'ArrowUp' || c === 'KeyW') { this.move(-1); return true; }
    if (c === 'ArrowDown' || c === 'KeyS') { this.move(1); return true; }
    if (c === 'Enter' || c === 'KeyE' || c === 'Space') { e.preventDefault(); this.activate(); return true; }
    if (c === 'Escape' || c === 'Backspace' || c === 'KeyQ') { this.back(); return true; }
    return false;
  }
}

export { esc };
