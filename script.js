
const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

const W = 900;
const H = 500;
const FLOOR = 455;

canvas.width = W;
canvas.height = H;

let player, platforms, coins, spikes, shields, leaves;
let cameraX, score, health, wind, shield;
let distance, gameOver, frame;
let keys = {};

const RUN_SPEED = 3.5;

function resizeGame() {
    // Keep the game world at a fixed resolution.
    // CSS scales it to the device screen.
    canvas.width = W;
    canvas.height = H;
}

window.addEventListener("resize", resizeGame);

// ===============================
// RESTART
// ===============================

function restartGame() {
    player = {
        x: 60,
        y: FLOOR - 48,
        w: 32,
        h: 48,
        vx: 0,
        vy: 0,
        grounded: true,
        invincible: 0,
        slideTime: 0
    };

    cameraX = 0;
    score = 0;
    health = 3;
    wind = 0;
    shield = false;
    distance = 0;
    gameOver = false;
    frame = 0;

    platforms = [
        { x: 0, y: FLOOR, w: 650, h: 45 }
    ];

    coins = [];
    spikes = [];
    shields = [];

    leaves = Array.from({ length: 55 }, () => ({
        x: Math.random() * W,
        y: Math.random() * H,
        size: 4 + Math.random() * 8,
        speed: 1 + Math.random() * 2,
        rotation: Math.random() * 6,
        color: ["#398b38", "#75ad43", "#c0a64a"][
            Math.floor(Math.random() * 3)
        ]
    }));

    generateWorld();
    updateUI();
}

// ===============================
// WORLD GENERATION
// ===============================

function generateWorld() {
    let last = platforms[platforms.length - 1];

    while (last.x + last.w < player.x + 1600) {
        let gap = 65 + Math.random() * 65;
        let width = 140 + Math.random() * 80;
        let newX = last.x + last.w + gap;
        let newY = 340 + Math.random() * 65;

        platforms.push({
            x: newX,
            y: newY,
            w: width,
            h: 20
        });

        for (let i = 0; i < 3; i++) {
            coins.push({
                x: newX + 30 + i * 35,
                y: newY - 45,
                taken: false
            });
        }

        if (Math.random() > 0.55) {
            spikes.push({
                x: newX + width - 35,
                y: newY - 22,
                w: 25,
                h: 22
            });
        }

        if (Math.random() > 0.82) {
            shields.push({
                x: newX + width / 2,
                y: newY - 75,
                taken: false
            });
        }

        last = platforms[platforms.length - 1];
    }
}

// ===============================
// KEYBOARD CONTROLS
// ===============================

document.addEventListener("keydown", e => {
    keys[e.code] = true;

    if ([
        "Space", "ArrowUp", "ArrowDown",
        "ArrowLeft", "ArrowRight"
    ].includes(e.code)) {
        e.preventDefault();
    }

    if (
        (e.code === "Space" || e.code === "ArrowUp") &&
        !gameOver
    ) {
        jump();
    }

    if (e.code === "ArrowDown" && !gameOver) {
        slide();
    }

    if (e.code === "KeyE" && shield && !gameOver) {
        shield = false;
        player.invincible = 180;
        updateUI();
    }
});

document.addEventListener("keyup", e => {
    keys[e.code] = false;
});

// ===============================
// MOBILE TOUCH CONTROLS
// ===============================

let touchStartX = 0;
let touchStartY = 0;

canvas.addEventListener("pointerdown", e => {
    if (gameOver) return;

    touchStartX = e.clientX;
    touchStartY = e.clientY;
});

canvas.addEventListener("pointerup", e => {
    if (gameOver) return;

    let dx = e.clientX - touchStartX;
    let dy = e.clientY - touchStartY;

    if (dy > 35) {
        slide();
    } else if (Math.abs(dx) < 60 && Math.abs(dy) < 60) {
        jump();
    }
});

// ===============================
// JUMP
// ===============================

function jump() {
    if (gameOver) return;

    if (player.grounded) {
        player.vy = -13;
        player.grounded = false;
        player.slideTime = 0;
        player.h = 48;
        player.y = FLOOR - player.h;
    }
}

// ===============================
// SLIDE
// ===============================

function slide() {
    if (gameOver || !player.grounded) return;

    player.slideTime = 35;
    player.h = 28;
    player.y = FLOOR - player.h;
}

// ===============================
// COLLISION
// ===============================

function collision(a, b) {
    return (
        a.x < b.x + b.w &&
        a.x + a.w > b.x &&
        a.y < b.y + b.h &&
        a.y + a.h > b.y
    );
}

// ===============================
// UPDATE GAME
// ===============================

function update() {
    if (gameOver) return;

    frame++;

    // Wind controls
    if (keys["KeyA"]) {
        wind = Math.max(-0.4, wind - 0.015);
    }

    if (keys["KeyD"]) {
        wind = Math.min(0.4, wind + 0.015);
    }

    // AUTOMATIC RUNNING
    player.vx = RUN_SPEED + wind * 0.5;

    // Laptop movement support
    if (keys["ArrowRight"]) player.vx += 2;
    if (keys["ArrowLeft"]) player.vx -= 2;

    // Gravity
    player.vy += 0.55;
    player.vy = Math.min(player.vy, 13);

    let previousBottom = player.y + player.h;

    player.x += player.vx;
    player.y += player.vy;

    player.grounded = false;

    // Platform collision
    for (let p of platforms) {
        if (p.y >= FLOOR) continue;

        if (
            player.vy >= 0 &&
            previousBottom <= p.y + 5 &&
            player.y + player.h >= p.y &&
            player.x + player.w > p.x &&
            player.x < p.x + p.w
        ) {
            player.y = p.y - player.h;
            player.vy = 0;
            player.grounded = true;
        }
    }

    // Ground collision
    if (
        player.y + player.h >= FLOOR &&
        player.vy >= 0
    ) {
        player.y = FLOOR - player.h;
        player.vy = 0;
        player.grounded = true;
    }

    // Slide timer
    if (player.slideTime > 0) {
        player.slideTime--;

        if (player.slideTime === 0) {
            let bottom = player.y + player.h;
            player.h = 48;
            player.y = bottom - player.h;
        }
    }

    // Camera follows boy
    cameraX = Math.max(0, player.x - 300);

    generateWorld();

    distance = Math.floor(player.x / 10);

    // Coins
    for (let c of coins) {
        if (!c.taken && collision(player, {
            x: c.x,
            y: c.y,
            w: 18,
            h: 18
        })) {
            c.taken = true;
            score += 10;
            updateUI();
        }
    }

    // Shields
    for (let s of shields) {
        if (!s.taken && collision(player, {
            x: s.x,
            y: s.y,
            w: 25,
            h: 25
        })) {
            s.taken = true;
            shield = true;
            updateUI();
        }
    }

    // Spikes
    for (let s of spikes) {
        if (
            collision(player, s) &&
            player.invincible <= 0
        ) {
            if (shield) {
                shield = false;
                player.invincible = 120;
            } else {
                health--;
                player.invincible = 120;

                if (health <= 0) {
                    gameOver = true;
                }
            }

            updateUI();
        }
    }

    if (player.invincible > 0) {
        player.invincible--;
    }

    // Falling
    if (player.y > H + 100) {
        health--;

        if (health <= 0) {
            gameOver = true;
        } else {
            player.x = Math.max(60, player.x - 150);
            player.y = 250;
            player.vx = RUN_SPEED;
            player.vy = 0;
        }

        updateUI();
    }

    // Remove old objects
    platforms = platforms.filter(p =>
        p.x + p.w > cameraX - 150
    );

    coins = coins.filter(c =>
        c.x > cameraX - 150
    );

    spikes = spikes.filter(s =>
        s.x > cameraX - 150
    );

    shields = shields.filter(s =>
        s.x > cameraX - 150
    );
}

// ===============================
// BACKGROUND
// ===============================

function drawBackground() {
    let sky = ctx.createLinearGradient(0, 0, 0, H);

    sky.addColorStop(0, "#48a9df");
    sky.addColorStop(0.55, "#a4e4dc");
    sky.addColorStop(1, "#e1edbd");

    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    // Sun
    ctx.fillStyle = "#fff1a1";
    ctx.beginPath();
    ctx.arc(760, 90, 42, 0, Math.PI * 2);
    ctx.fill();

    // Clouds
    ctx.fillStyle = "rgba(255,255,255,0.75)";

    for (let i = 0; i < 5; i++) {
        let x = (
            (i * 230 - cameraX * 0.15) % 1100 + 1100
        ) % 1100;

        ctx.beginPath();
        ctx.arc(x, 100 + i % 2 * 35, 22, 0, Math.PI * 2);
        ctx.arc(x + 25, 90 + i % 2 * 35, 30, 0, Math.PI * 2);
        ctx.arc(x + 55, 105 + i % 2 * 35, 22, 0, Math.PI * 2);
        ctx.fill();
    }

    // Mountains
    ctx.fillStyle = "#83b69a";

    for (let i = 0; i < 6; i++) {
        let x = i * 240 - (cameraX * 0.25) % 240;

        ctx.beginPath();
        ctx.moveTo(x, 400);
        ctx.lineTo(x + 120, 190);
        ctx.lineTo(x + 240, 400);
        ctx.fill();
    }

    // Forest
    ctx.fillStyle = "#347b51";

    for (let i = 0; i < 22; i++) {
        let x = (
            (i * 65 - cameraX * 0.5) % 1200 + 1200
        ) % 1200;

        ctx.beginPath();
        ctx.moveTo(x, FLOOR);
        ctx.lineTo(x + 30, 350);
        ctx.lineTo(x + 60, FLOOR);
        ctx.fill();
    }
}

// ===============================
// FLOOR
// ===============================

function drawFloor() {
    let gradient = ctx.createLinearGradient(
        0, FLOOR, 0, H
    );

    gradient.addColorStop(0, "#4b9b45");
    gradient.addColorStop(0.2, "#34783b");
    gradient.addColorStop(1, "#593b27");

    ctx.fillStyle = gradient;
    ctx.fillRect(0, FLOOR, W, H - FLOOR);

    ctx.strokeStyle = "#75c75e";
    ctx.lineWidth = 2;

    for (let i = 0; i < W + 30; i += 20) {
        let x = (i - cameraX % 20 + 20) % W;

        ctx.beginPath();
        ctx.moveTo(x, FLOOR);
        ctx.lineTo(x + 5, FLOOR - 6);
        ctx.stroke();
    }
}

// ===============================
// LEAVES
// ===============================

function updateLeaves() {
    leaves.forEach(leaf => {
        leaf.x += leaf.speed + wind * 14;
        leaf.y += Math.sin(leaf.rotation) * 0.7;
        leaf.rotation += 0.05;

        if (leaf.x > W + 20) {
            leaf.x = -20;
            leaf.y = Math.random() * H;
        }

        if (leaf.x < -20) {
            leaf.x = W + 20;
            leaf.y = Math.random() * H;
        }
    });
}

function drawLeaves() {
    leaves.forEach(leaf => {
        ctx.save();
        ctx.translate(leaf.x, leaf.y);
        ctx.rotate(leaf.rotation);
        ctx.fillStyle = leaf.color;

        ctx.beginPath();
        ctx.ellipse(
            0, 0,
            leaf.size,
            leaf.size / 2,
            0, 0, Math.PI * 2
        );
        ctx.fill();

        ctx.restore();
    });
}

// ===============================
// PLATFORMS
// ===============================

function drawPlatforms() {
    for (let p of platforms) {
        if (p.y >= FLOOR) continue;

        ctx.fillStyle = "#61452d";
        ctx.fillRect(p.x, p.y, p.w, p.h);

        ctx.fillStyle = "#42a64e";
        ctx.fillRect(p.x, p.y, p.w, 7);
    }
}

// ===============================
// BOY
// ===============================

function drawPlayer() {
    let x = player.x;
    let y = player.y;

    ctx.save();

    if (
        player.invincible > 0 &&
        Math.floor(player.invincible / 8) % 2 === 0
    ) {
        ctx.globalAlpha = 0.35;
    }

    let running = player.grounded;
    let legMove = running
        ? Math.sin(frame * 0.3) * 7
        : 0;

    // Backpack
    ctx.fillStyle = "#79502f";
    ctx.fillRect(x - 7, y + 12, 10, 22);

    // Body
    ctx.fillStyle = "#17619b";
    ctx.fillRect(x + 2, y + 10, 28, 24);

    // Head
    ctx.fillStyle = "#e9b88e";
    ctx.beginPath();
    ctx.arc(x + 16, y + 8, 12, 0, Math.PI * 2);
    ctx.fill();

    // Hair
    ctx.fillStyle = "#30251f";
    ctx.beginPath();
    ctx.arc(x + 15, y + 4, 12, Math.PI, Math.PI * 2);
    ctx.fill();

    // Eye
    ctx.fillStyle = "#171717";
    ctx.fillRect(x + 21, y + 8, 3, 3);

    // Arms
    ctx.strokeStyle = "#17619b";
    ctx.lineWidth = 6;

    ctx.beginPath();
    ctx.moveTo(x + 5, y + 15);
    ctx.lineTo(x - 2, y + 25 + legMove * 0.3);
    ctx.stroke();

    // Legs
    ctx.strokeStyle = "#243449";
    ctx.lineWidth = 7;

    ctx.beginPath();
    ctx.moveTo(x + 9, y + player.h - 10);
    ctx.lineTo(x + 7 + legMove, y + player.h);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(x + 23, y + player.h - 10);
    ctx.lineTo(x + 23 - legMove, y + player.h);
    ctx.stroke();

    if (shield) {
        ctx.strokeStyle = "#00eaff";
        ctx.lineWidth = 4;

        ctx.beginPath();
        ctx.arc(x + 16, y + 24, 32, 0, Math.PI * 2);
        ctx.stroke();
    }

    ctx.restore();
}

// ===============================
// COINS
// ===============================

function drawCoins() {
    for (let c of coins) {
        if (c.taken) continue;

        ctx.fillStyle = "#ffcc00";
        ctx.beginPath();
        ctx.arc(c.x + 9, c.y + 9, 9, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = "#ff9200";
        ctx.lineWidth = 2;
        ctx.stroke();
    }
}

// ===============================
// SHIELDS
// ===============================

function drawShields() {
    for (let s of shields) {
        if (s.taken) continue;

        ctx.fillStyle = "#00cfff";
        ctx.beginPath();
        ctx.arc(s.x + 12, s.y + 12, 14, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "white";
        ctx.font = "bold 18px Arial";
        ctx.fillText("S", s.x + 6, s.y + 18);
    }
}

// ===============================
// SPIKES
// ===============================

function drawSpikes() {
    for (let s of spikes) {
        ctx.fillStyle = "#a52c35";

        ctx.beginPath();
        ctx.moveTo(s.x, s.y + s.h);
        ctx.lineTo(s.x + s.w / 2, s.y);
        ctx.lineTo(s.x + s.w, s.y + s.h);
        ctx.fill();
    }
}

// ===============================
// WIND AND DISTANCE
// ===============================

function drawWind() {
    ctx.fillStyle = "#174b67";
    ctx.font = "bold 18px Arial";

    ctx.fillText(
        "WIND: " +
        (wind > 0.03 ? "RIGHT →" :
         wind < -0.03 ? "← LEFT" : "NEUTRAL"),
        20, 30
    );

    ctx.strokeStyle = "rgba(255,255,255,0.65)";
    ctx.lineWidth = 2;

    for (let i = 0; i < 8; i++) {
        let x = (i * 140 + frame * 2) % W;
        let y = 80 + i * 35;

        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + 30 + wind * 20, y);
        ctx.stroke();
    }
}

function drawDistance() {
    ctx.fillStyle = "#173e55";
    ctx.font = "bold 17px Arial";

    ctx.fillText(
        "Distance: " + distance + " m",
        20, 58
    );
}

// ===============================
// GAME OVER
// ===============================

function drawGameOver() {
    if (!gameOver) return;

    ctx.fillStyle = "rgba(0,0,0,0.78)";
    ctx.fillRect(0, 0, W, H);

    ctx.textAlign = "center";
    ctx.fillStyle = "white";
    ctx.font = "bold 48px Arial";

    ctx.fillText("GAME OVER", W / 2, 210);

    ctx.font = "25px Arial";
    ctx.fillText("Coins: " + score, W / 2, 260);
    ctx.fillText("Distance: " + distance + " m", W / 2, 300);
    ctx.fillText("Press Restart", W / 2, 350);

    ctx.textAlign = "left";
}

// ===============================
// UI
// ===============================

function updateUI() {
    document.getElementById("score").textContent =
        "Coins: " + score;

    document.getElementById("health").textContent =
        "Health: " + health;

    document.getElementById("shield").textContent =
        "Shield: " + (shield ? "ON" : "OFF");
}

// ===============================
// DRAW
// ===============================

function draw() {
    ctx.clearRect(0, 0, W, H);

    drawBackground();
    drawFloor();

    ctx.save();
    ctx.translate(-cameraX, 0);

    drawPlatforms();
    drawCoins();
    drawShields();
    drawSpikes();
    drawPlayer();

    ctx.restore();

    drawLeaves();
    drawWind();
    drawDistance();
    drawGameOver();
}

// ===============================
// MAIN LOOP
// ===============================

function gameLoop() {
    updateLeaves();
    update();
    draw();

    requestAnimationFrame(gameLoop);
}

// ===============================
// START
// ===============================

restartGame();
gameLoop();
