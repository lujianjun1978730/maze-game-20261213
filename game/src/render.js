// Rendering: the whole game is painted on one 1280x800 canvas — a neon
// sunken maze lit by the player's lantern, a live sidebar with the timer,
// steps, gems, lives and a minimap that fills in as you explore.

import { cellKey } from './maze.js';
import { objectiveText } from './world.js';

export const VIEW = { w: 1280, h: 800 };
export const BOARD = { x: 20, y: 86, w: 900, h: 692 };
export const SIDE = { x: 936, y: 86, w: 324, h: 692 };

export function boardGeometry(level) {
  const cell = Math.min(BOARD.w / level.maze.cols, BOARD.h / level.maze.rows);
  const w = cell * level.maze.cols, h = cell * level.maze.rows;
  return { cell, x: BOARD.x + (BOARD.w - w) / 2, y: BOARD.y + (BOARD.h - h) / 2, w, h };
}
export function cellCenter(geo, cx, cy) {
  return { x: geo.x + (cx + 0.5) * geo.cell, y: geo.y + (cy + 0.5) * geo.cell };
}
export function pixelToCell(level, px, py) {
  const geo = boardGeometry(level);
  const cx = Math.floor((px - geo.x) / geo.cell);
  const cy = Math.floor((py - geo.y) / geo.cell);
  if (cx < 0 || cy < 0 || cx >= level.maze.cols || cy >= level.maze.rows) return null;
  return { x: cx, y: cy };
}

export function buttonRects() {
  const y = SIDE.y + SIDE.h - 118;
  const w = (SIDE.w - 36) / 2;
  return [
    { id: 'hint', label: '✦ Hint  (H)', x: SIDE.x + 12, y, w, h: 46 },
    { id: 'flare', label: '☀ Flare  (Space)', x: SIDE.x + 24 + w, y, w, h: 46 },
    { id: 'pause', label: '❚❚ Pause  (P)', x: SIDE.x + 12, y: y + 56, w, h: 46 },
    { id: 'restart', label: '↻ Restart  (R)', x: SIDE.x + 24 + w, y: y + 56, w, h: 46 },
  ];
}

const SERIF = 'Georgia, "Times New Roman", serif';
const SANS = 'system-ui, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}
function panel(ctx, x, y, w, h, fill, stroke) {
  rr(ctx, x, y, w, h, 16);
  ctx.fillStyle = fill; ctx.fill();
  ctx.strokeStyle = stroke; ctx.lineWidth = 1.5; ctx.stroke();
}
function text(ctx, str, x, y, { font = `16px ${SANS}`, color = '#e8f4f8', align = 'left', weight = '' } = {}) {
  ctx.font = `${weight} ${font}`.trim();
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}
export function formatTime(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function drawGame(ctx, run, now) {
  const level = run.level;
  const pal = level ? level.spec.palette : { accent: '#39d0c4', glow: '#ffd166' };
  // Backdrop: deep water gradient with drifting motes.
  const bg = ctx.createRadialGradient(470, 420, 80, 640, 400, 900);
  bg.addColorStop(0, '#0e2a3f'); bg.addColorStop(0.55, '#081a2a'); bg.addColorStop(1, '#040b14');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.save();
  for (let i = 0; i < 70; i++) {
    const mx = ((i * 173.3 + Math.sin(now * 0.24 + i) * 9) % VIEW.w + VIEW.w) % VIEW.w;
    const my = ((i * 97.7 + now * (4 + (i % 5))) % VIEW.h + VIEW.h) % VIEW.h;
    ctx.globalAlpha = 0.10 + (i % 4) * 0.05;
    ctx.fillStyle = pal.accent;
    ctx.beginPath(); ctx.arc(mx, my, 1.4 + (i % 3), 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();

  drawTopBar(ctx, run, pal);
  if (level) {
    drawBoard(ctx, run, now, pal);
    drawSidebar(ctx, run, now, pal);
  }
  if (run.screen === 'title') drawTitle(ctx, run, now, pal);
  if (['levelComplete', 'gameOver', 'victory'].includes(run.screen)) drawEndScreen(ctx, run, pal);
  if (run.paused && run.screen === 'play') drawPaused(ctx);
  if (run.flash > 0) {
    ctx.fillStyle = `rgba(255,60,60,${Math.min(0.35, run.flash * 0.6)})`;
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  }
}

function drawTopBar(ctx, run, pal) {
  panel(ctx, 20, 14, 1240, 60, 'rgba(6,22,36,0.88)', 'rgba(120,220,210,0.35)');
  // Lantern mark.
  ctx.save();
  ctx.translate(52, 44);
  const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 30);
  glow.addColorStop(0, 'rgba(255,209,102,0.95)'); glow.addColorStop(1, 'rgba(255,209,102,0)');
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, 0, 30, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2.4;
  rr(ctx, -9, -13, 18, 26, 5); ctx.stroke();
  ctx.fillStyle = '#ffe9a8'; ctx.beginPath(); ctx.arc(0, 1, 5.5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  text(ctx, 'EMBER LANTERN', 84, 36, { font: `bold 25px ${SERIF}`, color: '#ffe9a8' });
  text(ctx, 'The Sunken Maze', 85, 59, { font: `italic 14px ${SERIF}`, color: pal.accent });
  // Objective banner, centre — the way out is always worth finding.
  const objective = run.screen === 'title' ? 'Find the key · open the Sun Gate · escape the maze' : objectiveText(run);
  rr(ctx, 372, 24, 536, 40, 20);
  ctx.fillStyle = 'rgba(255,209,102,0.14)'; ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.65)'; ctx.lineWidth = 1.4; ctx.stroke();
  text(ctx, `◎  ${objective}`, 640, 45, { font: `bold 19px ${SANS}`, color: '#ffe9a8', align: 'center' });
  text(ctx, `SCORE  ${run.score.toLocaleString()}`, 1236, 45,
    { font: `bold 21px ${SANS}`, color: '#ffffff', align: 'right' });
}

function drawBoard(ctx, run, now, pal) {
  const level = run.level;
  const geo = boardGeometry(level);
  panel(ctx, BOARD.x - 6, BOARD.y - 6, BOARD.w + 12, BOARD.h + 12, 'rgba(4,16,28,0.92)', 'rgba(120,220,210,0.30)');
  ctx.save();
  rr(ctx, geo.x - 4, geo.y - 4, geo.w + 8, geo.h + 8, 10);
  ctx.clip();
  if (run.shake > 0) {
    const s = run.shake * 14;
    ctx.translate(Math.sin(now * 71) * s, Math.cos(now * 83) * s);
  }
  drawFloor(ctx, run, geo, pal);
  drawTrailAndHint(ctx, run, geo, now, pal);
  drawFeatures(ctx, run, geo, now, pal);
  for (const wisp of level.wisps) drawWisp(ctx, run, geo, wisp, now);
  drawPlayer(ctx, run, geo, now, pal);
  drawParticles(ctx, run, geo);
  drawLanternLight(ctx, run, geo, now);
  ctx.restore();
  // Message toast over the board.
  if (run.message && now < run.messageUntil && run.screen === 'play') {
    ctx.save();
    ctx.font = `bold 19px ${SANS}`;
    const w = ctx.measureText(run.message).width + 44;
    rr(ctx, BOARD.x + (BOARD.w - w) / 2, BOARD.y + BOARD.h - 58, w, 42, 21);
    ctx.fillStyle = 'rgba(3,14,24,0.88)'; ctx.fill();
    ctx.strokeStyle = pal.glow; ctx.lineWidth = 1.4; ctx.stroke();
    text(ctx, run.message, BOARD.x + BOARD.w / 2, BOARD.y + BOARD.h - 36,
      { font: `bold 19px ${SANS}`, color: '#ffe9a8', align: 'center' });
    ctx.restore();
  }
  if (run.banner && now < run.bannerUntil && run.screen === 'play') {
    ctx.save();
    ctx.globalAlpha = Math.min(1, (run.bannerUntil - now) / 0.6);
    text(ctx, run.banner, BOARD.x + BOARD.w / 2, BOARD.y + 54,
      { font: `bold 34px ${SERIF}`, color: '#ffffff', align: 'center' });
    if (run.bannerSub) text(ctx, run.bannerSub, BOARD.x + BOARD.w / 2, BOARD.y + 88,
      { font: `17px ${SANS}`, color: pal.accent, align: 'center' });
    ctx.restore();
  }
}

function drawFloor(ctx, run, geo, pal) {
  const { maze, explored } = run.level;
  for (const cell of maze.cells) {
    const x = geo.x + cell.x * geo.cell, y = geo.y + cell.y * geo.cell;
    ctx.fillStyle = (cell.x + cell.y) % 2 ? pal.floorA : pal.floorB;
    ctx.fillRect(x, y, geo.cell + 0.5, geo.cell + 0.5);
    // Faint carved rune dots on some tiles.
    if ((cell.x * 7 + cell.y * 13) % 9 === 0) {
      ctx.fillStyle = 'rgba(255,255,255,0.07)';
      ctx.beginPath();
      ctx.arc(x + geo.cell / 2, y + geo.cell / 2, geo.cell * 0.09, 0, Math.PI * 2);
      ctx.fill();
    }
    if (!explored.has(cellKey(cell.x, cell.y))) {
      ctx.fillStyle = 'rgba(2,8,16,0.52)';
      ctx.fillRect(x, y, geo.cell + 0.5, geo.cell + 0.5);
    }
  }
  drawWalls(ctx, run, geo, pal);
}

function drawWalls(ctx, run, geo, pal) {
  const { maze } = run.level;
  const t = Math.max(4, geo.cell * 0.20);
  ctx.lineCap = 'round';
  const segments = [];
  for (const cell of maze.cells) {
    const x = geo.x + cell.x * geo.cell, y = geo.y + cell.y * geo.cell, c = geo.cell;
    if (cell.walls[0]) segments.push([x, y, x + c, y]);
    if (cell.walls[3]) segments.push([x, y, x, y + c]);
    if (cell.y === maze.rows - 1 && cell.walls[2]) segments.push([x, y + c, x + c, y + c]);
    if (cell.x === maze.cols - 1 && cell.walls[1]) segments.push([x + c, y, x + c, y + c]);
  }
  for (const pass of [0, 1, 2]) {
    ctx.strokeStyle = pass === 0 ? 'rgba(0,0,0,0.55)' : pass === 1 ? pal.wall : pal.wallTop;
    ctx.lineWidth = pass === 0 ? t + 3 : pass === 1 ? t : Math.max(1.6, t * 0.38);
    ctx.beginPath();
    for (const [x1, y1, x2, y2] of segments) {
      const lift = pass === 2 ? -t * 0.22 : 0;
      ctx.moveTo(x1, y1 + lift); ctx.lineTo(x2, y2 + lift);
    }
    ctx.stroke();
  }
  // Glowing joints where walls meet.
  ctx.fillStyle = pal.accent;
  for (let gy = 0; gy <= maze.rows; gy++) {
    for (let gx = 0; gx <= maze.cols; gx++) {
      if ((gx * 31 + gy * 17) % 5 !== 0) continue;
      ctx.globalAlpha = 0.5;
      ctx.beginPath();
      ctx.arc(geo.x + gx * geo.cell, geo.y + gy * geo.cell, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

function drawTrailAndHint(ctx, run, geo, now, pal) {
  // Chalk trail: where the lantern has been.
  ctx.fillStyle = 'rgba(255,233,168,0.5)';
  for (const step of run.trail) {
    const p = cellCenter(geo, step.x, step.y);
    ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(1.6, geo.cell * 0.055), 0, Math.PI * 2); ctx.fill();
  }
  const level = run.level;
  if (level.hintPath && now < level.hintUntil) {
    ctx.save();
    ctx.strokeStyle = pal.glow; ctx.lineWidth = Math.max(3, geo.cell * 0.12);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.setLineDash([geo.cell * 0.32, geo.cell * 0.22]);
    ctx.lineDashOffset = -now * 46;
    ctx.shadowColor = pal.glow; ctx.shadowBlur = 12;
    ctx.beginPath();
    level.hintPath.forEach((c, i) => {
      const p = cellCenter(geo, c.x, c.y);
      if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
    });
    ctx.stroke();
    ctx.restore();
  }
}

function drawFeatures(ctx, run, geo, now, pal) {
  const level = run.level;
  const pulse = 0.5 + 0.5 * Math.sin(now * 3.2);
  // Start marker.
  const start = cellCenter(geo, level.start.x, level.start.y);
  text(ctx, 'START', start.x, start.y,
    { font: `bold ${Math.max(9, geo.cell * 0.24)}px ${SANS}`, color: 'rgba(232,244,248,0.75)', align: 'center' });
  // Spike-rune traps.
  for (const trap of level.traps) {
    const p = cellCenter(geo, trap.x, trap.y), s = geo.cell * 0.30;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.fillStyle = 'rgba(255,70,70,0.16)';
    ctx.beginPath(); ctx.arc(0, 0, s * 1.25, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ff6b6b';
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(i * s * 0.62 - s * 0.26, s * 0.55);
      ctx.lineTo(i * s * 0.62, -s * (0.75 + pulse * 0.2));
      ctx.lineTo(i * s * 0.62 + s * 0.26, s * 0.55);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
  // Gems.
  for (const gem of level.gems) {
    if (gem.taken) continue;
    const p = cellCenter(geo, gem.x, gem.y);
    const bob = Math.sin(now * 2.6 + gem.id * 1.7) * geo.cell * 0.05;
    drawGem(ctx, p.x, p.y + bob, geo.cell * 0.26, pal.accent, now + gem.id);
  }
  // Lantern oil flasks.
  for (const oil of level.oils) {
    if (oil.taken) continue;
    const p = cellCenter(geo, oil.x, oil.y), s = geo.cell;
    ctx.save(); ctx.translate(p.x, p.y);
    ctx.shadowColor = '#ffb347'; ctx.shadowBlur = 14;
    ctx.fillStyle = '#ffb347';
    rr(ctx, -s * 0.16, -s * 0.20, s * 0.32, s * 0.44, s * 0.12); ctx.fill();
    ctx.fillStyle = '#ffe0ae'; rr(ctx, -s * 0.09, -s * 0.34, s * 0.18, s * 0.16, 3); ctx.fill();
    ctx.restore();
  }
  // The brass key.
  if (!level.keyHeld) {
    const p = cellCenter(geo, level.key.x, level.key.y);
    drawKey(ctx, p.x, p.y + Math.sin(now * 3) * 3, geo.cell * 0.34, now);
    text(ctx, 'KEY', p.x, p.y + geo.cell * 0.42,
      { font: `bold ${Math.max(9, geo.cell * 0.24)}px ${SANS}`, color: '#ffd166', align: 'center' });
  }
  drawGate(ctx, run, geo, now, pal);
  drawExit(ctx, run, geo, now, pulse);
}

function drawGem(ctx, x, y, s, color, phase) {
  ctx.save(); ctx.translate(x, y);
  ctx.shadowColor = color; ctx.shadowBlur = 16;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, -s); ctx.lineTo(s * 0.72, -s * 0.18); ctx.lineTo(0, s); ctx.lineTo(-s * 0.72, -s * 0.18);
  ctx.closePath(); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath();
  ctx.moveTo(0, -s); ctx.lineTo(s * 0.72, -s * 0.18); ctx.lineTo(-s * 0.72, -s * 0.18);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 1.2;
  const tw = 0.6 + 0.4 * Math.sin(phase * 4);
  ctx.beginPath();
  ctx.moveTo(-s * tw, -s * 0.7); ctx.lineTo(s * tw, -s * 0.7);
  ctx.moveTo(0, -s * 0.7 - s * tw * 0.6); ctx.lineTo(0, -s * 0.7 + s * tw * 0.6);
  ctx.stroke();
  ctx.restore();
}

function drawKey(ctx, x, y, s, now) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(-0.5 + Math.sin(now * 2) * 0.08);
  ctx.shadowColor = '#ffd166'; ctx.shadowBlur = 18;
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = Math.max(3, s * 0.20); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(-s * 0.45, 0, s * 0.42, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-s * 0.08, 0); ctx.lineTo(s * 0.95, 0); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(s * 0.62, 0); ctx.lineTo(s * 0.62, s * 0.42);
  ctx.moveTo(s * 0.95, 0); ctx.lineTo(s * 0.95, s * 0.55);
  ctx.stroke();
  ctx.restore();
}

function drawGate(ctx, run, geo, now, pal) {
  const level = run.level;
  const p = cellCenter(geo, level.gate.x, level.gate.y), c = geo.cell;
  ctx.save(); ctx.translate(p.x, p.y);
  if (!level.gateOpen) {
    ctx.shadowColor = '#ffd166'; ctx.shadowBlur = 16;
    ctx.fillStyle = 'rgba(70,48,8,0.92)';
    rr(ctx, -c * 0.42, -c * 0.46, c * 0.84, c * 0.92, 6); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = Math.max(2.4, c * 0.07);
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath(); ctx.moveTo(i * c * 0.26, -c * 0.42); ctx.lineTo(i * c * 0.26, c * 0.42); ctx.stroke();
    }
    ctx.beginPath(); ctx.moveTo(-c * 0.42, 0); ctx.lineTo(c * 0.42, 0); ctx.stroke();
    // Padlock.
    ctx.fillStyle = '#ffd166';
    rr(ctx, -c * 0.17, -c * 0.05, c * 0.34, c * 0.32, 4); ctx.fill();
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = Math.max(2.4, c * 0.07);
    ctx.beginPath(); ctx.arc(0, -c * 0.05, c * 0.13, Math.PI, 0); ctx.stroke();
    ctx.fillStyle = '#4a3205';
    ctx.beginPath(); ctx.arc(0, c * 0.10, c * 0.055, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.strokeStyle = 'rgba(255,209,102,0.55)'; ctx.lineWidth = 2;
    ctx.setLineDash([5, 5]);
    rr(ctx, -c * 0.42, -c * 0.46, c * 0.84, c * 0.92, 6); ctx.stroke();
    ctx.setLineDash([]);
    text(ctx, 'OPEN', 0, c * 0.34, { font: `bold ${Math.max(8, c * 0.2)}px ${SANS}`, color: '#ffd166', align: 'center' });
  }
  ctx.restore();
  if (!level.gateOpen) {
    text(ctx, 'SUN GATE', Math.max(BOARD.x + 46, Math.min(BOARD.x + BOARD.w - 46, p.x)), p.y - c * 0.62,
      { font: `bold ${Math.max(9, c * 0.24)}px ${SANS}`, color: '#ffd166', align: 'center' });
  }
}

function drawExit(ctx, run, geo, now, pulse) {
  const level = run.level;
  const p = cellCenter(geo, level.exit.x, level.exit.y), c = geo.cell;
  ctx.save(); ctx.translate(p.x, p.y);
  const halo = ctx.createRadialGradient(0, 0, 2, 0, 0, c * (1.1 + pulse * 0.25));
  halo.addColorStop(0, 'rgba(255,224,138,0.85)');
  halo.addColorStop(0.5, 'rgba(255,180,60,0.30)');
  halo.addColorStop(1, 'rgba(255,180,60,0)');
  ctx.fillStyle = halo;
  ctx.beginPath(); ctx.arc(0, 0, c * 1.35, 0, Math.PI * 2); ctx.fill();
  // Sun portal arch.
  ctx.shadowColor = '#ffd166'; ctx.shadowBlur = 22;
  ctx.strokeStyle = '#ffe9a8'; ctx.lineWidth = Math.max(3.4, c * 0.11);
  ctx.beginPath();
  ctx.moveTo(-c * 0.34, c * 0.44);
  ctx.lineTo(-c * 0.34, -c * 0.08);
  ctx.arc(0, -c * 0.08, c * 0.34, Math.PI, 0);
  ctx.lineTo(c * 0.34, c * 0.44);
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.fillStyle = `rgba(255,240,200,${0.55 + pulse * 0.35})`;
  ctx.beginPath();
  ctx.moveTo(-c * 0.26, c * 0.44);
  ctx.lineTo(-c * 0.26, -c * 0.08);
  ctx.arc(0, -c * 0.08, c * 0.26, Math.PI, 0);
  ctx.lineTo(c * 0.26, c * 0.44);
  ctx.closePath(); ctx.fill();
  // Sun rays.
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
  for (let i = 0; i < 7; i++) {
    const a = Math.PI + (i / 6) * Math.PI;
    const r1 = c * 0.48, r2 = c * (0.62 + pulse * 0.10);
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r1, -c * 0.08 + Math.sin(a) * r1);
    ctx.lineTo(Math.cos(a) * r2, -c * 0.08 + Math.sin(a) * r2);
    ctx.stroke();
  }
  ctx.restore();
  text(ctx, 'EXIT', p.x, p.y + c * 0.66,
    { font: `bold ${Math.max(10, c * 0.28)}px ${SANS}`, color: '#ffe9a8', align: 'center' });
}

function drawWisp(ctx, run, geo, wisp, now) {
  const p = cellCenter(geo, wisp.px, wisp.py), c = geo.cell;
  const bob = Math.sin(now * 3.4 + wisp.phase) * c * 0.07;
  ctx.save(); ctx.translate(p.x, p.y + bob);
  ctx.shadowColor = '#a06bff'; ctx.shadowBlur = 18;
  const body = ctx.createRadialGradient(0, -c * 0.1, 2, 0, 0, c * 0.42);
  body.addColorStop(0, wisp.stun > 0 ? '#a89fd0' : '#7d4fd0');
  body.addColorStop(1, 'rgba(46,24,96,0.95)');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(0, -c * 0.42);
  ctx.bezierCurveTo(c * 0.34, -c * 0.30, c * 0.36, c * 0.08, c * 0.24, c * 0.34);
  ctx.lineTo(c * 0.10, c * 0.20); ctx.lineTo(0, c * 0.38);
  ctx.lineTo(-c * 0.10, c * 0.20); ctx.lineTo(-c * 0.24, c * 0.34);
  ctx.bezierCurveTo(-c * 0.36, c * 0.08, -c * 0.34, -c * 0.30, 0, -c * 0.42);
  ctx.fill();
  ctx.shadowBlur = 0;
  // Eyes hunt the lantern.
  const lookX = Math.sign(run.player.x - wisp.x) * c * 0.05;
  ctx.fillStyle = wisp.stun > 0 ? '#cfc8ee' : '#ffdf6b';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(side * c * 0.13 + lookX, -c * 0.08, c * 0.065, c * 0.10, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  if (wisp.stun > 0) {
    text(ctx, '✦ ✦', 0, -c * 0.55, { font: `${Math.max(10, c * 0.3)}px ${SANS}`, color: '#ffe9a8', align: 'center' });
  }
  ctx.restore();
}

function drawPlayer(ctx, run, geo, now, pal) {
  const p = cellCenter(geo, run.player.px, run.player.py), c = geo.cell;
  const bob = Math.abs(Math.sin(now * 9)) * (run.player.moving > 0 ? c * 0.05 : c * 0.015);
  const blink = now < run.invulnUntil && Math.floor(now * 10) % 2 === 0;
  ctx.save();
  ctx.translate(p.x, p.y - bob);
  if (blink) ctx.globalAlpha = 0.45;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath(); ctx.ellipse(0, c * 0.42 + bob, c * 0.30, c * 0.10, 0, 0, Math.PI * 2); ctx.fill();
  // Cloak.
  const cloak = ctx.createLinearGradient(0, -c * 0.45, 0, c * 0.45);
  cloak.addColorStop(0, '#1f8a80'); cloak.addColorStop(1, '#0d4a4a');
  ctx.fillStyle = cloak;
  ctx.beginPath();
  ctx.moveTo(0, -c * 0.46);
  ctx.bezierCurveTo(c * 0.34, -c * 0.30, c * 0.38, c * 0.18, c * 0.30, c * 0.44);
  ctx.lineTo(-c * 0.30, c * 0.44);
  ctx.bezierCurveTo(-c * 0.38, c * 0.18, -c * 0.34, -c * 0.30, 0, -c * 0.46);
  ctx.fill();
  ctx.strokeStyle = pal.glow; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-c * 0.30, c * 0.44); ctx.lineTo(c * 0.30, c * 0.44); ctx.stroke();
  // Hood and face.
  ctx.fillStyle = '#14665e';
  ctx.beginPath(); ctx.arc(0, -c * 0.26, c * 0.24, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffd9b3';
  ctx.beginPath(); ctx.arc(run.player.face * c * 0.04, -c * 0.22, c * 0.155, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#22303c';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(run.player.face * c * 0.04 + side * c * 0.06, -c * 0.24, c * 0.022, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = '#b3543f'; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.arc(run.player.face * c * 0.04, -c * 0.17, c * 0.055, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
  // Scarf.
  ctx.fillStyle = '#e4572e';
  rr(ctx, -c * 0.18, -c * 0.09, c * 0.36, c * 0.11, c * 0.05); ctx.fill();
  // The ember lantern, held toward the facing side.
  const lx = run.player.face * c * 0.42, ly = c * 0.08 + Math.sin(now * 5) * c * 0.03;
  ctx.strokeStyle = '#ffd9b3'; ctx.lineWidth = Math.max(2.4, c * 0.07); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(run.player.face * c * 0.16, c * 0.02); ctx.lineTo(lx, ly - c * 0.12); ctx.stroke();
  const lg = ctx.createRadialGradient(lx, ly, 1, lx, ly, c * 0.55);
  lg.addColorStop(0, 'rgba(255,224,138,0.95)'); lg.addColorStop(1, 'rgba(255,180,60,0)');
  ctx.fillStyle = lg;
  ctx.beginPath(); ctx.arc(lx, ly, c * 0.55, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2.2;
  rr(ctx, lx - c * 0.11, ly - c * 0.15, c * 0.22, c * 0.30, 4); ctx.stroke();
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath(); ctx.arc(lx, ly, c * 0.065, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  text(ctx, 'YOU', p.x, p.y - c * 0.66,
    { font: `bold ${Math.max(9, c * 0.24)}px ${SANS}`, color: '#ffffff', align: 'center' });
}

function drawParticles(ctx, run, geo) {
  for (const pt of run.particles) {
    const p = { x: geo.x + pt.x * geo.cell, y: geo.y + pt.y * geo.cell };
    ctx.globalAlpha = Math.max(0, 1 - pt.age / pt.life);
    ctx.fillStyle = pt.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, pt.size * geo.cell, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawLanternLight(ctx, run, geo, now) {
  // Darkness gathers beyond the lantern; a flare pushes it back.
  const p = cellCenter(geo, run.player.px, run.player.py);
  const flare = run.flareUntil && now < run.flareUntil;
  const flicker = 1 + Math.sin(now * 11) * 0.02 + Math.sin(now * 23) * 0.015;
  const radius = geo.cell * (flare ? 7.5 : 4.6) * flicker;
  const dark = ctx.createRadialGradient(p.x, p.y, radius * 0.35, p.x, p.y, radius * 1.9);
  dark.addColorStop(0, 'rgba(2,6,14,0)');
  dark.addColorStop(0.55, 'rgba(2,6,14,0.10)');
  dark.addColorStop(1, 'rgba(2,6,14,0.42)');
  ctx.fillStyle = dark;
  ctx.fillRect(geo.x - 6, geo.y - 6, geo.w + 12, geo.h + 12);
  const warm = ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, radius);
  warm.addColorStop(0, 'rgba(255,205,110,0.20)');
  warm.addColorStop(1, 'rgba(255,205,110,0)');
  ctx.fillStyle = warm;
  ctx.fillRect(geo.x - 6, geo.y - 6, geo.w + 12, geo.h + 12);
}

function statBox(ctx, x, y, w, label, value, color = '#ffffff') {
  rr(ctx, x, y, w, 58, 12);
  ctx.fillStyle = 'rgba(255,255,255,0.055)'; ctx.fill();
  ctx.strokeStyle = 'rgba(140,220,215,0.25)'; ctx.lineWidth = 1.2; ctx.stroke();
  text(ctx, label, x + w / 2, y + 16, { font: `bold 11px ${SANS}`, color: '#9fd8d2', align: 'center' });
  text(ctx, value, x + w / 2, y + 40, { font: `bold 23px ${SANS}`, color, align: 'center' });
}

function drawSidebar(ctx, run, now, pal) {
  const level = run.level;
  panel(ctx, SIDE.x, SIDE.y, SIDE.w, SIDE.h, 'rgba(6,22,36,0.90)', 'rgba(120,220,210,0.35)');
  const x = SIDE.x + 18, w = SIDE.w - 36;
  text(ctx, level.spec.name, x, SIDE.y + 27, { font: `bold 20px ${SERIF}`, color: '#ffe9a8' });
  text(ctx, `Depth ${run.levelIndex + 1} of 5 · ${level.maze.cols}×${level.maze.rows} maze`,
    x, SIDE.y + 51, { font: `14px ${SANS}`, color: '#b9d9de' });
  // Timer bar: the run is timed, and the bar drains red.
  const frac = Math.max(0, run.timeLeft / level.spec.time);
  text(ctx, '⏱ TIME', x, SIDE.y + 76, { font: `bold 12px ${SANS}`, color: '#9fd8d2' });
  text(ctx, formatTime(run.timeLeft), x + w, SIDE.y + 76,
    { font: `bold 26px ${SANS}`, color: run.timeLeft < 30 ? '#ff7a7a' : '#ffffff', align: 'right' });
  rr(ctx, x, SIDE.y + 92, w, 13, 7);
  ctx.fillStyle = 'rgba(255,255,255,0.10)'; ctx.fill();
  rr(ctx, x, SIDE.y + 92, Math.max(13, w * frac), 13, 7);
  ctx.fillStyle = run.timeLeft < 30 ? '#ff5a5a' : pal.accent; ctx.fill();
  // Counted run: steps, gems, lives, oil.
  const bw = (w - 12) / 2;
  statBox(ctx, x, SIDE.y + 116, bw, '👣 STEPS', String(run.steps));
  statBox(ctx, x + bw + 12, SIDE.y + 116, bw, '◆ GEMS', `${run.gemsFound} / ${level.gems.length}`, pal.accent);
  statBox(ctx, x, SIDE.y + 180, bw, '♥ LIVES', '♥'.repeat(Math.max(0, run.lives)) || '—', '#ff8fa3');
  statBox(ctx, x + bw + 12, SIDE.y + 180, bw, '☀ FLARE OIL', '●'.repeat(run.oil) || '—', '#ffb347');
  // Key and gate status.
  rr(ctx, x, SIDE.y + 244, w, 44, 12);
  ctx.fillStyle = level.keyHeld ? 'rgba(255,209,102,0.16)' : 'rgba(255,255,255,0.05)'; ctx.fill();
  ctx.strokeStyle = level.keyHeld ? '#ffd166' : 'rgba(140,220,215,0.25)'; ctx.lineWidth = 1.4; ctx.stroke();
  drawKey(ctx, x + 30, SIDE.y + 266, 15, now);
  text(ctx, level.gateOpen ? 'Sun Gate OPEN — to the exit!'
    : level.keyHeld ? 'Brass key held — open the gate'
    : 'Brass key not found yet',
  x + 58, SIDE.y + 266, { font: `bold 15px ${SANS}`, color: level.keyHeld ? '#ffe9a8' : '#cfe6ea' });
  drawMinimap(ctx, run, x, SIDE.y + 306, w, 164, pal);
  text(ctx, 'HOW TO PLAY', x, SIDE.y + 502, { font: `bold 12px ${SANS}`, color: '#9fd8d2' });
  const lines = [
    'Arrows / WASD / click / swipe to move',
    'H = hint path · Space = lantern flare',
    'Gems +100 · key +200 · wisps cost a life!',
  ];
  lines.forEach((line, i) => text(ctx, line, x, SIDE.y + 524 + i * 19,
    { font: `13.5px ${SANS}`, color: '#d7ecef' }));
  for (const btn of buttonRects()) {
    rr(ctx, btn.x, btn.y, btn.w, btn.h, 12);
    ctx.fillStyle = 'rgba(57,208,196,0.14)'; ctx.fill();
    ctx.strokeStyle = 'rgba(120,220,210,0.55)'; ctx.lineWidth = 1.4; ctx.stroke();
    text(ctx, btn.label, btn.x + btn.w / 2, btn.y + btn.h / 2,
      { font: `bold 15px ${SANS}`, color: '#eafffb', align: 'center' });
  }
}

function drawMinimap(ctx, run, x, y, w, h, pal) {
  const level = run.level;
  text(ctx, 'MAP — fills in as you explore', x, y - 6, { font: `bold 12px ${SANS}`, color: '#9fd8d2' });
  rr(ctx, x, y + 8, w, h - 8, 12);
  ctx.fillStyle = 'rgba(2,10,20,0.85)'; ctx.fill();
  ctx.strokeStyle = 'rgba(140,220,215,0.30)'; ctx.lineWidth = 1.2; ctx.stroke();
  const cell = Math.min((w - 16) / level.maze.cols, (h - 24) / level.maze.rows);
  const ox = x + (w - cell * level.maze.cols) / 2;
  const oy = y + 8 + (h - 8 - cell * level.maze.rows) / 2;
  for (const c of level.maze.cells) {
    const seen = level.explored.has(cellKey(c.x, c.y));
    ctx.fillStyle = seen ? 'rgba(120,220,210,0.34)' : 'rgba(120,220,210,0.07)';
    ctx.fillRect(ox + c.x * cell + 0.5, oy + c.y * cell + 0.5, cell - 1, cell - 1);
  }
  const dot = (cx, cy, color, r = 4) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(ox + (cx + 0.5) * cell, oy + (cy + 0.5) * cell, r, 0, Math.PI * 2);
    ctx.fill();
  };
  if (!level.keyHeld && level.explored.has(cellKey(level.key.x, level.key.y))) dot(level.key.x, level.key.y, '#ffd166', 4.5);
  dot(level.gate.x, level.gate.y, level.gateOpen ? '#8be89b' : '#ffb347', 4.5);
  dot(level.exit.x, level.exit.y, '#ffe9a8', 5.5);
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(ox + (run.player.x + 0.5) * cell, oy + (run.player.y + 0.5) * cell, 6, 0, Math.PI * 2);
  ctx.stroke();
  dot(run.player.x, run.player.y, '#ffffff', 3.6);
  text(ctx, '○ you   ● exit   ● gate', x + w / 2, y + h + 12,
    { font: `12px ${SANS}`, color: '#9fd8d2', align: 'center' });
}

function overlayPanel(ctx, title, lines, cta, pal) {
  ctx.fillStyle = 'rgba(3,10,20,0.46)';
  ctx.fillRect(BOARD.x - 6, BOARD.y - 6, BOARD.w + 12, BOARD.h + 12);
  const w = 640, h = 92 + lines.length * 34 + 84;
  const x = BOARD.x + (BOARD.w - w) / 2, y = BOARD.y + (BOARD.h - h) / 2;
  panel(ctx, x, y, w, h, 'rgba(5,20,34,0.96)', pal.glow);
  text(ctx, title, x + w / 2, y + 52, { font: `bold 38px ${SERIF}`, color: '#ffe9a8', align: 'center' });
  lines.forEach((line, i) => text(ctx, line, x + w / 2, y + 104 + i * 34,
    { font: `${line.startsWith('★') ? 'bold ' : ''}18px ${SANS}`,
      color: line.startsWith('★') ? '#ffffff' : '#d7ecef', align: 'center' }));
  rr(ctx, x + w / 2 - 170, y + h - 72, 340, 50, 25);
  ctx.fillStyle = pal.accent; ctx.fill();
  text(ctx, cta, x + w / 2, y + h - 46, { font: `bold 19px ${SANS}`, color: '#04222b', align: 'center' });
}

function drawTitle(ctx, run, now, pal) {
  overlayPanel(ctx, 'Ember Lantern', [
    'Five sunken depths. One small lantern. No way back.',
    'Find the brass key, open the Sun Gate, and escape',
    'before the timer dies — gems are worth the detour,',
    'shade wisps and spike runes are not.',
    '★ Arrows / WASD / click / swipe to move',
    '★ H = hint path · Space = lantern flare',
  ], '▶  ENTER THE MAZE  (Enter)', pal);
}

function drawEndScreen(ctx, run, pal) {
  const stats = run.finalStats || { score: run.score, steps: run.totalSteps, gems: run.totalGems, time: 0 };
  if (run.screen === 'levelComplete') {
    const b = run.levelBonus || { base: 500, timeBonus: 0, gemBonus: 0 };
    overlayPanel(ctx, 'Depth escaped!', [
      `${run.level.spec.name} is behind you.`,
      `★ Escape +${b.base} · time bonus +${b.timeBonus}${b.gemBonus ? ` · all gems +${b.gemBonus}` : ''}`,
      `Gems ${run.gemsFound} of ${run.level.gems.length} · steps ${run.steps} · time left ${formatTime(run.timeLeft)}`,
      `Score so far: ${run.score.toLocaleString()} · lives ${run.lives}`,
      'The next depth is larger, darker, and hungrier.',
    ], '▶  DESCEND  (Enter)', pal);
  } else if (run.screen === 'victory') {
    overlayPanel(ctx, '☀ You escaped!', [
      'The Sun Gate closes behind you. Dawn, at last.',
      `★ Final score ${stats.score.toLocaleString()}`,
      `Gems gathered ${stats.gems} · steps ${stats.steps} · time ${formatTime(stats.time)}`,
      'Every depth mapped, every wisp outrun.',
    ], '▶  PLAY AGAIN  (Enter)', pal);
  } else {
    overlayPanel(ctx, 'The lantern goes dark…', [
      `You reached depth ${stats.level} of 5.`,
      `★ Score ${stats.score.toLocaleString()} · gems ${stats.gems} · steps ${stats.steps}`,
      'The maze keeps its secrets — this time.',
      'Tip: flare (Space) stuns wisps; oil adds time.',
    ], '▶  TRY AGAIN  (Enter)', pal);
  }
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(3,10,20,0.55)';
  ctx.fillRect(BOARD.x - 6, BOARD.y - 6, BOARD.w + 12, BOARD.h + 12);
  text(ctx, '❚❚ Paused', BOARD.x + BOARD.w / 2, BOARD.y + BOARD.h / 2 - 16,
    { font: `bold 42px ${SERIF}`, color: '#ffffff', align: 'center' });
  text(ctx, 'Press P or tap Pause to keep exploring', BOARD.x + BOARD.w / 2, BOARD.y + BOARD.h / 2 + 28,
    { font: `17px ${SANS}`, color: '#b9d9de', align: 'center' });
}
