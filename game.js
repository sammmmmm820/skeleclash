const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

const keys = {};
let gameOver = false;
let level = 1;
let score = 0;
let levelMessage = "";
let levelMessageTimer = 0;

const chicken = {
  x: 480, y: 270, radius: 18, speed: 260,
  hp: 100, maxHp: 100, facing: 1,
  weapon: "Egg Blaster", fireRate: 0.28, fireTimer: 0,
  invincible: 0
};

const weapons = [
  { name: "Egg Blaster", damage: 12, speed: 520, size: 7, color: "#fff7d6", cooldown: 0.28 },
  { name: "Bone Bow", damage: 22, speed: 610, size: 5, color: "#eeeeee", cooldown: 0.18 },
  { name: "Drumstick Cannon", damage: 45, speed: 430, size: 11, color: "#b56a45", cooldown: 0.65 }
];

let enemies = [];
let projectiles = [];
let pickups = [];
let particles = [];

function spawnEnemy() {
  const side = Math.floor(Math.random() * 4);
  let x, y;
  if (side === 0) { x = 20; y = Math.random() * canvas.height; }
  if (side === 1) { x = canvas.width - 20; y = Math.random() * canvas.height; }
  if (side === 2) { x = Math.random() * canvas.width; y = 20; }
  if (side === 3) { x = Math.random() * canvas.width; y = canvas.height - 20; }
  const hp = 35 + level * 8;
  enemies.push({ x, y, radius: 17, hp, maxHp: hp, speed: 42 + level * 4 });
}

function startLevel() {
  enemies = [];
  projectiles = [];
  pickups = [];
  chicken.x = canvas.width / 2;
  chicken.y = canvas.height / 2;
  chicken.hp = chicken.maxHp;
  const count = 5 + level * 3;
  for (let i = 0; i < count; i++) spawnEnemy();
  levelMessage = `LEVEL ${level}`;
  levelMessageTimer = 2;
}

function shoot() {
  if (chicken.fireTimer > 0 || gameOver) return;
  const weapon = weapons.find(w => w.name === chicken.weapon);
  const direction = chicken.facing;
  projectiles.push({
    x: chicken.x + direction * 24,
    y: chicken.y,
    vx: direction * weapon.speed,
    vy: 0,
    radius: weapon.size,
    damage: weapon.damage,
    color: weapon.color
  });
  chicken.fireTimer = weapon.cooldown;
}

function switchWeapon(index) {
  const weapon = weapons[index];
  if (!weapon) return;
  chicken.weapon = weapon.name;
  chicken.fireRate = weapon.cooldown;
}

window.addEventListener("keydown", (event) => {
  keys[event.key.toLowerCase()] = true;
  if (event.key === " " || event.code === "Space") shoot();
  if (event.key === "1") switchWeapon(0);
  if (event.key === "2") switchWeapon(1);
  if (event.key === "3") switchWeapon(2);

  // Secret keybind cheats
  if (event.key === "h") chicken.hp = chicken.maxHp;
  if (event.key === "g") enemies = [];
  if (event.key === "b") {
    chicken.maxHp = 999;
    chicken.hp = 999;
  }
  if (event.key === "n") level++;
  if (event.key === "r" && gameOver) {
    score = 0; level = 1; gameOver = false; startLevel();
  }
});
window.addEventListener("keyup", (event) => keys[event.key.toLowerCase()] = false);
canvas.addEventListener("mousedown", shoot);

function hitParticle(x, y, color = "#f4d35e") {
  for (let i = 0; i < 8; i++) {
    particles.push({ x, y, vx: (Math.random() - 0.5) * 160, vy: (Math.random() - 0.5) * 160, life: 0.5, color });
  }
}

function update(dt) {
  if (gameOver) return;
  chicken.fireTimer = Math.max(0, chicken.fireTimer - dt);
  chicken.invincible = Math.max(0, chicken.invincible - dt);
  levelMessageTimer = Math.max(0, levelMessageTimer - dt);

  let dx = 0, dy = 0;
  if (keys.a || keys.arrowleft) dx--;
  if (keys.d || keys.arrowright) dx++;
  if (keys.w || keys.arrowup) dy--;
  if (keys.s || keys.arrowdown) dy++;
  if (dx) chicken.facing = Math.sign(dx);
  if (dx || dy) {
    const length = Math.hypot(dx, dy);
    chicken.x += dx / length * chicken.speed * dt;
    chicken.y += dy / length * chicken.speed * dt;
  }
  chicken.x = Math.max(chicken.radius, Math.min(canvas.width - chicken.radius, chicken.x));
  chicken.y = Math.max(chicken.radius, Math.min(canvas.height - chicken.radius, chicken.y));

  for (const enemy of enemies) {
    const ex = chicken.x - enemy.x;
    const ey = chicken.y - enemy.y;
    const distance = Math.hypot(ex, ey) || 1;
    enemy.x += ex / distance * enemy.speed * dt;
    enemy.y += ey / distance * enemy.speed * dt;

    if (distance < enemy.radius + chicken.radius && chicken.invincible <= 0) {
      chicken.hp -= 12;
      chicken.invincible = 0.8;
      hitParticle(chicken.x, chicken.y, "#ff5a5f");
      if (chicken.hp <= 0) {
        chicken.hp = 0;
        gameOver = true;
      }
    }
  }

  for (const projectile of projectiles) {
    projectile.x += projectile.vx * dt;
    projectile.y += projectile.vy * dt;
  }

  for (let pi = projectiles.length - 1; pi >= 0; pi--) {
    const projectile = projectiles[pi];
    let removed = projectile.x < -30 || projectile.x > canvas.width + 30 || projectile.y < -30 || projectile.y > canvas.height + 30;
    for (let ei = enemies.length - 1; ei >= 0; ei--) {
      const enemy = enemies[ei];
      if (Math.hypot(projectile.x - enemy.x, projectile.y - enemy.y) < projectile.radius + enemy.radius) {
        enemy.hp -= projectile.damage;
        hitParticle(projectile.x, projectile.y);
        removed = true;
        if (enemy.hp <= 0) {
          enemies.splice(ei, 1);
          score += 100;
          if (Math.random() < 0.18) {
            const weaponIndex = 1 + Math.floor(Math.random() * 2);
            pickups.push({ x: enemy.x, y: enemy.y, radius: 12, weapon: weaponIndex, life: 12 });
          }
        }
        break;
      }
    }
    if (removed) projectiles.splice(pi, 1);
  }

  for (let i = pickups.length - 1; i >= 0; i--) {
    const pickup = pickups[i];
    pickup.life -= dt;
    if (Math.hypot(pickup.x - chicken.x, pickup.y - chicken.y) < pickup.radius + chicken.radius) {
      switchWeapon(pickup.weapon);
      pickups.splice(i, 1);
    } else if (pickup.life <= 0) pickups.splice(i, 1);
  }

  for (let i = particles.length - 1; i >= 0; i--) {
    const particle = particles[i];
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.life -= dt;
    if (particle.life <= 0) particles.splice(i, 1);
  }

  if (enemies.length === 0) {
    level++;
    startLevel();
  }
}

function drawChicken() {
  ctx.save();
  ctx.translate(chicken.x, chicken.y);
  ctx.scale(chicken.facing, 1);
  ctx.fillStyle = chicken.invincible > 0 && Math.floor(chicken.invincible * 12) % 2 ? "#ffaaaa" : "#fffbe7";
  ctx.beginPath(); ctx.arc(0, 0, 18, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#ffb703";
  ctx.beginPath(); ctx.moveTo(16, -5); ctx.lineTo(29, 0); ctx.lineTo(16, 5); ctx.fill();
  ctx.fillStyle = "#e63946";
  ctx.beginPath(); ctx.arc(-8, -17, 6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#111";
  ctx.beginPath(); ctx.arc(7, -5, 2.5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawSkeleton(enemy) {
  ctx.fillStyle = "#f1eee2";
  ctx.beginPath(); ctx.arc(enemy.x, enemy.y - 8, 12, 0, Math.PI * 2); ctx.fill();
  ctx.fillRect(enemy.x - 7, enemy.y + 4, 14, 18);
  ctx.fillStyle = "#111";
  ctx.beginPath(); ctx.arc(enemy.x - 4, enemy.y - 11, 2, 0, Math.PI * 2); ctx.arc(enemy.x + 4, enemy.y - 11, 2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#333";
  ctx.fillRect(enemy.x - 5, enemy.y - 1, 10, 3);

  ctx.fillStyle = "#0008";
  ctx.fillRect(enemy.x - 18, enemy.y - 27, 36, 4);
  ctx.fillStyle = "#f85149";
  ctx.fillRect(enemy.x - 18, enemy.y - 27, 36 * (enemy.hp / enemy.maxHp), 4);
}

function draw() {
  ctx.fillStyle = "#76b852";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#64a94b";
  for (let x = 40; x < canvas.width; x += 80) {
    for (let y = 40; y < canvas.height; y += 80) ctx.fillRect(x, y, 4, 4);
  }

  for (const pickup of pickups) {
    ctx.fillStyle = "#ffd166";
    ctx.beginPath(); ctx.arc(pickup.x, pickup.y, pickup.radius, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#4a2c2a";
    ctx.font = "bold 12px Arial";
    ctx.textAlign = "center";
    ctx.fillText("W", pickup.x, pickup.y + 4);
  }

  for (const projectile of projectiles) {
    ctx.fillStyle = projectile.color;
    ctx.beginPath(); ctx.arc(projectile.x, projectile.y, projectile.radius, 0, Math.PI * 2); ctx.fill();
  }
  for (const enemy of enemies) drawSkeleton(enemy);
  for (const particle of particles) {
    ctx.globalAlpha = Math.max(0, particle.life * 2);
    ctx.fillStyle = particle.color;
    ctx.fillRect(particle.x, particle.y, 5, 5);
  }
  ctx.globalAlpha = 1;
  drawChicken();

  ctx.fillStyle = "#000b";
  ctx.fillRect(12, 12, 220, 82);
  ctx.fillStyle = "#fff";
  ctx.textAlign = "left";
  ctx.font = "bold 18px Arial";
  ctx.fillText(`Level: ${level}`, 24, 38);
  ctx.fillText(`Score: ${score}`, 24, 62);
  ctx.fillText(`Weapon: ${chicken.weapon}`, 24, 86);

  ctx.fillStyle = "#000b";
  ctx.fillRect(canvas.width - 220, 12, 208, 22);
  ctx.fillStyle = "#e63946";
  ctx.fillRect(canvas.width - 216, 16, 200 * (chicken.hp / chicken.maxHp), 14);

  if (levelMessageTimer > 0) {
    ctx.fillStyle = `rgba(20, 20, 20, ${Math.min(1, levelMessageTimer)})`;
    ctx.textAlign = "center";
    ctx.font = "bold 48px Arial";
    ctx.fillText(levelMessage, canvas.width / 2, canvas.height / 2);
  }

  if (gameOver) {
    ctx.fillStyle = "#000d";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#fff";
    ctx.textAlign = "center";
    ctx.font = "bold 58px Arial";
    ctx.fillText("GAME OVER", canvas.width / 2, canvas.height / 2 - 25);
    ctx.font = "24px Arial";
    ctx.fillText(`Final score: ${score}`, canvas.width / 2, canvas.height / 2 + 20);
    ctx.fillText("Press R to restart", canvas.width / 2, canvas.height / 2 + 60);
  }
}

let lastTime = performance.now();
function gameLoop(now) {
  const dt = Math.min((now - lastTime) / 1000, 0.033);
  lastTime = now;
  update(dt);
  draw();
  requestAnimationFrame(gameLoop);
}

startLevel();
requestAnimationFrame(gameLoop);
