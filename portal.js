(() => {
  const { gsap, ScrollTrigger } = window;
  if (!gsap || !ScrollTrigger) return; // The complete artwork still works without JS.

  gsap.registerPlugin(ScrollTrigger);

  const portal = document.querySelector('.venefica-portal');
  if (!portal) return;
  const figures = [...portal.querySelectorAll('.figure')];
  const progressBar = document.querySelector('.v-scroll-progress');
  const media = gsap.matchMedia();

  if (progressBar) {
    gsap.to(progressBar, {
      scaleX: 1,
      ease: 'none',
      scrollTrigger: {
        trigger: document.documentElement,
        start: 'top top',
        end: 'bottom bottom',
        scrub: 0.15,
      },
    });
  }

  // Scope animations to the portal. Reduced-motion users get the unpinned artwork.
  media.add('(prefers-reduced-motion: no-preference)', () => {
    // Timeline positions are fractions of the full scroll passage (0–1).
    const passage = gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: {
        id: 'venefica-portal',
        trigger: portal,
        start: 'top top',
        end: () => `+=${Math.round(portal.offsetHeight * (matchMedia('(max-aspect-ratio: 4/5)').matches ? 0.95 : 1.4))}`,
        pin: true,
        anticipatePin: 1,
        invalidateOnRefresh: true,
        scrub: 0.42,
        // Finish the art handoff before the pin releases, even on a fast scroll.
        onLeave: (self) => self.getTween()?.progress(1),
        onLeaveBack: (self) => self.getTween()?.progress(1),
      },
    });

    // The skyline holds the vanishing point; the foreground splits around it.
    passage
      .to('.city', { scale: 1.55, duration: 1 }, 0)
      .to('.logo', { scale: 1.25, opacity: 0, yPercent: 9, duration: 0.29 }, 0.08)
      .to('.rubble-left', { scale: 1.46, xPercent: -19, yPercent: 15, duration: 0.69 }, 0.03)
      .to('.rubble-right', { scale: 1.46, xPercent: 19, yPercent: 15, duration: 0.69 }, 0.03)
      .to('.rubble', { opacity: 0, duration: 0.24 }, 0.48)
      .to('.grade', { opacity: 0.73, duration: 0.7 }, 0.1)
      .to('.blackout', { opacity: 0.94, duration: 0.29 }, 0.71);

    const exits = [
      { x: -24, start: 0.11, scale: 1.47 },
      { x: -17, start: 0.19, scale: 1.43 },
      { x: 17, start: 0.16, scale: 1.46 },
      { x: 25, start: 0.10, scale: 1.49 },
    ];

    figures.forEach((figure, i) => {
      const { x, start, scale } = exits[i];
      passage.to(figure, { xPercent: x, yPercent: 8, scale, duration: 0.59 }, start)
        .to(figure, { opacity: 0, duration: 0.22 }, start + 0.37);
    });
  }, portal);
})();
