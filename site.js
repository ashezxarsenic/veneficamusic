(() => {
  'use strict';
  const { gsap, ScrollTrigger, ScrollToPlugin } = window;
  if (!gsap || !ScrollTrigger) return;
  gsap.registerPlugin(ScrollTrigger);
  if (ScrollToPlugin) gsap.registerPlugin(ScrollToPlugin);

  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const setModalOpen = (open) => {
    document.body.classList.toggle('is-modal-open', open);
    document.body.style.overflow = open ? 'hidden' : '';
    window.dispatchEvent(new CustomEvent('venefica:modal-change'));
  };

  // --- NAV ---
  const dock = document.querySelector('.v-dock');
  const links = Array.from(document.querySelectorAll('[data-scroll-to]'));
  const sections = Array.from(document.querySelectorAll('[data-section]'));

  const setActive = (id) => {
    const mapped = id === '#visuals' ? '#news' : id === '#gallery' ? '#band' : id;
    links.forEach((a) => {
      const on = a.dataset.scrollTo === mapped;
      a.classList.toggle('is-active', on);
      if (on) a.setAttribute('aria-current', 'true');
      else a.removeAttribute('aria-current');
    });
  };

  const scrollToTarget = (selector) => {
    const target = document.querySelector(selector);
    if (!target) return;
    if (ScrollToPlugin) {
      gsap.to(window, { duration: reduce ? 0.01 : 0.85, scrollTo: { y: target, offsetY: 16 }, ease: 'power3.out' });
    } else {
      target.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    }
  };

  links.forEach((a) => {
    a.addEventListener('click', (e) => {
      const id = a.dataset.scrollTo;
      if (!id || !document.querySelector(id)) return;
      e.preventDefault();
      scrollToTarget(id);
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

  // --- THE BAND / INTERACTIVE SPOTLIGHT ---
  const bandMembers = Array.from(document.querySelectorAll('#bandStage .band-member'));

  if (bandMembers.length) {
    let activeMember = Math.min(2, bandMembers.length - 1); // Bianca default spotlight

    const setMember = (idx) => {
      activeMember = (idx + bandMembers.length) % bandMembers.length;
      bandMembers.forEach((btn, i) => {
        const on = i === activeMember;
        btn.classList.toggle('is-active', on);
        btn.setAttribute('aria-pressed', String(on));
      });
    };

    bandMembers.forEach((btn, i) => {
      btn.addEventListener('click', () => setMember(i));
      btn.addEventListener('pointerenter', (e) => {
        if (e.pointerType === 'mouse') setMember(i);
      });
      btn.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowRight') {
          e.preventDefault();
          const next = (i + 1) % bandMembers.length;
          setMember(next);
          bandMembers[next].focus();
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          const prev = (i - 1 + bandMembers.length) % bandMembers.length;
          setMember(prev);
          bandMembers[prev].focus();
        }
      });
    });

    setMember(activeMember);
  }

  // --- SPOTLIGHT HORIZONTAL SCROLL GALLERY ---
  const spotSection = document.getElementById('gallery');
  const spotStage = document.getElementById('spotStage');
  const spotViewport = document.getElementById('spotViewport');
  const spotTrack = document.getElementById('spotTrack');
  const spotCards = Array.from(document.querySelectorAll('#spotTrack .spot-card'));
  const spotItems = Array.from(document.querySelectorAll('#spotTrack .spot-item'));
  const spotPrevBtn = document.getElementById('spotPrevBtn');
  const spotNextBtn = document.getElementById('spotNextBtn');
  const spotCounter = document.getElementById('spotCounter');
  const spotRailFill = document.getElementById('spotRailFill');

  const spotLightbox = document.getElementById('spotLightbox');
  const spotLbImg = document.getElementById('spotLbImg');
  const spotLbCounter = document.getElementById('spotLbCounter');
  const spotLbClose = document.getElementById('spotLbClose');
  const spotLbPrev = document.getElementById('spotLbPrev');
  const spotLbNext = document.getElementById('spotLbNext');

  if (spotSection && spotStage && spotViewport && spotTrack && spotCards.length) {
    const total = spotCards.length;
    const pad2 = (n) => (n < 10 ? '0' + n : String(n));
    let activeIdx = 0;
    let spotScrollTrigger = null;

    let lbLoadToken = 0;
    const syncLightbox = () => {
      if (!spotLightbox || spotLightbox.hidden) return;
      const card = spotCards[activeIdx];
      const img = card?.querySelector('img');
      const instantSrc = img?.currentSrc || img?.src || '';
      const fullSrc = card?.dataset.full || instantSrc;
      const token = ++lbLoadToken;
      if (spotLbImg) {
        spotLbImg.src = instantSrc;
        spotLbImg.alt = img?.alt || ('Venefica photograph ' + (activeIdx + 1));
        if (fullSrc && fullSrc !== instantSrc) {
          const hi = new Image();
          hi.referrerPolicy = 'no-referrer';
          hi.onload = () => {
            if (token === lbLoadToken && !spotLightbox.hidden) {
              spotLbImg.src = fullSrc;
            }
          };
          hi.src = fullSrc;
        }
      }
      if (spotLbCounter) spotLbCounter.textContent = pad2(activeIdx + 1) + ' / ' + pad2(total);
    };

    // Smooth continuous spotlight illumination: 1 at center, smoothly darkens to 0 away from center.
    const applySpotlightFloat = (floatIdx) => {
      const clamped = Math.max(0, Math.min(total - 1, floatIdx));
      const nearest = Math.round(clamped);
      activeIdx = nearest;

      spotCards.forEach((card, i) => {
        const dist = Math.abs(i - clamped);
        const linear = Math.max(0, 1 - dist * 1.05);
        const smooth = linear * linear * (3 - 2 * linear);
        card.style.setProperty('--spot', smooth.toFixed(3));
        card.classList.toggle('is-spotlight', i === nearest && smooth > 0.45);
      });

      if (spotCounter) spotCounter.textContent = pad2(nearest + 1) + ' / ' + pad2(total);
      if (spotRailFill) {
        const frac = total > 1 ? (clamped + 0.5) / total : 1;
        spotRailFill.style.transform = 'scaleX(' + Math.max(1 / total, Math.min(1, frac)).toFixed(4) + ')';
      }
      syncLightbox();
    };

    const openSpotLightbox = (idx) => {
      if (!spotLightbox) return;
      activeIdx = (idx + total) % total;
      spotLightbox.hidden = false;
      syncLightbox();
      setModalOpen(true);
      if (spotLbClose) spotLbClose.focus();
    };

    const closeSpotLightbox = () => {
      if (!spotLightbox || spotLightbox.hidden) return;
      spotLightbox.hidden = true;
      setModalOpen(false);
      spotCards[activeIdx]?.focus();
    };

    const goToSpot = (idx) => {
      const targetIdx = (idx + total) % total;
      if (spotScrollTrigger && window.innerWidth >= 900 && !reduce) {
        const frac = total > 1 ? targetIdx / (total - 1) : 0;
        const targetY = spotScrollTrigger.start + frac * (spotScrollTrigger.end - spotScrollTrigger.start);
        if (ScrollToPlugin) {
          gsap.to(window, { duration: 0.55, scrollTo: targetY, ease: 'power2.out' });
        } else {
          window.scrollTo({ top: targetY, behavior: 'smooth' });
        }
        applySpotlightFloat(targetIdx);
      } else {
        const item = spotItems[targetIdx];
        if (item) {
          item.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', inline: 'center', block: 'nearest' });
        }
        applySpotlightFloat(targetIdx);
      }
    };

    spotCards.forEach((card, i) => {
      card.addEventListener('click', () => {
        if (i === activeIdx) {
          openSpotLightbox(i);
        } else {
          goToSpot(i);
        }
      });
    });

    if (spotPrevBtn) spotPrevBtn.addEventListener('click', () => goToSpot(activeIdx - 1));
    if (spotNextBtn) spotNextBtn.addEventListener('click', () => goToSpot(activeIdx + 1));

    if (spotLbClose) spotLbClose.addEventListener('click', closeSpotLightbox);
    if (spotLbPrev) {
      spotLbPrev.addEventListener('click', () => {
        activeIdx = (activeIdx - 1 + total) % total;
        applySpotlightFloat(activeIdx);
      });
    }
    if (spotLbNext) {
      spotLbNext.addEventListener('click', () => {
        activeIdx = (activeIdx + 1) % total;
        applySpotlightFloat(activeIdx);
      });
    }
    if (spotLightbox) {
      spotLightbox.addEventListener('click', (e) => {
        if (e.target.hasAttribute('data-spot-close')) closeSpotLightbox();
      });
    }
    document.addEventListener('keydown', (e) => {
      if (!spotLightbox || spotLightbox.hidden) return;
      if (e.key === 'Escape') closeSpotLightbox();
      else if (e.key === 'ArrowLeft') {
        activeIdx = (activeIdx - 1 + total) % total;
        applySpotlightFloat(activeIdx);
      } else if (e.key === 'ArrowRight') {
        activeIdx = (activeIdx + 1) % total;
        applySpotlightFloat(activeIdx);
      }
    });

    // Native horizontal swipe spotlight sync for mobile (< 900px) and reduced motion
    let mobileScrollRaf = 0;
    const syncNativeViewportSpotlight = () => {
      mobileScrollRaf = 0;
      if (spotScrollTrigger && window.innerWidth >= 900 && !reduce) return;
      const vpRect = spotViewport.getBoundingClientRect();
      const vpCenter = vpRect.left + vpRect.width / 2;
      let bestIdx = 0;
      let bestDist = Infinity;
      const centers = spotItems.map((item, i) => {
        const r = item.getBoundingClientRect();
        const c = r.left + r.width / 2;
        const d = Math.abs(c - vpCenter);
        if (d < bestDist) {
          bestDist = d;
          bestIdx = i;
        }
        return c;
      });
      const step = centers.length > 1 ? Math.max(1, centers[1] - centers[0]) : 1;
      const floatIdx = (vpCenter - centers[0]) / step;
      applySpotlightFloat(Number.isFinite(floatIdx) ? floatIdx : bestIdx);
    };

    spotViewport.addEventListener(
      'scroll',
      () => {
        if (!mobileScrollRaf) mobileScrollRaf = requestAnimationFrame(syncNativeViewportSpotlight);
      },
      { passive: true }
    );

    // Desktop pinned vertical-to-horizontal scroll choreography
    const spotMedia = gsap.matchMedia();
    spotMedia.add('(min-width: 900px) and (prefers-reduced-motion: no-preference)', () => {
      const getCenterOffsets = () => {
        const vpW = spotViewport.clientWidth;
        const first = spotItems[0];
        const last = spotItems[spotItems.length - 1];
        const firstCenter = first.offsetLeft + first.offsetWidth / 2;
        const lastCenter = last.offsetLeft + last.offsetWidth / 2;
        return {
          startX: vpW / 2 - firstCenter,
          endX: vpW / 2 - lastCenter,
        };
      };

      const init = getCenterOffsets();
      gsap.set(spotTrack, { x: init.startX });

      const tl = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: {
          id: 'venefica-spotlight-gallery',
          trigger: spotStage,
          start: 'center center',
          end: () => '+=' + Math.round(window.innerHeight * 3.4),
          pin: true,
          anticipatePin: 1,
          scrub: 0.45,
          invalidateOnRefresh: true,
          onEnter: () => setActive('#gallery'),
          onEnterBack: () => setActive('#gallery'),
          onUpdate: (self) => {
            applySpotlightFloat(self.progress * (total - 1));
          },
        },
      });

      tl.fromTo(
        spotTrack,
        { x: () => getCenterOffsets().startX },
        { x: () => getCenterOffsets().endX, duration: 1 },
        0
      );

      spotScrollTrigger = tl.scrollTrigger;

      return () => {
        spotScrollTrigger = null;
        gsap.set(spotTrack, { clearProps: 'transform' });
        requestAnimationFrame(syncNativeViewportSpotlight);
      };
    });

    applySpotlightFloat(0);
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

  // --- CHOREOGRAPHED SCROLL ENTRANCES ---
  if (!reduce) {
    if (bandMembers.length) {
      gsap.fromTo(
        bandMembers,
        { y: 26, autoAlpha: 0 },
        {
          y: 0,
          autoAlpha: 1,
          duration: 0.8,
          stagger: 0.08,
          ease: 'power3.out',
          scrollTrigger: { trigger: '#bandStage', start: 'top 86%', once: true },
        }
      );
    }

    const releaseStageEl = document.getElementById('releaseStage');
    if (releaseStageEl) {
      gsap.fromTo(
        releaseStageEl,
        { y: 24, scale: 0.985, autoAlpha: 0 },
        {
          y: 0,
          scale: 1,
          autoAlpha: 1,
          duration: 0.85,
          ease: 'power3.out',
          scrollTrigger: { trigger: releaseStageEl, start: 'top 86%', once: true },
        }
      );
    }

    gsap.utils.toArray('.reveal').forEach((el) => {
      gsap.fromTo(
        el,
        { y: 26, autoAlpha: 0 },
        {
          y: 0,
          autoAlpha: 1,
          duration: 0.85,
          ease: 'power3.out',
          scrollTrigger: { trigger: el, start: 'top 88%', once: true },
        }
      );
    });

    gsap.utils.toArray('.parallax-float').forEach((el, i) => {
      const amt = 16 + (i % 3) * 8;
      gsap.fromTo(
        el,
        { y: amt },
        {
          y: -amt,
          ease: 'none',
          scrollTrigger: { trigger: el.closest('section') || el, start: 'top bottom', end: 'bottom top', scrub: 0.7 },
        }
      );
    });
  }

  // Keep ScrollTrigger measurements rock-solid after fonts & images load.
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => ScrollTrigger.refresh());
  }
  window.addEventListener('load', () => ScrollTrigger.refresh(), { once: true });

  // --- SCROLL-TRACKED SITE FRAME RAIL HIGHLIGHT ---
  const siteShell = document.getElementById('siteShell');
  const siteRailTrack = document.getElementById('siteRailTrack');
  if (siteShell && siteRailTrack && !reduce) {
    let shellTop = 0;
    let shellHeight = 1;
    let maxTravel = 0;
    let railTicking = false;

    const measureRail = () => {
      const rect = siteShell.getBoundingClientRect();
      shellTop = rect.top + window.scrollY;
      shellHeight = Math.max(1, siteShell.offsetHeight);
      const trackHeight = siteRailTrack.clientHeight || shellHeight;
      maxTravel = Math.max(0, trackHeight - 220);
      updateRailHighlight();
    };

    const updateRailHighlight = () => {
      railTicking = false;
      const focusY = window.scrollY + window.innerHeight * 0.46;
      const raw = (focusY - shellTop) / Math.max(1, shellHeight);
      const progress = Math.max(0, Math.min(1, raw));
      siteShell.style.setProperty('--frame-sheen-y', (progress * maxTravel).toFixed(1) + 'px');
    };

    const onRailScroll = () => {
      if (railTicking) return;
      railTicking = true;
      requestAnimationFrame(updateRailHighlight);
    };

    window.addEventListener('scroll', onRailScroll, { passive: true });
    window.addEventListener('resize', measureRail, { passive: true });
    ScrollTrigger.addEventListener('refresh', measureRail);
    measureRail();
  }

  // --- PLAYER + FLOATING MINI-PLAYER ---
  const TRACKS = [
    { n: 1,  title: 'Made to Decay', dur: '2:45', src: 'audio/made-to-decay.mp3' },
    { n: 2,  title: 'The Monster You Made', dur: '3:58', src: null },
    { n: 3,  title: 'The House After the Fire', dur: '4:12', src: null },
    { n: 4,  title: 'Taxidermy Angels', dur: '3:34', src: null },
    { n: 5,  title: 'This Is How an Angel Falls', dur: '4:51', src: null },
    { n: 6,  title: 'She Sick', dur: '3:16', src: null },
    { n: 7,  title: 'The Darkest Eyes', dur: '3:42', src: null },
    { n: 8,  title: 'Bleeding Sunshine', dur: '4:20', src: null },
    { n: 9,  title: 'Horns Beneath the Halo', dur: '3:55', src: null },
    { n: 10, title: 'No One Is Coming to Save Us', dur: '4:36', src: 'audio/no-one-is-coming-to-save-us.mp3' },
  ];

  const playable = TRACKS.map((t, i) => ({ ...t, i })).filter((t) => t.src);
  const newsSection = document.getElementById('news');
  const releaseStage = document.getElementById('releaseStage');
  const vinylPlayToggle = document.getElementById('vinylPlayToggle');
  const audio = document.getElementById('albumAudio');
  const playBtn = document.getElementById('playBtn');
  const prevBtn = document.getElementById('prevBtn');
  const nextBtn = document.getElementById('nextBtn');
  const scrub = document.getElementById('scrub');
  const scrubFill = document.getElementById('scrubFill');
  const tCur = document.getElementById('tCur');
  const tDur = document.getElementById('tDur');
  const nowTitle = document.getElementById('nowTitle');
  const deckState = document.getElementById('deckState');
  const trackList = document.getElementById('trackList');
  const playerNotice = document.getElementById('playerNotice');

  // Floating mini-player elements
  const miniPlayer = document.getElementById('miniPlayer');
  const miniTitle = document.getElementById('miniTitle');
  const miniTime = document.getElementById('miniTime');
  const miniPlay = document.getElementById('miniPlay');
  const miniPrev = document.getElementById('miniPrev');
  const miniNext = document.getElementById('miniNext');
  const miniDismiss = document.getElementById('miniDismiss');
  const miniJump = document.getElementById('miniJump');
  const miniInfoJump = document.getElementById('miniInfoJump');
  const miniProgressFill = document.getElementById('miniProgressFill');

  if (audio && playBtn) {
    let currentPlayable = 0;
    let seeking = false;
    let noticeTimer = 0;
    let audioEngaged = false;
    let miniDismissed = false;
    let newsInView = false;

    const pad = (n) => String(n).padStart(2, '0');
    const fmt = (s) => {
      if (!Number.isFinite(s) || s < 0) s = 0;
      return Math.floor(s / 60) + ':' + pad(Math.floor(s % 60));
    };

    const updateMiniVisibility = () => {
      if (!miniPlayer) return;
      const show = audioEngaged && !newsInView && !miniDismissed;
      miniPlayer.classList.toggle('is-visible', show);
      miniPlayer.setAttribute('aria-hidden', String(!show));
    };

    if (newsSection && 'IntersectionObserver' in window) {
      const newsIO = new IntersectionObserver(
        (entries) => {
          newsInView = entries.some((e) => e.isIntersecting);
          updateMiniVisibility();
        },
        { threshold: 0.18 }
      );
      newsIO.observe(newsSection);
    }

    const showNotice = (msg) => {
      if (!playerNotice) return;
      clearTimeout(noticeTimer);
      playerNotice.textContent = msg;
      playerNotice.classList.add('is-visible');
      noticeTimer = window.setTimeout(() => {
        playerNotice.classList.remove('is-visible');
      }, 3200);
    };

    const togglePlayCurrent = () => {
      audioEngaged = true;
      miniDismissed = false;
      if (!audio.getAttribute('data-src')) {
        loadPlayable(currentPlayable, true);
        return;
      }
      if (audio.paused) {
        const p = audio.play();
        if (p && p.catch) p.catch(() => {});
      } else {
        audio.pause();
      }
      updateMiniVisibility();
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
        btn.setAttribute('aria-label', (t.src ? 'Play ' : 'Preview unavailable for ') + pad(t.n) + '. ' + t.title);
        btn.innerHTML =
          '<span class="track-num">' + pad(t.n) + '.</span>' +
          '<span class="track-title">' + t.title + '</span>' +
          '<span class="track-dur">' + t.dur + '</span>' +
          '<span class="track-action" aria-hidden="true">' +
            '<svg class="t-play" viewBox="0 0 12 12"><path d="M2.2 1.4l8.4 4.6-8.4 4.6z"/></svg>' +
            '<svg class="t-pause" viewBox="0 0 12 12"><path d="M2.2 1.6h2.6v8.8H2.2zM7.2 1.6h2.6v8.8H7.2z"/></svg>' +
          '</span>' +
          '<span class="track-progress" aria-hidden="true"></span>';

        btn.addEventListener('click', () => {
          const pIndex = playable.findIndex((p) => p.n === t.n);
          if (pIndex === -1) {
            showNotice('Track ' + pad(t.n) + ' audio not uploaded yet — Tracks 01 & 10 are ready to stream.');
            return;
          }
          audioEngaged = true;
          miniDismissed = false;
          if (currentPlayable === pIndex && !audio.paused) {
            audio.pause();
          } else {
            loadPlayable(pIndex, true);
          }
          updateMiniVisibility();
        });
        li.appendChild(btn);
        trackList.appendChild(li);
      });
    }

    function updateProgressBars(pct) {
      if (scrubFill) scrubFill.style.width = pct + '%';
      if (miniProgressFill) miniProgressFill.style.width = pct + '%';
      const activeN = playable[currentPlayable].n;
      document.querySelectorAll('#trackList .track').forEach((btn) => {
        const bar = btn.querySelector('.track-progress');
        if (!bar) return;
        bar.style.width = Number(btn.dataset.track) === activeN ? pct + '%' : '0%';
      });
    }

    function syncUI() {
      const t = playable[currentPlayable];
      const label = pad(t.n) + '. ' + t.title;
      const durText = Number.isFinite(audio.duration) && audio.duration > 0 ? fmt(audio.duration) : t.dur;
      const curText = fmt(audio.currentTime);
      if (nowTitle) nowTitle.textContent = label;
      if (miniTitle) miniTitle.textContent = label;
      if (miniTime) miniTime.textContent = curText + ' / ' + durText;

      document.querySelectorAll('#trackList .track').forEach((btn) => {
        const n = Number(btn.dataset.track);
        const active = n === t.n;
        const playing = active && !audio.paused;
        btn.classList.toggle('is-active', active);
        btn.classList.toggle('is-playing', playing);
        const durEl = btn.querySelector('.track-dur');
        if (durEl && active && Number.isFinite(audio.duration) && audio.duration > 0) {
          durEl.textContent = fmt(audio.duration);
        }
      });

      const isPlaying = !audio.paused;
      playBtn.classList.toggle('is-playing', isPlaying);
      playBtn.setAttribute('aria-label', isPlaying ? 'Pause' : 'Play');
      if (miniPlay) {
        miniPlay.classList.toggle('is-playing', isPlaying);
        miniPlay.setAttribute('aria-label', isPlaying ? 'Pause' : 'Play');
      }
      if (miniPlayer) miniPlayer.classList.toggle('is-playing', isPlaying);
      if (releaseStage) releaseStage.classList.toggle('is-playing', isPlaying);
      if (deckState) deckState.textContent = isPlaying ? 'Now Playing' : (audio.currentTime > 0 ? 'Paused' : '');
      updateMiniVisibility();
    }

    function loadPlayable(index, autoplay) {
      currentPlayable = (index + playable.length) % playable.length;
      const t = playable[currentPlayable];
      const wasSame = audio.getAttribute('data-src') === t.src;
      if (!wasSame) {
        audio.src = t.src;
        audio.setAttribute('data-src', t.src);
        audio.load();
        updateProgressBars(0);
        if (tCur) tCur.textContent = '0:00';
        if (tDur) tDur.textContent = t.dur;
      }
      if (autoplay) {
        audioEngaged = true;
        miniDismissed = false;
      }
      syncUI();
      if (autoplay) {
        const p = audio.play();
        if (p && p.catch) p.catch(() => {});
      }
    }

    playBtn.addEventListener('click', togglePlayCurrent);
    if (vinylPlayToggle) vinylPlayToggle.addEventListener('click', togglePlayCurrent);
    if (prevBtn) prevBtn.addEventListener('click', () => loadPlayable(currentPlayable - 1, true));
    if (nextBtn) nextBtn.addEventListener('click', () => loadPlayable(currentPlayable + 1, true));

    if (miniPlay) miniPlay.addEventListener('click', togglePlayCurrent);
    if (miniPrev) miniPrev.addEventListener('click', () => loadPlayable(currentPlayable - 1, true));
    if (miniNext) miniNext.addEventListener('click', () => loadPlayable(currentPlayable + 1, true));
    if (miniJump) miniJump.addEventListener('click', () => scrollToTarget('#news'));
    if (miniInfoJump) miniInfoJump.addEventListener('click', () => scrollToTarget('#news'));
    if (miniDismiss) {
      miniDismiss.addEventListener('click', () => {
        audio.pause();
        miniDismissed = true;
        updateMiniVisibility();
      });
    }

    audio.addEventListener('play', () => {
      audioEngaged = true;
      miniDismissed = false;
      syncUI();
    });
    audio.addEventListener('pause', syncUI);
    audio.addEventListener('loadedmetadata', () => {
      if (tDur && Number.isFinite(audio.duration)) tDur.textContent = fmt(audio.duration);
      syncUI();
    });
    audio.addEventListener('timeupdate', () => {
      const curText = fmt(audio.currentTime);
      const durText = Number.isFinite(audio.duration) ? fmt(audio.duration) : playable[currentPlayable].dur;
      if (tCur) tCur.textContent = curText;
      if (tDur && Number.isFinite(audio.duration)) tDur.textContent = durText;
      if (miniTime) miniTime.textContent = curText + ' / ' + durText;
      if (!seeking && Number.isFinite(audio.duration) && audio.duration > 0) {
        const pct = (audio.currentTime / audio.duration) * 100;
        updateProgressBars(pct);
        if (scrub) scrub.setAttribute('aria-valuenow', String(Math.round(pct)));
      }
    });
    audio.addEventListener('ended', () => loadPlayable(currentPlayable + 1, true));

    function seekFromEvent(e) {
      if (!scrub || !Number.isFinite(audio.duration) || audio.duration <= 0) return;
      const rect = scrub.getBoundingClientRect();
      const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
      audio.currentTime = ratio * audio.duration;
      updateProgressBars(ratio * 100);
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

    renderList();
    loadPlayable(0, false);
  }

  // --- VINYL BACK-SLEEVE & TRACKLIST MODAL ---
  const vinylTriggers = Array.from(document.querySelectorAll('.vinyl-trigger'));
  const vinylLightbox = document.getElementById('vinylLightbox');
  const vinylLightboxImg = document.getElementById('vinylLightboxImg');
  const vinylLightboxTitle = document.getElementById('vinylLightboxTitle');
  const vinylLightboxCounter = document.getElementById('vinylLightboxCounter');
  const vinylSleeveFrame = document.getElementById('vinylSleeveFrame');
  const vinylTabBack = document.getElementById('vinylTabBack');
  const vinylTabFront = document.getElementById('vinylTabFront');
  const vinylClose = document.getElementById('vinylClose');
  const vinylPrev = document.getElementById('vinylPrev');
  const vinylNext = document.getElementById('vinylNext');

  if (vinylTriggers.length && vinylLightbox && vinylLightboxImg) {
    let activeVinyl = 0;
    let activeSide = 'back';

    const syncSideTabs = () => {
      const isBack = activeSide === 'back';
      if (vinylTabBack) {
        vinylTabBack.classList.toggle('is-active', isBack);
        vinylTabBack.setAttribute('aria-selected', String(isBack));
      }
      if (vinylTabFront) {
        vinylTabFront.classList.toggle('is-active', !isBack);
        vinylTabFront.setAttribute('aria-selected', String(!isBack));
      }
      if (vinylSleeveFrame) {
        vinylSleeveFrame.classList.toggle('is-front', !isBack);
      }
    };

    const showVinyl = (idx, side) => {
      activeVinyl = (idx + vinylTriggers.length) % vinylTriggers.length;
      if (side) activeSide = side;
      const trigger = vinylTriggers[activeVinyl];
      const frontImg = trigger.querySelector('img');
      const backSrc = trigger.dataset.backSrc || '';
      const frontSrc = frontImg ? frontImg.currentSrc || frontImg.src : '';
      const useBack = activeSide === 'back' && Boolean(backSrc);

      vinylLightboxImg.src = useBack ? backSrc : frontSrc;
      vinylLightboxImg.alt = useBack
        ? (trigger.dataset.backAlt || 'Album back sleeve showing track titles')
        : (frontImg ? frontImg.alt : 'Album front vinyl');

      const titleText = trigger.dataset.vinylTitle || 'Venefica Album';
      vinylLightbox.setAttribute('aria-label', titleText + ' back sleeve');
      if (vinylLightboxTitle) {
        vinylLightboxTitle.textContent = titleText;
      }
      if (vinylLightboxCounter) {
        vinylLightboxCounter.textContent = (activeVinyl + 1) + ' / ' + vinylTriggers.length;
      }
      syncSideTabs();
    };

    const openVinyl = (idx) => {
      showVinyl(idx, 'back');
      vinylLightbox.hidden = false;
      setModalOpen(true);
      if (vinylClose) vinylClose.focus();
    };

    const closeVinyl = () => {
      if (vinylLightbox.hidden) return;
      vinylLightbox.hidden = true;
      setModalOpen(false);
      vinylTriggers[activeVinyl]?.focus();
    };

    vinylTriggers.forEach((btn, idx) => {
      btn.addEventListener('click', () => openVinyl(idx));
    });

    if (vinylTabBack) vinylTabBack.addEventListener('click', () => showVinyl(activeVinyl, 'back'));
    if (vinylTabFront) vinylTabFront.addEventListener('click', () => showVinyl(activeVinyl, 'front'));
    if (vinylClose) vinylClose.addEventListener('click', closeVinyl);
    if (vinylPrev) vinylPrev.addEventListener('click', () => showVinyl(activeVinyl - 1, 'back'));
    if (vinylNext) vinylNext.addEventListener('click', () => showVinyl(activeVinyl + 1, 'back'));

    vinylLightbox.addEventListener('click', (e) => {
      if (e.target.hasAttribute('data-lightbox-close')) closeVinyl();
    });

    document.addEventListener('keydown', (e) => {
      if (vinylLightbox.hidden) return;
      if (e.key === 'Escape') closeVinyl();
      else if (e.key === 'ArrowLeft') showVinyl(activeVinyl - 1, 'back');
      else if (e.key === 'ArrowRight') showVinyl(activeVinyl + 1, 'back');
    });
  }

  // --- INTERACTIVE MERCH QUICK-VIEW & SHOPPING BAG ---
  const STD_SIZES = ['S', 'M', 'L', 'XL', '2XL'];
  const MERCH_CATALOG = {
    m01: { name: 'Violet Ruin Graphic Tee', category: 'Album III Capsule', price: 42, spec: '280gsm garment-dyed heavyweight cotton with distressed violet plastisol print.', sizes: STD_SIZES, img: 'https://res.cloudinary.com/yco7qkff/image/upload/f_auto,q_auto,w_1200/v1797376629/Purple_shirt_with_graphics_1ea6321d.png' },
    m02: { name: 'Horns Beneath the Halo Tee', category: 'Album III Capsule', price: 44, spec: 'Oversized boxy fit, vintage charcoal wash with front and back sigil artwork.', sizes: STD_SIZES, img: 'https://res.cloudinary.com/yco7qkff/image/upload/f_auto,q_auto,w_1200/v1797376593/hornshalo.png' },
    m03: { name: 'Venefica Babydoll Tee', category: 'Album III Capsule', price: 38, spec: 'Fitted ribbed cotton babydoll silhouette with silver-violet chest typography.', sizes: ['XS', 'S', 'M', 'L', 'XL'], img: 'https://res.cloudinary.com/yco7qkff/image/upload/f_auto,q_auto,w_1200/v1797377163/Black_babydoll_t-shirt_with_text_7df8fc98.png' },
    m04: { name: 'No One Saves Us Tank', category: 'Album III Capsule', price: 34, spec: 'Soft combed cotton tank with raw-edge hem and cracked ink lettering.', sizes: ['XS', 'S', 'M', 'L', 'XL'], img: 'https://res.cloudinary.com/yco7qkff/image/upload/f_auto,q_auto,w_1200/v1797365089/Text_printed_on_tank_top_bd80828a.png' },
    m05: { name: 'Ashes Typography Tee', category: 'Album III Capsule', price: 40, spec: '260gsm pigment-black cotton tee featuring full lyric-sheet typography.', sizes: STD_SIZES, img: 'https://res.cloudinary.com/yco7qkff/image/upload/f_auto,q_auto,w_1200/v1797378268/Shirt_displaying_text_8620dbf4.png' },
    m06: { name: 'Made to Decay Heavy Tee', category: 'Archive Edition', price: 42, spec: 'Heavyweight 280gsm drop-shoulder tee washed for a worn-in concert feel.', sizes: STD_SIZES, img: 'https://res.cloudinary.com/yco7qkff/image/upload/f_auto,q_auto,w_1200/v1797365156/venefica_tshirt___tank___hoody_mockups__10.png' },
    m07: { name: 'Ruins Tour Pullover', category: 'Tour Outerwear', price: 68, spec: '420gsm brushed-back fleece pullover with tonal hood and high-density print.', sizes: STD_SIZES, img: 'https://res.cloudinary.com/yco7qkff/image/upload/f_auto,q_auto,w_1200/v1797365140/venefica_tshirt___tank___hoody_mockups__6.png' },
    m08: { name: 'After The Fire Collage Tee', category: 'Archive Edition', price: 44, spec: 'Full-bleed halftone photo collage screenprinted on washed obsidian cotton.', sizes: STD_SIZES, img: 'https://res.cloudinary.com/yco7qkff/image/upload/f_auto,q_auto,w_1200/v1797365101/Tshirt_mockup_with_images_ab4f4d7f.png' },
    m09: { name: 'Lilac Script Tee', category: 'Violet Series', price: 38, spec: 'Dusty lilac enzyme-washed cotton tee with dark ink Venefica wordmark.', sizes: STD_SIZES, img: 'https://res.cloudinary.com/yco7qkff/image/upload/f_auto,q_auto,w_1200/v1797365069/Lilac_t-shirt_with_typography_text_665f0ea8.png' },
    m10: { name: 'Violet Static Tee', category: 'Archive Edition', price: 42, spec: 'Midweight 240gsm cotton with distressed ultraviolet noise artwork.', sizes: STD_SIZES, img: 'https://res.cloudinary.com/yco7qkff/image/upload/f_auto,q_auto,w_1200/v1797364925/AEOJRHefNFU3sVILUY2XHT11XNuMmAV4ICKWLmN_n64LZQEu3Fj5LulrlyL3w9qp-9K06velk1dfPSKL.png' },
    m11: { name: 'Bleeding Sunshine Tee', category: 'Album III Capsule', price: 44, spec: 'Heavyweight vintage black cotton with high-contrast magenta-violet print.', sizes: STD_SIZES, img: 'https://res.cloudinary.com/yco7qkff/image/upload/f_auto,q_auto,w_1200/v1797364926/AEOJRHeJ98JmomDalGNjHbQb_tARo9riTg-AbawWY2aWfaYzSGXIZu2TDRfdbfULa0NwXa5H6ZQw-hmX.png' },
    m12: { name: 'Taxidermy Angels Tee', category: 'Album III Capsule', price: 42, spec: 'Boxy 280gsm tee with archival etching artwork from Album III.', sizes: STD_SIZES, img: 'https://res.cloudinary.com/yco7qkff/image/upload/f_auto,q_auto,w_1200/v1797364962/ANqvLObcvSJhkl5OH-4b-D0GjUKPE6edHnd1WU0VSOVyccIDFf4Sv8nUnWomNcuqM1jHrKe8piZLUtdT.png' },
    m13: { name: 'Venefica Ribbed Tank', category: 'Tour Essentials', price: 34, spec: 'Stretch cotton-rib racerback tank with subtle tonal emblem.', sizes: ['XS', 'S', 'M', 'L', 'XL'], img: 'https://res.cloudinary.com/yco7qkff/image/upload/f_auto,q_auto,w_1200/v1797364992/Girl_tank_top_mockup_9d925e19.jpg' },
    m14: { name: 'Hourglass of Ashes Tee', category: 'Archive Edition', price: 44, spec: 'Stone-washed heavyweight tee featuring the Hourglass of Ashes motif.', sizes: STD_SIZES, img: 'https://res.cloudinary.com/yco7qkff/image/upload/f_auto,q_auto,w_1200/v1797365020/Hourglass_of_Ashes___Bon_1.jpg' },
    m15: { name: 'Lilac Sigil Tee', category: 'Violet Series', price: 38, spec: 'Soft-hand screenprint on dusty lilac heavyweight combed cotton.', sizes: STD_SIZES, img: 'https://res.cloudinary.com/yco7qkff/image/upload/f_auto,q_auto,w_1200/v1797365068/Lilac_t-shirt_with_typography_text_8d7782bf.png' },
    m16: { name: 'Lilac Crest Tee', category: 'Violet Series', price: 38, spec: 'Relaxed fit lilac tee finished with matte charcoal Venefica crest.', sizes: STD_SIZES, img: 'https://res.cloudinary.com/yco7qkff/image/upload/f_auto,q_auto,w_1200/v1797365067/Lilac_t-shirt_with_typography_text_8b9786c9_1.png' },
    m17: { name: 'Darkest Eyes Tee', category: 'Album III Capsule', price: 42, spec: '280gsm obsidian cotton tee with soft-discharge chest print.', sizes: STD_SIZES, img: 'https://res.cloudinary.com/yco7qkff/image/upload/f_auto,q_auto,w_1200/v1797377138/ANqvLOaauA421SJTRT9ouOdcJq7_XQXtWDHfwtuXlcqqJX5Wi4tbEo53c7-7HLbg4LZ-YcbAoKhAM6aA.png' },
    m18: { name: 'Shattered Halo Tee', category: 'Album III Capsule', price: 44, spec: 'Vintage-faded black tee with metallic silver and violet ink detailing.', sizes: STD_SIZES, img: 'https://res.cloudinary.com/yco7qkff/image/upload/f_auto,q_auto,w_1200/v1797377136/AEOJRHfWAqCJYRV9Mq6LsHXiTBM_vH741H8Br-8nSTIjDBGaRT4GB4ojYbDzx2IN7R_RglT_E0JtBz_p.png' },
    m19: { name: 'Phantom Ruin Tee', category: 'Archive Edition', price: 42, spec: 'Heavyweight boxy silhouette printed with multi-layer halftone shadows.', sizes: STD_SIZES, img: 'https://res.cloudinary.com/yco7qkff/image/upload/f_auto,q_auto,w_1200/v1797377133/AEOJRHfUdx4G_zXLtrwlftGIjtTh6XzJotmGrZnalSxR_ic_ecH87x_ccLr_FLijGihqiFNOYK_3jOnU.png' },
    m20: { name: 'Venefica Embroidered Cap', category: 'Headwear', price: 32, spec: 'Unstructured 6-panel washed cotton twill cap with raised violet embroidery.', sizes: ['One Size'], img: 'https://res.cloudinary.com/yco7qkff/image/upload/f_auto,q_auto,w_1200/v1797376591/hat.png' },
  };

  const BAG_STORAGE_KEY = 'venefica_bag_v1';
  const loadBag = () => {
    try {
      const raw = localStorage.getItem(BAG_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.filter((x) => x && MERCH_CATALOG[x.id] && x.qty > 0) : [];
    } catch {
      return [];
    }
  };
  const saveBag = (items) => {
    try {
      localStorage.setItem(BAG_STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Ignore storage quota errors in private browsing.
    }
  };

  const merchSection = document.getElementById('merch');
  const merchModal = document.getElementById('merchModal');
  const merchModalImg = document.getElementById('merchModalImg');
  const merchModalCat = document.getElementById('merchModalCat');
  const merchModalTitle = document.getElementById('merchModalTitle');
  const merchModalPrice = document.getElementById('merchModalPrice');
  const merchModalSpec = document.getElementById('merchModalSpec');
  const merchModalSizes = document.getElementById('merchModalSizes');
  const merchAddBtn = document.getElementById('merchAddBtn');
  const merchViewBagBtn = document.getElementById('merchViewBagBtn');
  const merchFeedback = document.getElementById('merchFeedback');
  const merchModalClose = document.getElementById('merchModalClose');

  const bagTrigger = document.getElementById('bagTrigger');
  const bagCount = document.getElementById('bagCount');
  const bagDrawer = document.getElementById('bagDrawer');
  const bagClose = document.getElementById('bagClose');
  const bagBody = document.getElementById('bagBody');
  const bagFoot = document.getElementById('bagFoot');
  const bagSubtotal = document.getElementById('bagSubtotal');
  const bagCheckoutBtn = document.getElementById('bagCheckoutBtn');

  let bag = loadBag();
  let merchInView = false;
  let activeMerchId = null;
  let selectedSize = 'M';
  let bagConfirmed = false;

  const totalBagCount = () => bag.reduce((sum, entry) => sum + entry.qty, 0);
  const totalBagSubtotal = () => bag.reduce((sum, entry) => sum + (MERCH_CATALOG[entry.id]?.price || 0) * entry.qty, 0);

  const syncBagTrigger = () => {
    if (!bagTrigger) return;
    const count = totalBagCount();
    if (bagCount) bagCount.textContent = String(count);
    const show = merchInView || count > 0;
    bagTrigger.classList.toggle('is-visible', show);
    if (merchViewBagBtn) merchViewBagBtn.hidden = count === 0;
  };

  if (merchSection && 'IntersectionObserver' in window) {
    const merchIO = new IntersectionObserver(
      (entries) => {
        merchInView = entries.some((e) => e.isIntersecting);
        syncBagTrigger();
      },
      { threshold: 0.08 }
    );
    merchIO.observe(merchSection);
  }

  const renderBagDrawer = () => {
    if (!bagBody || !bagFoot) return;
    syncBagTrigger();

    if (bagConfirmed) {
      bagBody.innerHTML =
        '<div class="v-bag-confirmed">' +
          '<h4>Order Preview Confirmed</h4>' +
          '<p>Your Venefica merch selection has been staged for this portfolio showcase. No payment was charged.</p>' +
          '<button type="button" class="v-bag-continue" id="bagContinueBtn">Continue Exploring</button>' +
        '</div>';
      bagFoot.hidden = true;
      const cont = document.getElementById('bagContinueBtn');
      if (cont) {
        cont.addEventListener('click', () => {
          bagConfirmed = false;
          closeBagDrawer();
        });
      }
      return;
    }

    bagFoot.hidden = false;
    if (!bag.length) {
      bagBody.innerHTML = '<div class="v-bag-empty">Your bag is empty. Select any garment from the merch rails to inspect sizes and add pieces.</div>';
      if (bagSubtotal) bagSubtotal.textContent = '$0';
      if (bagCheckoutBtn) bagCheckoutBtn.disabled = true;
      return;
    }

    const list = document.createElement('ul');
    list.className = 'v-bag-list';

    bag.forEach((entry, index) => {
      const item = MERCH_CATALOG[entry.id];
      if (!item) return;
      const li = document.createElement('li');
      li.className = 'v-bag-item';
      li.innerHTML =
        '<img src="' + item.img.replace('w_1200', 'w_300') + '" alt="' + item.name + '" referrerpolicy="no-referrer">' +
        '<div class="v-bag-item-meta">' +
          '<div>' +
            '<div class="v-bag-item-top">' +
              '<p class="v-bag-item-name">' + item.name + '</p>' +
              '<span class="v-bag-item-price">$' + (item.price * entry.qty) + '</span>' +
            '</div>' +
            '<p class="v-bag-item-size">Size: ' + entry.size + '</p>' +
          '</div>' +
          '<div class="v-bag-item-controls">' +
            '<div class="v-bag-qty">' +
              '<button type="button" data-qty-delta="-1" data-bag-idx="' + index + '" aria-label="Decrease quantity">−</button>' +
              '<span>' + entry.qty + '</span>' +
              '<button type="button" data-qty-delta="1" data-bag-idx="' + index + '" aria-label="Increase quantity">+</button>' +
            '</div>' +
            '<button type="button" class="v-bag-remove" data-bag-remove="' + index + '">Remove</button>' +
          '</div>' +
        '</div>';
      list.appendChild(li);
    });

    bagBody.innerHTML = '';
    bagBody.appendChild(list);

    bagBody.querySelectorAll('[data-qty-delta]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.getAttribute('data-bag-idx'));
        const delta = Number(btn.getAttribute('data-qty-delta'));
        if (!bag[idx]) return;
        bag[idx].qty += delta;
        if (bag[idx].qty <= 0) bag.splice(idx, 1);
        saveBag(bag);
        renderBagDrawer();
      });
    });

    bagBody.querySelectorAll('[data-bag-remove]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.getAttribute('data-bag-remove'));
        bag.splice(idx, 1);
        saveBag(bag);
        renderBagDrawer();
      });
    });

    if (bagSubtotal) bagSubtotal.textContent = '$' + totalBagSubtotal();
    if (bagCheckoutBtn) bagCheckoutBtn.disabled = false;
  };

  const openMerchModal = (id) => {
    const item = MERCH_CATALOG[id];
    if (!item || !merchModal) return;
    activeMerchId = id;
    selectedSize = item.sizes.includes('M') ? 'M' : item.sizes[0];

    if (merchModalImg) {
      const cardImg = document.querySelector('.merch-card[data-merch-id="' + id + '"] img');
      const instantSrc = (cardImg && (cardImg.currentSrc || cardImg.src)) || item.img.replace('w_1200', 'w_640');
      merchModalImg.src = instantSrc;
      merchModalImg.alt = item.name;
      if (item.img !== instantSrc) {
        const hiRes = new Image();
        hiRes.referrerPolicy = 'no-referrer';
        hiRes.onload = () => {
          if (activeMerchId === id && !merchModal.hidden) {
            merchModalImg.src = item.img;
          }
        };
        hiRes.src = item.img;
      }
    }
    if (merchModalCat) merchModalCat.textContent = item.category;
    if (merchModalTitle) merchModalTitle.textContent = item.name;
    if (merchModalPrice) merchModalPrice.textContent = '$' + item.price;
    if (merchModalSpec) merchModalSpec.textContent = item.spec;
    if (merchFeedback) merchFeedback.textContent = '';

    if (merchModalSizes) {
      merchModalSizes.innerHTML = '';
      item.sizes.forEach((sz) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'v-size-btn' + (sz === selectedSize ? ' is-selected' : '');
        btn.setAttribute('role', 'radio');
        btn.setAttribute('aria-checked', String(sz === selectedSize));
        btn.textContent = sz;
        btn.addEventListener('click', () => {
          selectedSize = sz;
          merchModalSizes.querySelectorAll('.v-size-btn').forEach((other) => {
            const on = other === btn;
            other.classList.toggle('is-selected', on);
            other.setAttribute('aria-checked', String(on));
          });
        });
        merchModalSizes.appendChild(btn);
      });
    }

    syncBagTrigger();
    merchModal.hidden = false;
    setModalOpen(true);
    if (merchModalClose) merchModalClose.focus();
  };

  const closeMerchModal = () => {
    if (!merchModal || merchModal.hidden) return;
    merchModal.hidden = true;
    if (!bagDrawer || bagDrawer.hidden) setModalOpen(false);
  };

  const openBagDrawer = () => {
    if (!bagDrawer) return;
    if (merchModal && !merchModal.hidden) merchModal.hidden = true;
    bagConfirmed = false;
    renderBagDrawer();
    bagDrawer.hidden = false;
    if (bagTrigger) bagTrigger.setAttribute('aria-expanded', 'true');
    setModalOpen(true);
    if (bagClose) bagClose.focus();
  };

  const closeBagDrawer = () => {
    if (!bagDrawer || bagDrawer.hidden) return;
    bagDrawer.hidden = true;
    if (bagTrigger) bagTrigger.setAttribute('aria-expanded', 'false');
    setModalOpen(false);
  };

  window.addEventListener('venefica:merch-select', (e) => {
    if (e.detail && e.detail.id) openMerchModal(e.detail.id);
  });

  if (merchAddBtn) {
    merchAddBtn.addEventListener('click', () => {
      if (!activeMerchId || !MERCH_CATALOG[activeMerchId]) return;
      const existing = bag.find((x) => x.id === activeMerchId && x.size === selectedSize);
      if (existing) existing.qty += 1;
      else bag.push({ id: activeMerchId, size: selectedSize, qty: 1 });
      saveBag(bag);
      syncBagTrigger();
      if (merchFeedback) {
        merchFeedback.textContent = 'Added ' + MERCH_CATALOG[activeMerchId].name + ' (' + selectedSize + ') to your bag.';
      }
    });
  }

  if (merchViewBagBtn) merchViewBagBtn.addEventListener('click', openBagDrawer);
  if (merchModalClose) merchModalClose.addEventListener('click', closeMerchModal);
  if (merchModal) {
    merchModal.addEventListener('click', (e) => {
      if (e.target.hasAttribute('data-merch-close')) closeMerchModal();
    });
  }

  if (bagTrigger) bagTrigger.addEventListener('click', openBagDrawer);
  if (bagClose) bagClose.addEventListener('click', closeBagDrawer);
  if (bagDrawer) {
    bagDrawer.addEventListener('click', (e) => {
      if (e.target.hasAttribute('data-bag-close')) closeBagDrawer();
    });
  }
  if (bagCheckoutBtn) {
    bagCheckoutBtn.addEventListener('click', () => {
      if (!bag.length) return;
      bag = [];
      saveBag(bag);
      bagConfirmed = true;
      renderBagDrawer();
    });
  }

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (bagDrawer && !bagDrawer.hidden) closeBagDrawer();
    else if (merchModal && !merchModal.hidden) closeMerchModal();
  });

  syncBagTrigger();

  // --- JOIN FORM (lightweight portfolio demo) ---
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

  // --- OPT-IN LIVE FONT AUDITION BAR (?fonts=1) ---
  const params = new URLSearchParams(window.location.search);
  if (params.get('fonts') === '1') {
    const AUDITION_KEY = 'venefica_font_audition_v1';
    const PRESETS = [
      {
        id: 'grotesque',
        label: 'Grotesque',
        adobeMatch: 'Aktiv Grotesk / Neue Haas Grotesk vibe (Plus Jakarta Sans)',
        cssFamily: '"Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, sans-serif',
        href: null,
      },
      {
        id: 'modern-sans',
        label: 'Modern Sans',
        adobeMatch: 'Forma DJR / Acumin Pro vibe (Manrope)',
        cssFamily: '"Manrope", -apple-system, BlinkMacSystemFont, sans-serif',
        href: 'https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;600&display=swap',
      },
      {
        id: 'rock-condensed',
        label: 'Rock Condensed',
        adobeMatch: 'Trade Gothic Next vibe (Barlow)',
        cssFamily: '"Barlow", -apple-system, BlinkMacSystemFont, sans-serif',
        href: 'https://fonts.googleapis.com/css2?family=Barlow:wght@400;500;600&display=swap',
      },
      {
        id: 'industrial',
        label: 'Industrial',
        adobeMatch: 'IBM Plex Sans (available on Adobe Fonts)',
        cssFamily: '"IBM Plex Sans", -apple-system, BlinkMacSystemFont, sans-serif',
        href: 'https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;500;600&display=swap',
      },
      {
        id: 'liner-serif',
        label: 'Liner Serif',
        adobeMatch: 'FreightText Pro editorial serif vibe (Source Serif 4)',
        cssFamily: '"Source Serif 4", Georgia, serif',
        href: 'https://fonts.googleapis.com/css2?family=Source+Serif+4:wght@400;500;600&display=swap',
      },
    ];

    const ensureStylesheet = (id, href, onLoad, onError) => {
      if (!href) {
        if (onLoad) onLoad();
        return;
      }
      let link = document.getElementById(id);
      if (link && link.getAttribute('href') === href) {
        if (onLoad) onLoad();
        return;
      }
      if (!link) {
        link = document.createElement('link');
        link.id = id;
        link.rel = 'stylesheet';
        document.head.appendChild(link);
      }
      link.onload = () => { if (onLoad) onLoad(); };
      link.onerror = () => { if (onError) onError(); };
      link.href = href;
    };

    const bar = document.createElement('aside');
    bar.className = 'v-font-audition';
    bar.id = 'fontAuditionBar';
    bar.setAttribute('aria-label', 'Live body font audition');
    bar.innerHTML =
      '<div class="v-fa-row">' +
        '<span class="v-fa-label">Body Font</span>' +
        '<div class="v-fa-tabs" role="tablist"></div>' +
        '<div class="v-fa-actions">' +
          '<button type="button" class="v-fa-kit-toggle" id="faKitToggle">Adobe Kit</button>' +
          '<button type="button" class="v-fa-close" id="faClose" aria-label="Close font audition">✕</button>' +
        '</div>' +
      '</div>' +
      '<p class="v-fa-meta" id="faMeta"></p>' +
      '<form class="v-fa-kit-form" id="faKitForm" hidden>' +
        '<input type="text" id="faKitId" placeholder="Adobe Kit ID (e.g. abc1def)" aria-label="Adobe Fonts Kit ID" autocomplete="off">' +
        '<input type="text" id="faKitFamily" placeholder="CSS family (e.g. aktiv-grotesk)" aria-label="Adobe Font CSS family name" autocomplete="off">' +
        '<button type="submit">Preview</button>' +
        '<p class="v-fa-status" id="faStatus" aria-live="polite"></p>' +
      '</form>';

    document.body.appendChild(bar);

    const tabsWrap = bar.querySelector('.v-fa-tabs');
    const metaEl = document.getElementById('faMeta');
    const kitToggle = document.getElementById('faKitToggle');
    const kitForm = document.getElementById('faKitForm');
    const kitIdInput = document.getElementById('faKitId');
    const kitFamilyInput = document.getElementById('faKitFamily');
    const statusEl = document.getElementById('faStatus');
    const closeBtn = document.getElementById('faClose');

    let activeReq = 0;

    const applyPreset = (presetId) => {
      const preset = PRESETS.find((p) => p.id === presetId) || PRESETS[0];
      const reqId = ++activeReq;
      document.documentElement.style.setProperty('--font-body', preset.cssFamily);
      if (metaEl) metaEl.textContent = preset.adobeMatch;
      tabsWrap.querySelectorAll('.v-fa-tab').forEach((btn) => {
        const on = btn.dataset.presetId === preset.id;
        btn.classList.toggle('is-active', on);
        btn.setAttribute('aria-selected', String(on));
      });
      ensureStylesheet('v-fa-sheet-' + preset.id, preset.href, () => {
        if (reqId !== activeReq) return;
        document.documentElement.style.setProperty('--font-body', preset.cssFamily);
      });
      try {
        sessionStorage.setItem(AUDITION_KEY, JSON.stringify({ type: 'preset', id: preset.id }));
      } catch {
        // Ignore storage errors.
      }
    };

    const applyAdobeKit = (kitId, family) => {
      const cleanId = kitId.trim().replace(/[^a-zA-Z0-9_-]/g, '');
      const cleanFamily = family.trim().replace(/[;{}<>]/g, '');
      if (!cleanId || !cleanFamily) {
        if (statusEl) statusEl.textContent = 'Enter both an Adobe Fonts Kit ID and CSS family name.';
        return;
      }
      const reqId = ++activeReq;
      if (statusEl) statusEl.textContent = 'Loading Adobe Fonts kit...';
      const href = 'https://use.typekit.net/' + cleanId + '.css';
      ensureStylesheet(
        'v-fa-adobe-kit',
        href,
        () => {
          if (reqId !== activeReq) return;
          document.documentElement.style.setProperty('--font-body', '"' + cleanFamily + '", -apple-system, BlinkMacSystemFont, sans-serif');
          tabsWrap.querySelectorAll('.v-fa-tab').forEach((btn) => {
            btn.classList.remove('is-active');
            btn.setAttribute('aria-selected', 'false');
          });
          if (metaEl) metaEl.textContent = 'Live Adobe Fonts Kit (' + cleanId + ') · ' + cleanFamily;
          if (statusEl) statusEl.textContent = 'Loaded "' + cleanFamily + '" from Adobe Fonts.';
          try {
            sessionStorage.setItem(AUDITION_KEY, JSON.stringify({ type: 'adobe', kitId: cleanId, family: cleanFamily }));
          } catch {
            // Ignore storage errors.
          }
        },
        () => {
          if (reqId !== activeReq) return;
          if (statusEl) statusEl.textContent = 'Could not load kit "' + cleanId + '" from use.typekit.net.';
        }
      );
    };

    PRESETS.forEach((p) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'v-fa-tab';
      btn.dataset.presetId = p.id;
      btn.setAttribute('role', 'tab');
      btn.setAttribute('aria-selected', 'false');
      btn.textContent = p.label;
      btn.addEventListener('click', () => applyPreset(p.id));
      tabsWrap.appendChild(btn);
    });

    if (kitToggle && kitForm) {
      kitToggle.addEventListener('click', () => {
        kitForm.hidden = !kitForm.hidden;
        if (!kitForm.hidden && kitIdInput) kitIdInput.focus();
      });
    }

    if (kitForm) {
      kitForm.addEventListener('submit', (e) => {
        e.preventDefault();
        applyAdobeKit(kitIdInput ? kitIdInput.value : '', kitFamilyInput ? kitFamilyInput.value : '');
      });
    }

    if (closeBtn) {
      closeBtn.addEventListener('click', () => {
        bar.remove();
        const url = new URL(window.location.href);
        url.searchParams.delete('fonts');
        window.history.replaceState({}, '', url.toString());
      });
    }

    let restored = false;
    try {
      const saved = JSON.parse(sessionStorage.getItem(AUDITION_KEY) || 'null');
      if (saved && saved.type === 'adobe' && saved.kitId && saved.family) {
        if (kitIdInput) kitIdInput.value = saved.kitId;
        if (kitFamilyInput) kitFamilyInput.value = saved.family;
        applyAdobeKit(saved.kitId, saved.family);
        restored = true;
      } else if (saved && saved.type === 'preset' && saved.id) {
        applyPreset(saved.id);
        restored = true;
      }
    } catch {
      // Ignore storage errors.
    }
    if (!restored) applyPreset('grotesque');
  }
})();
