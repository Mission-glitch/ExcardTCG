// Runs inside a headless browser: turns a Scene (see kit.ts) into a finished picture.
const W = 432, H = 576, Z = 1.5, PW = W * Z, PH = H * Z;
const MATS = {
  cloth: { color: '#3b3a55', lit: 0.5, rim: 0.8, tex: 0.5, puff: 18 },
  silk: { color: '#5a3f86', lit: 0.85, rim: 0.95, tex: 0.2, puff: 16 },
  leather: { color: '#4a2f22', lit: 0.6, rim: 0.7, tex: 0.6, puff: 10 },
  steel: { color: '#8c98ad', lit: 1, rim: 1, tex: 0.25, puff: 9, hard: 1 },
  gold: { color: '#c08a2e', lit: 1, rim: 1, tex: 0.2, puff: 6, hard: 1 },
  skin: { color: '#c08d74', lit: 0.65, rim: 0.8, tex: 0.12, puff: 13 },
  bone: { color: '#cfc4a6', lit: 0.7, rim: 0.8, tex: 0.5, puff: 8 },
  wood: { color: '#5b3d26', lit: 0.5, rim: 0.7, tex: 0.7, puff: 6 },
  stone: { color: '#5f6472', lit: 0.5, rim: 0.6, tex: 0.95, puff: 12 },
  paper: { color: '#e6d8b4', lit: 0.4, rim: 0.4, tex: 0.45, puff: 5 },
  hair: { color: '#2b2230', lit: 0.8, rim: 1, tex: 0.5, puff: 10 },
  fur: { color: '#6b5648', lit: 0.5, rim: 1, tex: 0.9, puff: 14 },
  glass: { color: '#9fc4e8', lit: 1, rim: 1, tex: 0.05, puff: 8, hard: 1, alpha: 0.6 },
  shadow: { color: '#0b0a16', lit: 0.12, rim: 0.4, tex: 0.1, puff: 12 },
  flesh: { color: '#7a3a34', lit: 0.7, rim: 0.8, tex: 0.7, puff: 14 },
};
const cv = (w = PW, h = PH) => { const el = document.createElement('canvas'); el.width = w; el.height = h; return el; };
const svgImg = async (inner) => {
  const img = new Image();
  img.src = URL.createObjectURL(new Blob([`<svg xmlns="http://www.w3.org/2000/svg" width="${PW}" height="${PH}" viewBox="0 0 ${W} ${H}">${inner}</svg>`], { type: 'image/svg+xml' }));
  await img.decode();
  return img;
};
const put = (ctx, src, { op = 'source-over', a = 1, blur = 0, x = 0, y = 0 } = {}) => {
  ctx.save(); ctx.globalCompositeOperation = op; ctx.globalAlpha = a; if (blur) ctx.filter = `blur(${blur}px)`;
  ctx.drawImage(src, x, y); ctx.restore();
};
const tinted = (mask, fill) => { const o = cv(), x = o.getContext('2d'); x.drawImage(mask, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = fill; x.fillRect(0, 0, PW, PH); return o; };
/** Everything except the mask, with a wide margin so that blurring reaches in from the sides evenly. */
const inverse = (mask, fill) => { const o = cv(), x = o.getContext('2d'); x.fillStyle = fill; x.fillRect(0, 0, PW, PH); x.globalCompositeOperation = 'destination-out'; x.drawImage(mask, 0, 0); return o; };
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, t) => { const A = rgb(a), B = rgb(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
const rgba = (h, a) => `rgba(${rgb(h).join(',')},${a})`;

function noise(seed, cell, octaves, sx = 1, sy = 1) {
  // Smooth value noise, grey, centred on 128
  const o = cv(PW / 2, PH / 2), x = o.getContext('2d'), im = x.createImageData(o.width, o.height);
  const hash = (i, j, k) => { let h = Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(k + seed, 2147483647 - 58); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const s = (t) => t * t * (3 - 2 * t);
  for (let py = 0; py < o.height; py++) for (let px = 0; px < o.width; px++) {
    let v = 0, amp = 0.5, f = 1 / cell;
    for (let k = 0; k < octaves; k++) {
      const u = px * f * sx, w = py * f * sy, i = Math.floor(u), j = Math.floor(w), a = s(u - i), b = s(w - j);
      v += amp * ((hash(i, j, k) * (1 - a) + hash(i + 1, j, k) * a) * (1 - b) + (hash(i, j + 1, k) * (1 - a) + hash(i + 1, j + 1, k) * a) * b);
      amp *= 0.5; f *= 2.03;
    }
    const n = (py * o.width + px) * 4; im.data[n] = im.data[n + 1] = im.data[n + 2] = v * 255; im.data[n + 3] = 255;
  }
  x.putImageData(im, 0, 0);
  const big = cv(), bx = big.getContext('2d'); bx.imageSmoothingQuality = 'high'; bx.drawImage(o, 0, 0, PW, PH); return big;
}
const asAlpha = (grey, color, lo, hi) => {
  const o = cv(), x = o.getContext('2d'); x.drawImage(grey, 0, 0); const im = x.getImageData(0, 0, PW, PH), C = rgb(color);
  for (let i = 0; i < im.data.length; i += 4) { const v = Math.max(0, Math.min(1, (im.data[i] / 255 - lo) / (hi - lo))); im.data[i] = C[0]; im.data[i + 1] = C[1]; im.data[i + 2] = C[2]; im.data[i + 3] = v * v * (3 - 2 * v) * 255; }
  x.putImageData(im, 0, 0); return o;
};

/** Brush-like smoothing: every spot takes the calmest of the four areas around it. */
function brush(canvas, r) {
  const x = canvas.getContext('2d'), im = x.getImageData(0, 0, PW, PH), d = im.data, w = PW, h = PH, n = (w + 1) * (h + 1);
  const S = [0, 1, 2, 3].map(() => new Float64Array(n));
  for (let j = 0; j < h; j++) { const run = [0, 0, 0, 0]; for (let i = 0; i < w; i++) { const k = (j * w + i) * 4, l = d[k] * 0.3 + d[k + 1] * 0.59 + d[k + 2] * 0.11; run[0] += d[k]; run[1] += d[k + 1]; run[2] += d[k + 2]; run[3] += l * l; const t = (j + 1) * (w + 1) + i + 1; for (let q = 0; q < 4; q++) S[q][t] = S[q][t - w - 1] + run[q]; } }
  const out = new Uint8ClampedArray(d.length);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    let best = 1e12, R = 0, G = 0, B = 0;
    for (let q = 0; q < 4; q++) {
      const x0 = Math.max(0, q & 1 ? i : i - r), x1 = Math.min(w, (q & 1 ? i + r : i) + 1), y0 = Math.max(0, q & 2 ? j : j - r), y1 = Math.min(h, (q & 2 ? j + r : j) + 1), area = (x1 - x0) * (y1 - y0);
      const a = y0 * (w + 1) + x0, b = y0 * (w + 1) + x1, c = y1 * (w + 1) + x0, e = y1 * (w + 1) + x1, sum = (m) => (S[m][e] - S[m][b] - S[m][c] + S[m][a]) / area;
      const cr = sum(0), cg = sum(1), cb = sum(2), l = cr * 0.3 + cg * 0.59 + cb * 0.11, v = sum(3) - l * l;
      if (v < best) { best = v; R = cr; G = cg; B = cb; }
    }
    const k = (j * w + i) * 4; out[k] = R; out[k + 1] = G; out[k + 2] = B; out[k + 3] = 255;
  }
  x.putImageData(new ImageData(out, w, h), 0, 0);
}

window.paint = async (scene, seed) => {
  const { pal } = scene, [lx, ly] = (scene.light ?? [150, 90]).map((v) => v * Z);
  let s = seed >>> 0; const rnd = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
  const cloud = noise(seed % 9973, 130, 5, 1, 1.6), cloud2 = noise((seed + 31) % 9973, 90, 5, 0.7, 1.9), fine = noise((seed + 7) % 9973, 9, 3), weave = noise((seed + 3) % 9973, 40, 4, 3.4, 0.5);
  const out = cv(), x = out.getContext('2d');
  // ---- sky, light and clouds
  const sky = x.createLinearGradient(0, 0, 0, PH); pal.sky.forEach((col, i) => sky.addColorStop([0, 0.55, 1][i], col)); x.fillStyle = sky; x.fillRect(0, 0, PW, PH);
  const lamp = (ctx, r, col, a) => { const q = ctx.createRadialGradient(lx, ly, 0, lx, ly, r); q.addColorStop(0, rgba(col, a)); q.addColorStop(0.4, rgba(col, a * 0.35)); q.addColorStop(1, rgba(col, 0)); ctx.fillStyle = q; ctx.fillRect(0, 0, PW, PH); };
  put(x, asAlpha(cloud, pal.dark, 0.42, 0.72), { a: 0.75 });
  x.globalCompositeOperation = 'screen'; lamp(x, PW * 0.95, pal.glow, 0.8); lamp(x, PW * 0.35, pal.light, 0.55); x.globalCompositeOperation = 'source-over';
  put(x, asAlpha(cloud2, pal.glow, 0.45, 0.8), { op: 'screen', a: 0.6 });
  if (scene.far) put(x, await svgImg(scene.far), { blur: 2.6 });
  // Beams from the light
  const rays = cv(), rx = rays.getContext('2d'); rx.translate(lx, ly);
  for (let i = 0; i < 16; i++) { const a = rnd() * 6.283, wd = 0.02 + rnd() * 0.07; rx.fillStyle = rgba(pal.light, 0.05 + rnd() * 0.1); rx.beginPath(); rx.moveTo(0, 0); rx.lineTo(Math.cos(a) * 1500, Math.sin(a) * 1500); rx.lineTo(Math.cos(a + wd) * 1500, Math.sin(a + wd) * 1500); rx.fill(); }
  put(x, rays, { op: 'screen', blur: 9 });
  if (scene.near) { put(x, await svgImg(scene.near), { blur: 0.8 }); }
  put(x, asAlpha(cloud2, mix(pal.sky[1], pal.glow, 0.4), 0.4, 0.75), { op: 'screen', a: 0.28 });
  const bloom = async (svg, k = 1) => { const im = await svgImg(svg); put(x, im, { op: 'screen', blur: 26, a: 0.9 * k }); put(x, im, { op: 'screen', blur: 9, a: 0.7 * k }); put(x, im); put(x, im, { op: 'lighter', blur: 3, a: 0.35 * k }); };
  if (scene.behind) await bloom(scene.behind, 0.75);
  // ---- the figure, one lit piece at a time
  const figure = cv(), f = figure.getContext('2d');
  for (const layer of scene.layers) {
    const m = MATS[layer.m], color = layer.color ?? m.color, puff = (layer.puff ?? m.puff) * Z;
    const raw = await svgImg(`<g fill="#fff" stroke="none">${layer.svg}</g>`), mask = cv(); mask.getContext('2d').drawImage(raw, 0, 0);
    const box = mask.getContext('2d').getImageData(0, 0, PW, PH).data; let sx = 0, sy = 0, n = 0;
    for (let i = 3; i < box.length; i += 64) if (box[i] > 128) { const q = i >> 2; sx += q % PW; sy += (q / PW) | 0; n++; }
    const dx = lx - (n ? sx / n : PW / 2), dy = ly - (n ? sy / n : PH / 2), len = Math.hypot(dx, dy) || 1;
    // Light comes from the lamp, but always partly from above, so that shapes read
    let ux = dx / len, uy = dy / len - 0.45; const ul = Math.hypot(ux, uy) || 1; ux /= ul; uy /= ul;
    put(f, tinted(mask, '#02020a'), { op: 'source-atop', blur: 9, a: 0.75, x: -ux * 9, y: -uy * 9 + 3 }); // shadow on what lies behind
    const part = cv(), q = part.getContext('2d'); q.drawImage(mask, 0, 0); q.globalCompositeOperation = 'source-in';
    const base = q.createRadialGradient(lx, ly, 40, lx, ly, PH * 0.95); base.addColorStop(0, mix(color, pal.light, 0.38)); base.addColorStop(0.42, mix(color, pal.light, 0.08)); base.addColorStop(1, mix(mix(color, pal.dark, 0.72), '#04040c', 0.3)); q.fillStyle = base; q.fillRect(0, 0, PW, PH);
    const tex = layer.m === 'cloth' || layer.m === 'silk' || layer.m === 'hair' || layer.m === 'wood' ? weave : fine;
    put(q, asAlpha(tex, '#05050f', 0.45, 0.7), { op: 'source-atop', a: 0.55 * m.tex }); put(q, asAlpha(tex, mix(color, pal.light, 0.55), 0.52, 0.8), { op: 'source-atop', a: 0.5 * m.tex });
    const dark = inverse(mask, mix(pal.dark, '#03030a', 0.5)), lit = inverse(mask, mix(color, pal.light, 0.62)), rim = inverse(mask, mix(pal.glow, pal.light, 0.35));
    put(q, dark, { op: 'source-atop', blur: puff, a: 0.95, x: ux * puff * 0.95, y: uy * puff * 0.95 });
    put(q, lit, { op: 'source-atop', blur: puff * 0.7, a: 0.95 * m.lit, x: -ux * puff * 0.6, y: -uy * puff * 0.55 });
    if (m.hard) { put(q, lit, { op: 'source-atop', blur: puff * 0.22, a: 0.6, x: -ux * puff * 0.75, y: -uy * puff * 0.75 }); put(q, dark, { op: 'source-atop', blur: puff * 0.3, a: 0.5, x: ux * puff * 0.4, y: uy * puff * 0.4 }); }
    if (layer.fold) { const l = tinted(await svgImg(layer.fold), '#04040c'), hi = tinted(await svgImg(layer.fold), mix(color, pal.light, 0.6)); put(q, hi, { op: 'source-atop', blur: 3.5, a: 0.7, x: -ux * 6 + 1, y: -uy * 6 }); put(q, l, { op: 'source-atop', blur: 6, a: 0.75 }); put(q, l, { op: 'source-atop', blur: 2, a: 0.5 }); }
    if (layer.shine) { const l = tinted(await svgImg(layer.shine), mix(pal.light, color, 0.2)); put(q, l, { op: 'source-atop', blur: 5, a: 0.6 }); put(q, l, { op: 'source-atop', blur: 0.8, a: 0.85 }); }
    put(q, rim, { op: 'source-atop', blur: 5, a: 0.5 * m.rim, x: -ux * 5, y: -uy * 5 }); put(q, inverse(mask, mix(pal.glow, pal.light, 0.7)), { op: 'source-atop', blur: 1.1, a: m.rim, x: -ux * 2.8, y: -uy * 2.8 });
    put(f, part, { a: m.alpha ?? 1 });
  }
  // The whole figure stands against the light
  put(x, tinted(figure, pal.glow), { op: 'screen', blur: 16, a: 0.45 });
  const edge = inverse(figure, mix(pal.glow, pal.light, 0.5)); put(f, edge, { op: 'source-atop', blur: 7, a: 0.4 });
  put(f, asAlpha(cloud, pal.glow, 0.45, 0.8), { op: 'source-atop', a: 0.06 });
  x.drawImage(figure, 0, 0);
  // ---- mist, foreground glow, sparks
  const mist = scene.mist ?? 0.6;
  if (mist > 0) {
    const fog = cv(), fx = fog.getContext('2d'); fx.drawImage(asAlpha(cloud, mix(pal.sky[1], pal.glow, 0.35), 0.3, 0.7), 0, 0); fx.globalCompositeOperation = 'destination-in';
    const fade = fx.createLinearGradient(0, PH * 0.58, 0, PH); fade.addColorStop(0, 'rgba(0,0,0,0)'); fade.addColorStop(1, '#000'); fx.fillStyle = fade; fx.fillRect(0, 0, PW, PH); put(x, fog, { a: 0.75 * mist, blur: 3 });
  }
  if (scene.front) await bloom(scene.front, 1);
  x.globalCompositeOperation = 'screen';
  for (let i = 0; i < 46 * (scene.embers ?? 0.5); i++) {
    const near = rnd() < 0.16, r = near ? 5 + rnd() * 9 : 0.8 + rnd() * 2.2, ex = rnd() * PW, ey = rnd() * PH, q = x.createRadialGradient(ex, ey, 0, ex, ey, r * 2);
    q.addColorStop(0, rgba(pal.light, near ? 0.22 : 0.95)); q.addColorStop(near ? 0.7 : 0.35, rgba(pal.glow, near ? 0.16 : 0.6)); q.addColorStop(1, rgba(pal.glow, 0)); x.fillStyle = q; x.fillRect(ex - r * 2, ey - r * 2, r * 4, r * 4);
  }
  x.globalCompositeOperation = 'source-over';
  // ---- painted finish
  const bent = cv(), b = bent.getContext('2d'); b.filter = 'url(#hand)'; b.drawImage(out, 0, 0); b.filter = 'none';
  put(b, out, { op: 'destination-over' });
  brush(bent, 3);
  put(b, out, { a: 0.3 });
  put(b, fine, { op: 'soft-light', a: 0.2 });
  const grade = cv(); grade.getContext('2d').filter = 'contrast(1.22) saturate(1.18) brightness(1.1)'; grade.getContext('2d').drawImage(bent, 0, 0); put(b, grade);
  const vig = b.createRadialGradient(PW / 2, PH * 0.42, PW * 0.3, PW / 2, PH * 0.5, PH * 0.68); vig.addColorStop(0, 'rgba(2,2,10,0)'); vig.addColorStop(1, 'rgba(2,2,10,0.72)'); b.fillStyle = vig; b.fillRect(0, 0, PW, PH);
  return bent.toDataURL('image/webp', 0.84);
};
