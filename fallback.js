// CPU point renderer for browsers without WebGL. Work in artwork units, independent of DPR.
window.createCanvasArt = function createCanvasArt(canvas) {
  'use strict';
  const ctx = canvas.getContext('2d');
  const layer = document.createElement('canvas');
  const raster = layer.getContext('2d', {willReadFrequently: true});
  const width = innerWidth < 680 ? 450 : 672, height = width * 2 / 3;
  const pad = Math.ceil(width * .19), stride = width + pad * 2, rows = height + pad * 2;
  layer.width = stride;
  layer.height = rows;
  const frame = raster.createImageData(stride, rows), pixels = frame.data;
  let scene = 0, p = new Float32Array(0), count = 0, lastHue;
  const fields = 14;
  const {sin, cos, sqrt, max, min} = Math;

  function setScene(index, image) {
    scene = index;
    lastHue = undefined;
    raster.clearRect(0, 0, width, height);
    raster.drawImage(image, 0, 0, width, height);
    const data = raster.getImageData(0, 0, width, height).data;
    p = new Float32Array(width * height * fields);
    count = 0;
    let seed = 2501 + index;
    const random = () => ((seed = Math.imul(1664525, seed) + 1013904223 | 0) >>> 0) / 4294967296;
    for (let i = 0; i < data.length; i += 4) {
      if (max(data[i], data[i + 1], data[i + 2]) < 12) continue;
      const j = count++ * fields, phi = random() * 6.283185;
      const x = (i / 4 % width + random()) / width - .5;
      const y = ((i / 4 / width | 0) + random()) / width - 1 / 3;
      p[j] = x;
      p[j + 1] = y;
      p[j + 2] = sin(phi);
      p[j + 3] = cos(phi);
      p[j + 4] = random();
      p[j + 5] = random();
      p[j + 6] = data[i];
      p[j + 7] = data[i + 1];
      p[j + 8] = data[i + 2];
      // Along-body depth, wing hinge, bell rim, petal height or radius in the orbital plane.
      const u = .93 * (x - .017) - .367 * (y + .03);
      const v = .367 * (x - .017) + .93 * (y + .03);
      p[j + 12] = index === 0 ? max(0, .43 - x) ** 2 :
        index === 1 ? .84 * (x - .11) + .54 * (y + .083) :
        index === 2 ? max(0, .18 - x + .45 * (y + .12)) :
        index === 3 ? max(0, .19 - y) :
        sqrt(u * u + 3.6 * v * v);
      p[j + 13] = .001 * random() + .048 * random() ** 35;
    }
  }

  // Rotate RGB around the neutral axis once per palette change.
  function tint(hue) {
    const angle = hue * Math.PI / 180, c = cos(angle), s = sin(angle) / sqrt(3);
    const a = (1 - c) / 3, b = a + s, d = a - s;
    for (let j = 0; j < count * fields; j += fields) {
      const r = p[j + 6], g = p[j + 7], z = p[j + 8];
      p[j + 9] = max(0, (a + c) * r + d * g + b * z);
      p[j + 10] = max(0, b * r + (a + c) * g + d * z);
      p[j + 11] = max(0, d * r + b * g + (a + c) * z);
    }
    lastHue = hue;
  }

  // Subpixel additive rasterization keeps fine filaments stable in motion.
  function add(k, r, g, b, weight) {
    pixels[k] += r * weight;
    pixels[k + 1] += g * weight;
    pixels[k + 2] += b * weight;
    pixels[k + 3] = 255;
  }

  function draw({w,h,dpr,cx,cy,size,t,mouseX,mouseY,force,hue=0,density=1,spread=0,transition=1}) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    if (!count || size <= 0 || transition <= 0) return;
    if (lastHue !== hue) tint(hue);
    pixels.fill(0);
    const mx = (mouseX - cx) / size, my = (mouseY - cy) / size;
    const radius = min(.25, max(.095, 90 / size)) * (1 + .45 * force);
    const pulse = sin(t * 1.6), lift = .5 + .5 * sin(t * 2.75);
    const sx = sin(t * .87), sy = cos(t * .87);
    const glow = 1.06 + .94 * (1 - density);
    const burst = (1 - transition) ** 2;
    for (let j = 0; j < count * fields; j += fields) {
      if (p[j + 4] > density) continue;
      const a = p[j + 2], b = p[j + 3], z = p[j + 5], k = p[j + 12];
      let x = p[j], y = p[j + 1];
      if (scene === 0) {
        const stroke = sin(t * 1.28 + x * 6) * k;
        x += .027 * stroke + .003 * sx;
        y += .052 * stroke - .009 * sx;
      } else if (scene === 1) {
        const fold = k * .29 * lift ** 2;
        x -= fold * .84;
        y -= fold * .54 + .07 * Math.abs(k) * lift + .012 * pulse;
      } else if (scene === 2) {
        const wave = k * sin(t * 2 - k * 9 + y * 3);
        x += .033 * wave + (.28 - x) * .053 * pulse;
        y += .054 * wave - .009 * pulse;
      } else if (scene === 3) {
        const bloom = k * .15 * sin(t * .88 + x * 3);
        x += (x + .1) * bloom;
        y += .26 * bloom;
      } else {
        const angle = -.067 * t + .05 * sin(t * .5 + k * 7);
        const c = cos(angle), s = sin(angle);
        const u = .93 * (x - .017) - .367 * (y + .03);
        const v = .367 * (x - .017) + .93 * (y + .03);
        const r = u * c - v * s * 1.9, q = u * s / 1.9 + v * c;
        x = .017 + .93 * r + .367 * q;
        y = -.03 - .367 * r + .93 * q;
      }
      const drift = p[j + 13] + z * z * (.16 * spread + .54 * burst);
      x += (sx * b + sy * a) * drift;
      y += (sy * b - sx * a) * drift;
      const dx = x - mx, dy = y - my, dist = dx * dx + dy * dy;
      if (dist < radius * radius) {
        const r = sqrt(dist), repel = (.13 + force) * (1 - r / radius) ** 2 * radius;
        x += repel * (dx / (r + .003) + a * z);
        y += repel * (dy / (r + .003) + b * z);
      }
      const px = x * width + stride / 2, py = y * width + rows / 2;
      if (px < 0 || py < 0 || px >= stride - 1 || py >= rows - 1) continue;
      const ix = px | 0, iy = py | 0, fx = px - ix, fy = py - iy;
      const light = glow * (1 + .53 * sin(t * (1.1 + z * 1.3) + a * 5));
      const red = p[j + 9] * light, green = p[j + 10] * light, blue = p[j + 11] * light;
      const pos = (iy * stride + ix) * 4;
      add(pos, red, green, blue, (1 - fx) * (1 - fy));
      add(pos + 4, red, green, blue, fx * (1 - fy));
      add(pos + stride * 4, red, green, blue, (1 - fx) * fy);
      add(pos + stride * 4 + 4, red, green, blue, fx * fy);
    }
    raster.putImageData(frame, 0, 0);
    ctx.globalAlpha = min(1, transition * 2);
    const scale = size / width;
    ctx.drawImage(layer, cx - stride * scale * .5, cy - rows * scale * .5, stride * scale, rows * scale);
    ctx.globalAlpha = 1;
  }
  return {setScene, draw};
};
