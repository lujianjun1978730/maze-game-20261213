// Run state: five sunken depths, the lantern-bearer, shade wisps, scoring.
// Pure logic lives here (no canvas, no DOM) so headless tests can drive a
// whole playthrough: step the player, open the gate, reach the exit.

import { DIRS, cellKey, generateMaze, placeFeatures, solvePath } from './maze.js';
import { hashSeed, makeRng } from './random.js';

export const LEVELS = [
  { name: 'I · The Drowned Steps', cols: 15, rows: 11, gems: 6, oils: 2, traps: 2, wisps: 1, time: 150,
    palette: { wall: '#1d5f6e', wallTop: '#2e8b9a', floorA: '#0c2b3a', floorB: '#0a2433', glow: '#ffd166', accent: '#39d0c4' } },
  { name: 'II · Violet Galleries', cols: 19, rows: 13, gems: 8, oils: 2, traps: 3, wisps: 2, time: 180,
    palette: { wall: '#4b2a6e', wallTop: '#7b4bb3', floorA: '#221238', floorB: '#1b0e2e', glow: '#ffd166', accent: '#c792ff' } },
  { name: 'III · The Ember Vaults', cols: 21, rows: 15, gems: 10, oils: 3, traps: 4, wisps: 2, time: 210,
    palette: { wall: '#6e2f1d', wallTop: '#b3552e', floorA: '#33150c', floorB: '#2a110a', glow: '#ffe08a', accent: '#ff9a3d' } },
  { name: 'IV · Frostbound Archive', cols: 25, rows: 17, gems: 12, oils: 3, traps: 5, wisps: 3, time: 240,
    palette: { wall: '#2a4a7a', wallTop: '#4f83c2', floorA: '#10233d', floorB: '#0c1c31', glow: '#ffd166', accent: '#7fd4ff' } },
  { name: 'V · Heart of the Sunken Maze', cols: 27, rows: 19, gems: 14, oils: 4, traps: 6, wisps: 4, time: 270,
    palette: { wall: '#14532d', wallTop: '#2e8b57', floorA: '#0a2a1a', floorB: '#072114', glow: '#ffd166', accent: '#5eeaa0' } },
];

export function createLevel(levelIndex, runSeed) {
  const spec = LEVELS[levelIndex];
  // Regenerate (deterministically) until the Sun Gate truly guards the exit.
  let seed = 0, maze = null, features = null;
  for (let attempt = 0; attempt < 200 && !features; attempt++) {
    seed = hashSeed(spec.name, runSeed + levelIndex * 7919 + attempt * 104729);
    maze = generateMaze(spec.cols, spec.rows, seed, 0.12 + levelIndex * 0.015);
    features = placeFeatures(maze, spec, seed);
  }
  if (!features) throw new Error('could not generate a guarded maze');
  const rng = makeRng(seed ^ 0x77c3);
  const wisps = features.dens.map((den, i) => ({
    id: i, x: den.x, y: den.y, px: den.x, py: den.y,
    home: { ...den }, stun: 0, phase: rng.range(0, Math.PI * 2),
    speed: 0.55 + levelIndex * 0.09, moveT: rng.range(0, 1),
  }));
  return {
    index: levelIndex, spec, maze, ...features, wisps,
    gateOpen: false, keyHeld: false,
    explored: new Set(), hintUntil: 0, hintPath: null,
  };
}

export function createRun(seed = 1) {
  return {
    seed, screen: 'title', // title | play | levelComplete | gameOver | victory
    levelIndex: 0, level: null,
    player: { x: 0, y: 0, px: 0, py: 0, face: 1, moving: 0 },
    lives: 3, score: 0, totalSteps: 0, totalGems: 0, totalTime: 0,
    steps: 0, gemsFound: 0, timeLeft: 0, elapsed: 0, oil: 3,
    message: '', messageUntil: 0, banner: '', bannerUntil: 0,
    particles: [], trail: [], shake: 0, flash: 0, invulnUntil: 0,
    walkQueue: [], startedAt: 0, finalStats: null,
  };
}

export function startLevel(run, levelIndex, now = 0) {
  run.levelIndex = levelIndex;
  run.level = createLevel(levelIndex, run.seed);
  const s = run.level.start;
  run.player = { x: s.x, y: s.y, px: s.x, py: s.y, face: 1, moving: 0 };
  run.steps = 0;
  run.gemsFound = 0;
  run.timeLeft = run.level.spec.time;
  run.elapsed = 0;
  run.oil = Math.max(run.oil, 2);
  run.walkQueue = [];
  run.trail = [{ ...s }];
  run.screen = 'play';
  run.startedAt = now;
  revealAround(run, 3);
  setBanner(run, run.level.spec.name, 'Find the brass key — open the Sun Gate — escape!', now, 3.2);
  return run.level;
}

export function setMessage(run, text, now, seconds = 2.6) {
  run.message = text;
  run.messageUntil = now + seconds;
}
export function setBanner(run, title, sub, now, seconds = 3) {
  run.banner = title;
  run.bannerSub = sub;
  run.bannerUntil = now + seconds;
}

export function revealAround(run, radius) {
  const { x, y } = run.player;
  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      if (dx * dx + dy * dy > radius * radius + 1) continue;
      const cx = x + dx, cy = y + dy;
      if (cx >= 0 && cy >= 0 && cx < run.level.maze.cols && cy < run.level.maze.rows) {
        run.level.explored.add(cellKey(cx, cy));
      }
    }
  }
}

function blockedCells(run) {
  // Until the gate opens, neither the gate nor the exit is a walk target.
  return run.level.gateOpen ? null
    : new Set([cellKey(run.level.gate.x, run.level.gate.y),
      cellKey(run.level.exit.x, run.level.exit.y)]);
}

// Try to move the player one cell. Returns an event string for sound and
// effects: 'step' | 'bump' | 'locked' | 'key' | 'gate' | 'gem' | 'oil' |
// 'trap' | 'exit' | 'hurt' | null.
export function tryMove(run, dirName, now = 0) {
  if (run.screen !== 'play') return null;
  const dir = DIRS.find((d) => d.name === dirName);
  const level = run.level;
  const cell = level.maze.at(run.player.x, run.player.y);
  if (cell.walls[dir.wall]) { run.shake = Math.max(run.shake, 0.12); return 'bump'; }
  const nx = run.player.x + dir.dx, ny = run.player.y + dir.dy;
  if (nx === level.gate.x && ny === level.gate.y && !level.gateOpen) {
    if (level.keyHeld) {
      level.gateOpen = true;
      run.score += 150;
      setMessage(run, 'The brass key turns — the Sun Gate swings open!', now, 3);
      burst(run, nx, ny, '#ffd166', 26);
      // fall through and step onto the gate cell
    } else {
      setMessage(run, 'Locked. The Sun Gate needs the brass key.', now, 2.4);
      run.shake = Math.max(run.shake, 0.18);
      return 'locked';
    }
  }
  run.player.x = nx; run.player.y = ny;
  if (dir.dx) run.player.face = dir.dx;
  run.player.moving = 1;
  run.steps += 1; run.totalSteps += 1;
  run.trail.push({ x: nx, y: ny });
  if (run.trail.length > 400) run.trail.shift();
  revealAround(run, 3);

  if (nx === level.key.x && ny === level.key.y && !level.keyHeld) {
    level.keyHeld = true;
    run.score += 200;
    setMessage(run, 'Brass key found! Now reach the Sun Gate.', now, 3);
    burst(run, nx, ny, '#ffd166', 22);
    return 'key';
  }
  const gem = level.gems.find((g) => !g.taken && g.x === nx && g.y === ny);
  if (gem) {
    gem.taken = true; run.gemsFound += 1; run.totalGems += 1; run.score += 100;
    setMessage(run, `Gem ${run.gemsFound} of ${level.gems.length} — +100`, now, 1.8);
    burst(run, nx, ny, level.spec.palette.accent, 16);
    return 'gem';
  }
  const oil = level.oils.find((o) => !o.taken && o.x === nx && o.y === ny);
  if (oil) {
    oil.taken = true; run.oil = Math.min(6, run.oil + 1); run.timeLeft += 15;
    setMessage(run, 'Lantern oil! +15 seconds, flare restocked.', now, 2.2);
    burst(run, nx, ny, '#ffb347', 16);
    return 'oil';
  }
  const trap = level.traps.find((t) => t.x === nx && t.y === ny);
  if (trap && now >= run.invulnUntil) {
    trap.sprung = now;
    return hurt(run, now, 'Spike runes! The maze bites back.');
  }
  if (nx === level.exit.x && ny === level.exit.y) {
    if (!level.gateOpen) {
      setMessage(run, 'The exit is sealed until the Sun Gate opens.', now, 2.4);
      return 'locked';
    }
    return completeLevel(run, now);
  }
  const wisp = level.wisps.find((w) => w.x === nx && w.y === ny && w.stun <= 0);
  if (wisp && now >= run.invulnUntil) return hurt(run, now, 'A shade wisp drains your lantern!');
  return level.gateOpen && nx === level.gate.x && ny === level.gate.y ? 'gate' : 'step';
}

export function hurt(run, now, why) {
  run.lives -= 1;
  run.shake = 0.45; run.flash = 0.5;
  run.invulnUntil = now + 2;
  burst(run, run.player.x, run.player.y, '#ff5a5a', 24);
  if (run.lives <= 0) {
    run.screen = 'gameOver';
    run.finalStats = snapshotStats(run);
    setBanner(run, 'The lantern goes dark…', why, now, 99);
    return 'gameOver';
  }
  setMessage(run, `${why} ${run.lives} ${run.lives === 1 ? 'life' : 'lives'} left.`, now, 3);
  // Sent back to the level entrance, keeping key and gems: wrong turns cost.
  const s = run.level.start;
  run.player.x = s.x; run.player.y = s.y; run.walkQueue = [];
  revealAround(run, 3);
  return 'hurt';
}

export function completeLevel(run, now) {
  const timeBonus = Math.round(run.timeLeft) * 5;
  const gemBonus = run.gemsFound === run.level.gems.length ? 300 : 0;
  run.score += 500 + timeBonus + gemBonus;
  run.totalTime += run.elapsed;
  burst(run, run.level.exit.x, run.level.exit.y, '#ffd166', 60);
  if (run.levelIndex >= LEVELS.length - 1) {
    run.screen = 'victory';
    run.finalStats = snapshotStats(run);
    setBanner(run, 'You escaped the Sunken Maze!', 'The ember lantern burns on.', now, 99);
    return 'victory';
  }
  run.screen = 'levelComplete';
  run.levelBonus = { base: 500, timeBonus, gemBonus };
  setBanner(run, `${run.level.spec.name} — escaped!`,
    `+500 escape · +${timeBonus} time${gemBonus ? ` · +${gemBonus} all gems` : ''}`, now, 99);
  return 'exit';
}

export function snapshotStats(run) {
  return {
    score: run.score, steps: run.totalSteps, gems: run.totalGems,
    time: Math.round(run.totalTime + run.elapsed), level: run.levelIndex + 1,
  };
}

// Lantern flare: spend one oil to stun every wisp and widen the light.
export function flare(run, now) {
  if (run.screen !== 'play' || run.oil <= 0) return false;
  run.oil -= 1;
  run.flareUntil = now + 2.2;
  for (const w of run.level.wisps) w.stun = Math.max(w.stun, 3);
  revealAround(run, 5);
  burst(run, run.player.x, run.player.y, '#ffe08a', 40);
  setMessage(run, 'Lantern flare! Shade wisps recoil.', now, 2);
  return true;
}

// Hint: light the true route (to the key, then the gate, then the exit)
// for a few seconds, at a small score cost. Tools that change the route.
export function showHint(run, now) {
  if (run.screen !== 'play') return false;
  const level = run.level;
  const goal = !level.keyHeld ? level.key
    : !level.gateOpen ? level.gate : level.exit;
  const blocked = blockedCells(run);
  if (blocked) blocked.delete(cellKey(goal.x, goal.y)); // hint may end at the gate
  const path = solvePath(level.maze, run.player, goal, blocked);
  if (!path) return false;
  level.hintPath = path;
  level.hintUntil = now + 3.5;
  run.score = Math.max(0, run.score - 25);
  setMessage(run, 'The lantern remembers the way… (−25)', now, 2);
  return true;
}

// Queue a click-to-walk route to a cell (mouse and touch friendly).
export function queueWalkTo(run, tx, ty) {
  if (run.screen !== 'play') return false;
  const path = solvePath(run.level.maze, run.player, { x: tx, y: ty }, blockedCells(run));
  if (!path || path.length < 2) return false;
  run.walkQueue = path.slice(1);
  return true;
}

export function burst(run, cx, cy, color, count) {
  const rng = makeRng((cx * 131 + cy * 17 + run.particles.length * 7 + count) >>> 0);
  for (let i = 0; i < count; i++) {
    const a = rng.range(0, Math.PI * 2), v = rng.range(0.6, 2.6);
    run.particles.push({
      x: cx + 0.5, y: cy + 0.5, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.6,
      life: rng.range(0.5, 1.1), age: 0, color, size: rng.range(0.05, 0.13),
    });
  }
}

// Advance wisps: they drift along corridors, and hunt when the lantern is
// near — a wrong turn into one costs a life.
export function updateWisps(run, dt, now) {
  const level = run.level;
  for (const w of level.wisps) {
    if (w.stun > 0) { w.stun -= dt; continue; }
    w.moveT -= dt * w.speed;
    if (w.moveT > 0) continue;
    w.moveT = 1;
    const distToPlayer = Math.abs(w.x - run.player.x) + Math.abs(w.y - run.player.y);
    let next = null;
    if (distToPlayer <= 6) {
      const path = solvePath(level.maze, w, run.player,
        level.gateOpen ? null : new Set([cellKey(level.gate.x, level.gate.y)]));
      if (path && path.length > 1) next = path[1];
    }
    if (!next) {
      const open = DIRS.filter((d) => !level.maze.at(w.x, w.y).walls[d.wall])
        .map((d) => ({ x: w.x + d.dx, y: w.y + d.dy }))
        .filter((c) => !(c.x === level.gate.x && c.y === level.gate.y && !level.gateOpen)
          && !(c.x === level.exit.x && c.y === level.exit.y));
      if (open.length) next = open[Math.floor(Math.abs(Math.sin(now * 1.7 + w.phase)) * open.length) % open.length];
    }
    if (next) { w.x = next.x; w.y = next.y; }
    if (w.x === run.player.x && w.y === run.player.y && now >= run.invulnUntil
      && run.screen === 'play') {
      return hurt(run, now, 'A shade wisp drains your lantern!');
    }
  }
  return null;
}

export function objectiveText(run) {
  const level = run.level;
  if (!level) return 'Escape the Sunken Maze';
  if (!level.keyHeld) return 'Objective: find the brass key';
  if (!level.gateOpen) return 'Objective: open the Sun Gate';
  return 'Objective: reach the glowing exit!';
}
