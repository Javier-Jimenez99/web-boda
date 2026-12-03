/* Invitación de boda: el sobre, la inmersión y el contenido. */
(() => {
  const root = document.documentElement;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s) => document.querySelector(s);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  /* Estado compartido con ocean.js */
  const ocean = (window.ocean = { seaY: window.innerHeight, depth: 0, splashAt: 0 });

  /* ---------- 1. El sobre ---------- */
  const sobre = $('#sobre');
  const envelope = $('#envelope');
  let seen = false;
  try { seen = sessionStorage.getItem('sobre-abierto') === '1'; } catch (e) { /* sin almacenamiento */ }

  const present = () => root.classList.add('is-presented');

  if (seen || !sobre) {
    sobre && sobre.classList.add('is-skipped');
    present();
  } else {
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    window.scrollTo(0, 0);
    root.classList.add('is-locked');
    envelope.addEventListener('click', () => {
      if (sobre.classList.contains('is-open')) return;
      sobre.classList.add('is-open');
      envelope.setAttribute('aria-label', 'Invitación abierta');
      const t = reduced ? [200, 300] : [3000, 3300];
      setTimeout(() => sobre.classList.add('is-out'), t[0]);
      setTimeout(() => {
        sobre.classList.add('is-gone');
        root.classList.remove('is-locked');
        present();
        try { sessionStorage.setItem('sobre-abierto', '1'); } catch (e) { /* nada */ }
      }, t[1]);
    });
  }

  /* ---------- Desplazamiento lento (la inmersión) ---------- */
  let anim = null;
  const cancelAnim = () => { if (anim) { cancelAnimationFrame(anim); anim = null; } };
  ['wheel', 'touchstart', 'keydown', 'mousedown'].forEach((ev) =>
    window.addEventListener(ev, cancelAnim, { passive: true })
  );
  const easeInOut = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
  function glideTo(y, ms) {
    cancelAnim();
    const from = window.scrollY;
    const dist = y - from;
    if (reduced || Math.abs(dist) < 2) { window.scrollTo(0, y); return; }
    const start = performance.now();
    const step = (now) => {
      const p = clamp((now - start) / ms, 0, 1);
      window.scrollTo(0, from + dist * easeInOut(p));
      anim = p < 1 ? requestAnimationFrame(step) : null;
    };
    // Que el clic que inicia la bajada no la cancele
    setTimeout(() => { anim = requestAnimationFrame(step); }, 0);
  }

  const portada = $('#portada');
  const goDown = () => {
    const target = $('#cuenta');
    if (!target) return;
    glideTo(target.getBoundingClientRect().top + window.scrollY, 5200);
  };
  portada && portada.addEventListener('click', goDown);
  const surfaceBtn = $('#surface');
  surfaceBtn && surfaceBtn.addEventListener('click', () => {
    glideTo(0, 4200);
  });

  /* ---------- El mar que sube y se oscurece ---------- */
  const sea = $('#sea');
  const waterline = $('#waterline');
  const gauge = $('#gauge');
  const gaugeM = $('#gauge-m');
  const splash = $('#splash');
  let wasUnder = false;
  let ticking = false;

  const STOPS = 6; // --water-0 … --water-5
  const mix = (t) => {
    const x = clamp(t, 0, 1) * (STOPS - 1);
    const i = Math.min(STOPS - 2, Math.floor(x));
    const f = Math.round((x - i) * 100);
    return `color-mix(in oklab, var(--water-${i}) ${100 - f}%, var(--water-${i + 1}) ${f}%)`;
  };

  function update() {
    ticking = false;
    if (!sea || !waterline) return;
    const vh = window.innerHeight;
    const top = waterline.getBoundingClientRect().top;
    const seaY = clamp(top, 0, vh);
    const absTop = top + window.scrollY;
    const maxDist = Math.max(1, document.documentElement.scrollHeight - vh - absTop);
    const depth = clamp((window.scrollY - absTop) / maxDist, 0, 1);

    ocean.seaY = seaY;
    ocean.depth = depth;
    sea.style.setProperty('--sea-y', seaY.toFixed(1) + 'px');
    // Al entrar: de la espuma (water-0) al azul medio (water-2). Después, hacia el fondo (water-5).
    const entering = 1 - seaY / vh;
    sea.style.setProperty('--sea-top', mix(entering * 0.4 + depth * 0.6));
    sea.style.setProperty('--ray-o', (0.95 - depth * 0.7).toFixed(3));

    const under = seaY <= 0.5;
    if (under && !wasUnder) {
      ocean.splashAt = performance.now();
      if (splash && !reduced) {
        splash.classList.remove('is-on');
        void splash.offsetWidth;
        splash.classList.add('is-on');
      }
    }
    wasUnder = under;

    if (gauge) {
      gauge.classList.toggle('is-on', depth > 0.01);
      if (gaugeM) gaugeM.textContent = '−' + Math.round(depth * 45);
    }
  }
  const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } };
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  update();

  /* ---------- Apartados que aparecen al bajar ---------- */
  const reveals = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window && !reduced) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } });
    }, { threshold: 0.18, rootMargin: '0px 0px -8% 0px' });
    reveals.forEach((el) => io.observe(el));
  } else {
    reveals.forEach((el) => el.classList.add('is-in'));
  }

  /* Indicador: apartado actual */
  if (gauge && 'IntersectionObserver' in window) {
    const links = [...gauge.querySelectorAll('a')];
    const byId = new Map(links.map((a) => [a.getAttribute('href').slice(1), a]));
    const spy = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        links.forEach((a) => a.removeAttribute('aria-current'));
        const a = byId.get(e.target.id);
        a && a.setAttribute('aria-current', 'true');
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    byId.forEach((_, id) => { const s = document.getElementById(id); s && spy.observe(s); });
    links.forEach((a) => a.addEventListener('click', (ev) => {
      const s = document.querySelector(a.getAttribute('href'));
      if (!s) return;
      ev.preventDefault();
      glideTo(s.getBoundingClientRect().top + window.scrollY, 1800);
      history.replaceState(null, '', a.getAttribute('href'));
    }));
  }

  /* ---------- Cuenta atrás ---------- */
  const cd = $('#countdown');
  if (cd) {
    const when = new Date(cd.dataset.date);
    const out = { d: cd.querySelector('[data-unit="d"]'), h: cd.querySelector('[data-unit="h"]'), m: cd.querySelector('[data-unit="m"]'), s: cd.querySelector('[data-unit="s"]') };
    const pad = (n) => String(n).padStart(2, '0');
    const tick = () => {
      let diff = Math.max(0, when - new Date());
      if (isNaN(diff)) diff = 0;
      const s = Math.floor(diff / 1000);
      out.d.textContent = Math.floor(s / 86400);
      out.h.textContent = pad(Math.floor((s % 86400) / 3600));
      out.m.textContent = pad(Math.floor((s % 3600) / 60));
      out.s.textContent = pad(s % 60);
    };
    tick();
    setInterval(tick, 1000);
  }

  /* ---------- Copiar IBAN ---------- */
  const copy = $('#copy-iban');
  if (copy) {
    copy.addEventListener('click', async () => {
      const status = $('#iban-status');
      const text = $('#iban').textContent.trim();
      try {
        await navigator.clipboard.writeText(text);
        status.textContent = 'Número de cuenta copiado.';
      } catch (e) {
        status.textContent = 'No se ha podido copiar. Selecciónalo y cópialo a mano.';
      }
    });
  }

  /* ---------- Confirmar asistencia por WhatsApp ---------- */
  const form = $('#rsvp');
  if (form) {
    form.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const err = $('#rsvp-error');
      const data = new FormData(form);
      const name = (data.get('nombre') || '').toString().trim();
      const nameInput = form.querySelector('#f-name');
      if (!name) {
        nameInput.setAttribute('aria-invalid', 'true');
        err.textContent = 'Escribe tu nombre para que sepamos quién eres.';
        nameInput.focus();
        return;
      }
      nameInput.removeAttribute('aria-invalid');
      const phone = (form.dataset.phone || '').replace(/\D/g, '');
      if (phone.length < 8) {
        err.textContent = 'Todavía falta poner el teléfono de los novios en la web.';
        return;
      }
      err.textContent = '';
      const lines = [
        `¡Hola! Soy ${name}.`,
        `Asistencia: ${data.get('asiste')}`,
        `Personas: ${data.get('personas') || 1}`,
      ];
      const food = (data.get('alergias') || '').toString().trim();
      const msg = (data.get('mensaje') || '').toString().trim();
      if (food) lines.push(`Alergias: ${food}`);
      if (msg) lines.push(`Mensaje: ${msg}`);
      const url = `https://wa.me/${phone}?text=${encodeURIComponent(lines.join('\n'))}`;
      const w = window.open(url, '_blank', 'noopener');
      if (!w) window.location.href = url;
    });
  }
})();
