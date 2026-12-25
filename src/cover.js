// Geometry and pixels for covering parts of an image. No DOM.

// Two drag corners in image coordinates -> whole-pixel box inside the image.
// Rounds outwards, so a partly touched pixel is always covered.
export function toBox(x1, y1, x2, y2, width, height) {
  const clamp = (v, max) => Math.min(Math.max(v, 0), max);
  const x = Math.floor(clamp(Math.min(x1, x2), width));
  const y = Math.floor(clamp(Math.min(y1, y2), height));
  return {
    x,
    y,
    w: Math.ceil(clamp(Math.max(x1, x2), width)) - x,
    h: Math.ceil(clamp(Math.max(y1, y2), height)) - y,
  };
}

// Small seeded generator, so a box keeps its pattern when the image is redrawn.
export function random(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/*
 * Opaque RGBA pixels for one box. It is never given the image, so neither style
 * can carry any trace of what is underneath. Do not add an image parameter here.
 */
export function coverPixels(w, h, { style = "solid", cell = 12, seed = 0 } = {}) {
  const out = new Uint8ClampedArray(w * h * 4);
  if (style === "solid") {
    for (let i = 3; i < out.length; i += 4) out[i] = 255;
    return out;
  }
  const next = random(seed);
  const cols = Math.ceil(w / cell);
  const colors = Array.from({ length: cols * Math.ceil(h / cell) }, () => {
    const base = 70 + next() * 150;
    return [base + next() * 24 - 12, base + next() * 24 - 12, base + next() * 24 - 12];
  });
  for (let y = 0, i = 0; y < h; y++) {
    const row = Math.floor(y / cell) * cols;
    for (let x = 0; x < w; x++, i += 4) {
      const c = colors[row + Math.floor(x / cell)];
      out[i] = c[0];
      out[i + 1] = c[1];
      out[i + 2] = c[2];
      out[i + 3] = 255;
    }
  }
  return out;
}

// Phones refuse canvases above about 16.7 million pixels; larger photos are scaled down to fit.
export function fitScale(width, height, maxPixels = 16_777_216) {
  return Math.min(1, Math.sqrt(maxPixels / (width * height)));
}
