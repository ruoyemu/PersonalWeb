interface SakuraParticle {
  kind: 'blossom' | 'petal';
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vRot: number;
  swayAmp: number;
  swaySpeed: number;
  swayPhase: number;
  flutterPhase: number;
  flutterSpeed: number;
  opacity: number;
  scale: number;
}

interface GeminiOrbiter {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  radius: number;
  orbitAngle1: number;
  orbitAngle2: number;
  vOrbit1: number;
  vOrbit2: number;
  pulsePhase: number;
  pulseSpeed: number;
  opacity: number;
}

interface GeminiSparkle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
  twinklePhase: number;
  twinkleSpeed: number;
  baseOpacity: number;
}

const BLOSSOM_SPRITE_SIZE = 40;
const PETAL_SPRITE_SIZE = 22;
const GEMINI_COLORS = ['#4285f4', '#7c5dfa', '#9b72cb'];

let initialized = false;
let rafId: number | null = null;
let canvasEl: HTMLCanvasElement | null = null;
let ctx: CanvasRenderingContext2D | null = null;
let width = 0;
let height = 0;
let activeTheme: 'gemini' | 'anime' = 'gemini';
// Smooth 0..1 crossfade blend: 0 = full Gemini, 1 = full Anime
let animeBlend = 0;

let sakuraParticles: SakuraParticle[] = [];
let geminiOrbiters: GeminiOrbiter[] = [];
let geminiSparkles: GeminiSparkle[] = [];

let blossomSprite: HTMLCanvasElement | null = null;
let petalSprite: HTMLCanvasElement | null = null;
let lastTime = 0;

function createBlossomSprite(): HTMLCanvasElement {
  const dpr = 2;
  const size = BLOSSOM_SPRITE_SIZE;
  const c = document.createElement('canvas');
  c.width = size * dpr;
  c.height = size * dpr;
  const g = c.getContext('2d');
  if (!g) return c;

  g.scale(dpr, dpr);
  g.translate(size / 2, size / 2);

  for (let i = 0; i < 5; i++) {
    g.save();
    g.rotate((i * Math.PI * 2) / 5);
    const grad = g.createLinearGradient(0, -2, 0, -16);
    grad.addColorStop(0, 'rgba(236, 91, 147, 0.92)');
    grad.addColorStop(0.55, 'rgba(244, 114, 182, 0.85)');
    grad.addColorStop(1, 'rgba(251, 182, 206, 0.92)');

    g.beginPath();
    g.moveTo(0, -1.8);
    g.bezierCurveTo(-3.4, -4.6, -6.2, -9.8, -4.2, -13.8);
    g.bezierCurveTo(-3.0, -16.0, -1.0, -15.6, 0, -13.2);
    g.bezierCurveTo(1.0, -15.6, 3.0, -16.0, 4.2, -13.8);
    g.bezierCurveTo(6.2, -9.8, 3.4, -4.6, 0, -1.8);
    g.closePath();
    g.fillStyle = grad;
    g.fill();
    g.strokeStyle = 'rgba(236, 91, 147, 0.45)';
    g.lineWidth = 0.65;
    g.stroke();
    g.restore();
  }

  g.beginPath();
  g.arc(0, 0, 2.0, 0, Math.PI * 2);
  g.fillStyle = 'rgba(219, 39, 119, 0.72)';
  g.fill();

  for (let i = 0; i < 5; i++) {
    const a = ((i * 72 + 36) * Math.PI) / 180;
    const x = Math.sin(a) * 5.2;
    const y = -Math.cos(a) * 5.2;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(x, y);
    g.strokeStyle = 'rgba(219, 39, 119, 0.55)';
    g.lineWidth = 0.6;
    g.stroke();

    g.beginPath();
    g.arc(x, y, 0.8, 0, Math.PI * 2);
    g.fillStyle = 'rgba(219, 39, 119, 0.75)';
    g.fill();
  }

  return c;
}

function createPetalSprite(): HTMLCanvasElement {
  const dpr = 2;
  const size = PETAL_SPRITE_SIZE;
  const c = document.createElement('canvas');
  c.width = size * dpr;
  c.height = size * dpr;
  const g = c.getContext('2d');
  if (!g) return c;

  g.scale(dpr, dpr);
  g.translate(size / 2, size - 3);

  const grad = g.createLinearGradient(0, 0, 0, -14);
  grad.addColorStop(0, 'rgba(236, 91, 147, 0.88)');
  grad.addColorStop(0.55, 'rgba(244, 114, 182, 0.82)');
  grad.addColorStop(1, 'rgba(252, 205, 224, 0.92)');

  g.beginPath();
  g.moveTo(0, 0);
  g.bezierCurveTo(-3.2, -2.8, -5.4, -7.8, -3.5, -11.6);
  g.bezierCurveTo(-2.4, -13.6, -0.7, -13.2, 0, -11.2);
  g.bezierCurveTo(0.7, -13.2, 2.4, -13.6, 3.5, -11.6);
  g.bezierCurveTo(5.4, -7.8, 3.2, -2.8, 0, 0);
  g.closePath();
  g.fillStyle = grad;
  g.fill();
  g.strokeStyle = 'rgba(236, 91, 147, 0.38)';
  g.lineWidth = 0.6;
  g.stroke();

  return c;
}

function spawnSakura(randomY: boolean): SakuraParticle {
  const isBlossom = Math.random() < 0.26;
  const x = Math.random() * (width + 120) - 60;
  const y = randomY ? Math.random() * height : -30 - Math.random() * 80;

  return {
    kind: isBlossom ? 'blossom' : 'petal',
    x,
    y,
    vx: 10 + Math.random() * 14,
    vy: isBlossom ? 22 + Math.random() * 16 : 28 + Math.random() * 24,
    rot: Math.random() * Math.PI * 2,
    vRot: (Math.random() - 0.5) * (isBlossom ? 0.65 : 1.15),
    swayAmp: isBlossom ? 12 + Math.random() * 14 : 16 + Math.random() * 20,
    swaySpeed: 0.7 + Math.random() * 0.9,
    swayPhase: Math.random() * Math.PI * 2,
    flutterPhase: Math.random() * Math.PI * 2,
    flutterSpeed: isBlossom ? 0.8 + Math.random() * 0.6 : 1.6 + Math.random() * 1.4,
    opacity: isBlossom ? 0.26 + Math.random() * 0.14 : 0.24 + Math.random() * 0.2,
    scale: isBlossom ? 1 : 0.92 + Math.random() * 0.16
  };
}

function spawnGeminiOrbiter(index: number, total: number): GeminiOrbiter {
  const cols = Math.max(2, Math.ceil(Math.sqrt(total * (width / Math.max(height, 1)))));
  const rows = Math.max(2, Math.ceil(total / cols));
  const col = index % cols;
  const row = Math.floor(index / cols) % rows;
  const cellW = width / cols;
  const cellH = height / rows;

  return {
    x: col * cellW + cellW * (0.2 + Math.random() * 0.6),
    y: row * cellH + cellH * (0.2 + Math.random() * 0.6),
    vx: (Math.random() - 0.5) * 10,
    vy: -4 - Math.random() * 8,
    color: GEMINI_COLORS[index % GEMINI_COLORS.length],
    radius: 14 + Math.random() * 6,
    orbitAngle1: -0.4 + Math.random() * 0.8,
    orbitAngle2: 0.4 + Math.random() * 0.8,
    vOrbit1: (Math.random() < 0.5 ? 1 : -1) * (0.14 + Math.random() * 0.12),
    vOrbit2: (Math.random() < 0.5 ? -1 : 1) * (0.18 + Math.random() * 0.14),
    pulsePhase: Math.random() * Math.PI * 2,
    pulseSpeed: 0.9 + Math.random() * 0.7,
    opacity: 0.14 + Math.random() * 0.06
  };
}

function spawnGeminiSparkle(randomY: boolean): GeminiSparkle {
  return {
    x: Math.random() * width,
    y: randomY ? Math.random() * height : height + 16 + Math.random() * 40,
    vx: (Math.random() - 0.5) * 8,
    vy: -10 - Math.random() * 14,
    color: GEMINI_COLORS[Math.floor(Math.random() * GEMINI_COLORS.length)],
    size: 6 + Math.random() * 7,
    twinklePhase: Math.random() * Math.PI * 2,
    twinkleSpeed: 1.4 + Math.random() * 1.6,
    baseOpacity: 0.14 + Math.random() * 0.12
  };
}

function drawFourPointStar(g: CanvasRenderingContext2D, r: number): void {
  const c = r * 0.24;
  g.beginPath();
  g.moveTo(0, -r);
  g.bezierCurveTo(c, -c, c, -c, r, 0);
  g.bezierCurveTo(c, c, c, c, 0, r);
  g.bezierCurveTo(-c, c, -c, c, -r, 0);
  g.bezierCurveTo(-c, -c, -c, -c, 0, -r);
  g.closePath();
  g.fill();
}

function populateParticles(): void {
  const isMobile = width < 680;

  const targetSakura = isMobile ? 18 : 30;
  if (sakuraParticles.length < targetSakura) {
    while (sakuraParticles.length < targetSakura) {
      sakuraParticles.push(spawnSakura(true));
    }
  } else if (sakuraParticles.length > targetSakura) {
    sakuraParticles.length = targetSakura;
  }

  const targetOrbiters = isMobile ? 5 : 8;
  if (geminiOrbiters.length !== targetOrbiters) {
    geminiOrbiters = Array.from({ length: targetOrbiters }, (_, i) =>
      spawnGeminiOrbiter(i, targetOrbiters)
    );
  }

  const targetSparkles = isMobile ? 12 : 22;
  if (geminiSparkles.length < targetSparkles) {
    while (geminiSparkles.length < targetSparkles) {
      geminiSparkles.push(spawnGeminiSparkle(true));
    }
  } else if (geminiSparkles.length > targetSparkles) {
    geminiSparkles.length = targetSparkles;
  }
}

function resizeCanvas(): void {
  if (!canvasEl || !ctx) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  width = window.innerWidth;
  height = window.innerHeight;
  canvasEl.width = Math.floor(width * dpr);
  canvasEl.height = Math.floor(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  populateParticles();
}

function getCurrentTheme(): 'gemini' | 'anime' {
  return document.documentElement.getAttribute('data-theme') === 'anime' ? 'anime' : 'gemini';
}

function drawAnimeFrame(dt: number, alphaScale: number): void {
  if (!ctx || !blossomSprite || !petalSprite) return;

  for (let i = 0; i < sakuraParticles.length; i++) {
    const p = sakuraParticles[i];
    p.swayPhase += p.swaySpeed * dt;
    p.flutterPhase += p.flutterSpeed * dt;
    p.rot += p.vRot * dt;

    p.x += (p.vx + Math.sin(p.swayPhase) * p.swayAmp) * dt;
    p.y += p.vy * dt;

    if (p.y > height + 40 || p.x > width + 80) {
      sakuraParticles[i] = spawnSakura(false);
      continue;
    }
    if (p.x < -80) {
      p.x = width + 40;
    }

    const sprite = p.kind === 'blossom' ? blossomSprite : petalSprite;
    const baseSize = p.kind === 'blossom' ? BLOSSOM_SPRITE_SIZE : PETAL_SPRITE_SIZE;
    const drawSize = baseSize * p.scale;

    ctx.save();
    ctx.globalAlpha = p.opacity * alphaScale;
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);

    const tilt =
      p.kind === 'blossom'
        ? 0.86 + 0.14 * Math.cos(p.flutterPhase)
        : 0.42 + 0.58 * Math.abs(Math.cos(p.flutterPhase));
    ctx.scale(1, tilt);

    ctx.drawImage(sprite, -drawSize / 2, -drawSize / 2, drawSize, drawSize);
    ctx.restore();
  }
}

function drawGeminiFrame(dt: number, alphaScale: number): void {
  if (!ctx) return;

  // 1. Gently floating & rotating Gemini 4-point star orbiters
  for (let i = 0; i < geminiOrbiters.length; i++) {
    const o = geminiOrbiters[i];
    o.x += o.vx * dt;
    o.y += o.vy * dt;
    o.orbitAngle1 += o.vOrbit1 * dt;
    o.orbitAngle2 += o.vOrbit2 * dt;
    o.pulsePhase += o.pulseSpeed * dt;

    if (o.y < -60) {
      o.y = height + 50;
      o.x = Math.random() * width;
    }
    if (o.x < -60) o.x = width + 50;
    if (o.x > width + 60) o.x = -50;

    const pulse = 0.92 + 0.12 * Math.sin(o.pulsePhase);

    ctx.save();
    ctx.translate(o.x, o.y);

    // Outer solid orbital ring
    ctx.save();
    ctx.rotate(o.orbitAngle1);
    ctx.strokeStyle = o.color;
    ctx.globalAlpha = o.opacity * 0.95 * alphaScale;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(0, 0, o.radius * 1.9, o.radius * 0.72, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Secondary dashed counter-rotating orbital ring
    ctx.save();
    ctx.rotate(o.orbitAngle2);
    ctx.strokeStyle = o.color;
    ctx.globalAlpha = o.opacity * 0.85 * alphaScale;
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.ellipse(0, 0, o.radius * 1.65, o.radius * 0.6, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Center Gemini 4-point star
    ctx.fillStyle = o.color;
    ctx.globalAlpha = o.opacity * (0.95 + 0.25 * Math.sin(o.pulsePhase)) * alphaScale;
    drawFourPointStar(ctx, o.radius * pulse);

    ctx.restore();
  }

  // 2. Twinkling floating stardust sparkles
  for (let i = 0; i < geminiSparkles.length; i++) {
    const s = geminiSparkles[i];
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.twinklePhase += s.twinkleSpeed * dt;

    if (s.y < -20) {
      geminiSparkles[i] = spawnGeminiSparkle(false);
      continue;
    }
    if (s.x < -20) s.x = width + 16;
    if (s.x > width + 20) s.x = -16;

    const twinkle = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(s.twinklePhase));
    const r = s.size * (0.82 + 0.24 * twinkle);

    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.fillStyle = s.color;
    ctx.globalAlpha = s.baseOpacity * twinkle * alphaScale;
    drawFourPointStar(ctx, r);
    ctx.restore();
  }
}

function renderOnce(dt: number): void {
  if (!ctx) return;
  ctx.clearRect(0, 0, width, height);

  const targetBlend = activeTheme === 'anime' ? 1 : 0;
  if (dt > 0) {
    const step = dt / 0.85;
    if (animeBlend < targetBlend) {
      animeBlend = Math.min(targetBlend, animeBlend + step);
    } else if (animeBlend > targetBlend) {
      animeBlend = Math.max(targetBlend, animeBlend - step);
    }
  } else {
    animeBlend = targetBlend;
  }

  const geminiAlpha = 1 - animeBlend;
  if (geminiAlpha > 0.005) {
    drawGeminiFrame(dt, geminiAlpha);
  }
  if (animeBlend > 0.005) {
    drawAnimeFrame(dt, animeBlend);
  }
}

function drawFrame(now: number): void {
  const dt = lastTime ? Math.min(0.05, (now - lastTime) / 1000) : 0.016;
  lastTime = now;
  renderOnce(dt);
  rafId = window.requestAnimationFrame(drawFrame);
}

function stopLoop(): void {
  if (rafId !== null) {
    window.cancelAnimationFrame(rafId);
    rafId = null;
  }
  lastTime = 0;
}

function syncLoopState(): void {
  activeTheme = getCurrentTheme();
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (!canvasEl || document.hidden) {
    stopLoop();
    return;
  }

  if (prefersReducedMotion) {
    stopLoop();
    if (width === 0 || height === 0) resizeCanvas();
    renderOnce(0);
    return;
  }

  if (width === 0 || height === 0) resizeCanvas();

  if (rafId === null) {
    animeBlend = activeTheme === 'anime' ? 1 : 0;
    renderOnce(0);
    lastTime = 0;
    rafId = window.requestAnimationFrame(drawFrame);
  }
}

export function initSakuraCanvas(): void {
  const nextCanvas = document.getElementById('sakura-canvas') as HTMLCanvasElement | null;
  if (!nextCanvas) {
    stopLoop();
    return;
  }

  if (canvasEl !== nextCanvas) {
    canvasEl = nextCanvas;
    ctx = canvasEl.getContext('2d');
    if (!blossomSprite) blossomSprite = createBlossomSprite();
    if (!petalSprite) petalSprite = createPetalSprite();
    resizeCanvas();
  }

  if (!initialized) {
    initialized = true;

    let resizeTimer: number | null = null;
    window.addEventListener(
      'resize',
      () => {
        if (resizeTimer !== null) window.clearTimeout(resizeTimer);
        resizeTimer = window.setTimeout(() => {
          resizeTimer = null;
          resizeCanvas();
        }, 120);
      },
      { passive: true }
    );
    document.addEventListener('visibilitychange', syncLoopState);

    const observer = new MutationObserver(() => {
      syncLoopState();
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme']
    });
  }

  syncLoopState();
}
