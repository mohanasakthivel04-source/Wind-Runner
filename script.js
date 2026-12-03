
const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

const W = 900;
const H = 500;
const FLOOR = 455;

let player, platforms, coins, spikes, shields, leaves;
let cameraX, score, health, wind, shield;
let distance, gameOver, frame;
let keys = {};

// =====================================
// FULL SCREEN
// =====================================

function resizeGame() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
}

window.addEventListener("resize", resizeGame);
resizeGame();

// =====================================
// RESTART GAME
// =====================================

function restartGame() {

    player = {
        x: 60,
        y: FLOOR - 48,
        w: 32,
        h: 48,
        vx: 0,
        vy: 0,
        grounded: true,
        invincible: 0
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

// =====================================
// INFINITE WORLD GENERATION
// =====================================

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

// =====================================
// KEYBOARD CONTROLS
// =====================================

document.addEventListener("keydown", e => {

    keys[e.code] = true;

    if ([
        "Space",
        "ArrowUp",
        "ArrowLeft",
        "ArrowRight"
    ].includes(e.code)) {
        e.preventDefault();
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

// =====================================
// COLLISION
// =====================================

function collision(a, b) {

    return (
        a.x < b.x + b.w &&
        a.x + a.w > b.x &&
        a.y < b.y + b.h &&
        a.y + a.h > b.y
    );
}

// =====================================
// PLAYER MOVEMENT
// =====================================

function update() {

    if (gameOver) return;

    frame++;

    // WIND CONTROL
    if (keys["KeyA"]) {
        wind = Math.max(-0.4, wind - 0.015);
    }

    if (keys["KeyD"]) {
        wind = Math.min(0.4, wind + 0.015);
    }

    // MOVEMENT
    if (keys["ArrowRight"]) {
        player.vx += 0.65;
    }

    if (keys["ArrowLeft"]) {
        player.vx -= 0.65;
    }

    player.vx += wind * 0.25;
    player.vx *= 0.92;

    player.vx = Math.max(
        -6,
        Math.min(7, player.vx)
    );

    // JUMP
    if (
        (keys["Space"] || keys["ArrowUp"]) &&
        player.grounded
    ) {
        player.vy = -13;
        player.grounded = false;
    }

    // GRAVITY
    player.vy += 0.55;
    player.vy = Math.min(player.vy, 13);

    let previousBottom = player.y + player.h;

    player.x += player.vx;
    player.y += player.vy;

    player.x = Math.max(0, player.x);

    player.grounded = false;

    // FLOATING PLATFORM COLLISION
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

    // CONTINUOUS FLOOR COLLISION
    if (
        player.y + player.h >= FLOOR &&
        player.vy >= 0
    ) {
        player.y = FLOOR - player.h;
        player.vy = 0;
        player.grounded = true;
    }

    // CAMERA FOLLOW
    cameraX = Math.max(0, player.x - 300);

    // GENERATE NEW PLATFORMS
    generateWorld();

    distance = Math.floor(player.x / 10);

    // COIN COLLECTION
    for (let c of coins) {

        if (
            !c.taken &&
            collision(player, {
                x: c.x,
                y: c.y,
                w: 18,
                h: 18
            })
        ) {
            c.taken = true;
            score += 10;
            updateUI();
        }
    }

    // SHIELD COLLECTION
    for (let s of shields) {

        if (
            !s.taken &&
            collision(player, {
                x: s.x,
                y: s.y,
                w: 25,
                h: 25
            })
        ) {
            s.taken = true;
            shield = true;
            updateUI();
        }
    }

    // SPIKE COLLISION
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

    // FALLING
    if (player.y > H + 100) {

        health--;

        if (health <= 0) {
            gameOver = true;
        } else {
            player.x = Math.max(60, player.x - 150);
            player.y = 250;
            player.vx = 0;
            player.vy = 0;
        }

        updateUI();
    }

    // REMOVE OLD OBJECTS
    platforms = platforms.filter(
        p => p.x + p.w > cameraX - 150
    );

    coins = coins.filter(
        c => c.x > cameraX - 150
    );

    spikes = spikes.filter(
        s => s.x > cameraX - 150
    );

    shields = shields.filter(
        s => s.x > cameraX - 150
    );
}

// =====================================
// BACKGROUND
// =====================================

function drawBackground() {

    let sky = ctx.createLinearGradient(0, 0, 0, H);

    sky.addColorStop(0, "#48a9df");
    sky.addColorStop(0.55, "#a4e4dc");
    sky.addColorStop(1, "#e1edbd");

    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    // SUN
    ctx.fillStyle = "#fff1a1";
    ctx.beginPath();
    ctx.arc(760, 90, 42, 0, Math.PI * 2);
    ctx.fill();

    // CLOUDS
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

    // MOUNTAINS
    ctx.fillStyle = "#83b69a";

    for (let i = 0; i < 6; i++) {

        let x = i * 240 - (cameraX * 0.25) % 240;

        ctx.beginPath();
        ctx.moveTo(x, 400);
        ctx.lineTo(x + 120, 190);
        ctx.lineTo(x + 240, 400);
        ctx.fill();
    }

    // FOREST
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

// =====================================
// CONTINUOUS FLOOR
// =====================================

function drawFloor() {

    let floorGradient = ctx.createLinearGradient(
        0, FLOOR, 0, H
    );

    floorGradient.addColorStop(0, "#4b9b45");
    floorGradient.addColorStop(0.2, "#34783b");
    floorGradient.addColorStop(1, "#593b27");

    ctx.fillStyle = floorGradient;

    ctx.fillRect(0, FLOOR, W, H - FLOOR);

    // GRASS DETAILS
    ctx.strokeStyle = "#75c75e";
    ctx.lineWidth = 2;

    for (let i = 0; i < W + 30; i += 20) {

        let x = (i - (cameraX % 20) + 20) % W;

        ctx.beginPath();
        ctx.moveTo(x, FLOOR);
        ctx.lineTo(x + 5, FLOOR - 6);
        ctx.stroke();
    }
}

// =====================================
// FLYING LEAVES
// =====================================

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

// =====================================
// PLATFORMS
// =====================================

function drawPlatforms() {

    for (let p of platforms) {

        if (p.y >= FLOOR) continue;

        ctx.fillStyle = "#61452d";
        ctx.fillRect(p.x, p.y, p.w, p.h);

        ctx.fillStyle = "#42a64e";
        ctx.fillRect(p.x, p.y, p.w, 7);

        ctx.strokeStyle = "#75c75e";

        for (let i = 0; i < p.w; i += 20) {

            ctx.beginPath();
            ctx.moveTo(p.x + i, p.y);
            ctx.lineTo(p.x + i + 4, p.y - 5);
            ctx.stroke();
        }
    }
}

// =====================================
// PLAYER
// =====================================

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

    let running = player.grounded &&
                  Math.abs(player.vx) > 0.5;

    let legMove = running
        ? Math.sin(frame * 0.25) * 7
        : 0;

    // BACKPACK
    ctx.fillStyle = "#79502f";
    ctx.fillRect(x - 7, y + 17, 10, 22);

    // BODY
    ctx.fillStyle = "#17619b";
    ctx.fillRect(x + 2, y + 15, 28, 24);

    // JACKET
    ctx.strokeStyle = "#b6d6e9";
    ctx.lineWidth = 2;

    ctx.beginPath();
    ctx.moveTo(x + 16, y + 17);
    ctx.lineTo(x + 16, y + 38);
    ctx.stroke();

    // HEAD
    ctx.fillStyle = "#e9b88e";

    ctx.beginPath();
    ctx.arc(x + 16, y + 9, 12, 0, Math.PI * 2);
    ctx.fill();

    // HAIR
    ctx.fillStyle = "#30251f";

    ctx.beginPath();
    ctx.arc(x + 15, y + 4, 12, Math.PI, Math.PI * 2);
    ctx.fill();

    // EYE
    ctx.fillStyle = "#171717";
    ctx.fillRect(x + 21, y + 8, 3, 3);

    // ARMS
    ctx.strokeStyle = "#17619b";
    ctx.lineWidth = 6;

    ctx.beginPath();
    ctx.moveTo(x + 5, y + 19);
    ctx.lineTo(x - 2, y + 28 + legMove * 0.3);
    ctx.stroke();

    // LEGS
    ctx.strokeStyle = "#243449";
    ctx.lineWidth = 7;

    ctx.beginPath();
    ctx.moveTo(x + 9, y + 38);
    ctx.lineTo(x + 7 + legMove, y + 48);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(x + 23, y + 38);
    ctx.lineTo(x + 23 - legMove, y + 48);
    ctx.stroke();

    // SHIELD
    if (shield) {

        ctx.strokeStyle = "#00eaff";
        ctx.lineWidth = 4;

        ctx.beginPath();
        ctx.arc(x + 16, y + 24, 32, 0, Math.PI * 2);
        ctx.stroke();
    }

    ctx.restore();
}

// =====================================
// COINS
// =====================================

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

        ctx.fillStyle = "#fff4a8";
        ctx.fillRect(c.x + 7, c.y + 3, 3, 8);
    }
}

// =====================================
// SHIELDS
// =====================================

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

// =====================================
// SPIKES
// =====================================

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

// =====================================
// WIND
// =====================================

function drawWind() {

    ctx.fillStyle = "#174b67";
    ctx.font = "bold 18px Arial";

    ctx.fillText(
        "WIND: " +
        (
            wind > 0.03 ? "RIGHT →" :
            wind < -0.03 ? "← LEFT" :
            "NEUTRAL"
        ),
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

// =====================================
// DISTANCE
// =====================================

function drawDistance() {

    ctx.fillStyle = "#173e55";
    ctx.font = "bold 17px Arial";

    ctx.fillText(
        "Distance: " + distance + " m",
        20, 58
    );
}

// =====================================
// GAME OVER
// =====================================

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
    ctx.fillText("Click Restart Game", W / 2, 350);

    ctx.textAlign = "left";
}

// =====================================
// UI
// =====================================

function updateUI() {

    document.getElementById("score").textContent =
        "Coins: " + score;

    document.getElementById("health").textContent =
        "Health: " + health;

    document.getElementById("shield").textContent =
        "Shield: " + (shield ? "ON" : "OFF");
}

// =====================================
// DRAW EVERYTHING
// =====================================

function draw() {

    drawBackground();

    // Camera world
    ctx.save();
    ctx.translate(-cameraX, 0);

    // Floor is drawn in screen coordinates
    ctx.restore();

    drawFloor();

    // World objects
    ctx.save();
    ctx.translate(-cameraX, 0);

    drawPlatforms();
    drawCoins();
    drawShields();
    drawSpikes();
    drawPlayer();

    ctx.restore();

    // Screen effects
    drawLeaves();
    drawWind();
    drawDistance();
    drawGameOver();
}

// =====================================
// MAIN GAME LOOP
// =====================================

function gameLoop() {

    ctx.setTransform(
        canvas.width / W,
        0,
        0,
        canvas.height / H,
        0,
        0
    );

    updateLeaves();
    update();
    draw();

    requestAnimationFrame(gameLoop);
}

// =====================================
// START GAME
// =====================================

restartGame();
gameLoop();
