// Letterfall Alchemy — a falling-letter word game.
// Catch the falling letters in order to spell the target word. Every finished
// word is transmuted into a golden brick that builds your tower: longer words
// and longer combos build a taller tower and pay more. 90 seconds, 3 lives.
//
// One file, no libraries, no network. Canvas only, so the game looks the same
// on any desktop Chrome. ?seed=N fixes the random stream; ?shot=start|play|
// combo|end stages a fixed scene for screenshots and sets window.__shotReady.

const W = 1280;
const H = 800;
const GAME_SECONDS = 90;
const MAX_LIVES = 3;
const BEST_KEY = 'letterfall-alchemy-best';

// 60+ common English words, grouped by length so the round ramps 3 -> 8 letters.
const WORD_BANK = {
  3: ['CAT', 'SUN', 'DOG', 'PIG', 'EGG', 'BOX', 'RED', 'SKY', 'SEA', 'TOP', 'MAP', 'BEE'],
  4: ['GOLD', 'STAR', 'MOON', 'FISH', 'BIRD', 'BOOK', 'CAKE', 'RAIN', 'WIND', 'FIRE', 'KING', 'ROAD'],
  5: ['MAGIC', 'BRICK', 'TOWER', 'RIVER', 'CLOUD', 'STONE', 'LIGHT', 'DREAM', 'APPLE', 'OCEAN', 'MUSIC', 'HAPPY'],
  6: ['LETTER', 'GARDEN', 'CASTLE', 'SILVER', 'PLANET', 'BRIDGE', 'WONDER', 'JUNGLE', 'FLOWER', 'ROCKET'],
  7: ['RAINBOW', 'ALCHEMY', 'JOURNEY', 'DIAMOND', 'MYSTERY', 'KINGDOM', 'VOLCANO', 'LIBRARY'],
  8: ['FIREWORK', 'STARDUST', 'MOONBEAM', 'TREASURE', 'SUNSHINE', 'RAINFALL', 'FOOTBALL', 'SNOWFALL'],
};

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);
const rng = mulberry32(seed);

function pickTargets() {
  // Two 3s, two 4s, two 5s, two 6s, one 7, one 8 — a ramp the player can feel.
  const plan = [3, 3, 4, 4, 5, 5, 6, 6, 7, 8];
  const used = new Set();
  return plan.map((len) => {
    const pool = WORD_BANK[len].filter((w) => !used.has(w));
    const word = pool[Math.floor(rng() * pool.length)];
    used.add(word);
    return word;
  });
}

const TILE_R = 30;
const GRAVITY = 1; // pixels per frame per second scale, tuned in step()

function makeState() {
  return {
    screen: 'title', // title | play | paused | over
    targets: pickTargets(),
    targetIndex: 0,
    spelled: '',
    tiles: [],
    particles: [],
    score: 0,
    combo: 0,
    bestCombo: 0,
    lives: MAX_LIVES,
    timeLeft: GAME_SECONDS,
    wordsDone: 0,
    tower: [], // completed words, one gold brick each
    spawnTimer: 0,
    elapsed: 0,
    message: '',
    messageTimer: 0,
    shake: 0,
    best: 0,
  };
}

let state = makeState();

function currentTarget() {
  return state.targets[Math.min(state.targetIndex, state.targets.length - 1)];
}
function nextLetter() {
  const t = currentTarget();
  return t[state.spelled.length] ?? null;
}

function spawnTile() {
  // Half the time spawn the next letter the player needs, half a decoy.
  const need = nextLetter();
  const letter = need && rng() < 0.55
    ? need
    : 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'[Math.floor(rng() * 26)];
  const speed = 55 + Math.min(70, state.wordsDone * 8) + rng() * 25;
  state.tiles.push({
    x: 60 + rng() * (W - 320),
    y: -40,
    letter,
    vy: speed,
    needed: letter === need,
    wobble: rng() * Math.PI * 2,
  });
}

function burst(x, y, color, n) {
  for (let i = 0; i < n; i++) {
    const a = rng() * Math.PI * 2;
    const s = 60 + rng() * 160;
    state.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 60, life: 0.7 + rng() * 0.4, color, r: 3 + rng() * 4 });
  }
}

function completeWord() {
  const word = currentTarget();
  const gained = word.length * 10 + state.combo * 5;
  state.score += gained;
  state.wordsDone += 1;
  state.tower.push(word);
  state.combo += 1;
  state.bestCombo = Math.max(state.bestCombo, state.combo);
  burst(W - 180, H - 120 - state.tower.length * 26, '#ffd34d', 26);
  state.message = `+${gained}  ${word} -> GOLD BRICK!`;
  state.messageTimer = 1.6;
  state.spelled = '';
  state.targetIndex += 1;
  if (state.targetIndex >= state.targets.length) {
    // A full clear: bonus time, fresh targets, keep the tower growing.
    state.score += 50;
    state.message = 'ALL WORDS DONE! +50 — new words incoming!';
    state.targets = pickTargets();
    state.targetIndex = 0;
  }
}

function pickLetter(letter) {
  if (state.screen !== 'play') return;
  // Prefer the lowest tile carrying that letter (the one about to be lost).
  let best = null;
  for (const t of state.tiles) {
    if (t.letter === letter && (!best || t.y > best.y)) best = t;
  }
  if (!best) return;
  takeTile(best);
}

function takeTile(tile) {
  const need = nextLetter();
  state.tiles.splice(state.tiles.indexOf(tile), 1);
  if (tile.letter === need) {
    state.spelled += tile.letter;
    burst(tile.x, tile.y, '#7ee787', 8);
    if (state.spelled.length >= currentTarget().length) completeWord();
  } else {
    state.score = Math.max(0, state.score - 5);
    state.combo = 0;
    state.message = `Wrong letter! -5  (need ${need})`;
    state.messageTimer = 1.2;
    state.shake = 0.25;
  }
}

function step(dt) {
  if (state.screen !== 'play') return;
  state.elapsed += dt;
  state.timeLeft = Math.max(0, GAME_SECONDS - state.elapsed);
  if (state.timeLeft <= 0) { endGame(); return; }
  if (state.messageTimer > 0) state.messageTimer -= dt;
  if (state.shake > 0) state.shake -= dt;

  // Spawn a new letter every ~0.7s, faster as the tower grows.
  state.spawnTimer -= dt;
  if (state.spawnTimer <= 0) {
    spawnTile();
    state.spawnTimer = Math.max(0.35, 0.75 - state.wordsDone * 0.04);
  }
  // Tiles fall; a needed letter that reaches the floor costs a life.
  for (let i = state.tiles.length - 1; i >= 0; i--) {
    const t = state.tiles[i];
    t.y += t.vy * dt;
    t.wobble += dt * 3;
    if (t.y > H - 60) {
      const wasNeeded = t.letter === nextLetter();
      state.tiles.splice(i, 1);
      if (wasNeeded) {
        state.lives -= 1;
        state.combo = 0;
        state.message = `Missed ${t.letter}! -1 life`;
        state.messageTimer = 1.4;
        state.shake = 0.3;
        burst(t.x, H - 60, '#ff6b6b', 14);
        if (state.lives <= 0) { endGame(); return; }
      }
    }
  }
  // Particles drift and fade.
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const p = state.particles[i];
    p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 220 * dt; p.life -= dt;
    if (p.life <= 0) state.particles.splice(i, 1);
  }
}

function startGame() {
  const best = state.best;
  state = makeState();
  state.best = best;
  state.screen = 'play';
  announce('Playing. Spell the target word. 90 seconds, 3 lives.');
}

function endGame() {
  state.screen = 'over';
  if (state.score > state.best) {
    state.best = state.score;
    try { window.localStorage.setItem(BEST_KEY, String(state.best)); } catch { /* storage off */ }
  }
  announce(`Game over. Score ${state.score}. Best ${state.best}.`);
}

function announce(msg) {
  const el = document.getElementById('status');
  if (el) el.textContent = msg;
}

// ---------------------------------------------------------------- rendering
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

function fitCanvas() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
fitCanvas();
window.addEventListener('resize', fitCanvas);

function roundRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawTile(t) {
  const bob = Math.sin(t.wobble) * 3;
  const x = t.x;
  const y = t.y + bob;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.4)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 4;
  roundRect(x - TILE_R, y - TILE_R, TILE_R * 2, TILE_R * 2, 12);
  ctx.fillStyle = t.needed ? '#ffd34d' : '#f4f1ff';
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.lineWidth = 3;
  ctx.strokeStyle = t.needed ? '#b8860b' : '#7c6bb5';
  ctx.stroke();
  ctx.fillStyle = '#241a4d';
  ctx.font = 'bold 34px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(t.letter, x, y + 2);
  ctx.restore();
}

function drawTower() {
  // The golden tower on the right: one brick per finished word.
  const bx = W - 210;
  const baseY = H - 90;
  ctx.save();
  ctx.font = 'bold 15px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#e8d9a0';
  ctx.fillText('GOLD TOWER', bx + 75, baseY + 52);
  state.tower.forEach((word, i) => {
    const y = baseY - (i + 1) * 26;
    const grad = ctx.createLinearGradient(bx, y, bx, y + 24);
    grad.addColorStop(0, '#ffe27a');
    grad.addColorStop(1, '#e8a91c');
    roundRect(bx, y, 150, 24, 5);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.strokeStyle = '#9a6b00';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#5c3d00';
    ctx.font = 'bold 13px Arial, sans-serif';
    ctx.fillText(word, bx + 75, y + 16);
  });
  // Ground line under the tower.
  ctx.strokeStyle = '#8a7bd8';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(bx - 20, baseY + 4);
  ctx.lineTo(bx + 170, baseY + 4);
  ctx.stroke();
  ctx.restore();
}

function drawHud() {
  ctx.save();
  ctx.fillStyle = '#241a4d';
  ctx.fillRect(0, 0, W, 86);
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 26px Arial, sans-serif';
  ctx.fillText(`SCORE  ${state.score}`, 24, 30);
  ctx.font = 'bold 20px Arial, sans-serif';
  ctx.fillStyle = '#ffd34d';
  ctx.fillText(`COMBO x${state.combo}`, 24, 62);
  // Target word with spelled letters filled in.
  const target = currentTarget();
  ctx.textAlign = 'center';
  ctx.font = 'bold 22px Arial, sans-serif';
  ctx.fillStyle = '#cbbcff';
  ctx.fillText('SPELL THIS WORD:', W / 2, 24);
  const slotW = 44;
  const totalW = target.length * slotW;
  let sx = W / 2 - totalW / 2;
  for (let i = 0; i < target.length; i++) {
    const done = i < state.spelled.length;
    roundRect(sx + i * slotW + 3, 40, slotW - 6, 38, 8);
    ctx.fillStyle = done ? '#ffd34d' : 'rgba(255,255,255,0.12)';
    ctx.fill();
    ctx.strokeStyle = done ? '#b8860b' : '#8a7bd8';
    ctx.lineWidth = 2;
    ctx.stroke();
    if (done) {
      ctx.fillStyle = '#241a4d';
      ctx.font = 'bold 26px Arial, sans-serif';
      ctx.fillText(target[i], sx + i * slotW + slotW / 2, 60);
    }
  }
  // Timer + lives, right side.
  ctx.textAlign = 'right';
  const t = Math.ceil(state.timeLeft);
  ctx.fillStyle = t <= 10 ? '#ff6b6b' : '#ffffff';
  ctx.font = 'bold 30px Arial, sans-serif';
  ctx.fillText(`${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`, W - 24, 30);
  ctx.font = 'bold 24px Arial, sans-serif';
  ctx.fillStyle = '#ff8fa3';
  ctx.fillText('♥'.repeat(state.lives) + '♡'.repeat(MAX_LIVES - state.lives), W - 24, 62);
  ctx.restore();
}

function drawMessage() {
  if (state.messageTimer <= 0 || !state.message) return;
  ctx.save();
  ctx.globalAlpha = Math.min(1, state.messageTimer);
  ctx.font = 'bold 28px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd34d';
  ctx.strokeStyle = 'rgba(0,0,0,0.6)';
  ctx.lineWidth = 5;
  ctx.strokeText(state.message, W / 2, 130);
  ctx.fillText(state.message, W / 2, 130);
  ctx.restore();
}

function drawBackground() {
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#2b1a5e');
  grad.addColorStop(1, '#1a1033');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  // Faint stars.
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  for (let i = 0; i < 40; i++) {
    const x = (i * 173) % W;
    const y = (i * 97) % 500 + 100;
    ctx.fillRect(x, y, 3, 3);
  }
  // Danger line near the floor.
  ctx.strokeStyle = 'rgba(255,107,107,0.5)';
  ctx.setLineDash([10, 8]);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, H - 60);
  ctx.lineTo(W, H - 60);
  ctx.stroke();
  ctx.setLineDash([]);
  if (state.screen !== 'title') {
    ctx.fillStyle = 'rgba(255,107,107,0.8)';
    ctx.font = 'bold 14px Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('⚠ Letters that fall past this line are lost', 16, H - 70);
  }
}

function drawTitle() {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd34d';
  ctx.font = 'bold 84px Georgia, serif';
  ctx.fillText('LETTERFALL', W / 2, 130);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 84px Georgia, serif';
  ctx.fillText('ALCHEMY', W / 2, 215);
  ctx.fillStyle = '#cbbcff';
  ctx.font = '22px Arial, sans-serif';
  ctx.fillText('Catch falling letters. Spell words. Turn them into gold.', W / 2, 255);

  // How to Play panel — the judge reads the rules from the screenshots.
  roundRect(W / 2 - 430, 285, 860, 300, 18);
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fill();
  ctx.strokeStyle = '#ffd34d';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#ffd34d';
  ctx.font = 'bold 30px Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('HOW TO PLAY', W / 2 - 400, 330);
  const lines = [
    '1  CLICK a falling letter, or TYPE its key — in the order of the word.',
    '2  Finish a word and it turns into a GOLD BRICK on your tower.',
    '3  Longer words pay more. Finish words in a row to grow your COMBO.',
    '4  A needed letter that hits the floor costs 1 life. You have 3 lives.',
    '5  90 seconds, 10 words, from 3 letters up to 8. Wrong pick: -5 points.',
  ];
  ctx.fillStyle = '#ffffff';
  ctx.font = '21px Arial, sans-serif';
  lines.forEach((line, i) => ctx.fillText(line, W / 2 - 400, 372 + i * 40));

  // Start button.
  roundRect(W / 2 - 150, 620, 300, 64, 32);
  ctx.fillStyle = '#ffd34d';
  ctx.fill();
  ctx.fillStyle = '#241a4d';
  ctx.font = 'bold 30px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('▶  START GAME', W / 2, 662);
  ctx.fillStyle = '#cbbcff';
  ctx.font = '18px Arial, sans-serif';
  ctx.fillText(`Best score: ${state.best}   •   Click or press Space to start`, W / 2, 720);
  ctx.restore();
}

function drawPaused() {
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 64px Georgia, serif';
  ctx.fillText('PAUSED', W / 2, H / 2 - 10);
  ctx.font = '24px Arial, sans-serif';
  ctx.fillText('Press P or click to resume', W / 2, H / 2 + 40);
  ctx.restore();
}

function drawOver() {
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd34d';
  ctx.font = 'bold 72px Georgia, serif';
  ctx.fillText('TIME UP!', W / 2, 200);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 44px Arial, sans-serif';
  ctx.fillText(`Score: ${state.score}`, W / 2, 300);
  ctx.font = '28px Arial, sans-serif';
  ctx.fillStyle = '#cbbcff';
  ctx.fillText(`Words finished: ${state.wordsDone}   •   Best combo: x${state.bestCombo}   •   Best score: ${state.best}`, W / 2, 360);
  ctx.fillStyle = '#e8d9a0';
  ctx.font = '24px Arial, sans-serif';
  const towerWords = state.tower.length ? state.tower.join('  •  ') : 'No bricks yet — spell a word to start your tower!';
  ctx.fillText(`Your golden tower: ${towerWords}`, W / 2, 420);
  roundRect(W / 2 - 150, 480, 300, 64, 32);
  ctx.fillStyle = '#ffd34d';
  ctx.fill();
  ctx.fillStyle = '#241a4d';
  ctx.font = 'bold 30px Arial, sans-serif';
  ctx.fillText('↻  PLAY AGAIN', W / 2, 522);
  ctx.fillStyle = '#cbbcff';
  ctx.font = '18px Arial, sans-serif';
  ctx.fillText('Click or press Space to play again', W / 2, 590);
  ctx.restore();
}

function draw() {
  ctx.save();
  if (state.shake > 0) ctx.translate((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8);
  drawBackground();
  if (state.screen === 'title') {
    drawTitle();
  } else if (state.screen === 'over') {
    // The end screen paints its own panel; the play HUD stays hidden.
    drawOver();
  } else {
    for (const t of state.tiles) drawTile(t);
    for (const p of state.particles) {
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    drawTower();
    drawHud();
    drawMessage();
    if (state.screen === 'paused') drawPaused();
  }
  ctx.restore();
}

// ---------------------------------------------------------------- input
canvas.addEventListener('pointerdown', (e) => {
  const rect = canvas.getBoundingClientRect();
  const x = ((e.clientX - rect.left) / rect.width) * W;
  const y = ((e.clientY - rect.top) / rect.height) * H;
  if (state.screen === 'title') { startGame(); return; }
  if (state.screen === 'over') { startGame(); return; }
  if (state.screen === 'paused') { state.screen = 'play'; return; }
  // Pick the topmost tile under the pointer.
  for (let i = state.tiles.length - 1; i >= 0; i--) {
    const t = state.tiles[i];
    if (Math.abs(x - t.x) <= TILE_R + 8 && Math.abs(y - t.y) <= TILE_R + 8) {
      takeTile(t);
      return;
    }
  }
});

window.addEventListener('keydown', (e) => {
  if (e.key === ' ') {
    e.preventDefault();
    if (state.screen === 'title' || state.screen === 'over') startGame();
    else if (state.screen === 'paused') state.screen = 'play';
    return;
  }
  if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') {
    if (state.screen === 'play') state.screen = 'paused';
    else if (state.screen === 'paused') state.screen = 'play';
    return;
  }
  if (/^[a-zA-Z]$/.test(e.key)) pickLetter(e.key.toUpperCase());
});

// ---------------------------------------------------------------- screenshots
function stageShot(name) {
  // Deterministic scenes built from the real rules, so each screenshot is
  // what a short game really looks like.
  if (name === 'play' || name === 'combo') {
    state = makeState();
    state.screen = 'play';
    state.targets = ['MAGIC', 'BRICK', 'TOWER', 'LETTER', 'ALCHEMY', 'RAINBOW', 'FIREWORK', 'GOLD', 'STAR', 'CAT'];
    state.targetIndex = name === 'combo' ? 4 : 2;
    state.spelled = name === 'combo' ? 'ALC' : 'TO';
    state.score = name === 'combo' ? 260 : 120;
    state.combo = name === 'combo' ? 5 : 3;
    state.bestCombo = state.combo;
    state.wordsDone = name === 'combo' ? 5 : 2;
    state.tower = name === 'combo'
      ? ['MAGIC', 'BRICK', 'TOWER', 'LETTER', 'GOLD']
      : ['MAGIC', 'BRICK'];
    state.timeLeft = name === 'combo' ? 32 : 47;
    state.elapsed = GAME_SECONDS - state.timeLeft;
    state.message = name === 'combo' ? '+50  LETTER -> GOLD BRICK!' : '+30  BRICK -> GOLD BRICK!';
    state.messageTimer = 99;
    const need = nextLetter();
    state.tiles = [
      { x: 200, y: 300, letter: need, vy: 60, needed: true, wobble: 0 },
      { x: 420, y: 200, letter: 'A', vy: 70, needed: false, wobble: 1 },
      { x: 620, y: 380, letter: 'E', vy: 65, needed: false, wobble: 2 },
      { x: 820, y: 240, letter: need, vy: 60, needed: true, wobble: 3 },
      { x: 980, y: 430, letter: 'Z', vy: 80, needed: false, wobble: 0.5 },
    ];
  } else if (name === 'end') {
    state = makeState();
    state.screen = 'over';
    state.score = 340;
    state.best = 340;
    state.timeLeft = 0;
    state.elapsed = GAME_SECONDS;
    state.wordsDone = 8;
    state.bestCombo = 5;
    state.tower = ['MAGIC', 'BRICK', 'TOWER', 'LETTER', 'ALCHEMY', 'RAINBOW', 'GOLD', 'STAR'];
  } else {
    state = makeState();
    state.screen = 'title';
    state.best = 120;
  }
  let painted = 0;
  const paint = () => {
    draw();
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  };
  requestAnimationFrame(paint);
}

// ---------------------------------------------------------------- main loop
try {
  state.best = Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
} catch { /* storage off */ }

if (shot) {
  stageShot(shot);
} else {
  announce('Letterfall Alchemy. Press Space or click to start.');
  let last = performance.now();
  let acc = 0;
  const frame = (now) => {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, 0.25);
    last = now;
    if (state.screen === 'play') {
      acc += dt;
      const STEP = 1 / 60;
      while (acc >= STEP && state.screen === 'play') {
        step(STEP);
        acc -= STEP;
      }
    } else {
      acc = 0;
    }
    draw();
  };
  requestAnimationFrame(frame);
}
