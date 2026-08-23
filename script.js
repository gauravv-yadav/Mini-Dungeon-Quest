/* =========================================================================
   MINI DUNGEON QUEST — FOREST SURVIVAL
   Pick a weapon, survive 3 scripted waves of raiders (with a boss on wave 3)
   in an open forest clearing. Built with plain Canvas2D — no external assets.

   FILE MAP (for viva / explanation):
   1. WEAPON DEFINITIONS      - stats for sword / axe / bow
   2. WEAPON SELECT SCREEN    - builds the pre-game UI + live avatar preview
   3. AVATAR RENDERING        - draws the player/enemy body + weapon + animation
   4. WORLD / FOREST PROPS    - trees, bushes, rocks, forest boundary
   5. GAME STATE + INIT       - resets everything for a fresh run
   6. WAVE DEFINITIONS        - the exact 3 waves + spawning logic
   7. INPUT HANDLING          - keyboard + mouse + pause
   8. COMBAT                  - melee swing / ranged shot, damage, knockback
   9. UPDATE LOOP             - physics + AI + timers, runs every frame
   10. RENDER LOOP            - draws everything every frame
   11. HUD                    - DOM bar/text updates
   12. GAME OVER / VICTORY
   13. MAIN LOOP
   ========================================================================= */

/* ---------------------------------------------------------------------
   1. WEAPON DEFINITIONS
   --------------------------------------------------------------------- */
const WEAPON_TYPES = {
  sword: {
    name: "Sword", icon: "⚔️", role: "Balanced melee",
    dmg: 24, atkCooldown: 0.40, atkRange: 66, atkArc: 1.3, ranged: false,
    accent: "#cfd6dc"
  },
  axe: {
    name: "Axe", icon: "🪓", role: "Heavy melee",
    dmg: 42, atkCooldown: 0.75, atkRange: 70, atkArc: 1.05, ranged: false,
    accent: "#e0985a"
  },
  spear: {
    name: "Spear", icon: "🔱", role: "Reach melee",
    dmg: 31, atkCooldown: 0.55, atkRange: 105, atkArc: 0.85, ranged: false,
    accent: "#d7c58a"
  },
  bow: {
    name: "Bow", icon: "🏹", role: "Ranged / agile",
    dmg: 17, atkCooldown: 0.42, atkRange: 700, projSpeed: 720, ranged: true,
    accent: "#8ac97a"
  }
};

let selectedWeapon = null;

/* ---------------------------------------------------------------------
   2. WEAPON SELECT SCREEN
   --------------------------------------------------------------------- */
const weaponCardsEl = document.getElementById("weapon-cards");
const startBtn = document.getElementById("start-btn");

Object.entries(WEAPON_TYPES).forEach(([key, w]) => {
  const card = document.createElement("div");
  card.className = "weapon-card";

  const cvs = document.createElement("canvas");
  cvs.width = 110; cvs.height = 130;
  card.innerHTML = `<h3>${w.icon} ${w.name}</h3><p class="role">${w.role}</p>`;
  card.insertBefore(cvs, card.querySelector(".role"));

  const stats = document.createElement("div");
  stats.className = "weapon-stats";
  stats.innerHTML = `
    <div><span>Damage</span><span class="stat-val">${w.dmg}</span></div>
    <div><span>Attack Speed</span><span class="stat-val">${(1 / w.atkCooldown).toFixed(1)}/s</span></div>
    <div><span>Range</span><span class="stat-val">${w.ranged ? "Long" : "Short"}</span></div>
    <div><span>Style</span><span class="stat-val">${w.ranged ? "Ranged" : "Melee"}</span></div>
  `;
  card.appendChild(stats);
  weaponCardsEl.appendChild(card);

  const pctx = cvs.getContext("2d");
  drawSoldier(pctx, 55, 105, -Math.PI / 2, "idle", 0, key, w.accent, 0, 1.15);

  card.addEventListener("click", () => {
    document.querySelectorAll(".weapon-card").forEach(c => c.classList.remove("selected"));
    card.classList.add("selected");
    selectedWeapon = key;
    startBtn.disabled = false;
    startBtn.textContent = `Enter the Forest with ${w.name}`;
  });
});

startBtn.addEventListener("click", () => {
  if (!selectedWeapon) return;
  document.getElementById("select-screen").classList.add("hidden");
  document.getElementById("game-screen").classList.remove("hidden");
  initGame(selectedWeapon);
});

document.getElementById("restart-btn").addEventListener("click", () => {
  document.getElementById("gameover-screen").classList.add("hidden");
  document.getElementById("game-screen").classList.remove("hidden");
  initGame(selectedWeapon);
});
document.getElementById("victory-restart-btn").addEventListener("click", () => {
  document.getElementById("victory-screen").classList.add("hidden");
  document.getElementById("game-screen").classList.remove("hidden");
  initGame(selectedWeapon);
});
document.getElementById("menu-btn").addEventListener("click", () => {
  document.getElementById("gameover-screen").classList.add("hidden");
  document.getElementById("select-screen").classList.remove("hidden");
});

/* ---------------------------------------------------------------------
   3. AVATAR RENDERING
   A single tactical-style rig used for both the player and the enemies
   (enemies just get darker/desaturated colors). State machine drives the
   animation: idle | walk | attack | hit | death.
   --------------------------------------------------------------------- */
function drawSoldier(ctx, x, y, facing, state, walkT, weaponKey, accent, animT, scale = 1, isEnemy = false, deathT = 0) {
  ctx.save();
  ctx.translate(x, y);

  // death: sink + rotate + fade instead of just vanishing
  if (state === "death") {
    const p = Math.min(1, deathT / 0.6);
    ctx.globalAlpha = 1 - p;
    ctx.rotate((Math.PI / 2) * p * (Math.random() > 0.5 ? 1 : 1));
    ctx.translate(0, p * 10);
  }

  ctx.scale(scale, scale);
  const dir = Math.cos(facing) >= 0 ? 1 : -1;
  ctx.scale(dir, 1);

  const walking = state === "walk";
  const attacking = state === "attack";
  const hit = state === "hit";

  const swing = walking ? Math.sin(walkT * 10) * 10 : 0;
  const bob = walking ? Math.abs(Math.sin(walkT * 10)) * 2 : 0;
  const stagger = hit ? Math.sin(animT * 40) * 3 : 0;

  const skinTone = isEnemy ? "#8a7a68" : "#d9a97a";
  const vestColor = isEnemy ? "#3a2b28" : "#33422f";
  const vestDark = isEnemy ? "#241a18" : "#212b1e";
  const pantsColor = isEnemy ? "#26201d" : "#26241a";
  const bootColor = "#181614";
  const flash = hit && Math.floor(animT * 30) % 2 === 0;

  const skin = flash ? "#ffffff" : skinTone;
  const vest = flash ? "#ffffff" : vestColor;
  const pants = flash ? "#dddddd" : pantsColor;

  // ground shadow
  ctx.fillStyle = "rgba(0,0,0,0.35)";
  ctx.beginPath();
  ctx.ellipse(0, 4, 15, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.translate(stagger, 0);

  // back leg
  ctx.fillStyle = pants;
  ctx.fillRect(-6, -18 - bob, 6, 18 - swing * 0.3);
  ctx.fillStyle = bootColor;
  ctx.fillRect(-6, -2 - bob, 6, 4);
  // front leg
  ctx.fillStyle = pants;
  ctx.fillRect(2, -18 - bob, 6, 18 + swing * 0.3);
  ctx.fillStyle = bootColor;
  ctx.fillRect(2, -2 - bob, 6, 4);

  // torso (vest)
  ctx.fillStyle = vest;
  roundRect(ctx, -9, -42 - bob, 18, 25, 3);
  ctx.fill();
  // vest trim / accent strap
  ctx.fillStyle = flash ? "#ffffff" : accent;
  ctx.fillRect(-9, -42 - bob, 18, 3);
  // dark undershirt collar
  ctx.fillStyle = vestDark;
  ctx.fillRect(-4, -44 - bob, 8, 5);

  // back arm
  ctx.fillStyle = vest;
  ctx.save();
  ctx.translate(-7, -38 - bob);
  ctx.rotate(((swing * 0.6) * Math.PI) / 180);
  ctx.fillRect(-3, 0, 6, 15);
  ctx.fillStyle = skin;
  ctx.fillRect(-3, 14, 6, 4);
  ctx.restore();

  // weapon, drawn between arms so it reads as "held"
  drawWeaponAnim(ctx, weaponKey, accent, bob, walking, walkT, attacking, animT, flash);

  // front arm (raised more during attack)
  const attackLift = attacking ? -Math.sin(Math.min(1, animT / 0.18) * Math.PI) * 20 : 0;
  ctx.fillStyle = vest;
  ctx.save();
  ctx.translate(7, -38 - bob + attackLift * 0.2);
  ctx.rotate(((-swing * 0.6 + attackLift) * Math.PI) / 180);
  ctx.fillRect(-3, 0, 6, 15);
  ctx.fillStyle = skin;
  ctx.fillRect(-3, 14, 6, 4);
  ctx.restore();

  // head
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.arc(0, -50 - bob, 8.5, 0, Math.PI * 2);
  ctx.fill();
  // face mask (covers lower half of face)
  ctx.fillStyle = flash ? "#eeeeee" : (isEnemy ? "#1c1614" : "#1c231a");
  ctx.beginPath();
  ctx.ellipse(0, -47.5 - bob, 8, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
  // eyes (glow red for enemies, dark for player)
  ctx.fillStyle = isEnemy ? "#e64545" : "#1a1a1a";
  ctx.fillRect(dir > 0 ? -1 : -5, -52 - bob, 4, 2);
  // helmet / cap
  ctx.fillStyle = flash ? "#ffffff" : vestDark;
  ctx.beginPath();
  ctx.arc(0, -53 - bob, 8.5, Math.PI, 0);
  ctx.fill();
  ctx.fillRect(-8.5, -53 - bob, 17, 2.5);

  // backpack hint (behind torso, only visible on the "back" side)
  ctx.fillStyle = vestDark;
  ctx.fillRect(-11, -40 - bob, 4, 16);

  ctx.restore();
}

function drawWeaponAnim(ctx, weapon, accent, bob, walking, walkT, attacking, animT, flash) {
  ctx.save();
  ctx.translate(9, -40 - bob);

  const swingProgress = attacking ? Math.min(1, animT / 0.18) : 0;
  const swingAngle = attacking ? Math.sin(swingProgress * Math.PI) * 90 : (walking ? Math.sin(walkT * 10) * 6 : 0);

  if (weapon === "sword") {
    ctx.rotate(((25 - swingAngle) * Math.PI) / 180);
    ctx.fillStyle = flash ? "#fff" : "#c9c9d4";
    ctx.fillRect(-2, -32, 4, 32);
    ctx.fillStyle = flash ? "#fff" : accent;
    ctx.fillRect(-5, -2, 10, 4);
    ctx.fillStyle = "#4a3a20";
    ctx.fillRect(-2, 0, 4, 9);
  } else if (weapon === "axe") {
    ctx.rotate(((30 - swingAngle * 1.2) * Math.PI) / 180);
    ctx.fillStyle = "#4a3a20";
    ctx.fillRect(-2, -26, 4, 30);
    ctx.fillStyle = flash ? "#fff" : "#8a8f96";
    ctx.beginPath();
    ctx.moveTo(-2, -30); ctx.lineTo(-16, -24); ctx.lineTo(-14, -14); ctx.lineTo(-2, -18);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = flash ? "#fff" : accent;
    ctx.beginPath();
    ctx.moveTo(2, -30); ctx.lineTo(14, -26); ctx.lineTo(12, -16); ctx.lineTo(2, -18);
    ctx.closePath(); ctx.fill();
  } else if (weapon === "bow") {
    const draw = attacking ? swingProgress * 8 : 0;
    ctx.strokeStyle = flash ? "#fff" : "#8a6a3a";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(2, 0, 16, -Math.PI / 2.4, Math.PI / 2.4);
    ctx.stroke();
    ctx.strokeStyle = flash ? "#fff" : "#e8e0d0";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(2, -15); ctx.lineTo(2 - draw, 0); ctx.lineTo(2, 15);
    ctx.stroke();
  } else {
    // enemy claw / raider weapon (simple jagged blade)
    ctx.rotate(((15 - swingAngle) * Math.PI) / 180);
    ctx.fillStyle = "#5a5450";
    ctx.beginPath();
    ctx.moveTo(-2, 0); ctx.lineTo(4, -24); ctx.lineTo(0, -18); ctx.lineTo(-4, -24);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/* ---------------------------------------------------------------------
   4. WORLD / FOREST PROPS
   --------------------------------------------------------------------- */
const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");

const WORLD_W = 2800, WORLD_H = 2100;
const BOUNDARY_MARGIN = 60; // player/enemies can't cross within this margin of the edge

function resizeCanvas() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
window.addEventListener("resize", resizeCanvas);

function generateForestProps() {
  const list = [];
  // scattered ground clutter across the whole clearing
  const kinds = ["bush", "rock", "grass", "grass", "grass", "log"];
  for (let i = 0; i < 160; i++) {
    list.push({
      x: BOUNDARY_MARGIN + 30 + Math.random() * (WORLD_W - BOUNDARY_MARGIN * 2 - 60),
      y: BOUNDARY_MARGIN + 30 + Math.random() * (WORLD_H - BOUNDARY_MARGIN * 2 - 60),
      kind: kinds[Math.floor(Math.random() * kinds.length)],
      r: 8 + Math.random() * 10,
      rot: Math.random() * Math.PI * 2
    });
  }
  // dense tree ring forming the visible boundary
  const trees = [];
  const spacing = 55;
  for (let x = 0; x <= WORLD_W; x += spacing) {
    trees.push({ x, y: 10 });
    trees.push({ x: x + spacing / 2, y: WORLD_H - 10 });
  }
  for (let y = 0; y <= WORLD_H; y += spacing) {
    trees.push({ x: 10, y });
    trees.push({ x: WORLD_W - 10, y: y + spacing / 2 });
  }
  // scattered interior trees to break up empty space (kept clear near center spawn)
  for (let i = 0; i < 55; i++) {
    const tx = 200 + Math.random() * (WORLD_W - 400);
    const ty = 200 + Math.random() * (WORLD_H - 400);
    if (Math.hypot(tx - WORLD_W / 2, ty - WORLD_H / 2) > 260) {
      trees.push({ x: tx, y: ty, interior: true });
    }
  }
  trees.forEach(t => { t.h = 34 + Math.random() * 18; t.rSeed = Math.random(); });
  return { props: list, trees };
}

/* ---------------------------------------------------------------------
   5. GAME STATE + INIT
   --------------------------------------------------------------------- */
let player, enemies, projectiles, pickups, particles, world, house;
let camera = { x: 0, y: 0 };
let waveIndex, killCount, score, lastTime, gameRunning, paused, waveClearTimer, waveActive;
let shake = { t: 0, mag: 0 };
let levelStartTime = 0;
const minimap = document.getElementById("minimap");
const minimapCtx = minimap.getContext("2d");

function initGame(weaponKey) {
  resizeCanvas();
  const w = WEAPON_TYPES[weaponKey];
  player = {
    x: WORLD_W / 2, y: WORLD_H / 2,
    facing: 0, state: "idle", walkT: 0, animT: 0,
    hp: 120, maxHp: 120,
    speed: 220,
    dmg: w.dmg, atkRange: w.atkRange, atkArc: w.atkArc || 0,
    atkCooldown: w.atkCooldown, atkTimer: 0,
    ranged: w.ranged, projSpeed: w.projSpeed,
    weapon: weaponKey, accent: w.accent,
    hitTimer: 0, invuln: 0, attackTimer: 0
  };
  enemies = [];
  projectiles = [];
  pickups = [];
  particles = [];
  world = generateForestProps();
  house = { x: WORLD_W - 260, y: WORLD_H - 240, unlocked: false };
  camera.x = player.x; camera.y = player.y;

  waveIndex = 0;
  killCount = 0;
  score = 0;
  waveClearTimer = 1.4;
  waveActive = false;
  gameRunning = true;
  paused = false;

  document.getElementById("weapon-icon").textContent = w.icon;
  document.getElementById("weapon-name").textContent = w.name;
  document.getElementById("attack-icon").textContent = w.icon;
  document.getElementById("wave-total").textContent = WAVES.length;
  document.getElementById("objective").textContent = "Defeat all enemies to unlock the house.";
  document.getElementById("pause-overlay").classList.add("hidden");
  updateHUD();

  lastTime = performance.now();
  levelStartTime = performance.now();
  requestAnimationFrame(loop);
}

/* ---------------------------------------------------------------------
   6. WAVE DEFINITIONS — exactly 3 scripted waves
   --------------------------------------------------------------------- */
const WAVES = [
  { count: 3, hp: 16, dmg: 3, speed: 50, boss: false },   // Wave 1: easy
  { count: 4, hp: 25, dmg: 5, speed: 62, boss: false },   // Wave 2: more, tougher, faster
  { count: 5, hp: 38, dmg: 7, speed: 78, boss: true }    // Wave 3: hardest + boss raider
];

function startNextWave() {
  const def = WAVES[waveIndex];
  waveActive = true;
  showBanner(`WAVE ${waveIndex + 1} / ${WAVES.length}`);

  for (let i = 0; i < def.count; i++) {
    spawnEnemy(def.hp, def.dmg, def.speed, false);
  }
  if (def.boss) {
    spawnEnemy(def.hp * 2.2, def.dmg * 1.15, def.speed * 0.75, true);
  }
  document.getElementById("wave-num").textContent = waveIndex + 1;
}

function spawnEnemy(hp, dmg, speed, isBoss) {
  const angle = Math.random() * Math.PI * 2;
  const dist = 520 + Math.random() * 260;
  let ex = clamp(player.x + Math.cos(angle) * dist, BOUNDARY_MARGIN + 20, WORLD_W - BOUNDARY_MARGIN - 20);
  let ey = clamp(player.y + Math.sin(angle) * dist, BOUNDARY_MARGIN + 20, WORLD_H - BOUNDARY_MARGIN - 20);
  enemies.push({
    x: ex, y: ey, facing: 0, state: "walk", walkT: Math.random() * 10, animT: 0,
    hp, maxHp: hp, speed: speed + Math.random() * 15, dmg,
    atkTimer: 0, hitTimer: 0, dying: false, deathT: 0,
    kx: 0, ky: 0, // knockback velocity
    isBoss, radius: isBoss ? 24 : 14, scale: isBoss ? 1.7 : 1
  });
}

function showBanner(text) {
  const el = document.getElementById("wave-banner");
  el.textContent = text;
  el.classList.remove("hidden");
  el.style.animation = "none";
  void el.offsetWidth;
  requestAnimationFrame(() => { el.style.animation = ""; });
  setTimeout(() => el.classList.add("hidden"), 2000);
}

/* ---------------------------------------------------------------------
   7. INPUT HANDLING
   --------------------------------------------------------------------- */
const keys = {};
const mouse = { x: 0, y: 0, worldX: 0, worldY: 0 };

window.addEventListener("keydown", e => {
  const k = e.key.toLowerCase();
  keys[k] = true;
  if (k === " ") { e.preventDefault(); tryAttack(); }
  if (k === "p") togglePause();
});
window.addEventListener("keyup", e => keys[e.key.toLowerCase()] = false);

canvas.addEventListener("mousemove", e => {
  const r = canvas.getBoundingClientRect();
  mouse.x = e.clientX - r.left;
  mouse.y = e.clientY - r.top;
});
canvas.addEventListener("mousedown", () => tryAttack());

document.getElementById("pause-btn").addEventListener("click", togglePause);
document.getElementById("resume-btn").addEventListener("click", togglePause);
document.getElementById("quit-btn").addEventListener("click", () => {
  gameRunning = false;
  document.getElementById("pause-overlay").classList.add("hidden");
  document.getElementById("game-screen").classList.add("hidden");
  document.getElementById("select-screen").classList.remove("hidden");
});

function togglePause() {
  if (!gameRunning) return;
  paused = !paused;
  document.getElementById("pause-overlay").classList.toggle("hidden", !paused);
  if (!paused) { lastTime = performance.now(); requestAnimationFrame(loop); }
}

/* ---------------------------------------------------------------------
   8. COMBAT
   --------------------------------------------------------------------- */
function tryAttack() {
  if (!gameRunning || paused || player.atkTimer > 0) return;
  player.atkTimer = player.atkCooldown;
  player.state = "attack";
  player.animT = 0;
  player.attackTimer = 0.18;

  const dx = mouse.worldX - player.x, dy = mouse.worldY - player.y;
  player.facing = Math.atan2(dy, dx);

  if (player.ranged) {
    projectiles.push({
      x: player.x, y: player.y - 38,
      vx: Math.cos(player.facing) * player.projSpeed, vy: Math.sin(player.facing) * player.projSpeed,
      dmg: player.dmg, life: 1.1
    });
  } else {
    enemies.forEach(en => {
      if (en.dying) return;
      const edx = en.x - player.x, edy = en.y - player.y;
      const dist = Math.hypot(edx, edy);
      if (dist <= player.atkRange) {
        damageEnemy(en, player.dmg, edx, edy, dist);
      }
    });
    triggerShake(0.15, 4);
  }
}

function damageEnemy(en, amount, dx, dy, dist) {
  if (en.dying) return;
  en.hp -= amount;
  en.state = "hit";
  en.hitTimer = 0.22;
  en.animT = 0;
  // knockback away from the hit source
  const d = dist || Math.hypot(dx, dy) || 1;
  en.kx = (dx / d) * 220;
  en.ky = (dy / d) * 220;
  spawnFloatText(en.x, en.y - 60, `-${Math.round(amount)}`, "");
  spawnHitParticles(en.x, en.y - 30);
  if (en.hp <= 0 && !en.dying) {
    en.dying = true;
    en.deathT = 0;
    en.state = "death";
  }
}

function spawnHitParticles(x, y) {
  for (let i = 0; i < 7; i++) {
    particles.push({
      x, y, vx: (Math.random() - 0.5) * 160, vy: (Math.random() - 1) * 160,
      life: 0.4, color: "#e8c34a"
    });
  }
}

function onEnemyKilled(en) {
  killCount++;
  score += en.isBoss ? 250 : 25;
  document.getElementById("enemies-left").textContent = enemies.filter(e => !e.dying).length;
  document.getElementById("score-num").textContent = score;
  if (Math.random() < 0.2 && !en.isBoss) pickups.push({ x: en.x, y: en.y, r: 10 });
  for (let i = 0; i < 10; i++) {
    particles.push({
      x: en.x, y: en.y - 20, vx: (Math.random() - 0.5) * 150, vy: (Math.random() - 1) * 150,
      life: 0.5, color: "#5a5450"
    });
  }
}

/* ---------------------------------------------------------------------
   9. UPDATE LOOP
   --------------------------------------------------------------------- */
function update(dt) {
  // --- player movement ---
  let mx = 0, my = 0;
  if (keys["w"] || keys["arrowup"]) my -= 1;
  if (keys["s"] || keys["arrowdown"]) my += 1;
  if (keys["a"] || keys["arrowleft"]) mx -= 1;
  if (keys["d"] || keys["arrowright"]) mx += 1;
  const moving = mx !== 0 || my !== 0;
  player.state = moving ? "walk" : "idle";
  if (moving) {
    const len = Math.hypot(mx, my);
    mx /= len; my /= len;
    player.x = clamp(player.x + mx * player.speed * dt, BOUNDARY_MARGIN, WORLD_W - BOUNDARY_MARGIN);
    player.y = clamp(player.y + my * player.speed * dt, BOUNDARY_MARGIN, WORLD_H - BOUNDARY_MARGIN);
    player.walkT += dt;
  }

  mouse.worldX = mouse.x + camera.x - canvas.width / 2;
  mouse.worldY = mouse.y + camera.y - canvas.height / 2;
  player.facing = Math.atan2(mouse.worldY - player.y, mouse.worldX - player.x);
  player.atkTimer = Math.max(0, player.atkTimer - dt);
  player.invuln = Math.max(0, player.invuln - dt);
  if (player.attackTimer > 0) {
    player.attackTimer -= dt;
    player.state = "attack";
  }
  if (player.hitTimer > 0) {
    player.hitTimer -= dt;
    player.state = "hit";
  }

  camera.x = clamp(player.x, canvas.width / 2, WORLD_W - canvas.width / 2);
  camera.y = clamp(player.y, canvas.height / 2, WORLD_H - canvas.height / 2);

  if (!waveActive) {
    waveClearTimer -= dt;
    if (waveClearTimer <= 0 && waveIndex < WAVES.length) {
      startNextWave();
      waveIndex++;
    }
  }

  enemies.forEach(en => {
    if (en.dying) {
      en.deathT += dt;
      return;
    }
    en.animT += dt;
    en.hitTimer = Math.max(0, en.hitTimer - dt);
    en.atkTimer = Math.max(0, en.atkTimer - dt);
    if (en.hitTimer > 0) {
      en.state = "hit";
      en.x = clamp(en.x + en.kx * dt, BOUNDARY_MARGIN, WORLD_W - BOUNDARY_MARGIN);
      en.y = clamp(en.y + en.ky * dt, BOUNDARY_MARGIN, WORLD_H - BOUNDARY_MARGIN);
      en.kx *= 0.82; en.ky *= 0.82;
      return;
    }
    const dx = player.x - en.x, dy = player.y - en.y;
    const dist = Math.hypot(dx, dy) || 1;
    en.facing = Math.atan2(dy, dx);
    if (dist > 52) {
      en.x = clamp(en.x + dx / dist * en.speed * dt, BOUNDARY_MARGIN, WORLD_W - BOUNDARY_MARGIN);
      en.y = clamp(en.y + dy / dist * en.speed * dt, BOUNDARY_MARGIN, WORLD_H - BOUNDARY_MARGIN);
      en.state = "walk";
      en.walkT += dt;
    } else if (en.atkTimer <= 0) {
      en.state = "attack";
      en.atkTimer = 1;
      if (player.invuln <= 0) {
        player.hp -= en.dmg;
        player.hitTimer = 0.2;
        player.invuln = 0.55;
        spawnFloatText(player.x, player.y - 60, `-${Math.round(en.dmg)}`, "");
        updateHUD();
        if (player.hp <= 0) endGame(false);
      }
    } else {
      en.state = "idle";
    }
  });

  projectiles.forEach(p => {
    p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
    enemies.forEach(en => {
      if (!en.dying && Math.hypot(en.x - p.x, en.y - p.y) < en.radius + 8) {
        damageEnemy(en, p.dmg, p.x - en.x, p.y - en.y, 1);
        p.life = 0;
      }
    });
  });
  projectiles = projectiles.filter(p => p.life > 0);

  particles.forEach(p => {
    p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 240 * dt; p.life -= dt;
  });
  particles = particles.filter(p => p.life > 0);
  enemies = enemies.filter(en => {
    if (en.dying && en.deathT >= 0.6) { onEnemyKilled(en); return false; }
    return true;
  });

  if (waveActive && enemies.length === 0) {
    waveActive = false;
    document.getElementById("wave-banner").textContent = "WAVE COMPLETE";
    if (waveIndex >= WAVES.length) {
      house.unlocked = true;
      document.getElementById("objective").textContent = "House unlocked. Reach the house to complete the level.";
    } else waveClearTimer = 1.4;
  }
  if (house.unlocked && Math.hypot(player.x - house.x, player.y - house.y) < 110) showLevelComplete();
  if (shake.t > 0) shake.t -= dt;
  updateHUD();
}

function clamp(value, min, max) { return Math.max(min, Math.min(max, value)); }

function render() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const offsetX = shake.t > 0 ? (Math.random() - 0.5) * shake.mag : 0;
  const offsetY = shake.t > 0 ? (Math.random() - 0.5) * shake.mag : 0;
  ctx.save();
  ctx.translate(canvas.width / 2 - camera.x + offsetX, canvas.height / 2 - camera.y + offsetY);
  drawForestGround();
  world.props.forEach(drawForestProp);
  world.trees.forEach(drawTree);
  drawHouse();
  pickups.forEach(drawPickup);
  enemies.forEach(en => drawSoldier(ctx, en.x, en.y, en.facing, en.state, en.walkT, "enemy", "#6b6258", en.animT, en.scale, true, en.deathT));
  drawPlayer();
  projectiles.forEach(drawProjectile);
  particles.forEach(drawParticle);
  ctx.restore();
  updateAttackRing();
  drawMinimap();
}

function drawHouse() {
  ctx.save(); ctx.translate(house.x, house.y);
  ctx.fillStyle = "rgba(0,0,0,.35)"; ctx.beginPath(); ctx.ellipse(0, 34, 86, 18, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#7a5138"; ctx.fillRect(-62, -48, 124, 82);
  ctx.fillStyle = "#482f2a"; ctx.beginPath(); ctx.moveTo(-78, -45); ctx.lineTo(0, -105); ctx.lineTo(78, -45); ctx.closePath(); ctx.fill();
  ctx.fillStyle = house.unlocked ? "#d0a34f" : "#202726"; ctx.fillRect(-14, -12, 28, 46);
  ctx.fillStyle = house.unlocked ? "#f5d477" : "#bd574d"; ctx.fillRect(10, 8, 5, 5);
  ctx.fillStyle = "#d8c393"; ctx.fillRect(-43, -25, 24, 20); ctx.fillRect(19, -25, 24, 20);
  ctx.fillStyle = house.unlocked ? "#e8c34a" : "#e64545"; ctx.font = "700 12px sans-serif"; ctx.textAlign = "center"; ctx.fillText(house.unlocked ? "OPEN" : "LOCKED", 0, 56);
  ctx.restore();
}

function drawMinimap() {
  minimapCtx.clearRect(0, 0, minimap.width, minimap.height);
  minimapCtx.fillStyle = "#132a1b"; minimapCtx.fillRect(0, 0, minimap.width, minimap.height);
  minimapCtx.strokeStyle = "#b99337"; minimapCtx.strokeRect(2, 2, minimap.width - 4, minimap.height - 4);
  const sx = minimap.width / WORLD_W, sy = minimap.height / WORLD_H;
  minimapCtx.fillStyle = house.unlocked ? "#e8c34a" : "#a96855"; minimapCtx.fillRect(house.x * sx - 5, house.y * sy - 5, 10, 10);
  minimapCtx.fillStyle = "#e64545"; enemies.forEach(en => { if (!en.dying) minimapCtx.fillRect(en.x * sx - 2, en.y * sy - 2, 4, 4); });
  minimapCtx.fillStyle = "#7fd858"; minimapCtx.beginPath(); minimapCtx.arc(player.x * sx, player.y * sy, 4, 0, Math.PI * 2); minimapCtx.fill();
}

function showLevelComplete() {
  if (!gameRunning) return;
  gameRunning = false;
  document.getElementById("game-screen").classList.add("hidden");
  document.getElementById("level-complete-screen").classList.remove("hidden");
  const seconds = Math.floor((performance.now() - levelStartTime) / 1000);
  document.getElementById("level-complete-stats").textContent = `Enemies Defeated: ${killCount} | Time Taken: ${seconds}s`;
}

function drawForestGround() {
  ctx.fillStyle = "#183923";
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);
  ctx.fillStyle = "rgba(53,105,57,0.35)";
  for (let x = 80; x < WORLD_W; x += 180) {
    for (let y = 80; y < WORLD_H; y += 160) {
      ctx.beginPath(); ctx.arc(x + (y % 70), y, 65, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.strokeStyle = "#b99337"; ctx.lineWidth = 8;
  ctx.strokeRect(BOUNDARY_MARGIN, BOUNDARY_MARGIN, WORLD_W - BOUNDARY_MARGIN * 2, WORLD_H - BOUNDARY_MARGIN * 2);
}

function drawForestProp(prop) {
  ctx.save(); ctx.translate(prop.x, prop.y); ctx.rotate(prop.rot);
  if (prop.kind === "bush") {
    ctx.fillStyle = "#32643c"; ctx.beginPath(); ctx.arc(0, 0, prop.r, 0, Math.PI * 2); ctx.fill();
  } else if (prop.kind === "rock") {
    ctx.fillStyle = "#566253"; ctx.beginPath(); ctx.ellipse(0, 3, prop.r, prop.r * 0.65, 0, 0, Math.PI * 2); ctx.fill();
  } else if (prop.kind === "grass") {
    ctx.strokeStyle = "#83ad67"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, 5); ctx.lineTo(-5, -8); ctx.moveTo(0, 5); ctx.lineTo(5, -10); ctx.stroke();
  } else {
    ctx.fillStyle = "#5e4129"; ctx.fillRect(-prop.r, -3, prop.r * 2, 6);
  }
  ctx.restore();
}

function drawTree(tree) {
  ctx.save(); ctx.translate(tree.x, tree.y);
  ctx.fillStyle = "#382b20"; ctx.fillRect(-7, -tree.h * 0.35, 14, tree.h);
  ctx.fillStyle = tree.interior ? "#173c25" : "#102a1a";
  ctx.beginPath(); ctx.arc(0, -tree.h, 30, 0, Math.PI * 2); ctx.arc(-23, -tree.h + 15, 24, 0, Math.PI * 2); ctx.arc(24, -tree.h + 14, 25, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawPlayer() {
  drawSoldier(ctx, player.x, player.y, player.facing, player.state, player.walkT, player.weapon, player.accent, player.animT, 1.15, false);
}

function drawProjectile(p) {
  ctx.fillStyle = WEAPON_TYPES[selectedWeapon].accent;
  ctx.beginPath(); ctx.arc(p.x, p.y, 5, 0, Math.PI * 2); ctx.fill();
}

function drawPickup(p) {
  ctx.fillStyle = "#76bd72"; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#d8edbb"; ctx.fillRect(p.x - 2, p.y - 7, 4, 14);
}

function drawParticle(p) {
  ctx.globalAlpha = Math.max(0, p.life / 0.5); ctx.fillStyle = p.color;
  ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
}

function updateAttackRing() {
  const ring = document.getElementById("attack-cd-ring");
  if (ring) ring.style.setProperty("--cooldown", `${player.atkTimer / player.atkCooldown * 360}deg`);
}

function updateHUD() {
  document.getElementById("hp-fill").style.width = `${Math.max(0, player.hp / player.maxHp * 100)}%`;
  document.getElementById("hp-text").textContent = `❤ ${Math.ceil(Math.max(0, player.hp))} / ${player.maxHp}`;
  document.getElementById("enemies-left").textContent = enemies.filter(e => !e.dying).length;
  document.getElementById("score-num").textContent = score;
}

function spawnFloatText(x, y, text, cls) {
  const el = document.createElement("div");
  el.className = "float-text" + (cls ? ` ${cls}` : "");
  el.textContent = text;
  el.style.left = `${x - camera.x + canvas.width / 2}px`;
  el.style.top = `${y - camera.y + canvas.height / 2}px`;
  document.getElementById("float-layer").appendChild(el);
  setTimeout(() => el.remove(), 900);
}

function triggerShake(duration, magnitude) { shake.t = duration; shake.mag = magnitude; }

function updateAttackState() {
  if (player.attackTimer <= 0 && player.hitTimer <= 0) player.state = "idle";
}

function loop(now) {
  if (!gameRunning || paused) return;
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  update(dt); updateAttackState(); render();
  requestAnimationFrame(loop);
}

function endGame(victory) {
  gameRunning = false;
  document.getElementById("game-screen").classList.add("hidden");
  const screen = document.getElementById(victory ? "victory-screen" : "gameover-screen");
  screen.classList.remove("hidden");
  document.getElementById(victory ? "victory-stats" : "gameover-stats").textContent = `Enemies defeated: ${killCount} | Score: ${score}`;
}
