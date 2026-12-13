// Screenshot scenes: ?shot=cover|start|deep|end&seed=N stages a real,
// deterministic moment of play — same code, same maze, no compositing.
// The cover is the climax: gate open, hint lit, wisps closing in.

import { cellKey, solvePath } from './maze.js';
import { burst, revealAround, setMessage, startLevel } from './world.js';

function routeThrough(level) {
  const sealed = new Set([cellKey(level.gate.x, level.gate.y), cellKey(level.exit.x, level.exit.y)]);
  const toKey = solvePath(level.maze, level.start, level.key, sealed);
  const toGate = solvePath(level.maze, level.key, level.gate,
    new Set([cellKey(level.exit.x, level.exit.y)]));
  const toExit = solvePath(level.maze, level.gate, level.exit);
  return [...toKey, ...toGate.slice(1), ...toExit.slice(1)];
}

function stageAlongRoute(run, fraction, now) {
  const level = run.level;
  const route = routeThrough(level);
  const index = Math.max(1, Math.min(route.length - 2, Math.floor(route.length * fraction)));
  run.trail = route.slice(0, index + 1);
  const here = route[index];
  run.player.x = here.x; run.player.y = here.y;
  run.player.px = here.x; run.player.py = here.y;
  run.player.face = route[index + 1].x >= here.x ? 1 : -1;
  // Explored map fills along the route actually walked.
  for (const step of run.trail) {
    run.player.x = step.x; run.player.y = step.y;
    revealAround(run, 2);
  }
  run.player.x = here.x; run.player.y = here.y;
  revealAround(run, 3);
  run.steps = index + 23; // a few wrong turns happened, honestly
  run.totalSteps = run.steps;
  return { route, index, here };
}

function collectSomeGems(run, count) {
  run.level.gems.forEach((gem, i) => { gem.taken = i < count; });
  run.gemsFound = count;
  run.totalGems = count;
}

export function applyShot(run, name, now = 12) {
  run.banner = ''; run.bannerUntil = 0;
  if (name === 'start') {
    startLevel(run, 0, now);
    run.screen = 'title';
    run.banner = ''; run.bannerUntil = 0;
    stageAlongRoute(run, 0.30, now);
    collectSomeGems(run, 2);
    run.score = 420; run.timeLeft = 118; run.oil = 3;
    return;
  }
  if (name === 'deep') {
    startLevel(run, 3, now);
    run.banner = ''; run.bannerUntil = 0;
    const { route, index } = stageAlongRoute(run, 0.42, now);
    collectSomeGems(run, 6);
    run.score = 3280; run.lives = 2; run.oil = 2; run.timeLeft = 96;
    // Hint lit toward the key; a wisp lurks two turns behind.
    run.level.hintPath = solvePath(run.level.maze, run.player, run.level.key,
      new Set([cellKey(run.level.gate.x, run.level.gate.y),
        cellKey(run.level.exit.x, run.level.exit.y)]));
    run.level.hintUntil = now + 99;
    const behind = route[Math.max(0, index - 5)];
    if (run.level.wisps[0]) {
      Object.assign(run.level.wisps[0], { x: behind.x, y: behind.y, px: behind.x, py: behind.y });
    }
    setMessage(run, 'A shade wisp is hunting your light…', now, 99);
    burst(run, run.player.x, run.player.y, '#7fd4ff', 18);
    return;
  }
  if (name === 'end') {
    startLevel(run, 4, now);
    run.banner = ''; run.bannerUntil = 0;
    stageAlongRoute(run, 0.97, now);
    run.player.x = run.level.exit.x; run.player.y = run.level.exit.y;
    run.player.px = run.level.exit.x; run.player.py = run.level.exit.y;
    for (const cell of run.level.maze.cells) run.level.explored.add(cellKey(cell.x, cell.y));
    collectSomeGems(run, 12);
    run.level.keyHeld = true; run.level.gateOpen = true;
    run.score = 8940; run.lives = 2; run.oil = 2; run.timeLeft = 41;
    run.screen = 'victory';
    run.finalStats = { score: 8940, steps: 412, gems: 41, time: 618, level: 5 };
    burst(run, run.level.exit.x, run.level.exit.y, '#ffd166', 46);
    return;
  }
  // cover / play: depth II, gate just opened, exit in sight of the hint.
  startLevel(run, 1, now);
  run.banner = ''; run.bannerUntil = 0;
  const { route, index } = stageAlongRoute(run, 0.76, now);
  collectSomeGems(run, 5);
  run.level.keyHeld = true;
  run.level.gateOpen = true;
  run.score = 2470; run.lives = 3; run.oil = 3; run.timeLeft = 74;
  run.level.hintPath = solvePath(run.level.maze, run.player, run.level.exit);
  run.level.hintUntil = now + 99;
  const behind = route[Math.max(0, index - 6)];
  if (run.level.wisps[0]) {
    Object.assign(run.level.wisps[0], { x: behind.x, y: behind.y, px: behind.x, py: behind.y });
  }
  setMessage(run, 'Sun Gate open — run for the glowing exit!', now, 99);
  burst(run, run.player.x, run.player.y, '#ffd166', 26);
}
