(() => {
  const { gsap, Draggable, InertiaPlugin } = window;
  if (!gsap || !Draggable || !InertiaPlugin) return;

  gsap.registerPlugin(Draggable, InertiaPlugin);

  const section = document.querySelector('.venefica-merch');
  if (!section) return;

  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let sectionVisible = false;
  let pageHidden = document.hidden;

  const isPausedGlobally = () =>
    reduceMotion ||
    pageHidden ||
    !sectionVisible ||
    document.body.classList.contains('is-modal-open');

  document.addEventListener('visibilitychange', () => {
    pageHidden = document.hidden;
  });

  const loops = [];

  const syncTickers = () => {
    loops.forEach((loop) => loop.sync());
  };

  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(
      (entries) => {
        sectionVisible = entries.some((e) => e.isIntersecting);
        syncTickers();
      },
      { rootMargin: '180px 0px' }
    );
    io.observe(section);
  } else {
    sectionVisible = true;
  }

  // Re-check ticker whenever modal/drawer toggles body.is-modal-open
  window.addEventListener('venefica:modal-change', syncTickers);

  const openCard = (card) => {
    if (!card) return;
    const id = card.dataset.merchId;
    if (!id) return;
    window.dispatchEvent(new CustomEvent('venefica:merch-select', { detail: { id } }));
  };

  const buildLoop = (track, { reversed = false, speed = 42 } = {}) => {
    const items = Array.from(track.children);
    if (!items.length) return null;

    items.forEach((item) => {
      item.setAttribute('tabindex', '0');
      item.setAttribute('role', 'button');
    });

    // Duplicate once so the seam never shows on wide screens.
    items.forEach((item) => {
      const clone = item.cloneNode(true);
      clone.setAttribute('aria-hidden', 'true');
      clone.setAttribute('tabindex', '-1');
      track.appendChild(clone);
    });

    const all = Array.from(track.children);
    const rail = track.parentElement;
    let totalWidth = 0;
    let x = 0;
    let dragStartX = 0;
    let rafId = 0;
    let lastTime = 0;
    let hovered = false;
    let downPt = null;

    const layout = () => {
      totalWidth = track.scrollWidth / 2;
    };

    const wrap = (value) => {
      if (!totalWidth) return 0;
      const mod = ((value % totalWidth) + totalWidth) % totalWidth;
      return mod === 0 ? 0 : mod - totalWidth;
    };

    const render = () => {
      gsap.set(track, { x });
    };

    const tick = (time) => {
      if (isPausedGlobally()) {
        rafId = 0;
        lastTime = 0;
        return;
      }
      const delta = lastTime ? Math.min(0.05, (time - lastTime) / 1000) : 0;
      lastTime = time;
      if (!hovered && !draggable.isDragging && !draggable.isPressed && !draggable.isThrowing) {
        x = wrap(x + (reversed ? 1 : -1) * speed * delta);
        render();
      }
      rafId = requestAnimationFrame(tick);
    };

    const sync = () => {
      if (isPausedGlobally()) {
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
          lastTime = 0;
        }
      } else if (!rafId) {
        lastTime = 0;
        rafId = requestAnimationFrame(tick);
      }
    };

    const draggable = Draggable.create(document.createElement('div'), {
      type: 'x',
      inertia: true,
      trigger: rail,
      allowNativeTouchScrolling: true,
      minimumMovement: 6,
      onPress() {
        dragStartX = x;
      },
      onDrag() {
        x = wrap(dragStartX + this.x);
        render();
      },
      onThrowUpdate() {
        x = wrap(dragStartX + this.x);
        render();
      },
      onThrowComplete() {
        x = wrap(dragStartX + this.x);
        render();
        this.x = 0;
        this.y = 0;
      },
      onRelease() {
        this.x = 0;
        this.y = 0;
      },
    })[0];

    rail.addEventListener('pointerenter', (e) => {
      if (e.pointerType === 'mouse') hovered = true;
    });
    rail.addEventListener('pointerleave', () => {
      hovered = false;
    });

    // Distinguish clean clicks from drags/throws across originals and clones.
    rail.addEventListener('pointerdown', (e) => {
      const card = e.target.closest('.merch-card');
      downPt = card ? { x: e.clientX, y: e.clientY, card } : null;
    });

    rail.addEventListener('pointerup', (e) => {
      if (!downPt) return;
      const dist = Math.hypot(e.clientX - downPt.x, e.clientY - downPt.y);
      const card = downPt.card;
      downPt = null;
      if (dist < 7 && !draggable.isDragging && !draggable.isThrowing) {
        openCard(card);
      }
    });

    rail.addEventListener('pointercancel', () => {
      downPt = null;
    });

    rail.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const card = e.target.closest('.merch-card');
      if (!card) return;
      e.preventDefault();
      openCard(card);
    });

    // Keep image dragging from hijacking the gesture.
    all.forEach((node) => {
      node.querySelectorAll('img').forEach((img) => {
        img.setAttribute('draggable', 'false');
      });
    });

    layout();
    render();
    window.addEventListener('resize', () => {
      const progress = totalWidth ? x / totalWidth : 0;
      layout();
      x = wrap(progress * totalWidth);
      render();
    });
    window.addEventListener('load', layout, { once: true });

    const api = { sync };
    loops.push(api);
    sync();
    return api;
  };

  const rowNew = document.querySelector('[data-merch-row="new"]');
  const rowRest = document.querySelector('[data-merch-row="rest"]');

  if (rowNew) buildLoop(rowNew, { reversed: false, speed: 46 });
  if (rowRest) buildLoop(rowRest, { reversed: true, speed: 38 });
})();
