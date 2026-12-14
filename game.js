// Flappy Bird for the browser (GitHub Pages / itch.io version) — same rules and look as flappy_bird.py.
(() => {
  "use strict";

  // ---- Settings (match the Python version) ---------------------------------
  const WIDTH = 400, HEIGHT = 640, FPS = 60;
  const GROUND_HEIGHT = 90;
  const GRAVITY = 0.45, FLAP_STRENGTH = -8.2, MAX_FALL_SPEED = 10;
  const PIPE_WIDTH = 70, PIPE_GAP = 165, PIPE_SPACING = 220;
  const PIPE_SPEED_START = 2.6, PIPE_SPEED_MAX = 4.2, SPEED_UP_EVERY = 10;
  const BIRD_RADIUS = 16;

  const C = {
    skyTop: "#4ec0ca", skyBottom: "#beebf0",
    pipe: "#5eb83a", pipeDark: "#3a8020", pipeLight: "#96de64",
    ground: "#ded895", groundDark: "#c8be78", grass: "#73bf2e", grassStripe: "#62aa24",
    bird: "#fad232", beak: "#f58c28", belly: "#fff0aa", wing: "#fffadc",
    white: "#ffffff", black: "#141414",
  };

  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");

  // ---- Small helpers --------------------------------------------------------
  const rand = (a, b) => a + Math.random() * (b - a);
  const randInt = (a, b) => Math.floor(rand(a, b + 1));
  const rectsHit = (a, b) =>
    a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

  const storage = {
    get(key, fallback) {
      try { return localStorage.getItem(key) ?? fallback; } catch { return fallback; }
    },
    set(key, value) {
      try { localStorage.setItem(key, value); } catch { /* storage unavailable */ }
    },
  };

  // ---- Bird -----------------------------------------------------------------
  const bird = {
    reset() {
      this.x = WIDTH * 0.28; this.y = HEIGHT * 0.42;
      this.vel = 0; this.angle = 0; this.flapTimer = 0; this.idleTime = 0;
    },
    flap() { this.vel = FLAP_STRENGTH; this.flapTimer = 12; },
    idle() {
      this.idleTime += 0.08;
      this.y = HEIGHT * 0.42 + Math.sin(this.idleTime) * 8;
      this.angle = 0;
      this.flapTimer = (this.flapTimer + 1) % 24;
    },
    update() {
      this.vel = Math.min(this.vel + GRAVITY, MAX_FALL_SPEED);
      this.y += this.vel;
      const target = Math.max(-90, Math.min(25, -this.vel * 4));
      this.angle += (target - this.angle) * 0.2;
      if (this.flapTimer > 0) this.flapTimer--;
    },
    get rect() {
      const r = BIRD_RADIUS - 3;
      return { x: this.x - r, y: this.y - r, w: r * 2, h: r * 2 };
    },
    draw() {
      ctx.save();
      ctx.translate(this.x, this.y);
      ctx.rotate((-this.angle * Math.PI) / 180);
      ctx.lineWidth = 2;
      ctx.strokeStyle = C.black;

      circle(0, 0, BIRD_RADIUS, C.bird, true);
      ellipse(-10, 1, 18, 11, C.belly, false);

      const wingUp = this.flapTimer > 0 && Math.floor(this.flapTimer / 4) % 2 === 0;
      ellipse(-17, wingUp ? -6 : 1, 16, 10, C.wing, true);

      circle(7, -6, 7, C.white, true);
      circle(9, -6, 3, C.black, false);

      ctx.beginPath();
      ctx.moveTo(10, 0); ctx.lineTo(24, 3); ctx.lineTo(10, 8); ctx.closePath();
      ctx.fillStyle = C.beak; ctx.fill(); ctx.stroke();
      ctx.restore();
    },
  };

  function circle(x, y, r, fill, stroke) {
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = fill; ctx.fill();
    if (stroke) ctx.stroke();
  }
  function ellipse(x, y, w, h, fill, stroke) {
    ctx.beginPath(); ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
    ctx.fillStyle = fill; ctx.fill();
    if (stroke) ctx.stroke();
  }

  // ---- Pipes ----------------------------------------------------------------
  function makePipe(x) {
    const margin = 70;
    return {
      x,
      gapY: randInt(margin + PIPE_GAP / 2, HEIGHT - GROUND_HEIGHT - margin - PIPE_GAP / 2),
      passed: false,
    };
  }
  const topRect = (p) => ({ x: p.x, y: 0, w: PIPE_WIDTH, h: p.gapY - PIPE_GAP / 2 });
  const bottomRect = (p) => {
    const top = p.gapY + PIPE_GAP / 2;
    return { x: p.x, y: top, w: PIPE_WIDTH, h: HEIGHT - GROUND_HEIGHT - top };
  };

  function drawPipe(r, capAtBottom) {
    if (r.h <= 0) return;
    ctx.lineWidth = 3; ctx.strokeStyle = C.black;
    ctx.fillStyle = C.pipe; ctx.fillRect(r.x, r.y, r.w, r.h);
    ctx.fillStyle = C.pipeLight; ctx.fillRect(r.x + 8, r.y, 10, r.h);
    ctx.fillStyle = C.pipeDark; ctx.fillRect(r.x + r.w - 14, r.y, 8, r.h);
    ctx.strokeRect(r.x, r.y, r.w, r.h);

    const capH = 28;
    const cap = { x: r.x - 6, y: capAtBottom ? r.y + r.h - capH : r.y, w: r.w + 12, h: capH };
    ctx.fillStyle = C.pipe; ctx.fillRect(cap.x, cap.y, cap.w, cap.h);
    ctx.fillStyle = C.pipeLight; ctx.fillRect(cap.x + 8, cap.y + 3, 10, capH - 6);
    ctx.fillStyle = C.pipeDark; ctx.fillRect(cap.x + cap.w - 16, cap.y + 3, 8, capH - 6);
    ctx.strokeRect(cap.x, cap.y, cap.w, cap.h);
  }

  // ---- Clouds ---------------------------------------------------------------
  const makeCloud = (x) => ({
    x: x ?? WIDTH + rand(0, 200), y: rand(30, 250), s: rand(0.6, 1.2), speed: rand(0.3, 0.7),
  });
  function drawCloud(c) {
    for (const [dx, dy, r] of [[0, 0, 22], [24, -10, 26], [50, 0, 22], [25, 8, 22]]) {
      circle(c.x + dx * c.s, c.y + dy * c.s, r * c.s, C.white, false);
    }
  }

  // ---- Game state -----------------------------------------------------------
  const game = {
    state: "start", paused: false, score: 0, speed: PIPE_SPEED_START,
    pipes: [], clouds: [], groundX: 0, flash: 0, overTimer: 0,
    best: parseInt(storage.get("flappyBest", "0"), 10) || 0,
  };
  for (let i = 0; i < 4; i++) game.clouds.push(makeCloud(rand(0, WIDTH)));

  function reset() {
    bird.reset();
    Object.assign(game, {
      state: "start", paused: false, score: 0, speed: PIPE_SPEED_START,
      pipes: [], groundX: 0, flash: 0, overTimer: 0,
    });
    hideSaveForm();
  }

  function onFlap() {
    if (game.paused || !saveForm.classList.contains("hidden")) return;
    if (game.state === "start") { game.state = "playing"; bird.flap(); }
    else if (game.state === "playing") bird.flap();
    else if (game.state === "over" && game.overTimer <= 0) reset();
  }

  function gameOver() {
    game.state = "over";
    game.flash = 8;
    game.overTimer = 30;
    if (game.score > game.best) {
      game.best = game.score;
      storage.set("flappyBest", String(game.best));
    }
  }

  function update() {
    game.clouds.forEach((c) => (c.x -= c.speed));
    game.clouds = game.clouds.filter((c) => c.x > -120);
    while (game.clouds.length < 4) game.clouds.push(makeCloud());
    if (game.flash > 0) game.flash--;

    if (game.state === "start") {
      bird.idle();
      game.groundX = (((game.groundX - game.speed) % 24) + 24) % 24;
      return;
    }
    if (game.state === "over") {
      if (game.overTimer > 0) game.overTimer--;
      if (bird.y < HEIGHT - GROUND_HEIGHT - BIRD_RADIUS) bird.update();
      return;
    }

    bird.update();
    game.groundX = (((game.groundX - game.speed) % 24) + 24) % 24;

    const last = game.pipes[game.pipes.length - 1];
    if (!last || last.x < WIDTH - PIPE_SPACING) game.pipes.push(makePipe(WIDTH + 20));

    for (const p of game.pipes) {
      p.x -= game.speed;
      if (!p.passed && p.x + PIPE_WIDTH < bird.x) {
        p.passed = true;
        game.score++;
        if (game.score % SPEED_UP_EVERY === 0) {
          game.speed = Math.min(PIPE_SPEED_MAX, game.speed + 0.3);
        }
      }
    }
    game.pipes = game.pipes.filter((p) => p.x > -PIPE_WIDTH - 20);

    const r = bird.rect;
    const hitPipe = game.pipes.some((p) => rectsHit(r, topRect(p)) || rectsHit(r, bottomRect(p)));
    const hitGround = bird.y + BIRD_RADIUS >= HEIGHT - GROUND_HEIGHT;
    const hitCeiling = bird.y - BIRD_RADIUS <= -40;
    if (hitPipe || hitGround || hitCeiling) gameOver();
  }

  // ---- Drawing --------------------------------------------------------------
  const sky = ctx.createLinearGradient(0, 0, 0, HEIGHT);
  sky.addColorStop(0, C.skyTop); sky.addColorStop(1, C.skyBottom);

  function text(str, size, x, y, { fill = C.white, outline = C.black } = {}) {
    ctx.font = `900 ${size}px "Arial Black", Arial, sans-serif`;
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    if (outline) {
      ctx.lineJoin = "round"; ctx.lineWidth = Math.max(4, size / 7);
      ctx.strokeStyle = outline; ctx.strokeText(str, x, y);
    }
    ctx.fillStyle = fill; ctx.fillText(str, x, y);
  }

  function drawGround() {
    const top = HEIGHT - GROUND_HEIGHT;
    ctx.fillStyle = C.ground; ctx.fillRect(0, top, WIDTH, GROUND_HEIGHT);
    ctx.fillStyle = C.grass; ctx.fillRect(0, top, WIDTH, 14);
    ctx.fillStyle = C.grassStripe;
    for (let i = -1; i < WIDTH / 24 + 2; i++) {
      const x = i * 24 + game.groundX;
      ctx.beginPath();
      ctx.moveTo(x, top + 3); ctx.lineTo(x + 12, top + 3);
      ctx.lineTo(x + 6, top + 13); ctx.lineTo(x - 6, top + 13);
      ctx.fill();
    }
    ctx.lineWidth = 3;
    ctx.strokeStyle = C.black;
    ctx.beginPath(); ctx.moveTo(0, top); ctx.lineTo(WIDTH, top); ctx.stroke();
    ctx.strokeStyle = C.groundDark;
    ctx.beginPath(); ctx.moveTo(0, top + 16); ctx.lineTo(WIDTH, top + 16); ctx.stroke();
  }

  function drawPanel(x, y, w, h) {
    ctx.fillStyle = "rgba(222,216,149,0.95)";
    ctx.strokeStyle = C.black; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.fill(); ctx.stroke();
  }

  function draw() {
    ctx.fillStyle = sky; ctx.fillRect(0, 0, WIDTH, HEIGHT);
    game.clouds.forEach(drawCloud);
    for (const p of game.pipes) { drawPipe(topRect(p), true); drawPipe(bottomRect(p), false); }
    drawGround();
    bird.draw();

    const cx = WIDTH / 2;
    if (game.state === "start") {
      text("Flappy Bird", 46, cx, 130);
      text("Press SPACE, click or tap", 18, cx, HEIGHT / 2 + 70);
      text("to start flapping", 18, cx, HEIGHT / 2 + 96);
      text(`Best: ${game.best}`, 18, cx, HEIGHT - GROUND_HEIGHT / 2, { fill: C.black, outline: null });
    } else if (game.state === "playing") {
      text(String(game.score), 52, cx, 70);
      if (game.paused) {
        text("PAUSED", 32, cx, HEIGHT / 2);
        text("Press P to resume", 18, cx, HEIGHT / 2 + 40);
      }
    } else {
      text("Game Over", 46, cx, 120);
      const pw = 240, ph = 130, px = cx - pw / 2, py = 170;
      drawPanel(px, py, pw, ph);
      text("SCORE", 16, cx, py + 22, { fill: C.beak, outline: null });
      text(String(game.score), 28, cx, py + 50);
      text("BEST", 16, cx, py + 82, { fill: C.beak, outline: null });
      text(String(game.best), 28, cx, py + 108);
      if (game.overTimer <= 0 && saveForm.classList.contains("hidden")) {
        text("SPACE / Click to play again", 17, cx, HEIGHT / 2 + 90);
      }
    }

    if (game.flash > 0) {
      ctx.fillStyle = `rgba(255,255,255,${game.flash / 8})`;
      ctx.fillRect(0, 0, WIDTH, HEIGHT);
    }
  }

  // ---- Main loop (fixed 60 updates per second on any screen) ----------------
  const STEP = 1000 / FPS;
  let last = performance.now(), acc = 0;
  function loop(now) {
    acc += Math.min(now - last, 250);
    last = now;
    while (acc >= STEP) {
      if (!game.paused) update();
      acc -= STEP;
    }
    draw();
    requestAnimationFrame(loop);
  }

  // ---- Input ----------------------------------------------------------------
  document.addEventListener("keydown", (e) => {
    if (e.target.tagName === "INPUT") return;
    if (["Space", "ArrowUp", "KeyW"].includes(e.code)) { e.preventDefault(); onFlap(); }
    else if (e.code === "KeyP" && game.state === "playing") game.paused = !game.paused;
  });
  canvas.addEventListener("pointerdown", (e) => { e.preventDefault(); onFlap(); });

  // No server here, so there is no save form; these stubs keep the code simple.
  const saveForm = { classList: { contains: () => true } };
  function hideSaveForm() {}

  // ---- Start ----------------------------------------------------------------
  canvas.tabIndex = 0;
  reset();
  requestAnimationFrame(loop);
})();
