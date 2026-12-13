// Ember Lantern — boot, game loop and screen flow.
// Keyboard, mouse and touch all drive the same move logic in world.js;
// render.js paints; audio.js sings. Screenshot scenes via ?shot=…&seed=N.

import { isMuted, playSound, setMuted } from './audio.js';
import { attachInput } from './input.js';
import { BOARD, VIEW, buttonRects, drawGame, pixelToCell } from './render.js';
import { applyShot } from './shots.js';
import {
  createRun, flare, hurt, objectiveText, queueWalkTo, showHint,
  startLevel, tryMove, updateWisps,
} from './world.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const seed = params.has('seed') ? Number(params.get('seed')) || 1 : (Date.now() % 100000) + 1;
const shotName = params.get('shot');

const run = createRun(seed);
run.paused = false;
run.flareUntil = 0;
startLevel(run, 0, 0);
run.screen = 'title';
run.banner = ''; run.bannerUntil = 0;
if (shotName) applyShot(run, shotName, 12);

let clock = shotName ? 12 : 0;
let lastFrame = performance.now();
let stepCooldown = 0;
let statusTimer = 0;
let viewScale = 1, viewOx = 0, viewOy = 0;

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
  viewScale = Math.min(canvas.width / VIEW.w, canvas.height / VIEW.h);
  viewOx = (canvas.width - VIEW.w * viewScale) / 2;
  viewOy = (canvas.height - VIEW.h * viewScale) / 2;
}
window.addEventListener('resize', resize);
resize();

function toLogical(event) {
  const rect = canvas.getBoundingClientRect();
  const px = (event.clientX - rect.left) * (canvas.width / rect.width);
  const py = (event.clientY - rect.top) * (canvas.height / rect.height);
  return { x: (px - viewOx) / viewScale, y: (py - viewOy) / viewScale };
}

function announce() {
  statusEl.textContent = `${objectiveText(run)}. Score ${run.score}, `
    + `lives ${run.lives}, steps ${run.steps}.`;
}

function handleMoveEvent(event) {
  if (!event) return;
  playSound(event === 'gate' ? 'gate' : event, run.gemsFound);
  if (event === 'exit') playSound('exit');
  announce();
}

function move(dir) {
  if (run.paused) return;
  run.walkQueue = [];
  handleMoveEvent(tryMove(run, dir, clock));
}

function advance() {
  playSound('click');
  if (run.screen === 'title') {
    startLevel(run, 0, clock);
  } else if (run.screen === 'levelComplete') {
    run.oil = Math.min(6, run.oil + 1);
    startLevel(run, run.levelIndex + 1, clock);
  } else if (run.screen === 'victory' || run.screen === 'gameOver') {
    const fresh = createRun(seed + Math.floor(clock) + 1);
    Object.assign(run, fresh, { paused: false, flareUntil: 0 });
    startLevel(run, 0, clock);
  }
  announce();
}

function doButton(id) {
  if (id === 'hint' && showHint(run, clock)) playSound('hint');
  if (id === 'flare' && flare(run, clock)) playSound('flare');
  if (id === 'pause' && run.screen === 'play') { run.paused = !run.paused; playSound('click'); }
  if (id === 'restart' && run.screen === 'play') {
    const index = run.levelIndex;
    run.lives = Math.max(run.lives, 2);
    startLevel(run, index, clock);
    playSound('click');
  }
}

const input = attachInput(canvas, {
  onDirection(dir) {
    if (run.screen !== 'play') { advance(); return; }
    move(dir);
    stepCooldown = 0.17;
  },
  onKey(code) {
    if (code === 'Enter') advance();
    else if (code === 'Space') {
      if (run.screen === 'play') doButton('flare'); else advance();
    } else if (code === 'KeyH') doButton('hint');
    else if (code === 'KeyP' || code === 'Escape') doButton('pause');
    else if (code === 'KeyR') doButton('restart');
    else if (code === 'KeyM') setMuted(!isMuted());
  },
  onTap(x, y) {
    const btn = buttonRects().find((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
    if (btn && run.screen === 'play') { doButton(btn.id); return; }
    if (run.screen !== 'play') { advance(); return; }
    if (x >= BOARD.x && x <= BOARD.x + BOARD.w && y >= BOARD.y && y <= BOARD.y + BOARD.h) {
      const cell = pixelToCell(run.level, x, y);
      if (cell && queueWalkTo(run, cell.x, cell.y)) playSound('click');
    }
  },
}, toLogical);

function directionBetween(from, to) {
  if (to.x > from.x) return 'east';
  if (to.x < from.x) return 'west';
  if (to.y > from.y) return 'south';
  return 'north';
}

function update(dt) {
  if (run.screen !== 'play' || run.paused) return;
  run.elapsed += dt;
  run.timeLeft -= dt;
  if (run.timeLeft <= 0) {
    const event = hurt(run, clock, 'The lantern timer burned out!');
    playSound(event === 'gameOver' ? 'gameOver' : 'hurt');
    if (run.screen === 'play') run.timeLeft = 60;
    return;
  }
  stepCooldown -= dt;
  if (stepCooldown <= 0) {
    if (run.walkQueue.length) {
      const next = run.walkQueue.shift();
      handleMoveEvent(tryMove(run, directionBetween(run.player, next), clock));
      stepCooldown = 0.13;
    } else {
      const held = input.heldDirections();
      if (held.length) {
        handleMoveEvent(tryMove(run, held[held.length - 1], clock));
        stepCooldown = 0.17;
      }
    }
  }
  const wispEvent = updateWisps(run, dt, clock);
  if (wispEvent) playSound(wispEvent === 'gameOver' ? 'gameOver' : 'hurt');
}

function easePositions(dt) {
  const k = Math.min(1, dt * 14);
  run.player.px += (run.player.x - run.player.px) * k;
  run.player.py += (run.player.y - run.player.py) * k;
  if (Math.abs(run.player.x - run.player.px) < 0.01) run.player.px = run.player.x;
  if (Math.abs(run.player.y - run.player.py) < 0.01) run.player.py = run.player.y;
  run.player.moving = Math.max(0, run.player.moving - dt * 5);
  if (run.level) {
    for (const w of run.level.wisps) {
      w.px += (w.x - w.px) * Math.min(1, dt * 5);
      w.py += (w.y - w.py) * Math.min(1, dt * 5);
    }
  }
  for (const pt of run.particles) {
    pt.age += dt;
    pt.x += pt.vx * dt; pt.y += pt.vy * dt;
    pt.vy += 1.6 * dt;
  }
  run.particles = run.particles.filter((pt) => pt.age < pt.life);
  run.shake = Math.max(0, run.shake - dt * 1.6);
  run.flash = Math.max(0, run.flash - dt * 1.8);
}

function frame(nowMs) {
  const dt = Math.min(0.05, (nowMs - lastFrame) / 1000);
  lastFrame = nowMs;
  if (!shotName) {
    clock += dt;
    update(dt);
    easePositions(dt);
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#040b14';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(viewScale, 0, 0, viewScale, viewOx, viewOy);
  drawGame(ctx, run, clock);
  statusTimer -= dt;
  if (statusTimer <= 0) { statusTimer = 4; announce(); }
  requestAnimationFrame(frame);
}
announce();
requestAnimationFrame(frame);

// Headless-test handle: lets a scripted playthrough drive the real game.
window.__ember = { run, tryMove, startLevel, queueWalkTo, showHint, flare, advance, clock: () => clock };
