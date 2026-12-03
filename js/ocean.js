/* Vida del océano: burbujas, partículas y peces, dibujados en un canvas. */
(() => {
  const canvas = document.getElementById('life');
  if (!canvas || !canvas.getContext) return;
  const ctx = canvas.getContext('2d');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const state = () => window.ocean || { seaY: 0, depth: 0, splashAt: 0 };
  const rand = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  const css = getComputedStyle(document.documentElement);
  const C = {
    pearl: css.getPropertyValue('--color-ink').trim(),
    foam: css.getPropertyValue('--color-ink-2').trim(),
    far: css.getPropertyValue('--water-1').trim(),
    coral: css.getPropertyValue('--color-accent-2').trim(),
  };

  let W = 0, H = 0, DPR = 1;
  function resize() {
    DPR = Math.min(2, window.devicePixelRatio || 1);
    W = window.innerWidth; H = window.innerHeight;
    canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }
  resize();
  window.addEventListener('resize', resize);
  const small = () => W < 720;

  /* ---------- Burbujas ---------- */
  const bubbles = [];
  function addBubble(burst) {
    const edge = Math.random() < 0.7;
    const x = edge ? (Math.random() < 0.5 ? rand(0, W * 0.22) : rand(W * 0.78, W)) : rand(0, W);
    const r = burst ? rand(1.5, 7) : rand(1, 5.5);
    bubbles.push({
      x, y: burst ? rand(H * 0.3, H + 20) : H + r + rand(0, 40), r,
      vy: -(0.35 + r * 0.22) * (burst ? 2.2 : 1),
      ph: rand(0, Math.PI * 2), amp: rand(0.2, 0.9),
    });
  }
  function drawBubble(b) {
    ctx.globalAlpha = 0.5;
    ctx.strokeStyle = C.pearl;
    ctx.lineWidth = b.r > 3 ? 1 : 0.8;
    ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha = 0.08; ctx.fillStyle = C.pearl; ctx.fill();
    ctx.globalAlpha = 0.7;
    ctx.beginPath(); ctx.arc(b.x - b.r * 0.35, b.y - b.r * 0.35, Math.max(0.6, b.r * 0.22), 0, Math.PI * 2); ctx.fill();
  }

  /* ---------- Nieve marina ---------- */
  const snow = Array.from({ length: 70 }, () => ({ x: rand(0, 1), y: rand(0, 1), r: rand(0.4, 1.6), v: rand(0.02, 0.09), ph: rand(0, 6.28) }));

  /* ---------- Peces ---------- */
  const fish = [];
  function shape(L, round) {
    const h = L * (round ? 0.3 : 0.2);
    return { L, h };
  }
  function drawFish(f, t) {
    const { L, h } = f.s;
    const wag = Math.sin(t * f.wagSpeed + f.ph) * 0.18;
    ctx.save();
    ctx.translate(f.x, f.y + Math.sin(t * 0.0012 + f.ph) * f.bob);
    ctx.scale(f.dir, 1);
    ctx.globalAlpha = f.alpha * f.fade;
    ctx.fillStyle = f.color;
    ctx.beginPath();
    // cuerpo
    ctx.moveTo(L * 0.5, 0);
    ctx.bezierCurveTo(L * 0.32, -h, -L * 0.18, -h * 0.95, -L * 0.36, -h * 0.12);
    // cola
    ctx.quadraticCurveTo(-L * 0.46, -h * 0.15, -L * 0.62, -L * 0.2 + wag * L);
    ctx.quadraticCurveTo(-L * 0.54, 0 + wag * L * 0.5, -L * 0.62, L * 0.2 + wag * L);
    ctx.quadraticCurveTo(-L * 0.46, h * 0.15, -L * 0.36, h * 0.12);
    ctx.bezierCurveTo(-L * 0.18, h * 0.95, L * 0.32, h, L * 0.5, 0);
    ctx.fill();
    // aleta dorsal
    ctx.beginPath();
    ctx.moveTo(L * 0.12, -h * 0.82);
    ctx.quadraticCurveTo(-L * 0.02, -h * 1.5, -L * 0.16, -h * 0.78);
    ctx.fill();
    ctx.restore();
  }
  function centerDamp(x) {
    // menos presencia sobre el texto, en el centro de la pantalla
    const c = Math.abs(x / W - 0.5) * 2; // 0 centro, 1 bordes
    return 0.35 + 0.65 * clamp((c - 0.2) / 0.5, 0, 1);
  }
  function spawnFish() {
    const kind = Math.random();
    const z = Math.random();
    const dir = Math.random() < 0.5 ? 1 : -1;
    if (kind < 0.16) {
      // banco pequeño
      const n = Math.round(rand(6, 11));
      const y = rand(H * 0.15, H * 0.85);
      const speed = rand(0.7, 1.1);
      const color = Math.random() < 0.5 ? C.coral : C.foam;
      for (let i = 0; i < n; i++) {
        const L = rand(9, 14);
        fish.push({
          type: 'cross', s: shape(L, false), dir, color,
          x: (dir > 0 ? -40 : W + 40) - dir * rand(0, 90), y: y + rand(-30, 30),
          vx: speed * dir, alpha: 0.5, fade: 1, bob: rand(2, 5), ph: rand(0, 6.28), wagSpeed: 0.02,
        });
      }
      return;
    }
    if (kind < 0.55) {
      // aparece y desaparece en un lateral
      const L = 22 + z * 46;
      const side = Math.random() < 0.5;
      fish.push({
        type: 'linger', s: shape(L, Math.random() < 0.4), dir,
        color: z > 0.55 ? C.pearl : C.far,
        x: side ? rand(W * 0.04, W * 0.2) : rand(W * 0.8, W * 0.96), y: rand(H * 0.12, H * 0.88),
        vx: dir * rand(0.12, 0.3), alpha: 0.18 + z * 0.32, fade: 0, life: 0, ttl: rand(6000, 11000),
        bob: rand(3, 8), ph: rand(0, 6.28), wagSpeed: 0.006,
      });
      return;
    }
    // cruza la pantalla
    const L = 18 + z * 64;
    fish.push({
      type: 'cross', s: shape(L, Math.random() < 0.35), dir,
      color: z > 0.5 ? C.pearl : C.far,
      x: dir > 0 ? -L : W + L, y: rand(H * 0.08, H * 0.92),
      vx: dir * (0.25 + z * 0.85), alpha: 0.14 + z * 0.34, fade: 1,
      bob: rand(4, 12), ph: rand(0, 6.28), wagSpeed: 0.004 + z * 0.006,
    });
  }

  /* ---------- Bucle ---------- */
  let last = performance.now();
  let spawnClock = 0;
  function frame(now) {
    const dt = Math.min(48, now - last) / 16.67;
    last = now;
    const { seaY, depth, splashAt } = state();
    ctx.clearRect(0, 0, W, H);

    const waterVisible = seaY < H;
    if (!waterVisible && !bubbles.length) { requestAnimationFrame(frame); return; }

    // nieve marina, solo bajo el agua
    const snowA = clamp(depth * 4, 0, 1) * 0.55;
    if (snowA > 0.01) {
      ctx.fillStyle = C.foam;
      for (const p of snow) {
        p.y += (p.v * dt) / H * 6; p.ph += 0.01 * dt;
        if (p.y > 1) { p.y = 0; p.x = Math.random(); }
        const x = p.x * W + Math.sin(p.ph) * 10, y = p.y * H;
        if (y < seaY) continue;
        ctx.globalAlpha = snowA * (0.4 + p.r / 3);
        ctx.beginPath(); ctx.arc(x, y, p.r, 0, Math.PI * 2); ctx.fill();
      }
    }

    // peces
    const maxFish = (small() ? 6 : 12) * clamp((depth - 0.04) * 5, 0, 1);
    spawnClock += dt;
    if (fish.length < maxFish && spawnClock > 40) { spawnFish(); spawnClock = 0; }
    for (let i = fish.length - 1; i >= 0; i--) {
      const f = fish[i];
      f.x += f.vx * dt;
      if (f.type === 'linger') {
        f.life += dt * 16.67;
        const k = f.life / f.ttl;
        f.fade = k < 0.25 ? k / 0.25 : k > 0.75 ? (1 - k) / 0.25 : 1;
        if (k >= 1) { fish.splice(i, 1); continue; }
      } else if ((f.dir > 0 && f.x > W + f.s.L * 1.5 + 100) || (f.dir < 0 && f.x < -f.s.L * 1.5 - 100)) {
        fish.splice(i, 1); continue;
      }
      const y = f.y;
      if (y < seaY + 10) continue;
      const keep = f.fade;
      f.fade = keep * centerDamp(f.x) * clamp((depth - 0.03) * 8, 0, 1);
      drawFish(f, now);
      f.fade = keep;
    }

    // burbujas
    if (waterVisible) {
      const rate = (small() ? 0.08 : 0.14) + depth * 0.1;
      if (Math.random() < rate * dt) addBubble(false);
      if (now - splashAt < 1300) for (let k = 0; k < 5; k++) addBubble(true);
    }
    for (let i = bubbles.length - 1; i >= 0; i--) {
      const b = bubbles[i];
      b.y += b.vy * dt; b.ph += 0.04 * dt;
      b.x += Math.sin(b.ph) * b.amp * 0.5 * dt;
      if (b.y < seaY - 4 || b.y < -10) { bubbles.splice(i, 1); continue; }
      drawBubble(b);
    }
    if (bubbles.length > 260) bubbles.splice(0, bubbles.length - 260);

    ctx.globalAlpha = 1;
    requestAnimationFrame(frame);
  }

  if (reduced) {
    // Sin movimiento: un fondo quieto con algunas burbujas
    const still = () => {
      const { seaY } = state();
      ctx.clearRect(0, 0, W, H);
      for (let i = 0; i < 24; i++) {
        const b = { x: ((i * 97) % 100) / 100 * W, y: seaY + (((i * 61) % 100) / 100) * (H - seaY), r: 1 + (i % 5) };
        if (b.y > seaY) drawBubble(b);
      }
    };
    window.addEventListener('scroll', () => requestAnimationFrame(still), { passive: true });
    still();
    return;
  }
  requestAnimationFrame(frame);
})();
