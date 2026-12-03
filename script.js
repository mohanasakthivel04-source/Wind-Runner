
const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

const W = 900;
const H = 500;
const FLOOR = 425;

const $ = id => document.getElementById(id);

let player;
let coins = [];
let obstacles = [];
let shields = [];
let leaves = [];

let score = 0;
let health = 3;
let level = 1;

let speed = 4;
let camera = 0;
let levelDistance = 0;
const LEVEL_DURATION = 12000;

let gameState = "loading";
let soundOn = true;
let audioContext = null;
let leftPressed = false;
let rightPressed = false;
let hitCooldown = 0;
let animationId = null;
let lastObstacleX = 900;
let lastCoinX = 650;
let lastShieldX = 1800;
let transitionTimer = 0;

// ---------- LOADING SCREEN ----------

function loadingScreen() {
  let progress = 0;

  const loadingTimer = setInterval(() => {
    progress += Math.floor(Math.random() * 5) + 2;

    if (progress >= 100) {
      progress = 100;
      clearInterval(loadingTimer);

      $("loadingBar").style.width = "100%";
      $("loadingText").textContent = "Loading... 100%";

      setTimeout(() => {
        $("loadingArea").hidden = true;
        $("startBtn").hidden = false;
        $("instructions").hidden = false;
        $("subtitle").textContent = "YOUR ADVENTURE STARTS HERE";
        gameState = "menu";
      }, 500);
    } else {
      $("loadingBar").style.width = progress + "%";
      $("loadingText").textContent = "Loading... " + progress + "%";
    }
  }, 100);
}

// ---------- AUDIO ----------

function initAudio() {
  if (!audioContext) {
    const AudioClass = window.AudioContext || window.webkitAudioContext;
    if (AudioClass) audioContext = new AudioClass();
  }

  if (audioContext?.state === "suspended") {
    audioContext.resume();
  }
}

function playSound(type) {
  if (!soundOn || !audioContext) return;

  const sounds = {
    jump: [350, 650],
    coin: [700, 1100],
    hit: [180, 80],
    shield: [500, 950],
    level: [400, 850],
    gameover: [280, 70]
  };

  const frequencies = sounds[type] || [400, 600];
  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();

  oscillator.connect(gain);
  gain.connect(audioContext.destination);

  oscillator.type = "sine";
  oscillator.frequency.setValueAtTime(
    frequencies[0],
    audioContext.currentTime
  );
  oscillator.frequency.linearRampToValueAtTime(
    frequencies[1],
    audioContext.currentTime + 0.18
  );

  gain.gain.setValueAtTime(0.12, audioContext.currentTime);
  gain.gain.exponentialRampToValueAtTime(
    0.001,
    audioContext.currentTime + 0.22
  );

  oscillator.start();
  oscillator.stop(audioContext.currentTime + 0.23);
}

$("soundBtn").addEventListener("click", () => {
  soundOn = !soundOn;
  $("soundBtn").textContent = soundOn ? "🔊" : "🔇";
  if (soundOn) initAudio();
});

// ---------- GAME SETUP ----------

function resetGame() {
  player = {
    x: 130,
    y: FLOOR - 78,
    width: 48,
    height: 78,
    velocityY: 0,
    jumping: false,
    hasShield: false,
    shieldTime: 0,
    animation: 0
  };

  coins = [];
  obstacles = [];
  shields = [];
  leaves = [];

  score = 0;
  health = 3;
  level = 1;
  speed = 4;

  camera = 0;
  levelDistance = 0;
  hitCooldown = 0;

  lastObstacleX = 900 + 4 * 430;
  lastCoinX = 650 + 4 * 300;
  lastShieldX = 1800;

  for (let i = 0; i < 5; i++) {
    obstacles.push({
      x: 900 + i * 430,
      width: 40 + Math.random() * 12,
      height: 40 + Math.random() * 18,
      type: Math.random() > 0.5 ? "spike" : "rock"
    });

    coins.push({
      x: 650 + i * 300,
      y: FLOOR - 100 - Math.random() * 35,
      collected: false
    });
  }

  shields.push({
    x: 1800,
    y: FLOOR - 105,
    collected: false
  });

  updateUI();
}

function updateUI() {
  $("score").textContent = score;
  $("health").textContent = health;
  $("level").textContent = level;
}

// ---------- BACKGROUND ----------

function drawBackground() {
  const sky = ctx.createLinearGradient(0, 0, 0, H);

  if (level === 1) {
    sky.addColorStop(0, "#62c6ef");
    sky.addColorStop(0.55, "#b9e9f4");
    sky.addColorStop(1, "#e5e5ba");
  } else {
    sky.addColorStop(0, "#483b78");
    sky.addColorStop(0.55, "#c16d75");
    sky.addColorStop(1, "#f5b477");
  }

  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  // Sun
  ctx.fillStyle = level === 1 ? "#fff3ae" : "#ffd29b";
  ctx.beginPath();
  ctx.arc(735, 100, 43, 0, Math.PI * 2);
  ctx.fill();

  // Clouds
  drawCloud(120 - camera * 0.08 % 1050, 90);
  drawCloud(450 - camera * 0.06 % 1100, 145);
  drawCloud(850 - camera * 0.08 % 1100, 75);

  // Distant mountain range
  ctx.fillStyle = level === 1 ? "#83b7a0" : "#755278";
  ctx.beginPath();
  ctx.moveTo(0, 330);

  for (let x = 0; x <= W; x += 45) {
    const y = 270 + Math.sin((x + camera * 0.12) * 0.012) * 35;
    ctx.lineTo(x, y);
  }

  ctx.lineTo(W, FLOOR);
  ctx.lineTo(0, FLOOR);
  ctx.fill();

  // Near hills
  ctx.fillStyle = level === 1 ? "#4c9663" : "#59416c";
  ctx.beginPath();
  ctx.moveTo(0, 360);

  for (let x = 0; x <= W; x += 35) {
    const y = 315 + Math.sin((x + camera * 0.22) * 0.014) * 25;
    ctx.lineTo(x, y);
  }

  ctx.lineTo(W, FLOOR);
  ctx.lineTo(0, FLOOR);
  ctx.fill();

  // Forest trees
  for (let i = 0; i < 10; i++) {
    const x = ((i * 125 - camera * 0.4) % 1250 + 1250) % 1250 - 100;
    drawTree(x, 300, i);
  }

  // Grass floor
  ctx.fillStyle = level === 1 ? "#3b873d" : "#48364e";
  ctx.fillRect(0, FLOOR, W, H - FLOOR);

  ctx.fillStyle = level === 1 ? "#795437" : "#70505b";
  ctx.fillRect(0, FLOOR + 13, W, H - FLOOR);

  // Road markings
  ctx.fillStyle = level === 1 ? "#d0b77d" : "#d3a08b";

  for (let x = -((camera * 1.3) % 100); x < W; x += 100) {
    ctx.fillRect(x, FLOOR + 30, 48, 5);
  }

  // Grass blades
  ctx.strokeStyle = level === 1 ? "#a1d66d" : "#b58a91";
  ctx.lineWidth = 2;

  for (let x = -((camera * 0.8) % 35); x < W; x += 35) {
    ctx.beginPath();
    ctx.moveTo(x, FLOOR + 1);
    ctx.lineTo(x + 4, FLOOR - 7);
    ctx.stroke();
  }
}

function drawCloud(x, y) {
  ctx.fillStyle = "rgba(255,255,255,0.75)";
  ctx.beginPath();
  ctx.arc(x, y, 18, 0, Math.PI * 2);
  ctx.arc(x + 23, y - 10, 24, 0, Math.PI * 2);
  ctx.arc(x + 49, y, 18, 0, Math.PI * 2);
  ctx.fill();
}

function drawTree(x, y, index) {
  const color = level === 1
    ? ["#246444", "#34794b", "#2d7042"][index % 3]
    : ["#493b61", "#68466b", "#80516c"][index % 3];

  ctx.fillStyle = "#68452f";
  ctx.fillRect(x + 22, y - 55, 13, 95);

  ctx.fillStyle = color;

  ctx.beginPath();
  ctx.arc(x + 28, y - 75, 38, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.arc(x, y - 50, 28, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.arc(x + 55, y - 48, 28, 0, Math.PI * 2);
  ctx.fill();
}

// ---------- FLYING LEAVES ----------

function drawLeaves() {
  if (Math.random() < 0.12) {
    leaves.push({
      x: W + 10,
      y: 50 + Math.random() * 270,
      size: 5 + Math.random() * 7,
      speed: 2 + Math.random() * 3,
      angle: Math.random() * 6
    });
  }

  for (let i = leaves.length - 1; i >= 0; i--) {
    const leaf = leaves[i];

    leaf.x -= leaf.speed;
    leaf.y += Math.sin(leaf.angle) * 0.8;
    leaf.angle += 0.08;

    ctx.save();
    ctx.translate(leaf.x, leaf.y);
    ctx.rotate(leaf.angle);

    ctx.fillStyle = level === 1 ? "#dca83e" : "#efad99";
    ctx.beginPath();
    ctx.ellipse(0, 0, leaf.size, leaf.size / 2, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    if (leaf.x < -30) leaves.splice(i, 1);
  }
}

// ---------- NEW 2D CARTOON BOY ----------

function drawBoy() {
  const x = player.x;
  const y = player.y;
  const run = Math.sin(player.animation) * 8;
  const armRun = Math.sin(player.animation + Math.PI) * 9;

  // Shadow
  ctx.fillStyle = "rgba(0,0,0,0.23)";
  ctx.beginPath();
  ctx.ellipse(x + 25, FLOOR + 4, 28, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();

  // Shield aura
  if (player.hasShield) {
    ctx.strokeStyle = "rgba(75,220,255,.8)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(x + 25, y + 38, 48, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Back leg
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = "#25354c";
  ctx.lineWidth = 12;

  ctx.beginPath();
  ctx.moveTo(x + 20, y + 49);
  ctx.lineTo(x + 15 + run, y + 66);
  ctx.lineTo(x + 8 + run, y + 72);
  ctx.stroke();

  // Front leg
  ctx.beginPath();
  ctx.moveTo(x + 31, y + 49);
  ctx.lineTo(x + 35 - run, y + 66);
  ctx.lineTo(x + 44 - run, y + 72);
  ctx.stroke();

  // Shoes
  ctx.fillStyle = "#202936";
  ctx.beginPath();
  ctx.roundRect(x - 1 + run, y + 67, 20, 10, 5);
  ctx.fill();

  ctx.fillStyle = "#f0f0e9";
  ctx.fillRect(x + 3 + run, y + 71, 12, 2);

  ctx.fillStyle = "#202936";
  ctx.beginPath();
  ctx.roundRect(x + 32 - run, y + 67, 20, 10, 5);
  ctx.fill();

  ctx.fillStyle = "#f0f0e9";
  ctx.fillRect(x + 37 - run, y + 71, 11, 2);

  // Back arm
  ctx.strokeStyle = "#d99c72";
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(x + 13, y + 27);
  ctx.lineTo(x + 4 + armRun, y + 44);
  ctx.stroke();

  // Body shirt
  ctx.fillStyle = "#176db3";
  ctx.beginPath();
  ctx.roundRect(x + 9, y + 22, 34, 35, 9);
  ctx.fill();

  // Shirt highlight
  ctx.strokeStyle = "#57a9e8";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x + 16, y + 27);
  ctx.lineTo(x + 16, y + 48);
  ctx.stroke();

  // Shirt collar
  ctx.fillStyle = "#e7f1fa";
  ctx.beginPath();
  ctx.moveTo(x + 20, y + 22);
  ctx.lineTo(x + 26, y + 29);
  ctx.lineTo(x + 32, y + 22);
  ctx.fill();

  // Front arm
  ctx.strokeStyle = "#e5ad83";
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(x + 39, y + 28);
  ctx.lineTo(x + 47 + armRun, y + 43);
  ctx.stroke();

  // Neck
  ctx.fillStyle = "#d99c72";
  ctx.fillRect(x + 21, y + 15, 13, 12);

  // Face
  ctx.fillStyle = "#e6b18a";
  ctx.beginPath();
  ctx.ellipse(x + 28, y + 13, 14, 16, 0, 0, Math.PI * 2);
  ctx.fill();

  // Ear
  ctx.beginPath();
  ctx.arc(x + 42, y + 14, 4, 0, Math.PI * 2);
  ctx.fill();

  // Hair
  ctx.fillStyle = "#29201b";
  ctx.beginPath();
  ctx.moveTo(x + 14, y + 14);
  ctx.quadraticCurveTo(x + 9, y - 3, x + 24, y - 3);
  ctx.quadraticCurveTo(x + 41, y - 7, x + 43, y + 8);
  ctx.lineTo(x + 40, y + 12);
  ctx.quadraticCurveTo(x + 32, y + 3, x + 26, y + 8);
  ctx.quadraticCurveTo(x + 19, y + 4, x + 14, y + 14);
  ctx.fill();

  // Hair fringe
  ctx.beginPath();
  ctx.moveTo(x + 15, y + 7);
  ctx.quadraticCurveTo(x + 23, y - 1, x + 28, y + 8);
  ctx.quadraticCurveTo(x + 34, y + 1, x + 39, y + 10);
  ctx.lineTo(x + 17, y + 13);
  ctx.fill();

  // Eye
  ctx.fillStyle = "#201c1b";
  ctx.beginPath();
  ctx.arc(x + 34, y + 14, 2, 0, Math.PI * 2);
  ctx.fill();

  // Eyebrow
  ctx.strokeStyle = "#33221d";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x + 30, y + 9);
  ctx.lineTo(x + 36, y + 9);
  ctx.stroke();

  // Nose
  ctx.strokeStyle = "#bd805f";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x + 40, y + 16);
  ctx.lineTo(x + 42, y + 19);
  ctx.stroke();

  // Mouth
  ctx.strokeStyle = "#8e5143";
  ctx.beginPath();
  ctx.moveTo(x + 34, y + 24);
  ctx.quadraticCurveTo(x + 38, y + 26, x + 41, y + 23);
  ctx.stroke();

  // Hair shine
  ctx.strokeStyle = "rgba(255,255,255,.16)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x + 21, y + 2);
  ctx.quadraticCurveTo(x + 30, y - 2, x + 35, y + 3);
  ctx.stroke();

  ctx.restore();
}

// ---------- COINS ----------

function drawCoins() {
  coins.forEach(coin => {
    if (coin.collected) return;

    const x = coin.x - camera;
    const y = coin.y;

    ctx.save();
    ctx.translate(x, y);

    const width = 8 + Math.abs(Math.sin(Date.now() * 0.006)) * 5;

    ctx.fillStyle = "#e99a08";
    ctx.beginPath();
    ctx.ellipse(0, 0, width, 14, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#ffd83c";
    ctx.beginPath();
    ctx.ellipse(-2, -2, width * 0.7, 11, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "#fff0a1";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, width * 0.5, 8, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.restore();
  });
}

// ---------- OBSTACLES ----------

function drawObstacles() {
  obstacles.forEach(ob => {
    const x = ob.x - camera;

    if (ob.type === "spike") {
      ctx.fillStyle = "#7e2525";
      ctx.beginPath();
      ctx.moveTo(x, FLOOR);
      ctx.lineTo(x + ob.width / 2, FLOOR - ob.height);
      ctx.lineTo(x + ob.width, FLOOR);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = "#e64d42";
      ctx.beginPath();
      ctx.moveTo(x + 5, FLOOR - 3);
      ctx.lineTo(x + ob.width / 2, FLOOR - ob.height);
      ctx.lineTo(x + ob.width * 0.7, FLOOR - 3);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillStyle = "#494c51";
      ctx.beginPath();
      ctx.moveTo(x, FLOOR);
      ctx.lineTo(x + 5, FLOOR - ob.height * 0.7);
      ctx.lineTo(x + ob.width * 0.35, FLOOR - ob.height);
      ctx.lineTo(x + ob.width * 0.8, FLOOR - ob.height * 0.8);
      ctx.lineTo(x + ob.width, FLOOR);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = "#777b80";
      ctx.beginPath();
      ctx.moveTo(x + 9, FLOOR - ob.height * 0.65);
      ctx.lineTo(x + ob.width * 0.35, FLOOR - ob.height + 7);
      ctx.lineTo(x + ob.width * 0.48, FLOOR - ob.height * 0.55);
      ctx.closePath();
      ctx.fill();
    }
  });
}

// ---------- SHIELDS ----------

function drawShields() {
  shields.forEach(shield => {
    if (shield.collected) return;

    const x = shield.x - camera;
    const y = shield.y;

    ctx.fillStyle = "#3cc9ed";
    ctx.beginPath();
    ctx.moveTo(x, y - 19);
    ctx.lineTo(x + 16, y - 10);
    ctx.lineTo(x + 13, y + 10);
    ctx.lineTo(x, y + 20);
    ctx.lineTo(x - 13, y + 10);
    ctx.lineTo(x - 16, y - 10);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = "#e7ffff";
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = "white";
    ctx.font = "bold 18px Arial";
    ctx.fillText("✦", x - 7, y + 6);
  });
}

// ---------- CREATE NEW ITEMS ----------

function createItems() {
  const rightEdge = camera + W;

  if (lastObstacleX - camera < W + 100) {
    const gap = level === 1
      ? 370 + Math.random() * 160
      : 330 + Math.random() * 140;

    lastObstacleX = Math.max(lastObstacleX, rightEdge) + gap;

    obstacles.push({
      x: lastObstacleX,
      width: 40 + Math.random() * 15,
      height: level === 1
        ? 40 + Math.random() * 18
        : 48 + Math.random() * 22,
      type: Math.random() > 0.5 ? "spike" : "rock"
    });
  }

  if (lastCoinX - camera < W + 100) {
    lastCoinX = Math.max(lastCoinX, rightEdge) + 230 + Math.random() * 130;

    coins.push({
      x: lastCoinX,
      y: FLOOR - 90 - Math.random() * 50,
      collected: false
    });
  }

  if (lastShieldX - camera < W + 100) {
    lastShieldX = Math.max(lastShieldX, rightEdge) + 1500 + Math.random() * 700;

    shields.push({
      x: lastShieldX,
      y: FLOOR - 100,
      collected: false
    });
  }

  obstacles = obstacles.filter(ob => ob.x - camera > -100);
  coins = coins.filter(c => !c.collected && c.x - camera > -50);
  shields = shields.filter(s => !s.collected && s.x - camera > -50);
}

// ---------- COLLISION ----------

function collides(a, b) {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

function checkCollisions() {
  const playerBox = {
    x: player.x + 7,
    y: player.y + 8,
    width: 35,
    height: 66
  };

  // Coins
  coins.forEach(coin => {
    if (coin.collected) return;

    const box = {
      x: coin.x - camera - 10,
      y: coin.y - 14,
      width: 20,
      height: 28
    };

    if (collides(playerBox, box)) {
      coin.collected = true;
      score += 10;
      playSound("coin");
      updateUI();
    }
  });

  // Shields
  shields.forEach(shield => {
    if (shield.collected) return;

    const box = {
      x: shield.x - camera - 15,
      y: shield.y - 20,
      width: 30,
      height: 40
    };

    if (collides(playerBox, box)) {
      shield.collected = true;
      player.hasShield = true;
      player.shieldTime = 600;
      playSound("shield");
    }
  });

  // Obstacles
  if (hitCooldown <= 0) {
    for (const ob of obstacles) {
      const box = {
        x: ob.x - camera + 5,
        y: FLOOR - ob.height + 5,
        width: ob.width - 10,
        height: ob.height - 5
      };

      if (collides(playerBox, box)) {
        if (player.hasShield) {
          player.hasShield = false;
          player.shieldTime = 0;
        } else {
          health--;
          hitCooldown = 85;
          playSound("hit");
          updateUI();

          if (health <= 0) {
            gameOver();
          }
        }

        break;
      }
    }
  }
}

// ---------- LEVEL SWITCH ----------

function switchLevel() {
  level = level === 1 ? 2 : 1;
  levelDistance = 0;

  speed = level === 1 ? 4 : 5.5;

  playSound("level");
  updateUI();

  $("screen").innerHTML = `
    <div class="screen-content">
      <div class="logo-icon">🍃</div>
      <h1>LEVEL <span>${level}</span></h1>
      <p>${level === 1 ? "FOREST ADVENTURE" : "SUNSET CHALLENGE"}</p>
    </div>
  `;

  $("screen").style.display = "flex";
  transitionTimer = 90;
}

// ---------- UPDATE GAME ----------

function update() {
  if (gameState !== "playing") return;

  speed = level === 1 ? 4 : 5.5;

  if (leftPressed) player.x -= 4;
  if (rightPressed) player.x += 4;

  player.x = Math.max(20, Math.min(350, player.x));

  // Gravity
  player.velocityY += 0.65;
  player.y += player.velocityY;

  if (player.y + player.height >= FLOOR) {
    player.y = FLOOR - player.height;
    player.velocityY = 0;
    player.jumping = false;
  }

  player.animation += 0.18;

  if (player.hasShield) {
    player.shieldTime--;
    if (player.shieldTime <= 0) {
      player.hasShield = false;
    }
  }

  if (hitCooldown > 0) hitCooldown--;

  camera += speed;
  levelDistance += speed;

  createItems();
  checkCollisions();

  if (transitionTimer > 0) {
    transitionTimer--;

    if (transitionTimer === 0 && gameState === "playing") {
      $("screen").style.display = "none";
    }
  }

  if (levelDistance >= LEVEL_DURATION) {
    switchLevel();
  }
}

// ---------- JUMP ----------

function jump() {
  if (gameState !== "playing") return;

  if (!player.jumping) {
    player.velocityY = -14;
    player.jumping = true;
    playSound("jump");
  }
}

// ---------- DRAW GAME ----------

function draw() {
  ctx.clearRect(0, 0, W, H);

  drawBackground();
  drawLeaves();
  drawCoins();
  drawShields();
  drawObstacles();

  if (hitCooldown <= 0 || Math.floor(hitCooldown / 6) % 2 === 0) {
    drawBoy();
  }

  // Level progress
  ctx.fillStyle = "rgba(0,0,0,.4)";
  ctx.fillRect(15, 15, 180, 12);

  ctx.fillStyle = "#ffdb55";
  ctx.fillRect(
    15,
    15,
    180 * Math.min(levelDistance / LEVEL_DURATION, 1),
    12
  );

  ctx.fillStyle = "white";
  ctx.font = "bold 12px Arial";
  ctx.fillText("LEVEL " + level, 15, 42);
}

// ---------- MAIN LOOP ----------

function gameLoop() {
  update();
  draw();

  if (gameState === "playing") {
    animationId = requestAnimationFrame(gameLoop);
  }
}

// ---------- START GAME ----------

function startGame() {
  if (gameState === "loading") return;

  initAudio();
  cancelAnimationFrame(animationId);

  resetGame();

  gameState = "playing";
  transitionTimer = 0;

  $("screen").style.display = "none";
  gameLoop();
}

$("startBtn").addEventListener("click", startGame);

// ---------- GAME OVER ----------

function gameOver() {
  gameState = "gameover";
  cancelAnimationFrame(animationId);
  playSound("gameover");

  $("screen").innerHTML = `
    <div class="screen-content">
      <div class="logo-icon">💨</div>
      <h1>GAME <span>OVER</span></h1>
      <p>YOUR SCORE: ${score}</p>
      <button id="restartBtn" class="start-button">
        PLAY AGAIN ➜
      </button>
    </div>
  `;

  $("screen").style.display = "flex";

  $("restartBtn").addEventListener("click", startGame);
}

// ---------- PAUSE ----------

$("pauseBtn").addEventListener("click", () => {
  if (gameState === "playing") {
    gameState = "paused";
    $("pauseBtn").textContent = "▶";

    $("screen").innerHTML = `
      <div class="screen-content">
        <h1>PAUSED</h1>
        <button id="resumeBtn" class="start-button">
          RESUME GAME ➜
        </button>
      </div>
    `;

    $("screen").style.display = "flex";

    $("resumeBtn").addEventListener("click", () => {
      gameState = "playing";
      $("screen").style.display = "none";
      $("pauseBtn").textContent = "Ⅱ";
      gameLoop();
    });
  }
});

// ---------- FULL SCREEN ----------

$("fullBtn").addEventListener("click", async () => {
  try {
    if (!document.fullscreenElement) {
      await document.documentElement.requestFullscreen();
    } else {
      await document.exitFullscreen();
    }
  } catch (error) {
    console.log("Fullscreen is not supported here.");
  }
});

// ---------- KEYBOARD ----------

document.addEventListener("keydown", event => {
  if (["ArrowLeft", "ArrowRight", "ArrowUp", "Space"].includes(event.code)) {
    event.preventDefault();
  }

  if (event.code === "ArrowLeft" || event.code === "KeyA") {
    leftPressed = true;
  }

  if (event.code === "ArrowRight" || event.code === "KeyD") {
    rightPressed = true;
  }

  if (
    event.code === "Space" ||
    event.code === "ArrowUp" ||
    event.code === "KeyW"
  ) {
    jump();
  }
});

document.addEventListener("keyup", event => {
  if (event.code === "ArrowLeft" || event.code === "KeyA") {
    leftPressed = false;
  }

  if (event.code === "ArrowRight" || event.code === "KeyD") {
    rightPressed = false;
  }
});

// ---------- MOBILE TOUCH CONTROLS ----------

function holdButton(id, callback) {
  const button = $(id);

  button.addEventListener("pointerdown", event => {
    event.preventDefault();
    callback(true);

    if (button.setPointerCapture) {
      button.setPointerCapture(event.pointerId);
    }
  });

  button.addEventListener("pointerup", event => {
    event.preventDefault();
    callback(false);
  });

  button.addEventListener("pointercancel", () => callback(false));
  button.addEventListener("lostpointercapture", () => callback(false));
}

holdButton("leftBtn", value => leftPressed = value);
holdButton("rightBtn", value => rightPressed = value);

$("jumpBtn").addEventListener("pointerdown", event => {
  event.preventDefault();
  jump();
});

// ---------- INITIALIZE ----------

resetGame();
draw();
loadingScreen();
