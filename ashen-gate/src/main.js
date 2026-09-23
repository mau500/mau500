// The Ashen Gate — inicialização, laço principal, título e pausa.
import * as THREE from 'three';
import { Input } from './input.js';
import { AudioFX } from './audio.js';
import { FX, Weather } from './fx.js';
import { World } from './world.js';
import { Player } from './player.js';
import { EnemyManager } from './enemies.js';
import { CameraRig } from './camera.js';
import { HUD } from './hud.js';
import { Game, newState, loadState, statsOf, ecoOf } from './game.js';

const canvas = document.getElementById('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, matchMedia('(pointer: coarse)').matches ? 1 : 1.5));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.2;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 1600);

const G = { scene, camera, renderer, time: 0, mode: 'title', state: newState(), menuOpen: false, hitStopT: 0 };
window.__ashen = G; // útil para depuração no console
G.stats = () => statsOf(G.state);
G.eco = () => ecoOf(G.state);
G.hitStop = (d) => { G.hitStopT = Math.max(G.hitStopT, d); };
G.input = new Input(canvas);
G.audio = new AudioFX();
G.fx = new FX(scene);
G.hud = new HUD(G);
G.game = new Game(G);
G.world = new World(G);
G.player = new Player(G);
G.enemies = new EnemyManager(G);
G.cam = new CameraRig(camera);
G.weather = new Weather(scene);

G.openMenu = (opts) => {
  G.menuOpen = true;
  G.hud.open(opts);
  G.input.releaseLock();
};
G.closeMenu = () => {
  G.hud.close();
  G.menuOpen = false;
  G.input.clear();
  if (G.mode === 'play') G.input.requestLock();
};

// ---------------- redimensionamento ----------------
function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  G.fx.resize(innerHeight * renderer.getPixelRatio(), camera.fov);
}
addEventListener('resize', resize);
resize();

// ---------------- textos ----------------
const CONTROLS = `
<div class="controls">
  <kbd>W A S D</kbd><span>andar (segure Shift para correr)</span>
  <kbd>Mouse</kbd><span>girar a câmera</span>
  <kbd>Espaço</kbd><span>rolar — invulnerável durante o giro; parado, recua</span>
  <kbd>Clique esq.</kbd><span>golpe do bastão (aperte de novo para o combo)</span>
  <kbd>Clique dir. / F</kbd><span>golpe forte</span>
  <kbd>Q / Tab</kbd><span>travar a mira no inimigo</span>
  <kbd>R</kbd><span>beber do frasco de orvalho</span>
  <kbd>E</kbd><span>interagir: fontes, sementes, trencadís, mensagens</span>
  <kbd>Esc</kbd><span>pausa · <b>M</b> liga/desliga o som</span>
  <kbd>Controle</kbd><span>RB golpe · RT forte · B rolar (segure: correr) · X frasco · A usar · R3 mira</span>
</div>`;

const INTRO = `
<p>Barcelona, num ano que ninguém sabe dizer. A <b>Grande Fuligem</b> desceu das chaminés e não foi mais embora: rios de cinza, jardins mortos, mosaicos apagados.</p>
<p>Antoni Gaudí desperta no pátio dos Pavilhões Güell, diante do Portão do Dragão. Suas obras foram feitas da natureza — e ainda guardam uma brasa verde.</p>
<p><b>Purifique as fontes</b>, <b>plante sementes</b> em terra fértil, <b>junte trencadís</b> para devolver a cor às casas do Passeig de Gràcia e derrote a Poluição que tomou o Park Güell e a Sagrada Família.</p>`;

// ---------------- título ----------------
const titleEl = document.getElementById('title');
const titleMenu = document.getElementById('titleMenu');
const touchEl = document.getElementById('touch');
let titleItems = [];
let titleSel = 0;
let pendingNew = false;

function buildTitle() {
  const saved = loadState();
  titleItems = [];
  if (saved) titleItems.push({ label: 'Continuar', action: () => startGame(saved, false) });
  if (pendingNew) {
    titleItems.push({ label: 'Apagar o progresso e começar', action: () => startGame(newState(), true) });
    titleItems.push({ label: 'Voltar', action: () => { pendingNew = false; buildTitle(); } });
  } else {
    titleItems.push({ label: 'Novo jogo', action: () => (saved ? (pendingNew = true, buildTitle()) : startGame(newState(), true)) });
    titleItems.push({ label: 'Controles', action: () => showControls(() => G.closeMenu()) });
  }
  titleMenu.innerHTML = titleItems.map((it, i) => `<button id="ti-${i}">${it.label}</button>`).join('');
  titleItems.forEach((it, i) => {
    const b = document.getElementById(`ti-${i}`);
    b.addEventListener('click', () => { G.audio.init(); G.audio.uiOk(); it.action(); });
    b.addEventListener('mouseenter', () => selTitle(i));
  });
  selTitle(0);
  if (G.input.touch) document.getElementById('titleHint').textContent = 'Toque: arraste à esquerda para andar, à direita para olhar.';
}
function selTitle(i) {
  titleSel = i;
  titleItems.forEach((_, j) => document.getElementById(`ti-${j}`)?.classList.toggle('sel', i === j));
}

function showControls(back) {
  G.openMenu({ title: 'Controles', body: CONTROLS, items: [{ label: 'Voltar', action: back }], back });
}

function startGame(state, isNew) {
  G.audio.init();
  G.state = state;
  G.game.applyState();
  G.enemies.resetAll();
  const p = G.game.respawnPoint();
  G.player.spawn(p.x, p.z, p.facing);
  G.cam.snap(G.player);
  titleEl.hidden = true;
  G.hud.show(true);
  touchEl.hidden = !G.input.touch;
  G.mode = 'play';
  G.hud.fade(false);
  if (isNew) {
    G.game.save();
    G.openMenu({
      title: 'O Portão das Cinzas',
      body: INTRO,
      items: [{ label: 'Despertar', action: () => G.closeMenu() }],
      back: () => G.closeMenu(),
      foot: 'Dica: aperte <b>Q</b> perto de um inimigo para travar a mira. Esc mostra os controles.',
    });
  } else {
    G.input.requestLock();
    G.hud.toast(`Bem-vindo de volta. Natureza: ${Math.round(G.eco() * 100)}%`);
  }
}

function pauseMenu() {
  if (G.mode !== 'play' || G.menuOpen || G.player.state === 'dead') return;
  const main = () => G.openMenu({
    title: 'Pausa',
    sub: `Nível ${G.state.level} · ${G.state.lit.length}/4 fontes · ${G.state.trees.length}/13 árvores · natureza ${Math.round(G.eco() * 100)}%`,
    items: [
      { label: 'Continuar', action: () => G.closeMenu() },
      { label: 'Controles', action: () => showControls(main) },
      { label: G.audio.muted ? 'Ligar o som' : 'Desligar o som', action: () => { G.audio.toggleMute(); main(); } },
      { label: 'Recomeçar do zero', action: confirmReset },
    ],
    back: () => G.closeMenu(),
  });
  const confirmReset = () => G.openMenu({
    title: 'Recomeçar do zero?',
    sub: 'Todo o progresso salvo neste navegador será apagado.',
    items: [
      { label: 'Voltar', action: main },
      { label: 'Apagar e recomeçar', action: () => { try { localStorage.removeItem('ashen-gate-save-v1'); } catch { /* ok */ } location.reload(); } },
    ],
    back: main,
  });
  main();
}

// ---------------- eventos de entrada ----------------
G.input.on((type, e) => {
  if (type === 'key') {
    if (G.hud.menu) { if (G.hud.key(e)) e.preventDefault?.(); return; }
    if (G.mode === 'title') {
      const c = e.code;
      if (c === 'ArrowUp' || c === 'KeyW') { selTitle((titleSel - 1 + titleItems.length) % titleItems.length); G.audio.ui(); }
      else if (c === 'ArrowDown' || c === 'KeyS') { selTitle((titleSel + 1) % titleItems.length); G.audio.ui(); }
      else if (c === 'Enter' || c === 'Space' || c === 'KeyE') { e.preventDefault(); G.audio.init(); G.audio.uiOk(); titleItems[titleSel]?.action(); }
      return;
    }
    if (e.code === 'KeyM') G.hud.toast(G.audio.toggleMute() ? 'Som desligado' : 'Som ligado');
    if (e.code === 'Escape' || e.code === 'KeyP') pauseMenu();
  }
  if (type === 'unlock' && G.mode === 'play' && !G.menuOpen) pauseMenu();
  if (type === 'nav') {
    if (G.hud.menu) G.hud.move(e);
    else if (G.mode === 'title') selTitle((titleSel + e + titleItems.length) % titleItems.length);
  }
  if (type === 'back' && G.hud.menu) G.hud.back();
  if (type === 'action') {
    if (e === 'confirm') {
      if (G.hud.menu) G.hud.activate();
      else if (G.mode === 'title') { G.audio.init(); titleItems[titleSel]?.action(); }
    }
    if (e === 'pause') {
      if (G.hud.menu) G.hud.back(); else pauseMenu();
    }
  }
});
G.input.wantsLock = true;

// botão de pausa no toque
if (G.input.touch) {
  const b = document.createElement('button');
  b.textContent = 'II';
  Object.assign(b.style, { position: 'absolute', top: 'calc(92px + env(safe-area-inset-top, 0px))', right: '22px', width: '44px', height: '44px', borderRadius: '50%', border: '1px solid rgba(235,227,208,.35)', background: 'rgba(10,9,8,.5)', color: '#ebe3d0', fontFamily: 'Cinzel, serif', pointerEvents: 'auto' });
  b.addEventListener('click', pauseMenu);
  touchEl.appendChild(b);
}

// ---------------- laço principal ----------------
let last = performance.now();
let titleT = 0;
const orbitCenter = new THREE.Vector3(0, 0, 80);

function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  G.input.pollGamepad(dt);
  if (G.hitStopT > 0) { G.hitStopT -= dt; dt *= 0.1; }

  const playing = G.mode === 'play' && !G.menuOpen;
  let focus = G.player.pos;
  if (playing) {
    G.time += dt;
    G.state.time += dt;
    const look = G.input.takeLook();
    G.player.update(dt);
    G.enemies.update(dt);
    G.cam.update(dt, G.player, G.player.lock, look, G.world.col);
    const near = G.player.state === 'free' ? G.world.nearestInteract(G.player.pos, G.player.facing) : null;
    G.hud.setPrompt(near?.label);
  } else {
    G.input.takeLook();
    G.hud.setPrompt(null);
    if (G.mode === 'title') {
      titleT += dt;
      const a = Math.sin(titleT * 0.07) * 0.55;
      camera.position.set(Math.sin(a) * 14, 5.2 + Math.sin(titleT * 0.11) * 0.4, 97 - Math.abs(Math.sin(a)) * 3);
      camera.lookAt(0, 5.5, 66);
      focus = orbitCenter;
    }
  }
  G.world.update(dt, camera.position, focus, G.eco());
  G.fx.update(dt);
  G.weather.update(dt, camera.position, G.world.ecoVis);
  G.audio.update(dt, G.world.ecoVis);
  if (G.mode === 'play') G.hud.update(dt);
  renderer.render(scene, camera);
}

buildTitle();
requestAnimationFrame(frame);
