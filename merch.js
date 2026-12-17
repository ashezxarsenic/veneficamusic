(() => {
  const { gsap, Draggable, InertiaPlugin } = window;
  if (!gsap || !Draggable || !InertiaPlugin) return;

  gsap.registerPlugin(Draggable, InertiaPlugin);

  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const buildLoop = (track, { reversed = false, speed = 42 } = {}) => {
    const items = Array.from(track.children);
    if (!items.length) return;

    // Duplicate once so the seam never shows on wide screens.
    items.forEach((item) => {
      const clone = item.cloneNode(true);
      clone.setAttribute('aria-hidden', 'true');
      track.appendChild(clone);
    });

    const all = Array.from(track.children);
    let totalWidth = 0;
    let x = 0;
    let dragStartX = 0;
    let rafId = 0;
    let lastTime = 0;

    const layout = () => {
      totalWidth = track.scrollWidth / 2;
    };

    const wrap = (value) => {
      if (!totalWidth) return value;
      const mod = value % totalWidth;
      return mod <= -totalWidth ? mod + totalWidth : mod;
    };

    const render = () => {
      gsap.set(track, { x });
    };

    const tick = (time) => {
      const delta = lastTime ? (time - lastTime) / 1000 : 0;
      lastTime = time;
      if (!draggable.isDragging && !draggable.isPressed && !draggable.isThrowing && !reduceMotion) {
        x = wrap(x + (reversed ? 1 : -1) * speed * delta);
        render();
      }
      rafId = requestAnimationFrame(tick);
    };

    const draggable = Draggable.create(document.createElement('div'), {
      type: 'x',
      inertia: true,
      trigger: track.parentElement,
      allowNativeTouchScrolling: true,
      minimumMovement: 4,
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
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      draggable.kill();
    };
  };

  const rowNew = document.querySelector('[data-merch-row="new"]');
  const rowRest = document.querySelector('[data-merch-row="rest"]');

  if (rowNew) buildLoop(rowNew, { reversed: false, speed: 46 });
  if (rowRest) buildLoop(rowRest, { reversed: true, speed: 38 });
})();
