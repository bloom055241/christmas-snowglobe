import { TRANSLATIONS, type Locale } from '../i18n/translations';

export interface FrostWindowHandlers {
  onOpen: () => void;
  onClose: () => void;
  onBreathFog: () => void;
  onFirstDrawingComplete: () => void;
}

export interface FrostWindowController {
  open: () => void;
  close: () => void;
  isOpen: () => boolean;
  applyLocale: (locale: Locale) => void;
}

export function createFrostWindowController(
  handlers: FrostWindowHandlers,
): FrostWindowController {
  const stage = document.getElementById('frost-stage')!;
  const canvas = document.getElementById('frost-canvas') as HTMLCanvasElement;
  const ctx = canvas.getContext('2d')!;
  const hintEl = document.getElementById('frost-hint')!;
  const fogBtn = document.getElementById('frost-refog-btn')!;
  const fogLabel = document.getElementById('frost-refog-label')!;
  const clearBtn = document.getElementById('frost-clear-btn')!;
  const clearLabel = document.getElementById('frost-clear-label')!;
  const backBtn = document.getElementById('frost-back-btn')!;
  const backLabel = document.getElementById('frost-back-label')!;

  let currentLocale: Locale = 'zh';
  let isDrawing = false;
  let lastX = 0;
  let lastY = 0;
  let totalStrokeDistance = 0;
  let reportedDrawn = false;
  let breathAnimFrame: number | null = null;
  let canvasCssW = 1;
  let canvasCssH = 1;

  // Pre-rendered frost grain tile for tactile icy window condensation texture
  const noiseTile = document.createElement('canvas');
  noiseTile.width = 160;
  noiseTile.height = 160;
  const nctx = noiseTile.getContext('2d')!;
  for (let i = 0; i < 1400; i += 1) {
    const x = Math.random() * 160;
    const y = Math.random() * 160;
    const r = 0.6 + Math.random() * 2.2;
    const alpha = 0.03 + Math.random() * 0.09;
    nctx.fillStyle = Math.random() > 0.35
      ? `rgba(244, 250, 255, ${alpha})`
      : `rgba(176, 208, 232, ${alpha})`;
    nctx.beginPath();
    nctx.arc(x, y, r, 0, Math.PI * 2);
    nctx.fill();
  }
  const frostPattern = ctx.createPattern(noiseTile, 'repeat');

  const resizeCanvas = () => {
    const isVirtual = document.body.classList.contains('is-virtual-landscape');
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    // In 90deg virtual landscape, clientWidth/clientHeight return unrotated layout landscape dims (e.g. 844x390)!
    canvasCssW = Math.max(1, isVirtual ? canvas.clientWidth || window.innerHeight : rect.width || window.innerWidth);
    canvasCssH = Math.max(1, isVirtual ? canvas.clientHeight || window.innerWidth : rect.height || window.innerHeight);
    canvas.width = Math.round(canvasCssW * dpr);
    canvas.height = Math.round(canvasCssH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  const paintFrostCoat = (opacity = 1) => {
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = opacity;

    // 1. Soft misty condensation base (denser & frostier near the cold timber edges)
    const cx = canvasCssW * 0.5;
    const cy = canvasCssH * 0.5;
    const maxR = Math.hypot(cx, cy);
    const mistGrad = ctx.createRadialGradient(cx, cy, maxR * 0.14, cx, cy, maxR * 0.98);
    mistGrad.addColorStop(0, 'rgba(218, 233, 246, 0.72)');
    mistGrad.addColorStop(0.58, 'rgba(202, 222, 239, 0.82)');
    mistGrad.addColorStop(1, 'rgba(182, 208, 232, 0.94)');
    ctx.fillStyle = mistGrad;
    ctx.fillRect(0, 0, canvasCssW, canvasCssH);

    // 2. Micro ice-crystal grain across the frosted glass
    if (frostPattern) {
      ctx.fillStyle = frostPattern;
      ctx.fillRect(0, 0, canvasCssW, canvasCssH);
    }

    // 3. Delicate crystalline rime glow along the 4 window corners
    const corners: Array<[number, number]> = [
      [0, 0],
      [canvasCssW, 0],
      [0, canvasCssH],
      [canvasCssW, canvasCssH],
    ];
    for (const [kx, ky] of corners) {
      const cg = ctx.createRadialGradient(kx, ky, 8, kx, ky, Math.min(canvasCssW, canvasCssH) * 0.42);
      cg.addColorStop(0, 'rgba(244, 250, 255, 0.45)');
      cg.addColorStop(0.55, 'rgba(210, 232, 248, 0.14)');
      cg.addColorStop(1, 'rgba(210, 232, 248, 0)');
      ctx.fillStyle = cg;
      ctx.fillRect(0, 0, canvasCssW, canvasCssH);
    }

    ctx.restore();
  };

  const animateBreathRefog = () => {
    if (breathAnimFrame !== null) {
      cancelAnimationFrame(breathAnimFrame);
      breathAnimFrame = null;
    }
    handlers.onBreathFog();
    const start = performance.now();
    const duration = 680;
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      // Layer soft warm-breath mist rings from the center outward
      paintFrostCoat(0.18 + t * 0.2);
      if (t < 1) {
        breathAnimFrame = requestAnimationFrame(step);
      } else {
        ctx.clearRect(0, 0, canvasCssW, canvasCssH);
        paintFrostCoat(1);
        breathAnimFrame = null;
      }
    };
    breathAnimFrame = requestAnimationFrame(step);
  };

  const wipeAt = (x: number, y: number) => {
    const brushR = Math.min(canvasCssW, canvasCssH) < 540 ? 27 : 34;

    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    const eraseGrad = ctx.createRadialGradient(x, y, brushR * 0.18, x, y, brushR);
    eraseGrad.addColorStop(0, 'rgba(0, 0, 0, 0.98)');
    eraseGrad.addColorStop(0.62, 'rgba(0, 0, 0, 0.72)');
    eraseGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = eraseGrad;
    ctx.beginPath();
    ctx.arc(x, y, brushR, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  const wipeSegment = (x0: number, y0: number, x1: number, y1: number) => {
    const dist = Math.hypot(x1 - x0, y1 - y0);
    const step = 6;
    const steps = Math.max(1, Math.ceil(dist / step));
    for (let i = 1; i <= steps; i += 1) {
      const f = i / steps;
      wipeAt(x0 + (x1 - x0) * f, y0 + (y1 - y0) * f);
    }
    totalStrokeDistance += dist;
    if (!reportedDrawn && totalStrokeDistance >= 110) {
      reportedDrawn = true;
      handlers.onFirstDrawingComplete();
    }
  };

  const pointerLocalPos = (e: PointerEvent): [number, number] => {
    const rect = canvas.getBoundingClientRect();
    if (document.body.classList.contains('is-virtual-landscape')) {
      // Exact 90deg CW inverse mapping inside the framed frost canvas
      const lx = e.clientY - rect.top;
      const ly = rect.right - e.clientX;
      return [lx, ly];
    }
    return [e.clientX - rect.left, e.clientY - rect.top];
  };

  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    canvas.setPointerCapture(e.pointerId);
    isDrawing = true;
    const [x, y] = pointerLocalPos(e);
    lastX = x;
    lastY = y;
    wipeAt(x, y);
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!isDrawing) return;
    e.preventDefault();
    const [x, y] = pointerLocalPos(e);
    wipeSegment(lastX, lastY, x, y);
    lastX = x;
    lastY = y;
  });

  const endStroke = () => {
    isDrawing = false;
  };
  canvas.addEventListener('pointerup', endStroke);
  canvas.addEventListener('pointercancel', endStroke);

  fogBtn.addEventListener('click', () => {
    animateBreathRefog();
  });

  clearBtn.addEventListener('click', () => {
    ctx.clearRect(0, 0, canvasCssW, canvasCssH);
    if (!reportedDrawn) {
      reportedDrawn = true;
      handlers.onFirstDrawingComplete();
    }
  });

  backBtn.addEventListener('click', () => {
    close();
  });

  window.addEventListener('resize', () => {
    if (!stage.hidden) {
      resizeCanvas();
      paintFrostCoat(1);
    }
  });

  const applyLocale = (locale: Locale) => {
    currentLocale = locale;
    const f = TRANSLATIONS[locale].frost;
    hintEl.textContent = f.hint;
    fogLabel.textContent = f.refogBtn;
    clearLabel.textContent = f.clearBtn;
    backLabel.textContent = f.backBtn;
  };

  const open = () => {
    stage.hidden = false;
    document.body.classList.add('is-frost-open');
    totalStrokeDistance = 0;
    requestAnimationFrame(() => {
      resizeCanvas();
      ctx.clearRect(0, 0, canvasCssW, canvasCssH);
      paintFrostCoat(1);
      stage.classList.add('is-open');
    });
    applyLocale(currentLocale);
    handlers.onOpen();
    handlers.onBreathFog();
  };

  const close = () => {
    if (stage.hidden) return;
    if (breathAnimFrame !== null) {
      cancelAnimationFrame(breathAnimFrame);
      breathAnimFrame = null;
    }
    document.body.classList.remove('is-frost-open');
    stage.classList.remove('is-open');
    stage.hidden = true;
    handlers.onClose();
  };

  applyLocale(currentLocale);

  return {
    open,
    close,
    isOpen: () => !stage.hidden,
    applyLocale,
  };
}
