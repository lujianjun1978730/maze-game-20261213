// Procedural maze generation and solving.
// A maze is a grid of cells; each cell knows which of its four walls stand.
// Generation is a randomized depth-first carve (perfect maze), then a few
// walls are braided open so wrong turns loop back instead of dead-ending
// forever. Pickups are placed by graph distance, never by luck: the brass
// key is always reachable before the locked Sun Gate, and the gate always
// sits on the true route to the exit, so every generated maze is winnable.

import { makeRng } from './random.js';

export const DIRS = [
  { name: 'north', dx: 0, dy: -1, wall: 0, opposite: 2 },
  { name: 'east', dx: 1, dy: 0, wall: 1, opposite: 3 },
  { name: 'south', dx: 0, dy: 1, wall: 2, opposite: 0 },
  { name: 'west', dx: -1, dy: 0, wall: 3, opposite: 1 },
];

export const cellKey = (x, y) => `${x},${y}`;
export const inBounds = (maze, x, y) => x >= 0 && y >= 0 && x < maze.cols && y < maze.rows;

export function generateMaze(cols, rows, seed, braid = 0.14) {
  const rng = makeRng(seed);
  const cells = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      cells.push({ x, y, walls: [true, true, true, true], visited: false });
    }
  }
  const at = (x, y) => cells[y * cols + x];
  const stack = [at(0, rows - 1)];
  stack[0].visited = true;
  while (stack.length) {
    const cur = stack[stack.length - 1];
    const options = DIRS.filter((d) => {
      const nx = cur.x + d.dx, ny = cur.y + d.dy;
      return inBounds({ cols, rows }, nx, ny) && !at(nx, ny).visited;
    });
    if (!options.length) { stack.pop(); continue; }
    const dir = rng.pick(options);
    const next = at(cur.x + dir.dx, cur.y + dir.dy);
    cur.walls[dir.wall] = false;
    next.walls[dir.opposite] = false;
    next.visited = true;
    stack.push(next);
  }
  // Braid: knock through a few extra walls to create loops and shortcuts.
  for (const cell of cells) {
    if (rng.next() > braid) continue;
    const closed = DIRS.filter((d) => cell.walls[d.wall]
      && inBounds({ cols, rows }, cell.x + d.dx, cell.y + d.dy));
    if (!closed.length) continue;
    const dir = rng.pick(closed);
    cell.walls[dir.wall] = false;
    at(cell.x + dir.dx, cell.y + dir.dy).walls[dir.opposite] = false;
  }
  return { cols, rows, cells, at };
}

// Breadth-first distances from a cell. `blocked` is an optional Set of
// "x,y" keys that cannot be entered (the locked gate, before the key).
export function distancesFrom(maze, start, blocked = null) {
  const dist = new Map([[cellKey(start.x, start.y), 0]]);
  const queue = [start];
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    const d = dist.get(cellKey(cur.x, cur.y));
    for (const dir of DIRS) {
      if (maze.at(cur.x, cur.y).walls[dir.wall]) continue;
      const nx = cur.x + dir.dx, ny = cur.y + dir.dy;
      if (!inBounds(maze, nx, ny)) continue;
      const k = cellKey(nx, ny);
      if (dist.has(k) || (blocked && blocked.has(k))) continue;
      dist.set(k, d + 1);
      queue.push({ x: nx, y: ny });
    }
  }
  return dist;
}

// Shortest open path from start to goal as a list of cells (start first),
// or null when unreachable. Used for hints, click-to-walk and wisp brains.
export function solvePath(maze, start, goal, blocked = null) {
  if (start.x === goal.x && start.y === goal.y) return [{ ...start }];
  const prev = new Map([[cellKey(start.x, start.y), null]]);
  const queue = [start];
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    for (const dir of DIRS) {
      if (maze.at(cur.x, cur.y).walls[dir.wall]) continue;
      const nx = cur.x + dir.dx, ny = cur.y + dir.dy;
      if (!inBounds(maze, nx, ny)) continue;
      const k = cellKey(nx, ny);
      if (prev.has(k) || (blocked && blocked.has(k))) continue;
      prev.set(k, cur);
      if (nx === goal.x && ny === goal.y) {
        const path = [{ x: nx, y: ny }];
        let p = cur;
        while (p) { path.push({ ...p }); p = prev.get(cellKey(p.x, p.y)); }
        return path.reverse();
      }
      queue.push({ x: nx, y: ny });
    }
  }
  return null;
}

function farCells(maze, dist, taken, count, rng, minDist) {
  const pool = maze.cells
    .filter((c) => (dist.get(cellKey(c.x, c.y)) ?? -1) >= minDist
      && !taken.has(cellKey(c.x, c.y)))
    .map((c) => ({ x: c.x, y: c.y, d: dist.get(cellKey(c.x, c.y)) }));
  pool.sort((a, b) => b.d - a.d);
  const chosen = [];
  // Take from the far half, spread out so pickups reward exploring.
  const farHalf = pool.slice(0, Math.max(count * 3, Math.ceil(pool.length / 2)));
  for (const c of rng.shuffle(farHalf)) {
    if (chosen.length >= count) break;
    if (chosen.some((o) => Math.abs(o.x - c.x) + Math.abs(o.y - c.y) < 3)) continue;
    chosen.push({ x: c.x, y: c.y });
    taken.add(cellKey(c.x, c.y));
  }
  for (const c of pool) {
    if (chosen.length >= count) break;
    if (!taken.has(cellKey(c.x, c.y))) {
      chosen.push({ x: c.x, y: c.y });
      taken.add(cellKey(c.x, c.y));
    }
  }
  return chosen;
}

// Place the exit, locked gate, key, gems, oil, traps and wisp dens for one
// level. Guarantees: key reachable with the gate shut; exit reachable once
// the gate opens; nothing overlaps the start.
export function placeFeatures(maze, spec, seed) {
  const rng = makeRng(seed ^ 0x51ab);
  const start = { x: 0, y: maze.rows - 1 };
  const fromStart = distancesFrom(maze, start);
  // Exit: the farthest cell from the start, biased to the top-right.
  let exit = start, bestScore = -1;
  for (const c of maze.cells) {
    const d = fromStart.get(cellKey(c.x, c.y)) ?? 0;
    const score = d + (c.x / maze.cols) * 4 - (c.y / maze.rows) * 4;
    if (score > bestScore) { bestScore = score; exit = { x: c.x, y: c.y }; }
  }
  const route = solvePath(maze, start, exit);
  // Gate: a cell about two thirds along the true route that truly guards
  // the exit — with the gate shut, the exit must be unreachable, so braided
  // loops cannot bypass it. Returns null when no such cell exists and the
  // caller regenerates with another seed.
  const ideal = route.length * 0.68;
  let gate = null, gateScore = Infinity;
  for (let i = 2; i < route.length - 1; i++) {
    const candidate = route[i];
    const reachable = distancesFrom(maze, start, new Set([cellKey(candidate.x, candidate.y)]));
    if (reachable.has(cellKey(exit.x, exit.y))) continue;
    const score = Math.abs(i - ideal);
    if (score < gateScore) { gateScore = score; gate = { ...candidate }; }
  }
  if (!gate) return null;
  const shut = new Set([cellKey(gate.x, gate.y), cellKey(exit.x, exit.y)]);
  const beforeGate = distancesFrom(maze, start, shut);
  const taken = new Set([cellKey(start.x, start.y), cellKey(exit.x, exit.y), cellKey(gate.x, gate.y)]);
  // Key: far from the start but on the near side of the gate.
  const keyPool = maze.cells
    .filter((c) => beforeGate.has(cellKey(c.x, c.y)) && !taken.has(cellKey(c.x, c.y)))
    .map((c) => ({ x: c.x, y: c.y, d: beforeGate.get(cellKey(c.x, c.y)) }))
    .sort((a, b) => b.d - a.d);
  const keyChoices = keyPool.slice(0, Math.max(3, Math.ceil(keyPool.length / 4)));
  const keyCell = rng.pick(keyChoices);
  const key = { x: keyCell.x, y: keyCell.y };
  taken.add(cellKey(key.x, key.y));

  const gems = farCells(maze, fromStart, taken, spec.gems, rng, 4)
    .map((c, i) => ({ ...c, id: i, taken: false }));
  const oils = farCells(maze, fromStart, taken, spec.oils, rng, 5)
    .map((c, i) => ({ ...c, id: i, taken: false }));
  const traps = farCells(maze, fromStart, taken, spec.traps, rng, 5)
    .map((c, i) => ({ ...c, id: i, sprung: 0 }));
  const dens = farCells(maze, fromStart, taken, spec.wisps, rng, 7);
  return { start, exit, gate, key, gems, oils, traps, dens, routeLength: route.length };
}
