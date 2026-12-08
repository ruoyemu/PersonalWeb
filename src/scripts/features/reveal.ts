let revealObserver: IntersectionObserver | null = null;

export function initReveal(): void {
  if (revealObserver) {
    revealObserver.disconnect();
    revealObserver = null;
  }

  const revealEls = Array.from(document.querySelectorAll<HTMLElement>('.reveal:not(.is-visible)'));
  if (!revealEls.length) return;

  if ('IntersectionObserver' in window) {
    const obs = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            obs.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08 }
    );
    revealObserver = obs;
    revealEls.forEach((el) => obs.observe(el));
  } else {
    revealEls.forEach((el) => el.classList.add('is-visible'));
  }
}
