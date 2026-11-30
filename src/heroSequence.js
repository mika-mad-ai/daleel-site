// Scroll-driven image sequence for the hero, Apple style.
// Same interface as hero.js, so main.js only needs: import('./heroSequence.js')
// Frames live in public/hero/1920/0000.webp ... and public/hero/1280/ for small screens.
//
// Built to stay smooth:
// - frames download many at a time, coarse to fine, so the whole scroll is covered within moments;
// - frames are decoded off the main thread, ahead of the scroll, and only decoded frames are ever drawn,
//   so painting never waits for a decode;
// - memory stays bounded: a window of decoded frames around the current one, plus sparse keyframes.

const FRAMES = 300;
const clamp01 = (v) => Math.min(1, Math.max(0, v));

export async function initHero({ canvas, track, onProgress, onReady }) {
  const small = matchMedia('(max-width: 760px)').matches;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const dir = `${import.meta.env.BASE_URL}hero/${small ? 1280 : 1920}/`;
  const src = (i) => `${dir}${String(i).padStart(4, '0')}.webp`;
  let srcW = small ? 1280 : 1920;
  let srcH = small ? 720 : 1080;

  const PARALLEL = small ? 8 : 12; // downloads at once
  const DECODES = 4; // decodes at once
  const AHEAD = small ? 9 : 14; // decoded frames kept in the direction of travel
  const BEHIND = small ? 4 : 6;
  const KEY = small ? 30 : 25; // every KEY-th frame stays decoded, so a fast flick always has something close
  const OPENING = 48; // frames after the starting position that download before anything else
  const TAU = 110; // ms; how quickly the picture catches up with the scroll

  const ctx = canvas.getContext('2d', { alpha: false });
  const blobs = new Array(FRAMES); // compressed frames, as downloaded
  const frames = new Map(); // index -> decoded frame (ImageBitmap, or an <img> where bitmaps are unavailable)
  const decoding = new Set();
  const isKey = (i) => i % KEY === 0 || i === FRAMES - 1;

  const decode = async (blob) => {
    if ('createImageBitmap' in window) return createImageBitmap(blob);
    const im = new Image();
    im.src = URL.createObjectURL(blob);
    await im.decode();
    return im;
  };

  let center = 0; // the frame the scroll is asking for
  let travel = 1; // 1 scrolling down, -1 scrolling up
  let drawn = -1;
  let dirty = true;
  let visible = true;

  // Fast scrolling: the decoder cannot produce every frame in time, so it prepares one frame in every
  // `stride` over a longer distance. The picture then advances in even steps instead of jumping to a keyframe.
  let speed = 0; // frames travelled per screen refresh, smoothed
  let stride = 1;
  const STRIDES = [1, 2, 4, 6];
  const UP = [2.2, 4, 7]; // speed above which the stride grows
  const DOWN = [1.4, 2.8, 5]; // speed below which it comes back: the gap keeps it from flip-flopping
  const strideFor = (v) => {
    let k = STRIDES.indexOf(stride);
    while (k < UP.length && v > UP[k]) k += 1;
    while (k > 0 && v < DOWN[k - 1]) k -= 1;
    return STRIDES[k];
  };
  const near = (i) => {
    const d = (i - center) * travel;
    return d <= AHEAD * stride && d >= -BEHIND * stride;
  };
  // what to decode: one frame in every `stride`; what to keep: anything already decoded that is still near
  const inWindow = (i) => near(i) && (stride === 1 || i % stride === 0);
  const wanted = (i) => i === drawn || isKey(i) || (visible && near(i));

  // decode what the scroll is about to need, nearest first; release what it has left behind
  function pump() {
    for (const [i, f] of frames) {
      if (!wanted(i)) { f.close?.(); frames.delete(i); }
    }
    if (decoding.size >= DECODES) return;
    const todo = [];
    if (visible) {
      for (let d = 0; d <= AHEAD * stride; d++) {
        const a = center + d * travel;
        const b = center - d * travel;
        if (a >= 0 && a < FRAMES && inWindow(a)) todo.push(a);
        if (d > 0 && b >= 0 && b < FRAMES && inWindow(b)) todo.push(b);
      }
    }
    for (let i = 0; i < FRAMES; i += KEY) todo.push(i);
    todo.push(FRAMES - 1);
    for (const i of todo) {
      if (decoding.size >= DECODES) break;
      if (frames.has(i) || decoding.has(i) || !blobs[i]) continue;
      decoding.add(i);
      decode(blobs[i]).then((f) => {
        decoding.delete(i);
        if (wanted(i)) { frames.set(i, f); dirty = true; } else f.close?.();
        pump();
      }, () => { decoding.delete(i); });
    }
  }

  // nearest decoded frame, so scrolling ahead of the download or the decoder never shows a gap
  const nearest = (i) => {
    if (frames.has(i)) return i;
    let best = -1;
    let dist = Infinity;
    for (const k of frames.keys()) {
      const d = Math.abs(k - i);
      if (d < dist) { dist = d; best = k; }
    }
    return best;
  };

  // The canvas has one fixed size, the size of the frames, and CSS fits it to the screen (object-fit: cover).
  // It is never resized after that: resizing wipes a canvas, and on phones the hero changes height all
  // through the scroll as the browser's address bar slides in and out, which showed as white flashes.
  function size() {
    if (canvas.width !== srcW) canvas.width = srcW;
    if (canvas.height !== srcH) canvas.height = srcH;
    canvas.style.objectFit = 'cover';
    dirty = true;
  }

  // one whole frame at a time: blending neighbours reads as blur
  function draw(i) {
    const f = frames.get(i);
    try { ctx.drawImage(f, 0, 0, canvas.width, canvas.height); } catch { frames.delete(i); dirty = true; pump(); }
  }

  // Progress is measured against the height of the pinned stage, which never changes, and not against the
  // window: on phones the window grows when the address bar slides away, which made the animation jump.
  const stage = canvas.parentElement;
  const target = () => {
    const r = track.getBoundingClientRect();
    const span = r.height - stage.offsetHeight;
    return span <= 0 ? 0 : clamp01(-r.top / span);
  };

  let p = 0;
  let lastP = -1;
  let lastT = 0;
  let debugP = null;
  new IntersectionObserver((es) => { visible = es[0].isIntersecting; pump(); }, { rootMargin: '10% 0px' }).observe(track);
  size();
  // coming back to the tab: the browser may have dropped the picture while the page was in the background
  const wake = () => { if (!document.hidden) { dirty = true; pump(); } };
  document.addEventListener('visibilitychange', wake);
  addEventListener('pageshow', wake);

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(64, now - lastT);
    lastT = now;
    if (!visible) return;
    const t = debugP ?? target();
    p = reduce || debugP !== null ? t : p + (t - p) * (1 - Math.exp(-dt / TAU));
    if (Math.abs(t - p) < 0.0002) p = t;
    if (p !== lastP) {
      lastP = p;
      onProgress?.(p);
      const i = Math.round(p * (FRAMES - 1));
      speed = speed * 0.7 + Math.abs(i - center) * 0.3;
      if (i !== center) { travel = i > center ? 1 : -1; center = i; stride = strideFor(speed); pump(); }
    } else if (speed > 0.01) {
      speed *= 0.7;
      const st = strideFor(speed);
      if (st !== stride) { stride = st; pump(); }
    }
    const best = nearest(center);
    if (best >= 0 && (best !== drawn || dirty)) { drawn = best; dirty = false; draw(best); }
  }

  const fetchFrame = async (i) => {
    try {
      const res = await fetch(src(i));
      if (!res.ok) return;
      blobs[i] = await res.blob();
      pump();
    } catch { /* a missing frame is covered by its neighbours */ }
  };

  // first frame, then the picture is ready
  await fetchFrame(0);
  if (blobs[0]) {
    const first = await decode(blobs[0]);
    srcW = first.width || first.naturalWidth || srcW;
    srcH = first.height || first.naturalHeight || srcH;
    frames.set(0, first);
    size();
  }
  p = target();
  center = Math.round(p * (FRAMES - 1));
  const best = nearest(center);
  if (best >= 0) { drawn = best; draw(best); }
  onReady?.();
  requestAnimationFrame((now) => { lastT = now; frame(now); });

  // the rest, several at a time: first the frames right after the current position, every one of them, so the
  // first stretch of scroll is complete; then the last frame and keyframes, then every 10th, 5th, and all
  const order = [];
  const seen = new Set([0]);
  const add = (i) => { if (i >= 0 && i < FRAMES && !seen.has(i)) { seen.add(i); order.push(i); } };
  for (let d = 1; d <= OPENING; d++) add(center + d);
  for (let d = 1; d <= 8; d++) add(center - d);
  add(FRAMES - 1);
  for (const step of [KEY, 10, 5, 2, 1]) for (let i = 0; i < FRAMES; i += step) add(i);
  let next = 0;
  const worker = async () => { while (next < order.length) await fetchFrame(order[next++]); };
  for (let k = 0; k < PARALLEL; k++) worker();

  return {
    setProgressForDebug: (v) => { debugP = clamp01(v); dirty = true; },
    clearDebug: () => { debugP = null; dirty = true; },
    frameShown: () => drawn, // for checks: which frame is on screen
  };
}
