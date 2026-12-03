/* Invitación de boda: el sobre, la inmersión y el contenido. */
(() => {
  const root = document.documentElement;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s) => document.querySelector(s);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  /* Estado compartido con ocean.js */
  const ocean = (window.ocean = { seaY: window.innerHeight, depth: 0, splashAt: 0 });

  /* ---------- Librerías ---------- */
  const gsap = window.gsap;
  const ST = window.ScrollTrigger;
  if (gsap && ST) gsap.registerPlugin(ST);

  // Lenis: scroll suave con rueda y trackpad (en móvil se deja el táctil nativo)
  let lenis = null;
  if (window.Lenis && !reduced) {
    lenis = new window.Lenis({ lerp: 0.09, wheelMultiplier: 0.9 });
    if (gsap) {
      lenis.on('scroll', () => ST && ST.update());
      gsap.ticker.add((t) => lenis.raf(t * 1000));
      gsap.ticker.lagSmoothing(0);
    } else {
      const raf = (t) => { lenis.raf(t); requestAnimationFrame(raf); };
      requestAnimationFrame(raf);
    }
  }
  const easeInOut = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
  function glideTo(target, seconds) {
    if (lenis) { lenis.scrollTo(target, { duration: seconds, easing: easeInOut, force: true }); return; }
    const y = typeof target === 'number' ? target : target.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({ top: y, behavior: reduced ? 'auto' : 'smooth' });
  }
  const lockScroll = (on) => {
    root.classList.toggle('is-locked', on);
    if (lenis) on ? lenis.stop() : lenis.start();
  };

  /* ---------- 2. Presentación ---------- */
  const portadaItems = document.querySelectorAll('.portada__inner > *');
  function present() {
    root.classList.add('is-presented');
    if (!gsap || reduced) { portadaItems.forEach((el) => { el.style.opacity = 1; el.style.transform = 'none'; }); return; }
    gsap.to(portadaItems, { opacity: 1, y: 0, duration: 1.4, ease: 'power3.out', stagger: 0.16 });
  }

  /* ---------- 1. El sobre ---------- */
  const sobre = $('#sobre');
  const envelope = $('#envelope');
  let seen = false;
  try { seen = sessionStorage.getItem('sobre-abierto') === '1'; } catch (e) { /* sin almacenamiento */ }

  if (seen || !sobre) {
    sobre && sobre.classList.add('is-skipped');
    present();
  } else {
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    window.scrollTo(0, 0);
    lockScroll(true);

    const q = (s) => sobre.querySelector(s);
    const flap = q('.envelope__flap'), lining = q('.flap__in'), seal = q('.envelope__seal'), letter = q('.letter');
    const shell = [q('.envelope__back'), q('.envelope__front'), flap];

    // Respiración suave mientras espera el clic
    const idle = gsap && !reduced ? gsap.to(envelope, { y: -7, duration: 2.2, ease: 'sine.inOut', yoyo: true, repeat: -1 }) : null;

    const finish = () => {
      sobre.classList.add('is-gone');
      lockScroll(false);
      try { sessionStorage.setItem('sobre-abierto', '1'); } catch (e) { /* nada */ }
    };

    envelope.addEventListener('click', () => {
      if (sobre.classList.contains('is-open')) return;
      sobre.classList.add('is-open');
      envelope.setAttribute('aria-label', 'Invitación abierta');
      if (!gsap || reduced) { finish(); sobre.style.opacity = 0; present(); return; }

      idle && idle.kill();
      gsap.set(flap, { transformPerspective: 1100 });
      const tl = gsap.timeline({ defaults: { ease: 'power2.inOut' } });
      tl.to(envelope, { y: 0, duration: 0.35, ease: 'power2.out' })
        .to(['.sobre__intro', '.sobre__hint'], { autoAlpha: 0, y: -8, duration: 0.5 }, 0)
        // el sello se suelta
        .to(seal, { scale: 1.12, duration: 0.18, ease: 'power1.out' }, 0.1)
        .to(seal, { scale: 0.2, autoAlpha: 0, duration: 0.4, ease: 'back.in(1.6)' }, '>')
        // la solapa se abre; a mitad de giro se ve el forro y pasa detrás de la carta
        .to(flap, { rotationX: 180, duration: 1.0 }, '-=0.1')
        .set(lining, { opacity: 1 }, '<0.5')
        .set(flap, { zIndex: 1 }, '<')
        // la carta sale del sobre
        .to(letter, { yPercent: -62, duration: 1.1, ease: 'power3.out' }, '-=0.25')
        // el sobre se aparta y la carta queda en primer plano
        .set(letter, { zIndex: 6 }, '+=0.15')
        .to(shell, { y: 70, autoAlpha: 0, duration: 0.9, ease: 'power2.in' }, '<')
        .to(seal, { autoAlpha: 0, duration: 0.01 }, '<')
        .to(letter, { yPercent: -20, scale: 1.18, duration: 1.1, ease: 'power3.inOut' }, '<')
        // un momento para leerla y fundido hacia la presentación
        .to(sobre, { autoAlpha: 0, duration: 1.0, ease: 'power1.inOut' }, '+=1.1')
        .add(present, '-=0.35')
        .add(finish);
    });
  }

  /* ---------- 3. La inmersión ---------- */
  const portada = $('#portada');
  portada && portada.addEventListener('click', () => { const t = $('#cuenta'); t && glideTo(t, 5); });
  const surfaceBtn = $('#surface');
  surfaceBtn && surfaceBtn.addEventListener('click', () => glideTo(0, 4));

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
  if (lenis) lenis.on('scroll', update); else window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  update();

  /* ---------- Apartados que aparecen al bajar (ScrollTrigger) ---------- */
  const reveals = gsap ? gsap.utils.toArray('.reveal') : [...document.querySelectorAll('.reveal')];
  if (gsap && ST && !reduced) {
    ST.batch(reveals, {
      start: 'top 88%',
      once: true,
      onEnter: (batch) => gsap.to(batch, { opacity: 1, y: 0, duration: 1.3, ease: 'power3.out', stagger: 0.12, overwrite: true }),
    });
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
      glideTo(s, 1.8);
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
