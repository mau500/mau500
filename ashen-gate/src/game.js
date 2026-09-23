// Regras do jogo: progresso, fontes, morte e seiva perdida, chefes, salvamento.
import { FOUNTAINS, SPAWN, ARENAS, ALTARS } from './layout.js';
import { COL } from './fx.js';
import { esc } from './hud.js';

const SAVE_KEY = 'ashen-gate-save-v1';

export function newState() {
  return {
    v: 1, level: 1, vig: 10, fol: 10, forca: 10, seiva: 0, flasksMax: 3,
    seeds: 0, shards: 0, lit: [], last: null, trees: [], taken: [], restored: [], bosses: [],
    lost: null, gate: false, portal: false, time: 0, deaths: 0, kills: 0, ended: false,
  };
}

export function loadState() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw);
    return s && s.v === 1 ? { ...newState(), ...s } : null;
  } catch { return null; }
}

export function statsOf(S) {
  return {
    maxHp: 100 + (S.vig - 10) * 14,
    maxSt: 100 + (S.fol - 10) * 9 + (S.restored.includes('pedrera') ? 25 : 0),
    dmg: 24 * (1 + (S.forca - 10) * 0.09) * (S.restored.includes('guell') ? 1.1 : 1),
  };
}

export function ecoOf(S) {
  if (S.restored.includes('sagrada')) return 1;
  const w = { batllo: 9, pedrera: 9, guell: 12 };
  let e = S.lit.length * 7 + S.trees.length * 2.6;
  for (const r of S.restored) e += w[r] || 0;
  return Math.min(0.95, e / 100);
}

export const levelCost = (lv) => Math.round(110 * Math.pow(1.13, lv - 1));

export class Game {
  constructor(G) {
    this.G = G;
  }

  get S() { return this.G.state; }

  save() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.S)); } catch { /* armazenamento indisponível */ }
  }

  // Reaplica o estado salvo ao mundo.
  applyState() {
    const { world } = this.G, S = this.S;
    for (const id of S.lit) world.setFountainLit(id, true);
    for (const i of S.trees) world.plantTree(i, true);
    for (const p of world.pickups) if (S.taken.includes(p.id)) { p.taken = true; p.group.visible = false; }
    for (const id of S.restored) world.restoreWork(id, true);
    for (const id of S.bosses) world.removeFog(id);
    if (S.gate) world.openDragonGate(true);
    if (S.portal) world.openPortal(true);
    world.setLost(S.lost);
    world.ecoVis = ecoOf(S);
  }

  respawnPoint() {
    const f = FOUNTAINS.find((x) => x.id === this.S.last);
    if (!f) return { x: SPAWN.x, z: SPAWN.z, facing: SPAWN.facing };
    return { x: f.x, z: f.z + 3.4, facing: Math.PI };
  }

  // ---------------- interação ----------------
  interact() {
    const G = this.G;
    const near = G.world.nearestInteract(G.player.pos, G.player.facing);
    if (near) near.it.act();
  }

  kneel() { this.G.player.setState('kneel'); }

  openDragonGate() {
    const G = this.G;
    if (this.S.gate) return;
    this.S.gate = true;
    G.world.openDragonGate();
    G.audio.gate();
    G.cam.shake(0.3);
    G.hud.toast('O Portão do Dragão range e se abre');
    this.save();
  }

  lightFountain(id) {
    const G = this.G, S = this.S;
    if (S.lit.includes(id)) return;
    S.lit.push(id);
    S.last = id;
    G.world.setFountainLit(id);
    G.audio.fountain();
    this.kneel();
    G.hud.banner('FONTE PURIFICADA', FOUNTAINS.find((f) => f.id === id).name, 'eco');
    this.refill();
    this.save();
  }

  refill() {
    const P = this.G.player, st = this.G.stats();
    P.hp = st.maxHp;
    P.stamina = st.maxSt;
    P.flasks = this.S.flasksMax;
  }

  rest(id) {
    const G = this.G;
    this.S.last = id;
    this.refill();
    G.enemies.resetAll();
    G.hud.hideBoss();
    G.player.setState('rest');
    G.player.lock = null;
    G.audio.fountain();
    this.save();
    this.fountainMenu(id);
  }

  fountainMenu(id) {
    const G = this.G, S = this.S;
    const f = FOUNTAINS.find((x) => x.id === id);
    const cost = levelCost(S.level);
    G.openMenu({
      title: f.name,
      sub: 'A água limpa corre de novo. As criaturas da fuligem voltaram a se erguer.',
      items: [
        { label: 'Fortalecer Gaudí', right: `${cost} seiva`, action: () => this.levelMenu(id) },
        { label: 'Viajar para outra fonte', right: `${S.lit.length} acesas`, disabled: S.lit.length < 2, action: () => this.travelMenu(id) },
        { label: 'Levantar-se', action: () => this.leaveFountain() },
      ],
      back: () => this.leaveFountain(),
    });
  }

  leaveFountain() {
    this.G.closeMenu();
    this.G.player.setState('free');
  }

  levelMenu(id) {
    const G = this.G, S = this.S;
    const cost = levelCost(S.level);
    const st = G.stats();
    const can = S.seiva >= cost;
    const up = (key, label) => ({
      label, right: `${S[key]} → ${S[key] + 1}`, disabled: !can,
      action: () => {
        S.seiva -= cost; S[key]++; S.level++;
        G.audio.levelUp();
        this.refill();
        this.save();
        this.levelMenu(id);
      },
    });
    G.openMenu({
      title: 'Fortalecer Gaudí',
      sub: `Nível ${S.level}. Próximo nível: ${cost} seiva (você tem ${S.seiva}).`,
      body: `<dl class="stats">
        <dt>Vida</dt><dd>${st.maxHp}</dd>
        <dt>Fôlego</dt><dd>${st.maxSt}</dd>
        <dt>Força do bastão</dt><dd>${Math.round(st.dmg)}</dd>
        <dt>Frascos de orvalho</dt><dd>${S.flasksMax}</dd>
      </dl>`,
      items: [
        up('vig', 'Vigor — mais vida'),
        up('fol', 'Fôlego — mais estamina'),
        up('forca', 'Força — golpes mais fortes'),
        { label: 'Voltar', action: () => this.fountainMenu(id) },
      ],
      back: () => this.fountainMenu(id),
    });
  }

  travelMenu(id) {
    const G = this.G;
    const items = FOUNTAINS.filter((f) => this.S.lit.includes(f.id)).map((f) => ({
      label: f.name, right: f.id === id ? 'aqui' : '', disabled: f.id === id,
      action: () => {
        G.closeMenu();
        G.hud.fade(true);
        setTimeout(() => {
          this.S.last = f.id;
          const p = this.respawnPoint();
          G.player.spawn(p.x, p.z, p.facing);
          G.cam.snap(G.player);
          G.enemies.resetAll();
          this.save();
          G.hud.fade(false);
        }, 800);
      },
    }));
    items.push({ label: 'Voltar', action: () => this.fountainMenu(id) });
    G.openMenu({ title: 'Viajar', sub: 'A água das fontes purificadas corre por baixo da cidade.', items, back: () => this.fountainMenu(id) });
  }

  plant(i) {
    const G = this.G, S = this.S;
    if (S.trees.includes(i)) return;
    if (S.seeds <= 0) { G.audio.denied(); G.hud.toast('Encontre sementes derrotando a fuligem ou explorando'); return; }
    S.seeds--;
    S.trees.push(i);
    this.kneel();
    G.world.plantTree(i);
    G.audio.plant();
    G.hud.toast('Uma árvore-coluna brota da terra');
    this.save();
  }

  takePickup(p) {
    const G = this.G, S = this.S;
    if (p.taken) return;
    p.taken = true;
    p.group.visible = false;
    if (!p.id.startsWith('seedrop:')) S.taken.push(p.id);
    if (p.kind === 'shard') { S.shards++; G.hud.toast('Fragmento de trencadís'); }
    else { S.seeds++; G.hud.toast('Semente'); }
    G.audio.pickup();
    G.fx.burst(p.x, 1, p.z, { n: 18, color: p.kind === 'shard' ? COL.gold : COL.green, speed: 3, life: 0.7, size: 0.18 });
    this.save();
  }

  readMessage(text) {
    const G = this.G;
    G.openMenu({
      title: 'Mensagem no chão',
      body: `<p>${esc(text)}</p>`,
      items: [{ label: 'Fechar', action: () => G.closeMenu() }],
      back: () => G.closeMenu(),
    });
  }

  restoreAltar(id) {
    const G = this.G, S = this.S, a = ALTARS[id];
    if (S.restored.includes(id)) return;
    if (S.shards < a.need) {
      G.audio.denied();
      G.hud.toast(`Faltam ${a.need - S.shards} fragmentos de trencadís`);
      return;
    }
    S.shards -= a.need;
    S.restored.push(id);
    this.kneel();
    G.world.restoreWork(id);
    G.audio.restore();
    if (id === 'batllo') { S.flasksMax++; G.player.flasks++; }
    G.hud.banner('OBRA RESTAURADA', id === 'batllo' ? 'Casa Batlló — +1 frasco de orvalho' : 'La Pedrera — fôlego ampliado', 'eco');
    this.save();
  }

  tryPortal() {
    const G = this.G, S = this.S;
    if (S.portal) return;
    const req = [
      ['El Drac de Cinza foi purificado', S.bosses.includes('drac')],
      ['A Casa Batlló brilha de novo', S.restored.includes('batllo')],
      ['La Pedrera brilha de novo', S.restored.includes('pedrera')],
    ];
    if (req.every((r) => r[1])) {
      S.portal = true;
      G.world.openPortal();
      G.audio.gate();
      G.cam.shake(0.4);
      G.hud.banner('O PORTAL SE ABRE', 'A fuligem recua diante da Natividade', 'eco');
      this.save();
      return;
    }
    G.openMenu({
      title: 'Portal da Natividade',
      sub: 'Trepadeiras de fuligem selam a entrada. Algo aqui responde à natureza.',
      body: `<dl class="stats">${req.map(([t, ok]) => `<dt>${esc(t)}</dt><dd style="color:${ok ? 'var(--moss)' : 'var(--ash)'}">${ok ? 'feito' : 'pendente'}</dd>`).join('')}</dl>`,
      items: [{ label: 'Fechar', action: () => G.closeMenu() }],
      back: () => G.closeMenu(),
    });
  }

  enterFog(id) {
    const G = this.G;
    if (this.S.bosses.includes(id)) return;
    const A = ARENAS[id];
    G.audio.fog();
    G.player.pos.set(A.enter.x, 0, A.enter.z);
    G.player.facing = id === 'drac' ? -Math.PI / 2 : Math.PI;
    G.cam.snap(G.player);
    const b = G.enemies.bosses[id];
    G.enemies.startBoss(id);
    G.hud.showBoss(b.name);
  }

  recoverLost() {
    const G = this.G, S = this.S;
    if (!S.lost) return;
    S.seiva += S.lost.amount;
    G.hud.seivaGain(S.lost.amount);
    G.hud.toast('Seiva recuperada');
    S.lost = null;
    G.world.setLost(null);
    G.audio.pickup();
    this.save();
  }

  // ---------------- combate ----------------
  onEnemyKilled(e) {
    const G = this.G, S = this.S;
    S.kills++;
    if (e.seiva) { S.seiva += e.seiva; G.hud.seivaGain(e.seiva); }
    if (G.player.lock === e) G.player.lock = null;
    const dropId = `drop:${e.def.id}`;
    if (e.def.shard && !S.taken.includes(dropId) && !G.world.pickups.some((p) => p.id === dropId)) {
      G.world.addPickup('shard', dropId, e.pos.x, e.pos.z);
    } else if (!e.boss && e.def.id !== 'summon' && Math.random() < 0.16) {
      G.world.addPickup('seed', `seedrop:${S.kills}`, e.pos.x, e.pos.z);
    }
  }

  onBossKilled(b) {
    const G = this.G, S = this.S;
    const id = b.def.id;
    if (S.bosses.includes(id)) return;
    S.bosses.push(id);
    S.seiva += b.seiva;
    G.hud.seivaGain(b.seiva);
    G.enemies.activeBoss = null;
    G.player.lock = null;
    G.hud.hideBoss();
    G.audio.setBoss(false);
    G.audio.bossDown();
    G.world.removeFog(id);
    for (const s of G.enemies.summons) if (s.alive) s.hurt(9999, 0);
    if (id === 'drac') {
      S.restored.push('guell');
      G.world.restoreWork('guell');
      S.seeds += 2;
      G.hud.banner('GRANDE MAL PURIFICADO', 'A salamandra volta a guardar o Park Güell — +2 sementes', 'win');
    } else {
      S.restored.push('sagrada');
      S.ended = true;
      G.world.restoreWork('sagrada');
      G.hud.banner('A CIDADE RESPIRA', 'O Colosso de Fuligem se desfaz em cinzas', 'win');
      setTimeout(() => this.ending(), 5200);
    }
    this.save();
  }

  onPlayerDeath() {
    const G = this.G, S = this.S;
    S.deaths++;
    G.audio.death();
    G.audio.setBoss(false);
    G.hud.banner('VOCÊ VIROU CINZA', '', 'death');
    if (S.lost) G.hud.toast('A seiva que você havia deixado para trás se perdeu');
    S.lost = S.seiva > 0 ? { x: G.player.pos.x, z: G.player.pos.z, amount: S.seiva } : null;
    S.seiva = 0;
    this.save();
    setTimeout(() => G.hud.fade(true), 3200);
    setTimeout(() => this.respawn(), 4200);
  }

  respawn() {
    const G = this.G;
    const p = this.respawnPoint();
    // se morreu dentro de uma arena, a seiva fica fora da névoa
    if (this.S.lost) {
      const L = this.S.lost;
      if (L.x < -101 && Math.hypot(L.x - ARENAS.drac.cx, L.z) < ARENAS.drac.R + 2) { L.x = -97; L.z = 0; }
      if (L.z < -92 && !this.S.bosses.includes('colosso')) { L.x = 0; L.z = -88; }
      this.save();
    }
    G.world.setLost(this.S.lost);
    G.enemies.resetAll();
    G.hud.hideBoss();
    G.player.spawn(p.x, p.z, p.facing);
    G.cam.snap(G.player);
    G.hud.fade(false);
  }

  ending() {
    const G = this.G, S = this.S;
    const min = Math.floor(S.time / 60);
    G.openMenu({
      title: 'A Cidade Respira',
      sub: 'Barcelona volta a ter céu azul.',
      body: `<p>As chaminés se calam. O trencadís brilha nas torres da Sagrada Família, e a salamandra volta a tomar sol no parque. Gaudí apoia o bastão no chão e escuta: pássaros.</p>
        <p><i>“Nada é inventado, pois está escrito na natureza primeiro.”</i></p>
        <dl class="stats">
          <dt>Tempo de jogo</dt><dd>${min} min</dd>
          <dt>Nível</dt><dd>${S.level}</dd>
          <dt>Árvores plantadas</dt><dd>${S.trees.length}/13</dd>
          <dt>Fontes purificadas</dt><dd>${S.lit.length}/4</dd>
          <dt>Vezes que virou cinza</dt><dd>${S.deaths}</dd>
        </dl>`,
      items: [{ label: 'Continuar explorando a cidade verde', action: () => G.closeMenu() }],
      back: () => G.closeMenu(),
    });
  }
}
