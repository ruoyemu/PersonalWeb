let headerAbortController: AbortController | null = null;

// Constant sliding velocity for the desktop nav indicator (pixels per second)
const INDICATOR_SPEED_PX_PER_SEC = 520;

export function initHeaderAndScroll(): void {
  if (headerAbortController) {
    headerAbortController.abort();
    headerAbortController = null;
  }

  const ac = new AbortController();
  const { signal } = ac;
  headerAbortController = ac;

  const header = document.getElementById('site-header');
  const brand = header?.querySelector<HTMLAnchorElement>('.brand') || null;
  const progress = document.getElementById('page-progress');
  const backToTop = document.getElementById('back-to-top');
  const indicator = document.getElementById('nav-indicator');
  const desktopNavLinks = Array.from(document.querySelectorAll<HTMLAnchorElement>('.site-nav .nav-link'));
  const navLinks = Array.from(document.querySelectorAll<HTMLAnchorElement>('.nav-link, .mobile-nav-link'));
  const sectionIds = desktopNavLinks
    .map((link) => link.dataset.section || '')
    .filter(Boolean);
  const sections = sectionIds
    .map((id) => document.getElementById(id))
    .filter((el): el is HTMLElement => Boolean(el));

  let currentActiveId = '';
  let lockedTargetId: string | null = null;
  let idleUnlockTimer: number | null = null;
  let maxUnlockTimer: number | null = null;
  let hasPlacedIndicator = false;

  function clearLockTimers(): void {
    if (idleUnlockTimer !== null) {
      window.clearTimeout(idleUnlockTimer);
      idleUnlockTimer = null;
    }
    if (maxUnlockTimer !== null) {
      window.clearTimeout(maxUnlockTimer);
      maxUnlockTimer = null;
    }
  }

  function unlockTarget(): void {
    clearLockTimers();
    lockedTargetId = null;
  }

  function scheduleIdleUnlock(delayMs = 150): void {
    if (idleUnlockTimer !== null) window.clearTimeout(idleUnlockTimer);
    idleUnlockTimer = window.setTimeout(() => {
      unlockTarget();
    }, delayMs);
  }

  signal.addEventListener('abort', clearLockTimers);

  function moveIndicator(targetId: string, immediate = false): void {
    if (!indicator) return;
    const targetLink = desktopNavLinks.find((link) => link.dataset.section === targetId);

    if (!targetLink || targetLink.offsetWidth === 0) {
      indicator.classList.remove('is-visible');
      hasPlacedIndicator = false;
      return;
    }

    const targetX = targetLink.offsetLeft;
    const targetW = targetLink.offsetWidth;

    if (immediate || !hasPlacedIndicator) {
      indicator.style.transition = 'opacity 0.2s ease';
      indicator.style.transform = `translate3d(${targetX}px, 0, 0)`;
      indicator.style.width = `${targetW}px`;
      void indicator.offsetWidth;
      indicator.classList.add('is-visible');
      hasPlacedIndicator = true;
      return;
    }

    const matrix = new DOMMatrix(window.getComputedStyle(indicator).transform);
    const currentX = Number.isFinite(matrix.m41) ? matrix.m41 : targetX;
    const distance = Math.abs(targetX - currentX);
    const durationMs = Math.max(80, Math.round((distance / INDICATOR_SPEED_PX_PER_SEC) * 1000));

    indicator.style.transition = `transform ${durationMs}ms linear, width ${durationMs}ms linear, opacity 0.2s ease`;
    indicator.style.transform = `translate3d(${targetX}px, 0, 0)`;
    indicator.style.width = `${targetW}px`;
    indicator.classList.add('is-visible');
  }

  function setActiveSection(nextId: string, immediate = false): void {
    if (brand) {
      brand.classList.toggle('is-active', sections.length > 0 && nextId === '');
    }
    if (nextId === currentActiveId && !immediate) return;
    currentActiveId = nextId;
    navLinks.forEach((link) => {
      link.classList.toggle('is-active', link.dataset.section === nextId);
    });
    moveIndicator(nextId, immediate);
  }

  function onScroll(): void {
    const scrollY = window.scrollY || window.pageYOffset;
    const docH = document.documentElement.scrollHeight - window.innerHeight;
    const pct = docH > 0 ? Math.min(100, (scrollY / docH) * 100) : 0;

    if (progress) progress.style.width = `${pct}%`;
    if (header) header.classList.toggle('is-scrolled', scrollY > 12);
    if (backToTop) backToTop.classList.toggle('is-visible', scrollY > 360);

    if (lockedTargetId !== null) {
      scheduleIdleUnlock(160);
      return;
    }

    if (sections.length > 0) {
      let activeId = '';
      if (docH > 0 && scrollY >= docH - 8) {
        activeId = sections[sections.length - 1].id;
      } else {
        for (const sec of sections) {
          if (sec.getBoundingClientRect().top <= 160) activeId = sec.id;
        }
      }
      setActiveSection(activeId);
    }
  }

  function onScrollEnd(): void {
    if (lockedTargetId !== null) {
      unlockTarget();
    }
  }

  function onUserInteract(): void {
    if (lockedTargetId !== null) {
      unlockTarget();
    }
  }

  function onResize(): void {
    if (currentActiveId) {
      moveIndicator(currentActiveId, true);
    }
  }

  desktopNavLinks.forEach((link) => {
    link.addEventListener(
      'click',
      (e) => {
        const targetId = link.dataset.section || '';
        if (!targetId) return;
        const targetEl = document.getElementById(targetId);
        if (targetEl) {
          e.preventDefault();
          clearLockTimers();
          lockedTargetId = targetId;
          setActiveSection(targetId);
          targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
          try {
            window.history.replaceState(null, '', `#${targetId}`);
          } catch (_) {}
          scheduleIdleUnlock(240);
          maxUnlockTimer = window.setTimeout(unlockTarget, 2600);
        }
      },
      { signal }
    );
  });

  window.addEventListener('scroll', onScroll, { passive: true, signal });
  window.addEventListener('scrollend', onScrollEnd, { passive: true, signal });
  window.addEventListener('wheel', onUserInteract, { passive: true, signal });
  window.addEventListener('touchstart', onUserInteract, { passive: true, signal });
  window.addEventListener('resize', onResize, { passive: true, signal });

  // Smooth-scroll only for explicit same-page #anchor clicks (keeps browser Back/Forward instant)
  document.addEventListener(
    'click',
    (e) => {
      if (e.defaultPrevented) return;
      const target = e.target as HTMLElement | null;
      const anchor = target?.closest<HTMLAnchorElement>('a[href^="#"]');
      if (!anchor) return;
      const rawHash = anchor.getAttribute('href') || '';
      if (rawHash.length <= 1) return;
      let id = '';
      try {
        id = decodeURIComponent(rawHash.slice(1));
      } catch {
        id = rawHash.slice(1);
      }
      const dest = document.getElementById(id);
      if (!dest) return;
      e.preventDefault();
      dest.scrollIntoView({ behavior: 'smooth', block: 'start' });
      try {
        window.history.replaceState(null, '', rawHash);
      } catch (_) {}
    },
    { signal }
  );

  onScroll();

  if (backToTop) {
    backToTop.addEventListener(
      'click',
      () => {
        unlockTarget();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      },
      { signal }
    );
  }

  const navToggle = document.getElementById('nav-toggle');
  const mobileDrawer = document.getElementById('mobile-drawer');
  if (navToggle && mobileDrawer) {
    const closeDrawer = () => {
      navToggle.setAttribute('aria-expanded', 'false');
      mobileDrawer.hidden = true;
    };

    navToggle.addEventListener(
      'click',
      () => {
        const expanded = navToggle.getAttribute('aria-expanded') === 'true';
        navToggle.setAttribute('aria-expanded', String(!expanded));
        mobileDrawer.hidden = expanded;
      },
      { signal }
    );

    document.addEventListener(
      'keydown',
      (e) => {
        if (e.key === 'Escape' && !mobileDrawer.hidden) {
          closeDrawer();
          navToggle.focus();
        }
      },
      { signal }
    );

    document.addEventListener(
      'click',
      (e) => {
        if (mobileDrawer.hidden) return;
        const target = e.target as Node | null;
        if (target && !mobileDrawer.contains(target) && !navToggle.contains(target)) {
          closeDrawer();
        }
      },
      { signal }
    );

    window.addEventListener(
      'resize',
      () => {
        if (window.innerWidth > 860 && !mobileDrawer.hidden) {
          closeDrawer();
        }
      },
      { passive: true, signal }
    );

    document.querySelectorAll<HTMLAnchorElement>('.mobile-nav-link').forEach((link) => {
      link.addEventListener(
        'click',
        (e) => {
          closeDrawer();
          const targetId = link.dataset.section || '';
          const targetEl = targetId ? document.getElementById(targetId) : null;
          if (targetEl) {
            e.preventDefault();
            clearLockTimers();
            lockedTargetId = targetId;
            setActiveSection(targetId);
            targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
            try {
              window.history.replaceState(null, '', `#${targetId}`);
            } catch (_) {}
            scheduleIdleUnlock(240);
            maxUnlockTimer = window.setTimeout(unlockTarget, 2600);
          }
        },
        { signal }
      );
    });
  }
}
