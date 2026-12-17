(() => {
  'use strict';
  const { gsap, ScrollTrigger, ScrollToPlugin } = window;
  if (!gsap || !ScrollTrigger) return;
  gsap.registerPlugin(ScrollTrigger);
  if (ScrollToPlugin) gsap.registerPlugin(ScrollToPlugin);

  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // --- NAV ---
  const dock = document.querySelector('.v-dock');
  const links = Array.from(document.querySelectorAll('[data-scroll-to]'));
  const sections = Array.from(document.querySelectorAll('[data-section]'));

  const setActive = (id) => {
    links.forEach((a) => {
      const on = a.dataset.scrollTo === id;
      a.classList.toggle('is-active', on);
      if (on) a.setAttribute('aria-current', 'true');
      else a.removeAttribute('aria-current');
    });
  };

  links.forEach((a) => {
    a.addEventListener('click', (e) => {
      const id = a.dataset.scrollTo;
      const target = document.querySelector(id);
      if (!target) return;
      e.preventDefault();
      if (ScrollToPlugin) {
        gsap.to(window, { duration: reduce ? 0.01 : 0.9, scrollTo: { y: target, offsetY: 24 }, ease: 'power2.out' });
      } else {
        target.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
      }
    });
  });

  if (dock) {
    ScrollTrigger.create({
      trigger: '.venefica-portal',
      start: 'bottom 85%',
      onEnter: () => dock.classList.add('is-visible'),
      onLeaveBack: () => dock.classList.remove('is-visible'),
    });
  }

  sections.forEach((sec) => {
    ScrollTrigger.create({
      trigger: sec,
      start: 'top 55%',
      end: 'bottom 55%',
      onEnter: () => setActive('#' + sec.id),
      onEnterBack: () => setActive('#' + sec.id),
    });
  });

  // --- REVEALS ---
  if (!reduce) {
    gsap.utils.toArray('.reveal').forEach((el) => {
      gsap.fromTo(el,
        { y: 28, autoAlpha: 0 },
        {
          y: 0, autoAlpha: 1, duration: 0.9, ease: 'power2.out',
          scrollTrigger: { trigger: el, start: 'top 88%', once: true }
        }
      );
    });

    gsap.utils.toArray('.parallax-float').forEach((el, i) => {
      const amt = 18 + (i % 3) * 10;
      gsap.fromTo(el, { y: amt }, {
        y: -amt,
        ease: 'none',
        scrollTrigger: { trigger: el.closest('section') || el, start: 'top bottom', end: 'bottom top', scrub: 0.8 }
      });
    });
  }

  // --- PLAYER ---
  const TRACKS = [
    { n: 1,  title: 'Made to Decay', src: 'audio/made-to-decay.mp3' },
    { n: 2,  title: 'The Monster You Made', src: null },
    { n: 3,  title: 'The House After the Fire', src: null },
    { n: 4,  title: 'Murderous Intentions', src: null },
    { n: 5,  title: 'This Is How an Angel Falls', src: null },
    { n: 6,  title: 'She Sick', src: null },
    { n: 7,  title: 'The Darkest Eyes', src: null },
    { n: 8,  title: 'Bleeding Sunshine', src: null },
    { n: 9,  title: 'Horns Beneath the Halo', src: null },
    { n: 10, title: 'No One Is Coming to Save Us', src: 'audio/no-one-is-coming-to-save-us.mp3' },
  ];

  const playable = TRACKS.map((t, i) => ({ ...t, i })).filter((t) => t.src);
  const audio = document.getElementById('albumAudio');
  const playBtn = document.getElementById('playBtn');
  const prevBtn = document.getElementById('prevBtn');
  const nextBtn = document.getElementById('nextBtn');
  const scrub = document.getElementById('scrub');
  const scrubFill = document.getElementById('scrubFill');
  const tCur = document.getElementById('tCur');
  const tDur = document.getElementById('tDur');
  const nowNum = document.getElementById('nowNum');
  const nowTitle = document.getElementById('nowTitle');
  const deckState = document.getElementById('deckState');
  const trackList = document.getElementById('trackList');
  const scope = document.getElementById('scope');

  if (!audio || !playBtn) return;

  let currentPlayable = 0;
  let seeking = false;
  let audioCtx = null;
  let analyser = null;
  let srcNode = null;
  let raf = 0;

  const pad = (n) => String(n).padStart(2, '0');
  const fmt = (s) => {
    if (!Number.isFinite(s) || s < 0) s = 0;
    return Math.floor(s / 60) + ':' + pad(Math.floor(s % 60));
  };

  function renderList() {
    if (!trackList) return;
    trackList.innerHTML = '';
    TRACKS.forEach((t) => {
      const li = document.createElement('li');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'track' + (t.src ? ' is-live' : ' is-locked');
      btn.dataset.track = String(t.n);
      btn.innerHTML = '<span class="track-num">' + pad(t.n) + '</span>' +
        '<span class="track-title">' + t.title + '</span>' +
        '<span class="track-dur">' + (t.src ? '' : '') + '</span>';
      btn.addEventListener('click', () => {
        const pIndex = playable.findIndex((p) => p.n === t.n);
        if (pIndex === -1) return;
        if (currentPlayable === pIndex && !audio.paused) {
          audio.pause();
        } else {
          loadPlayable(pIndex, true);
        }
      });
      li.appendChild(btn);
      trackList.appendChild(li);
    });
  }

  function syncUI() {
    const t = playable[currentPlayable];
    if (nowNum) nowNum.textContent = pad(t.n);
    if (nowTitle) nowTitle.textContent = t.title;
    document.querySelectorAll('.track').forEach((btn) => {
      const n = Number(btn.dataset.track);
      const active = n === t.n;
      const playing = active && !audio.paused;
      btn.classList.toggle('is-active', active);
      btn.classList.toggle('is-playing', playing);
      const durEl = btn.querySelector('.track-dur');
      if (durEl) {
        if (n === t.n && Number.isFinite(audio.duration)) durEl.textContent = fmt(audio.duration);
        else if (playable.find(p => p.n === n)) durEl.textContent = durEl.textContent || '';
      }
    });
    playBtn.classList.toggle('is-playing', !audio.paused);
    playBtn.setAttribute('aria-label', audio.paused ? 'Play' : 'Pause');
    if (deckState) deckState.textContent = audio.paused ? (audio.currentTime > 0 ? 'Paused' : 'Ready') : 'Now Playing';
  }

  function loadPlayable(index, autoplay) {
    currentPlayable = (index + playable.length) % playable.length;
    const t = playable[currentPlayable];
    const wasSame = audio.getAttribute('data-src') === t.src;
    if (!wasSame) {
      audio.src = t.src;
      audio.setAttribute('data-src', t.src);
      audio.load();
    }
    syncUI();
    if (autoplay) {
      const p = audio.play();
      if (p && p.catch) p.catch(() => {});
    }
  }

  function ensureAudioContext() {
    if (audioCtx || !scope) return;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    audioCtx = new Ctx();
    analyser = audioCtx.createAnalyser();
    analyser.fftSize = 256;
    analyser.smoothingTimeConstant = 0.82;
    try {
      srcNode = audioCtx.createMediaElementSource(audio);
      srcNode.connect(analyser);
      analyser.connect(audioCtx.destination);
    } catch (e) {
      // media element may already be connected in some browsers; ignore
    }
  }

  function drawScope() {
    raf = requestAnimationFrame(drawScope);
    if (!scope || !analyser) return;
    const ctx = scope.getContext('2d');
    const w = scope.width = scope.clientWidth * (window.devicePixelRatio || 1);
    const h = scope.height = scope.clientHeight * (window.devicePixelRatio || 1);
    ctx.clearRect(0, 0, w, h);
    const buf = new Uint8Array(analyser.frequencyBinCount);
    analyser.getByteFrequencyData(buf);
    const bars = 72;
    const gap = w * 0.003;
    const bw = (w - gap * (bars - 1)) / bars;
    for (let i = 0; i < bars; i++) {
      const idx = Math.floor((i / bars) * buf.length * 0.85);
      const v = buf[idx] / 255;
      const bh = Math.max(h * 0.04, v * h * 0.92);
      const x = i * (bw + gap);
      const y = (h - bh) / 2;
      const g = ctx.createLinearGradient(0, y, 0, y + bh);
      g.addColorStop(0, 'rgba(213,139,255,0.95)');
      g.addColorStop(0.5, 'rgba(169,59,211,0.85)');
      g.addColorStop(1, 'rgba(90,24,130,0.25)');
      ctx.fillStyle = g;
      ctx.fillRect(x, y, bw, bh);
    }
    // baseline glow
    ctx.fillStyle = 'rgba(169,59,211,0.18)';
    ctx.fillRect(0, h/2 - 0.5, w, 1);
  }

  function startScope() {
    if (!scope) return;
    ensureAudioContext();
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    if (!raf) drawScope();
  }

  playBtn.addEventListener('click', () => {
    ensureAudioContext();
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    if (!audio.getAttribute('data-src')) { loadPlayable(currentPlayable, true); startScope(); return; }
    if (audio.paused) {
      const p = audio.play();
      if (p && p.catch) p.catch(() => {});
    } else {
      audio.pause();
    }
    startScope();
  });

  if (prevBtn) prevBtn.addEventListener('click', () => { loadPlayable(currentPlayable - 1, true); startScope(); });
  if (nextBtn) nextBtn.addEventListener('click', () => { loadPlayable(currentPlayable + 1, true); startScope(); });

  audio.addEventListener('play', () => { syncUI(); startScope(); });
  audio.addEventListener('pause', syncUI);
  audio.addEventListener('loadedmetadata', () => {
    if (tDur) tDur.textContent = fmt(audio.duration);
    syncUI();
  });
  audio.addEventListener('timeupdate', () => {
    if (tCur) tCur.textContent = fmt(audio.currentTime);
    if (tDur && Number.isFinite(audio.duration)) tDur.textContent = fmt(audio.duration);
    if (!seeking && scrubFill && Number.isFinite(audio.duration) && audio.duration > 0) {
      scrubFill.style.width = ((audio.currentTime / audio.duration) * 100) + '%';
      if (scrub) scrub.setAttribute('aria-valuenow', String(audio.currentTime));
    }
  });
  audio.addEventListener('ended', () => { loadPlayable(currentPlayable + 1, true); });

  function seekFromEvent(e) {
    if (!scrub || !Number.isFinite(audio.duration) || audio.duration <= 0) return;
    const rect = scrub.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    audio.currentTime = ratio * audio.duration;
    scrubFill.style.width = (ratio * 100) + '%';
  }
  if (scrub) {
    scrub.addEventListener('pointerdown', (e) => { seeking = true; scrub.setPointerCapture(e.pointerId); seekFromEvent(e); });
    scrub.addEventListener('pointermove', (e) => { if (seeking) seekFromEvent(e); });
    scrub.addEventListener('pointerup', (e) => { seeking = false; seekFromEvent(e); });
    scrub.addEventListener('keydown', (e) => {
      if (!Number.isFinite(audio.duration)) return;
      if (e.key === 'ArrowRight') { audio.currentTime = Math.min(audio.duration, audio.currentTime + 5); e.preventDefault(); }
      if (e.key === 'ArrowLeft') { audio.currentTime = Math.max(0, audio.currentTime - 5); e.preventDefault(); }
    });
  }

  // --- SLEEVE FLIP ---
  const sleeve = document.getElementById('sleeve');
  const sleeveFlip = document.getElementById('sleeveFlip');
  const sleeveBackBtn = document.getElementById('sleeveBackBtn');
  const setFlipped = (on) => {
    if (!sleeve) return;
    sleeve.classList.toggle('is-flipped', on);
    if (sleeveFlip) sleeveFlip.setAttribute('aria-pressed', String(on));
  };
  if (sleeveFlip) sleeveFlip.addEventListener('click', () => setFlipped(!sleeve.classList.contains('is-flipped')));
  if (sleeveBackBtn) sleeveBackBtn.addEventListener('click', () => setFlipped(false));
  if (sleeve) {
    sleeve.addEventListener('click', (e) => {
      if (e.target.closest('button') || e.target.closest('a') || e.target.closest('input')) return;
      // clicking cover flips; clicking back flips back
      setFlipped(!sleeve.classList.contains('is-flipped'));
    });
  }

  // --- JOIN FORM (demo) ---
  const joinForm = document.getElementById('joinForm');
  const joinNote = document.getElementById('joinNote');
  if (joinForm) {
    joinForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const input = joinForm.querySelector('input[type="email"]');
      const val = input ? input.value.trim() : '';
      if (!val) return;
      if (joinNote) {
        joinNote.textContent = 'You are on the list.';
        joinNote.classList.add('is-visible');
      }
      if (input) input.value = '';
      joinForm.classList.add('is-done');
    });
  }

  // initial
  renderList();
  loadPlayable(0, false);
})();
