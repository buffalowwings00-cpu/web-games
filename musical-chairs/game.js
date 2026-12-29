// Musical Chairs: Barnyard Edition
// 8 barnyard rivals, one-finger control, ~1 minute matches. Drag to orbit,
// don't be the odd one out when the music stops. Cards add round-to-round decisions.

const TAU = Math.PI * 2;
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[(Math.random() * arr.length) | 0];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const angDiff = (a, b) => { // shortest signed difference a-b, in [-PI, PI]
  let d = (a - b) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
};

// ---------- canvas ----------
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
let W = 0, H = 0, DPR = 1, CX = 0, CY = 0, R = 0;

function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 2.5);
  W = window.innerWidth; H = window.innerHeight;
  canvas.width = W * DPR; canvas.height = H * DPR;
  canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
  CX = W / 2; CY = H * 0.54;
  R = Math.min(W, H) * 0.31;
}
window.addEventListener('resize', resize);
resize();

// ---------- audio ----------
const AudioEng = {
  ctx: null, master: null, started: false,
  bpm: 128, nextBeat: 0, beatCount: 0, beatTimer: null,
  pentatonic: [261.63, 293.66, 329.63, 392.0, 440.0, 523.25],
  ensure() {
    if (this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.55;
    this.master.connect(this.ctx.destination);
  },
  pluck(freq, time, vol = 0.3, type = 'triangle') {
    if (!this.ctx) return;
    const t = Math.max(time, this.ctx.currentTime);
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    o.connect(g); g.connect(this.master);
    o.start(t); o.stop(t + 0.25);
  },
  noise(time, dur, vol = 0.4, hp = 800) {
    if (!this.ctx) return;
    const t = Math.max(time, this.ctx.currentTime);
    const len = Math.max(1, (this.ctx.sampleRate * dur) | 0);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource(); src.buffer = buf;
    const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = hp; f.Q.value = 0.6;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f); f.connect(g); g.connect(this.master);
    src.start(t); src.stop(t + dur);
  },
  scheduleBeat() { // called on interval, 0.15s lookahead
    if (!this.ctx || !this.playing) return;
    const now = this.ctx.currentTime;
    while (this.nextBeat < now + 0.15) {
      const b = this.beatCount % 8;
      // bass on 0 and 4
      if (b === 0) this.pluck(130.8, this.nextBeat, 0.5, 'sine');
      if (b === 4) this.pluck(98.0, this.nextBeat, 0.4, 'sine');
      // barn-dance arpeggio
      const n = this.pentatonic[(this.beatCount * 3 + (b >> 1)) % this.pentatonic.length];
      this.pluck(n, this.nextBeat, 0.22, b % 2 ? 'square' : 'triangle');
      if (b % 2 === 1) this.noise(this.nextBeat, 0.05, 0.12, 4000); // stomp hat
      this.beatCount++;
      this.nextBeat += 60 / this.bpm / 2; // eighth notes
    }
  },
  startMusic(bpm) {
    this.ensure();
    if (!this.ctx) return;
    if (this.ctx.state === 'suspended') this.ctx.resume();
    this.bpm = bpm;
    this.playing = true;
    this.beatCount = 0;
    this.nextBeat = this.ctx.currentTime + 0.05;
    if (this.beatTimer) clearInterval(this.beatTimer);
    this.beatTimer = setInterval(() => this.scheduleBeat(), 40);
  },
  stopMusic() {
    this.playing = false;
    if (this.beatTimer) { clearInterval(this.beatTimer); this.beatTimer = null; }
    if (this.ctx) { this.noise(this.ctx.currentTime, 0.9, 0.5, 1500); } // cymbal-ish crash
  },
  cheer() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.noise(t, 1.4, 0.35, 900);
    this.noise(t + 0.1, 1.2, 0.25, 2000);
  },
  sadTrombone() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    [220, 196, 174.6, 130.8].forEach((f, i) => this.pluck(f, t + i * 0.28, 0.4, 'sawtooth'));
  },
  pop() { if (this.ctx) this.pluck(rand(700, 1100), this.ctx.currentTime, 0.25, 'square'); }
};

// ---------- cast ----------
const CAST = [
  { emoji: '🐄', name: 'Bessie', tag: 'you', color: '#ffffff', player: true },
  { emoji: '🐖', name: 'Porkchop', color: '#f7a8c0' },
  { emoji: '🐔', name: 'Cluck Norris', color: '#ffe08a' },
  { emoji: '🐐', name: 'Kid Chaos', color: '#cfe8a9' },
  { emoji: '🐑', name: 'Wooly Bully', color: '#dcd6ff' },
  { emoji: '🦆', name: 'Quackers', color: '#a8e6cf' },
  { emoji: '🐓', name: 'Sir Pecks', color: '#ffb28a' },
  { emoji: '🐴', name: 'Bojangles', color: '#c9b8a8' },
];

const TRICKS = [
  { id: 'boots', emoji: '🥾', name: 'Mud Boots', desc: '+30% your speed next round' },
  { id: 'clover', emoji: '🍀', name: 'Lucky Clover', desc: 'Golden chair worth 3× next round' },
  { id: 'sweet', emoji: '🍬', name: 'Sweet Talk', desc: 'Rivals react slower next round' },
  { id: 'lunge', emoji: '🎯', name: 'Lunge Master', desc: 'Your chair claims area +40%' },
];

const TAUNTS = [
  '{r} says: "Better luck next barn dance!"',
  '{r} honks: "Out-musiced, city cow."',
  '{r}: "Chair happened. Sorry, not sorry."',
  '{r} whinnies: "Next time, keep shuffling."',
];

// ---------- game state ----------
const G = {
  state: 'title',        // title | march | freeze | outro | trickpick | gameover
  round: 0,
  roundDur: 0, roundT: 0,
  freezeT: 0, outroT: 0,
  animals: [],
  chairs: [],
  score: 0,
  tricks: { boots: false, clover: false, sweet: false, lunge: false },
  best: +(localStorage.getItem('mc-best-place') || 0),
  winStreak: +(localStorage.getItem('mc-streak') || 0),
  shake: 0, flash: 0,
  particles: [], popups: [],
  time: 0,
};

function makeAnimal(spec, isPlayer) {
  return {
    ...spec,
    isPlayer,
    alive: true,
    angle: rand(0, TAU),
    omega: rand(0.55, 0.95) * (isPlayer ? 0 : 1), // player driven by input
    surgeT: rand(1, 3), surging: 0,
    wobble: rand(0, TAU),
    bounce: rand(0, TAU),
    eliminatedPlace: 0,
    outVy: 0, outX: 0, outY: 0, outSpin: 0, outA: 0, // for fly-off
    grabDelay: rand(0.12, 0.45), // reaction time (AI grabs during freeze)
    grabbed: false,
  };
}

function resetMatch() {
  G.animals = CAST.map((c) => makeAnimal(c, !!c.player));
  G.round = 0;
  G.score = 0;
  G.tricks = { boots: false, clover: false, sweet: false, lunge: false };
  G.particles = []; G.popups = [];
}

function aliveAnimals() { return G.animals.filter((a) => a.alive); }

function startRound() {
  G.round++;
  const alive = aliveAnimals();
  const nChairs = Math.max(1, alive.length - 1);
  G.chairs = [];
  const jitter = nChairs > 1 ? rand(0, TAU) : rand(0, TAU);
  for (let i = 0; i < nChairs; i++) {
    const base = jitter + (i / nChairs) * TAU;
    G.chairs.push({ angle: base + rand(-0.08, 0.08), golden: false, pulse: rand(0, TAU) });
  }
  // pick a golden (hot) chair; 2 chairs in the final round makes it spicy
  G.chairs[(Math.random() * G.chairs.length) | 0].golden = true;
  if (G.chairs.length > 1) G.chairs[(Math.random() * G.chairs.length) | 0].golden = true;

  G.roundDur = Math.max(4.5, 9.5 - G.round * 0.7);
  G.roundT = 0;
  G.state = 'march';
  AudioEng.bpm = 122 + G.round * 7;
  AudioEng.startMusic(AudioEng.bpm);

  // spread animals a bit, mixed speeds
  aliveAnimals().forEach((a, i) => {
    a.angle = (i / alive.length) * TAU + rand(-0.2, 0.2);
    a.omega = rand(0.55, 0.95) * (a.isPlayer ? 0 : 1);
    a.surgeT = rand(0.8, 2.5); a.surging = 0; a.grabbed = false;
  });
  popup(W / 2, H * 0.18, `Round ${G.round} — ${nChairs} ${nChairs === 1 ? 'chair' : 'chairs'}!`, '#ffd85a', 34);
}

function endRound() {
  // music stops: greedy assignment — animals nearest their chair claim it first;
  // exactly one animal (the farthest outlier) is left chairless... except the final round.
  AudioEng.stopMusic();
  G.state = 'freeze';
  G.freezeT = 0;
  G.flash = 1;
  G.shake = 8;
  AudioEng.pop();

  const alive = aliveAnimals();
  // Classic rule: everyone but the farthest outlier sits. Rank animals by how close
  // they are to a chair; the N-1 closest claim seats, exactly one animal is out per round.
  const claims = []; // {animal, dist}
  for (const a of alive) {
    let bestD = Infinity, bestC = G.chairs[0];
    for (const c of G.chairs) {
      const d = Math.abs(angDiff(a.angle, c.angle)) * R; // arc distance
      if (d < bestD) { bestD = d; bestC = c; }
    }
    claims.push({ a, dist: bestD, chair: bestC });
  }
  claims.sort((x, y) => (x.dist - y.dist) || ((y.a.isPlayer ? 1 : 0) - (x.a.isPlayer ? 1 : 0)));

  for (let i = 0; i < G.chairs.length; i++) {
    claims[i].a.grabbed = true;
    claims[i].a.seat = claims[i].chair;
  }
  const eliminated = claims.slice(G.chairs.length).map((cl) => cl.a);

  // scoring + effects
  for (const cl of claims) {
    if (!cl.a.grabbed) continue;
    if (cl.a.isPlayer) {
      let pts = 100 * G.round;
      let note = `+${pts}`;
      if (cl.chair.golden) {
        const mult = G.tricks.clover ? 3 : 2;
        pts += 75 * (mult - 1);
        note = `+${pts}${G.tricks.clover ? ' 🍀' : ' ✨'}`;
        burst(chairPos(cl.chair).x, chairPos(cl.chair).y, '#ffd85a', 24);
      }
      G.score += pts;
      popup(W / 2, H * 0.30, note, '#9dffb0', 26);
    }
  }

  for (const a of eliminated) eliminate(a);

  if (aliveAnimals().length <= 1 && !aliveAnimals()[0]?.isPlayer) {
    // match over, player lost somewhere earlier
  }
}

function eliminate(a) {
  a.alive = false;
  a.eliminatedPlace = aliveAnimals().length + 1;
  const p = animalPos(a);
  a.outX = p.x; a.outY = p.y; a.outA = a.angle;
  a.outVy = -rand(500, 700);
  a.outSpin = rand(-8, 8);
  burst(p.x, p.y, a.color, 20);
  popup(p.x, p.y - 40, a.isPlayer ? 'OUT!' : `${a.name} is OUT!`, a.isPlayer ? '#ff6b6b' : '#fff', a.isPlayer ? 40 : 22);
  G.shake = Math.max(G.shake, a.isPlayer ? 14 : 6);
  if (a.isPlayer) AudioEng.sadTrombone();
}

function animalPos(a) {
  const wob = Math.sin(G.time * 3 + a.wobble) * R * 0.03;
  const r = R + wob;
  return { x: CX + Math.cos(a.angle) * r, y: CY + Math.sin(a.angle) * r };
}
function chairPos(c) {
  return { x: CX + Math.cos(c.angle) * R, y: CY + Math.sin(c.angle) * R };
}

// ---------- particles / popups ----------
function burst(x, y, color, n) {
  for (let i = 0; i < n; i++) {
    const a = rand(0, TAU), s = rand(60, 320);
    G.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 80, life: rand(0.4, 0.9), t: 0, color, size: rand(2, 6) });
  }
}
function confetti() {
  for (let i = 0; i < 120; i++) {
    G.particles.push({
      x: rand(0, W), y: rand(-H * 0.3, 0), vx: rand(-40, 40), vy: rand(80, 260),
      life: rand(1.2, 2.4), t: 0, color: pick(['#ffd85a', '#f7a8c0', '#a8e6cf', '#cfe8a9', '#dcd6ff', '#ffb28a']),
      size: rand(3, 7),
    });
  }
}
function popup(x, y, text, color, size) {
  G.popups.push({ x, y, text, color, size, t: 0, life: 1.4 });
}

// ---------- input ----------
let pointerDown = false, lastPX = 0, playerAngleDelta = 0;
canvas.addEventListener('pointerdown', (e) => {
  AudioEng.ensure();
  if (AudioEng.ctx && AudioEng.ctx.state === 'suspended') AudioEng.ctx.resume();
  pointerDown = true; lastPX = e.clientX;
});
window.addEventListener('pointermove', (e) => {
  if (!pointerDown) return;
  const dx = e.clientX - lastPX;
  lastPX = e.clientX;
  playerAngleDelta += dx / R; // 1:1 drag rotates the cow
});
window.addEventListener('pointerup', () => { pointerDown = false; });
window.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowLeft') playerAngleDelta -= 0.09;
  if (e.key === 'ArrowRight') playerAngleDelta += 0.09;
});

// ---------- overlays ----------
const overlay = document.getElementById('overlay');
function showTitle() {
  G.state = 'title';
  overlay.classList.remove('hidden');
  overlay.innerHTML = `
    <div class="big-emoji">🐄🪑🐖</div>
    <h1>Musical Chairs</h1>
    <h2>Barnyard Edition</h2>
    <p><b>8 rivals. 7 chairs. One chair leaves every round.</b><br>
    Drag left/right to orbit the chairs. When the music stops, be close to a chair —
    the farthest animal out the door is <i>you</i>. Golden chairs score big. Pick a trick card between rounds.</p>
    ${G.best ? `<p>Best finish: <b>${placeName(G.best)}</b> · Win streak: ${G.winStreak}</p>` : ''}
    <button class="btn" id="start">Tap to Shuffle!</button>`;
  document.getElementById('start').onclick = beginMatch;
}
function placeName(p) {
  if (p === 1) return '🏆 1st — Champion';
  const names = { 2: '2nd', 3: '3rd', 4: '4th', 5: '5th', 6: '6th', 7: '7th', 8: '8th — first out' };
  return names[p] || `${p}th`;
}
function showTrickPick() {
  G.state = 'trickpick';
  const choices = [...TRICKS].sort(() => Math.random() - 0.5).slice(0, 3);
  overlay.classList.remove('hidden');
  overlay.innerHTML = `
    <h2>Round ${G.round + 1} — pick a trick</h2>
    <div class="cards">${choices.map((t, i) => `
      <div class="card" data-i="${i}">
        <div class="c-emoji">${t.emoji}</div>
        <div class="c-name">${t.name}</div>
        <div class="c-desc">${t.desc}</div>
      </div>`).join('')}</div>`;
  overlay.querySelectorAll('.card').forEach((el) => {
    el.onclick = () => {
      const t = choices[+el.dataset.i];
      G.tricks[t.id] = true;
      AudioEng.pop();
      overlay.classList.add('hidden');
      startRound();
    };
  });
}
function showGameOver(won) {
  G.state = 'gameover';
  AudioEng.stopMusic();
  const standings = [...G.animals].sort((a, b) => b.eliminatedPlace - a.eliminatedPlace);
  if (won) {
    G.winStreak++;
    localStorage.setItem('mc-streak', String(G.winStreak));
    confetti(); AudioEng.cheer();
  } else {
    G.winStreak = 0;
    localStorage.setItem('mc-streak', '0');
  }
  const player = G.animals.find((a) => a.isPlayer);
  const myPlace = won ? 1 : (player.eliminatedPlace || 8);
  localStorage.setItem('mc-best-place', String(Math.min(G.best || 99, myPlace)));
  G.best = +(localStorage.getItem('mc-best-place'));
  overlay.classList.remove('hidden');
  overlay.innerHTML = `
    <div class="big-emoji">${won ? '🏆🐄🎉' : '🪑💨'}</div>
    <h1>${won ? 'CHAMPION!' : placeName(myPlace)}</h1>
    ${won
      ? `<h2>Last barnyard friend standing. Score: ${G.score}</h2>`
      : `<h2>You finished ${placeName(myPlace)} — score ${G.score}</h2>
         <p>${pick(TAUNTS).replace('{r}', standings.find((a) => a.eliminatedPlace === (player.eliminatedPlace || 8) && !a.isPlayer)?.name || 'The barnyard')}</p>`}
    <p>🏆 Best: ${placeName(G.best)} · 🔥 Streak: ${G.winStreak}</p>
    <button class="btn" id="again">${won ? 'Run It Back' : 'REVENGE'}</button>`;
  document.getElementById('again').onclick = () => { overlay.classList.add('hidden'); beginMatch(); };
}
function beginMatch() {
  overlay.classList.add('hidden');
  resetMatch();
  G.animals.forEach((a) => { a.eliminatedPlace = 0; });
  startRound();
}

// ---------- update ----------
function update(dt) {
  G.time += dt;
  G.shake = Math.max(0, G.shake - dt * 30);
  G.flash = Math.max(0, G.flash - dt * 3);

  if (G.state === 'march') {
    G.roundT += dt;
    const warn = G.roundDur - G.roundT < 1.25; // music winds up: everyone scrambles

    // player movement
    const player = G.animals.find((a) => a.isPlayer);
    if (player && player.alive) {
      let boost = G.tricks.boots ? 1.3 : 1;
      player.angle += playerAngleDelta * boost;
      player.bounce += Math.abs(playerAngleDelta) * 8 + dt * 6;
    }
    playerAngleDelta *= 0.5; // decay leftover drag

    for (const a of aliveAnimals()) {
      if (a.isPlayer) continue;
      a.bounce += dt * 7;
      // base orbit
      let speed = a.omega;
      // surge bursts shuffle the pack
      a.surgeT -= dt;
      if (a.surgeT <= 0) { a.surging = 0.5; a.surgeT = rand(1.2, 3); }
      if (a.surging > 0) { a.surging -= dt; speed *= 2.2; }
      // late-round scramble: dash toward nearest chair
      if (warn) {
        let target = null, bestD = 1e9;
        for (const c of G.chairs) {
          const d = Math.abs(angDiff(c.angle, a.angle));
          if (d < bestD) { bestD = d; target = c; }
        }
        if (target) {
          const d = angDiff(target.angle, a.angle);
          speed += Math.sign(d) * 1.4 * (G.tricks.sweet && a !== player ? 0.5 : 1);
        }
      }
      a.angle += speed * dt * (a.surging > 0 ? 1.6 : 1) * TAU / 6;
    }
    // gentle bumping: separate overlapping animals visually
    const alive = aliveAnimals();
    for (let i = 0; i < alive.length; i++) for (let j = i + 1; j < alive.length; j++) {
      const d = Math.abs(angDiff(alive[i].angle, alive[j].angle));
      if (d < 0.16) {
        const push = (0.16 - d) * 0.5 * Math.sign(angDiff(alive[i].angle, alive[j].angle) || 1);
        alive[i].angle += push; alive[j].angle -= push;
      }
    }
    if (G.roundT >= G.roundDur) endRound();
  } else if (G.state === 'freeze') {
    G.freezeT += dt;
    if (G.freezeT >= 0.7) {
      // resolve: who is still alive after this round?
      const alive = aliveAnimals();
      if (alive.length <= 1) {
        const champ = alive[0];
        if (champ && champ.isPlayer) {
          G.score += 500;
          showGameOver(true);
        } else {
          showGameOver(false); // safety: player gone earlier
        }
      } else {
        const player = G.animals.find((a) => a.isPlayer);
        if (player && !player.alive) {
          showGameOver(false);
        } else {
          if (G.round % 2 === 0) showTrickPick(); // card every 2nd round
          else startRound();
        }
      }
    }
    playerAngleDelta = 0; // drags don't leak into the next round
  }

  // eliminated fly-off animation
  for (const a of G.animals) {
    if (a.alive) continue;
    if (a.outY > -200) {
      a.outVy += 900 * dt;
      a.outY += a.outVy * dt;
      a.outX += Math.sin(G.time * 5) * 40 * dt;
    }
  }

  // particles
  for (const p of G.particles) {
    p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 300 * dt;
  }
  G.particles = G.particles.filter((p) => p.t < p.life);
  for (const p of G.popups) p.t += dt;
  G.popups = G.popups.filter((p) => p.t < p.life);
}

// ---------- draw ----------
function drawChair(x, y, c, occupied) {
  const s = R * 0.16;
  ctx.save();
  ctx.translate(x, y);
  if (c.golden) {
    const pulse = 1 + Math.sin(G.time * 6 + c.pulse) * 0.08;
    ctx.save();
    ctx.rotate(G.time * 0.8);
    ctx.fillStyle = 'rgba(255,216,90,0.18)';
    for (let i = 0; i < 8; i++) {
      ctx.rotate(TAU / 8);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(s * 2.2 * pulse, -s * 0.35); ctx.lineTo(s * 2.2 * pulse, s * 0.35); ctx.fill();
    }
    ctx.restore();
  }
  // shadow
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.ellipse(0, s * 0.7, s * 0.9, s * 0.3, 0, 0, TAU); ctx.fill();
  // seat
  ctx.fillStyle = c.golden ? '#c98f1b' : '#8a5a2b';
  ctx.fillRect(-s * 0.7, -s * 0.15, s * 1.4, s * 0.5);
  // back
  ctx.fillRect(-s * 0.7, -s * 1.1, s * 0.28, s * 1.0);
  ctx.fillRect(s * 0.42, -s * 1.1, s * 0.28, s * 0.55);
  // cushion
  ctx.fillStyle = occupied ? '#e05555' : (c.golden ? '#ffd85a' : '#d9c8a9');
  ctx.fillRect(-s * 0.6, -s * 0.28, s * 1.2, s * 0.18);
  ctx.restore();
}

function drawAnimal(a) {
  const size = R * 0.30;
  let x, y, scale = 1, rot = 0;
  if (a.alive) {
    const p = animalPos(a);
    x = p.x; y = p.y;
    const hop = Math.abs(Math.sin(a.bounce)) * size * 0.12;
    y -= hop;
    scale = 1 + Math.sin(a.bounce * 2) * 0.03;
  } else {
    x = a.outX; y = a.outY;
    rot = G.time * a.outSpin;
    scale = 0.9;
  }
  ctx.save();
  ctx.translate(x, y);
  if (a.alive) {
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath(); ctx.ellipse(0, size * 0.42, size * 0.38, size * 0.12, 0, 0, TAU); ctx.fill();
  }
  ctx.rotate(rot);
  ctx.scale(scale, scale);
  ctx.font = `${size}px serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.globalAlpha = a.alive ? 1 : clamp(1 - (G.time - 0) * 0.0, 1, 1);
  ctx.fillText(a.emoji, 0, 0);
  if (a.isPlayer && a.alive) {
    ctx.font = `bold ${size * 0.28}px system-ui`;
    ctx.fillStyle = '#ffd85a';
    ctx.fillText('YOU', 0, -size * 0.62);
  }
  ctx.restore();
}

function draw() {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  // shake
  if (G.shake > 0) ctx.translate(rand(-G.shake, G.shake), rand(-G.shake, G.shake));

  // background: night barn gradient
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#241335'); bg.addColorStop(0.55, '#3a1f4d'); bg.addColorStop(1, '#1a0f22');
  ctx.fillStyle = bg; ctx.fillRect(-20, -20, W + 40, H + 40);

  // string lights along the top, pulsing with the beat
  const beatPhase = AudioEng.playing ? (AudioEng.bpm * G.time / 60) % 1 : (G.time % 1);
  const glow = 0.5 + 0.5 * Math.pow(1 - beatPhase, 2);
  for (let i = 0; i <= 12; i++) {
    const x = (i / 12) * W;
    const y = H * 0.045 + Math.sin(i * 1.7) * 6;
    ctx.fillStyle = i % 2 ? `rgba(255,216,90,${0.35 + glow * 0.5})` : `rgba(255,120,120,${0.3 + glow * 0.4})`;
    ctx.beginPath(); ctx.arc(x, y, 5 + glow * 3, 0, TAU); ctx.fill();
  }

  // dirt arena ring
  ctx.save();
  ctx.strokeStyle = 'rgba(255,235,200,0.10)';
  ctx.lineWidth = R * 0.34;
  ctx.beginPath(); ctx.arc(CX, CY, R, 0, TAU); ctx.stroke();
  // fence posts
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * TAU;
    const x = CX + Math.cos(a) * (R * 1.22), y = CY + Math.sin(a) * (R * 1.22);
    ctx.fillStyle = 'rgba(120,80,50,0.55)';
    ctx.fillRect(x - 3, y - 10, 6, 20);
  }
  ctx.strokeStyle = 'rgba(160,110,70,0.35)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(CX, CY, R * 1.22, 0, TAU); ctx.stroke();
  ctx.restore();

  // hay bales in corners
  ctx.font = `${R * 0.3}px serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.globalAlpha = 0.8;
  ctx.fillText('🌾', W * 0.09, H * 0.88);
  ctx.fillText('🌾', W * 0.91, H * 0.88);
  ctx.globalAlpha = 1;

  // chairs
  for (const c of G.chairs) {
    const p = chairPos(c);
    const occupied = G.animals.some((a) => a.alive && a.grabbed && a.seat === c);
    drawChair(p.x, p.y, c, occupied);
  }

  // animals (dead fly-off first, alive on top)
  for (const a of G.animals) if (!a.alive) drawAnimal(a);
  for (const a of G.animals) if (a.alive) drawAnimal(a);

  // particles
  for (const p of G.particles) {
    ctx.globalAlpha = clamp(1 - p.t / p.life, 0, 1);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1;

  // popups
  for (const p of G.popups) {
    const t = p.t / p.life;
    ctx.globalAlpha = t < 0.15 ? t / 0.15 : clamp(1 - (t - 0.15) / 0.85, 0, 1);
    ctx.font = `900 ${p.size * (1 + (1 - Math.min(t * 4, 1)) * 0.3)}px system-ui`;
    ctx.textAlign = 'center';
    ctx.fillStyle = p.color;
    ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 4;
    const y = p.y - t * 30;
    ctx.strokeText(p.text, p.x, y);
    ctx.fillText(p.text, p.x, y);
  }
  ctx.globalAlpha = 1;

  // flash on music stop
  if (G.flash > 0) {
    ctx.fillStyle = `rgba(255,255,255,${G.flash * 0.5})`;
    ctx.fillRect(-20, -20, W + 40, H + 40);
  }

  // HUD
  if (G.state === 'march' || G.state === 'freeze') {
    ctx.textAlign = 'left';
    ctx.font = '800 16px system-ui';
    ctx.fillStyle = '#ffe9b0';
    ctx.fillText(`Round ${G.round}`, 14, 26);
    ctx.fillText(`Score ${G.score}`, 14, 48);
    const tricks = TRICKS.filter((t) => G.tricks[t.id]);
    if (tricks.length) {
      ctx.textAlign = 'right';
      ctx.fillText(tricks.map((t) => t.emoji).join(' '), W - 14, 26);
    }
    // music indicator + round timer bar
    ctx.textAlign = 'center';
    ctx.font = '900 22px system-ui';
    const remain = clamp(1 - G.roundT / G.roundDur, 0, 1);
    ctx.fillStyle = remain < 0.2 ? '#ff6b6b' : '#ffd85a';
    ctx.fillText(G.state === 'march' ? '🎵 SHUFFLE! 🎵' : '🔇 SNAP!', W / 2, H * 0.09);
    ctx.fillStyle = 'rgba(255,255,255,0.15)';
    ctx.fillRect(W * 0.2, H * 0.115, W * 0.6, 6);
    ctx.fillStyle = remain < 0.2 ? '#ff6b6b' : '#ffd85a';
    ctx.fillRect(W * 0.2, H * 0.115, W * 0.6 * remain, 6);
    // alive count
    ctx.font = '700 14px system-ui';
    ctx.fillStyle = '#cbb8e0';
    ctx.fillText(`${aliveAnimals().length} barnyard friends still shuffling`, W / 2, H * 0.155);
  }
}

// ---------- main loop ----------
let lastT = performance.now();
function frame(now) {
  const dt = Math.min((now - lastT) / 1000, 0.05);
  lastT = now;
  update(dt);
  draw();
  requestAnimationFrame(frame);
}

showTitle();
requestAnimationFrame(frame);