export function initHeaderAndScroll(): void {
  const header = document.getElementById('site-header');
  const progress = document.getElementById('page-progress');
  const backToTop = document.getElementById('back-to-top');
  const scrollHint = document.getElementById('hero-scroll-hint');
  const navLinks = Array.from(document.querySelectorAll<HTMLAnchorElement>('.nav-link, .mobile-nav-link'));
  const sections = ['about', 'music', 'articles', 'timeline', 'connect']
    .map((id) => document.getElementById(id))
    .filter((el): el is HTMLElement => Boolean(el));

  function onScroll() {
    const scrollY = window.scrollY || window.pageYOffset;
    const docH = document.documentElement.scrollHeight - window.innerHeight;
    const pct = docH > 0 ? Math.min(100, (scrollY / docH) * 100) : 0;

    if (progress) progress.style.width = `${pct}%`;
    if (header) header.classList.toggle('is-scrolled', scrollY > 12);
    if (backToTop) backToTop.classList.toggle('is-visible', scrollY > 360);
    if (scrollHint) scrollHint.classList.toggle('is-hidden', scrollY > 24);

    if (sections.length > 0) {
      let activeId = '';
      for (const sec of sections) {
        if (sec.getBoundingClientRect().top <= 160) activeId = sec.id;
      }
      navLinks.forEach((link) => {
        link.classList.toggle('is-active', link.dataset.section === activeId);
      });
    }
  }

  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  if (backToTop && backToTop.dataset.bound !== '1') {
    backToTop.dataset.bound = '1';
    backToTop.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  const navToggle = document.getElementById('nav-toggle');
  const mobileDrawer = document.getElementById('mobile-drawer');
  if (navToggle && mobileDrawer && navToggle.dataset.bound !== '1') {
    navToggle.dataset.bound = '1';
    navToggle.addEventListener('click', () => {
      const expanded = navToggle.getAttribute('aria-expanded') === 'true';
      navToggle.setAttribute('aria-expanded', String(!expanded));
      mobileDrawer.hidden = expanded;
    });

    document.querySelectorAll('.mobile-nav-link').forEach((link) => {
      link.addEventListener('click', () => {
        navToggle.setAttribute('aria-expanded', 'false');
        mobileDrawer.hidden = true;
      });
    });
  }
}
