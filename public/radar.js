'use strict';
const radar = (() => {
  const pad = (n) => String(n).padStart(2, '0');
  function randomize(seed) {
    let n = seed;
    return () => (n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296;
  }
  function line(c, x, y, u, v, color, w = 1) {
    c.strokeStyle = color;
    c.lineWidth = w;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(u, v);
    c.stroke();
  }
  function disk(c, x, y, r, color) {
    c.fillStyle = color;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
  }
  function gradient(g, colors) {
    for (const [s, t] of colors) g.addColorStop(s, t);
    return g;
  }
  function glow(c, x, y, r, color) {
    disk(
      c,
      x,
      y,
      r,
      gradient(c.createRadialGradient(x, y, 0, x, y, r), [
        [0, color],
        [1, color.slice(0, 7) + '00'],
      ]),
    );
  }
  function sonarArt(canvas) {
    const c = canvas.getContext('2d'),
      rnd = randomize(28),
      pi = Math.PI;
    c.save();
    c.translate(610, 610);
    for (let i = 0; i < 7500; i++) {
      const a = rnd() * 2 * pi,
        r = 65 + Math.sqrt(rnd()) * 442;
      const band = Math.sin(a * 5 + 1.2 * Math.cos(r / 65)) * Math.sin(a * 6 - r / 51);
      if (band > 0.16 || rnd() < 0.08) disk(c, r * Math.cos(a), r * Math.sin(a), 0.4 + 1.65 * rnd(), '#53ffc348');
    }
    for (let k = 1; k <= 12; k++) {
      c.beginPath();
      c.arc(0, 0, k * 41.6, 0, 2 * pi);
      c.strokeStyle = k % 3 ? '#72ffcd24' : '#70ffcf66';
      c.lineWidth = k === 12 ? 2 : 1.3;
      c.stroke();
    }
    for (let a = 0; a < 360; a++) {
      c.save();
      c.rotate((pi * a) / 180);
      if (a % 30 === 0) line(c, 0, 0, 0, -508, a % 90 === 0 ? '#94ffd995' : '#8fffd336', 1);
      line(
        c,
        0,
        -508,
        0,
        -(a % 10 === 0 ? 529 : a % 5 === 0 ? 520 : 514),
        a % 10 === 0 ? '#77ffdc' : '#79e8c367',
        a % 5 === 0 ? 2.5 : 1.5,
      );
      c.restore();
    }
    for (const a of [0, 45, 90, 135, 180, 225, 270, 315]) {
      const t = (pi * a) / 180;
      c.font = '23px Menlo,monospace';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = '#a3d8c9';
      c.fillText(String(a).padStart(3, '0') + '°', Math.sin(t) * 570, -Math.cos(t) * 562);
    }
    for (let i = 0; i < 24; i++) {
      const a = rnd() * 2 * pi,
        r = rnd() * 395 + 78,
        x = r * Math.cos(a),
        y = r * Math.sin(a);
      glow(c, x, y, 16, '#4effb983');
      disk(c, x, y, 2 + rnd() * 2.7, '#74f1bb');
    }
    c.strokeStyle = '#43fbb26b';
    c.lineWidth = 4;
    for (const [r, a, b] of [
      [484, 1, 1.45],
      [489, 3.4, 3.95],
      [376, 4.7, 5.15],
      [248, 1.8, 2.44],
      [255, 1.95, 2.4],
      [123, 2.1, 2.5],
    ]) {
      c.beginPath();
      c.arc(0, 0, r, a, b);
      c.stroke();
    }
    glow(c, 0, 0, 52, '#7affcaac');
    disk(c, 0, 0, 6, '#ddfff6');
    c.restore();
  }

  function circuit(canvas, selection, leaders) {
    const c = canvas.getContext('2d'),
      w = 2048,
      h = 750,
      rnd = randomize(52);
    c.clearRect(0, 0, w, h);
    const endY = (i) => ((0.12 + (i + 0.5) / 4) / 1.22) * h;
    for (let a = 0; a < 780; a++) {
      const x = rnd() * w,
        y = rnd() * h;
      line(c, x, y, x + rnd() * 42, y - 2, '#b7ffdd20', rnd() * 1.5);
    }
    for (let i = 0; i < leaders.length; i++) {
      const y = endY(i),
        x = carX[leaders[i].lane] * w,
        color = colors[i],
        focus = selection === i;
      glow(c, x, y, focus ? 230 : 156, color + (focus ? '79' : '46'));
      const stripe = (offset, bias, width, col, z = 0) => {
        const t = y + offset;
        c.beginPath();
        c.moveTo(-60, 421 + i * 76 + offset * 1.58 + bias);
        c.bezierCurveTo(x * 0.37, 434 + i * 108 + offset + z, x * 0.42, t + z, x, t);
        c.bezierCurveTo(x + 110, t, 1170, t, 1335, t + offset * 0.15);
        c.strokeStyle = col;
        c.lineWidth = width;
        c.stroke();
      };
      c.globalCompositeOperation = 'lighter';
      for (let k = 9; k > 0; k--) stripe(0, 0, 14 * k, color + '0a');
      for (let k = 0; k < 52; k++) {
        const d = (rnd() - 0.5) * 94;
        stripe(d, rnd() * 62 - 31, rnd() * 3.8 + 0.5, color + (Math.abs(d) < 14 ? '4a' : '1c'), rnd() * 54 - 27);
      }
      stripe(0, 0, 6, color + 'cf');
      stripe(-3, 0, 3, '#ffffffcc');
      stripe(-34, 116, 2.5, color + 'ad', 96);
      stripe(23, -50, 1.6, color + 'cc', -57);
      for (let p = 0; p < 40; p++) {
        const x2 = x + rnd() * (1260 - x),
          y2 = y + (rnd() - 0.5) * 88;
        line(c, x2, y2, x2 + 5 + rnd() * 37, y2, color + 'aa', 1 + rnd() * 2);
      }
      c.globalCompositeOperation = 'source-over';
      c.font = 'italic 900 94px Arial';
      c.fillStyle = color + '53';
      c.fillText(pad(leaders[i].rank), x - 166, y - 36);
    }
  }

  const colors = ['#45f8a1', '#56e4d3', '#c1ec74', '#56b89b'];
  const carX = [0.5, 0.401, 0.307, 0.204];
  function miniCover(canvas, type) {
    const c = canvas.getContext('2d'),
      col = type === 1 ? '#59ffc2' : '#58f2e4',
      r = randomize(type);
    const x = 280,
      y = 170;
    c.save();
    glow(c, x, y, 162, col + '36');
    for (let k = 0; k < 95; k++) {
      const a = r() * 6.28,
        t = 106 + r() * 129;
      disk(c, x + t * Math.cos(a), y + t * Math.sin(a), r() * 2, col + '8c');
    }
    c.translate(x, y);
    if (type === 1) {
      for (let j = 0; j < 4; j++) {
        c.save();
        c.rotate(-0.44 + 0.32 * j);
        c.beginPath();
        c.ellipse(0, 0, 146 + 13 * j, 75 + 3 * j, 0, 0, Math.PI * 2);
        c.strokeStyle = col + (j === 0 ? '9a' : '45');
        c.lineWidth = 2;
        c.stroke();
        c.restore();
      }
      for (let j = 0; j < 3; j++) {
        c.beginPath();
        c.arc(0, 0, 82 + 13 * j, 0, Math.PI * 2);
        c.strokeStyle = col + (j ? '38' : 'a3');
        c.lineWidth = 2;
        c.stroke();
      }
      for (const [x, y] of [
        [-121, -26],
        [126, -81],
        [66, 107],
      ]) {
        glow(c, x, y, 25, col + 'd9');
        disk(c, x, y, 5, '#a4ffdd');
      }
    } else {
      for (let j = 7; j >= 0; j--) {
        const side = 147 + j * 12;
        c.save();
        c.rotate(j * 0.044 - 0.025);
        c.translate(j * 6, -3 * j);
        c.beginPath();
        c.roundRect(-side / 2, -side / 2, side, side, 25);
        c.lineWidth = 2.5;
        c.strokeStyle = col + (j === 0 ? 'c6' : j < 3 ? '75' : '39');
        c.stroke();
        c.restore();
      }
      for (let j = 0; j < 3; j++) line(c, -60, 52 + j * 6, -27 + j * 5, 52 + j * 6, col + '67', 1.8);
    }
    c.restore();
  }
  function building(canvas, n) {
    const c = canvas.getContext('2d'),
      rnd = randomize(1205 + n);
    c.save();
    c.scale(2.5, 2.5);
    c.lineJoin = 'round';
    c.lineCap = 'round';
    const accent = ['#5cffb0', '#62e5e8', '#cbf683'][n],
      sky = ['#a1f7d4', '#a3fff9', '#e6ffc4'][n],
      shade = ['#16a669', '#0c938d', '#80a743'][n];
    const P = (x, y, z = 0) => [180 + 1.245 * (x - y), 180 + 0.565 * (x + y) - z];
    const grad = (a, b, ...cols) =>
      gradient(
        c.createLinearGradient(...a, ...b),
        cols.map((s, i) => [i / (cols.length - 1), s]),
      );
    const poly = (points, fill, col, width = 0.8) => {
      c.beginPath();
      points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
      c.closePath();
      if (fill) {
        c.fillStyle = fill;
        c.fill();
      }
      if (col) {
        c.strokeStyle = col;
        c.lineWidth = width;
        c.stroke();
      }
    };
    function ln(a, b, col, w = 1) {
      line(c, ...P(...a), ...P(...b), col, w);
    }
    function square(x, y, z, w, d, clr, ed, sz) {
      poly([P(x, y, z), P(x + w, y, z), P(x + w, y + d, z), P(x, y + d, z)], clr, ed, sz);
    }
    const white = ['#e4f4ec', '#a1c9bb', '#5d8c83'],
      stone = ['#749f91', '#42685e', '#203c37'],
      dark = ['#32594f', '#143b35', '#0c2423'],
      lit = [sky, accent, shade],
      glass = ['#326c5a', '#145a4c', '#0c4037'];
    function box(x, y, z, w, d, h, pal = white, outline = '#173c3766') {
      const a = P(x, y + d, z),
        b = P(x + w, y + d, z),
        e = P(x + w, y, z),
        f = P(x, y + d, z + h),
        g = P(x + w, y + d, z + h),
        j = P(x + w, y, z + h),
        k = P(x, y, z + h);
      poly([a, b, g, f], grad(f, b, pal[1], pal[1], pal[2]), outline, 0.55);
      poly([b, e, j, g], grad(j, b, pal[2], pal[2], pal[1]), outline, 0.55);
      poly([k, j, g, f], grad(k, g, pal[0], pal[0], pal[1]), outline, 0.65);
    }
    function bulb(x, y, z, r = 2, col = accent) {
      const [u, v] = P(x, y, z);
      glow(c, u, v, r * 6, col + 'ad');
      disk(c, u, v, r, sky);
      disk(c, u, v, r * 0.42, '#f8fff6');
    }
    function mast(x, y, z, h = 22) {
      box(x - 2, y - 2, z, 4, 4, 4, stone);
      ln([x, y, z + 4], [x, y, z + h], '#a3b8b4', 1.7);
      for (let j = 0; j < 2; j++)
        ln([x - 3 - j * 2, y, z + h - 5 - j * 4], [x + 3 + j * 2, y, z + h - 5 - j * 4], '#defcf1', 1);
      bulb(x, y, z + h, 1.65);
    }
    function tree(x, y, h = 22) {
      const [a, b] = P(x, y, 2);
      c.fillStyle = '#04130fab';
      c.beginPath();
      c.ellipse(a + 4, b + 3, h * 0.51, h * 0.17, 0.12, 0, Math.PI * 2);
      c.fill();
      ln([x, y, 1], [x, y, h * 0.5], '#937a56', 2);
      for (let i = 0; i < 3; i++) {
        const w = h * (0.31 - 0.057 * i),
          d = b - h * (0.19 + i * 0.19);
        poly(
          [
            [a - w, d],
            [a, d - h * 0.46],
            [a + w, d],
            [a, d + h * 0.12],
          ],
          grad([a - w, d], [a + w, d], '#70e9a0', '#208e5d', '#074c3a'),
        );
        poly(
          [
            [a - w, d],
            [a, d - h * 0.46],
            [a - 1, d + h * 0.1],
          ],
          '#8dec912d',
        );
      }
    }
    function facade(x, y, z, l, h, side, columns, lighting) {
      const W = (s, t) => (side ? P(x, y + s, z + t) : P(x + s, y, z + t));
      poly([W(0, 0), W(l, 0), W(l, h), W(0, h)], grad(W(0, h), W(l, 0), '#155455', '#0e3636', '#062123'));
      for (let j = 0; j < columns; j++) {
        const a = (l * j) / columns + 0.66,
          b = (l * (j + 1)) / columns - 0.66;
        const intensity = rnd();
        const col = intensity < lighting ? accent : side ? '#2a8583' : '#3da798';
        poly(
          [W(a, 0.8), W(b, 0.8), W(b, h - 0.8), W(a, h - 0.8)],
          grad(W(a, h), W(a, 0), col + '4b', col + (intensity < lighting ? 'e5' : '74'), col + '55'),
        );
        if (intensity < lighting) line(c, ...W(a + 1, h - 1.8), ...W(b - 1, h - 1.8), sky, 0.8);
        if (j % 2 === 1) line(c, ...W(a - 0.5, 0), ...W(a - 0.5, h), '#b1ede38c', 0.7);
      }
      line(c, ...W(0, h * 0.73), ...W(l, h * 0.73), '#07191690', 0.9);
    }
    function block(x, y, w, d, z, floors, f = 18, pal = white, density = 0.45) {
      const total = f * floors;
      box(x, y, z, w, d, total, dark);
      for (let j = 0; j < floors; j++) {
        const h = z + j * f;
        box(x - 0.5, y - 0.5, h, w + 1, d + 1, 3.4, pal);
        facade(x + 1, y + d, h + 4, w - 2, f - 5, false, Math.max(2, Math.round(w / 5.4)), density);
        facade(x + w, y + 1, h + 4, d - 2, f - 5, true, Math.max(2, Math.round(d / 5.6)), density * 0.7);
      }
      box(x - 1, y - 1, z + total, w + 2, d + 2, 4, pal);
      square(x + 2.5, y + 2.5, z + total + 4, w - 5, d - 5, pal === white ? '#9cb6ab' : '#223f3c', '#081b174f');
      return z + total + 4;
    }
    function fan(x, y, z, w = 12) {
      box(x, y, z, w, w, 5, stone);
      const [a, b] = P(x + w / 2, y + w / 2, z + 5.4);
      c.beginPath();
      c.ellipse(a, b, w * 0.56, w * 0.27, 0, 0, Math.PI * 2);
      c.fillStyle = '#354f49';
      c.fill();
      c.strokeStyle = '#b3cec2';
      c.lineWidth = 1.1;
      c.stroke();
      for (let i = 0; i < 8; i++)
        line(c, a, b, a + Math.sin(i * 0.785) * w * 0.43, b + Math.cos(i * 0.785) * w * 0.21, '#8cb0a4', 1);
    }
    function steps(x, y, width, count = 5) {
      for (let j = 0; j < count; j++) box(x, y + j * 2.7, 1, width, 2.7, (count - j) * 1.7, white);
      for (let i of [x - 1, x + width]) {
        ln([i, y, 18], [i, y + 13, 9], sky, 1.5);
        ln([i, y + 12, 9], [i, y + 12, 2], '#cce6d9', 1);
      }
    }
    function door(x, y, z, w) {
      box(x, y, z, w, 2, 19, dark);
      facade(x + 1, y + 2, z + 1, w - 2, 17, false, 3, 1);
      box(x - 3, y - 1, z + 19, w + 6, 10, 3, white);
      box(x - 3, y + 8, z + 18, w + 6, 1, 1.7, lit);
    }
    function labelSign(x, y, z, w, h, txt) {
      box(x, y, z, w, 1.5, h, dark);
      const [a, b] = P(x + w / 2, y + 1.6, z + h / 2);
      c.save();
      c.translate(a, b);
      c.transform(1, 0.453, 0, 1, 0, 0);
      c.fillStyle = accent;
      c.font = 'bold ' + h * 0.78 + 'px Menlo,monospace';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(txt, 0, 0.7);
      c.restore();
    }
    function dome(x, y, z, r) {
      const [a, b] = P(x, y, z);
      function arc(i, k, dr = 0) {
        const phi = (i * Math.PI) / 12,
          theta = (k * Math.PI) / 10;
        return [
          a + (r + dr) * Math.cos(phi) * Math.cos(theta),
          b + (r + dr) * (0.41 * Math.cos(phi) * Math.sin(theta) - 0.912 * Math.sin(phi)),
        ];
      }
      for (let i = -1; i <= 0; i++) {
        c.fillStyle = i ? '#163431' : accent;
        c.beginPath();
        c.ellipse(a, b - i * 4, r + 3, 0.41 * (r + 3), 0, 0, Math.PI * 2);
        c.fill();
      }
      for (let j = 0; j < 2; j++)
        for (let i = 0; i < 6; i++)
          for (let k = 0; k < 10; k++) {
            const l = j ? k : k + 10;
            const g = arc(i, l),
              h = arc(i, l + 1),
              m = arc(i + 1, l + 1),
              v = arc(i + 1, l);
            const t = (g[0] - a + r) / (2 * r);
            poly(
              [g, h, m, v],
              grad(g, m, t < 0.45 ? '#8addaa' : '#316652', t < 0.52 ? '#418565' : '#163d36'),
              sky,
              0.88,
            );
            poly([g, h, m], rnd() > 0.55 ? accent + '34' : '#05251823', sky + '94', 0.55);
          }
      glow(c, a - r * 0.37, b - r * 0.57, r * 0.62, '#e0ffb7cc');
    }
    glow(c, 180, 155, 147, accent + '3a');
    for (let i = -200; i < 220; i += 17) {
      ln([i, -220, -13], [i, 220, -13], accent + '18', 0.75);
      ln([-220, i, -13], [220, i, -13], accent + '18', 0.75);
    }
    for (let j = 0; j < 40; j++) {
      const x = rnd() * 340 + 10,
        y = rnd() * 205 + 24;
      disk(c, x, y, rnd() * 0.75 + 0.3, accent + '7c');
    }
    for (let r of [69, 77]) {
      square(-r, -r, -6, 2 * r, 2 * r, null, accent + (r === 69 ? '79' : '39'), 0.9);
    }
    box(-61, -61, -13, 122, 122, 9, dark);
    box(-62, -62, -6, 124, 124, 2, lit);
    box(-63, -63, -4, 126, 126, 5, stone);
    square(-61, -61, 1, 122, 122, '#346154', sky + '9b');
    for (let i = -56; i < 60; i += 10) {
      ln([-60, i, 1], [60, i, 1], '#9cd7bc36', 0.8);
      ln([i, -60, 1], [i, 60, 1], '#9cd7bc36', 0.8);
    }
    square(-13, 32, 1.2, 26, 29, '#98aba0');
    for (let j of [-1, 1]) {
      const l = j > 0 ? 21 : -53;
      box(l, 46, 1, 32, 10, 2, dark);
      square(l + 1, 47, 3, 30, 8, '#1f9157');
      box(48, l, 1, 9, 32, 2, dark);
    }
    for (let [x, y] of [
      [-55, 3],
      [-55, -12],
      [14, -56],
      [48, -42],
      [-53, 27],
    ])
      tree(x, y, 20 + rnd() * 13);
    if (n === 0) {
      block(-43, -36, 86, 48, 2, 3, 19, white, 0.38);
      for (const x of [-47, 20]) {
        const z = block(x, -19, 27, 47, 2, 3, 17);
        fan(x + 4, -12, z, 10);
        fan(x + 4, 1, z, 10);
        for (let j of [1, 12, 24]) box(x + j, 27, 4, 2, 2, 50, white);
        for (let j of [0, 12, 24, 36]) box(x + 26, -18 + j, 4, 2, 2, 50, white);
      }
      block(-18, -7, 36, 42, 3, 4, 20, white, 0.69);
      for (let x of [-19, -15, 12, 16]) box(x, 35, 5, 2.6, 3, 81, white);
      for (let i = 0; i < 3; i++) box(17, 1 + 12 * i, 7, 3, 2, 80, white);
      box(-19, -8, 87, 38, 44, 2, lit);
      box(-20, -9, 89, 40, 46, 3, white);
      box(-14, -2, 92, 28, 30, 21, white);
      facade(14, 0, 95, 26, 15, true, 6, 0.75);
      box(-16, -4, 113, 32, 34, 3, white);
      const [a, b] = P(0, 28.3, 102.2);
      c.save();
      c.translate(a, b);
      c.transform(1, 0.45, 0, 1, 0, 0);
      disk(c, 0, 0, 10, '#144c3d');
      disk(c, 0, 0, 8.4, '#ebfff1');
      line(c, 0, 0, 0, -6, '#132d29', 1.7);
      line(c, 0, 0, 5, 1, '#132d29', 1.7);
      c.restore();
      ln([0, 8, 116], [0, 8, 145], '#c7d9cf', 1.8);
      poly([P(0, 8, 144), P(14, 8, 144), P(10, 8, 137), P(14, 8, 132), P(0, 8, 132)], accent);
      labelSign(-11, 36, 51, 22, 13, '01');
      door(-10, 37, 10, 20);
      steps(-12, 41, 24);
    } else if (n === 1) {
      const a = block(-44, -31, 33, 58, 2, 5, 18, dark, 0.47);
      box(-46, -33, a, 37, 62, 3, lit);
      box(-46, -33, a + 3, 37, 62, 4, white);
      fan(-38, -16, a + 7);
      mast(-25, -21, a + 7, 23);
      for (let x of [-44, -14]) box(x, 26, 3, 3, 3, 94, white);
      for (let i = 0; i < 3; i++) box(-44, 27, 12 + i * 27, 33, 2, 2, lit);
      labelSign(-43, 29, 50, 31, 22, '</>');
      block(-10, -11, 30, 20, 47, 1, 17, white, 1);
      box(-10, -10, 46, 30, 17, 2, lit);
      const b = block(12, -37, 32, 61, 2, 4, 17, white, 0.5);
      box(11, -38, b, 34, 63, 2, lit);
      for (let k = 0; k < 3; k++) {
        const y = -29 + 15 * k;
        box(15, y, b + 2, 23, 12, 2, dark);
        square(16, y + 1, b + 4, 21, 10, '#27686e', sky);
        for (let s = 19; s < 37; s += 4) ln([s, y + 1, b + 4.5], [s, y + 11, b + 4.5], sky, 0.7);
      }
      for (let i of [0, 19, 38]) {
        ln([45, -35 + i, 6], [45, -16 + i, 69], sky, 2.2);
        ln([45, -16 + i, 6], [45, -35 + i, 69], sky, 2.2);
      }
      block(-30, 13, 61, 24, 2, 1, 23, white, 1);
      box(-31, 12, 29, 63, 26, 2, lit);
      labelSign(12, 37, 11, 16, 12, '02');
      door(-10, 37, 9, 20);
      steps(-12, 41, 24);
    } else {
      const a = block(-43, -34, 84, 52, 2, 2, 19, white, 0.49);
      for (let i of [0, 1]) {
        const x = 26 - i * 15;
        box(x, -28, a, 9, 9, 31, stone);
        box(x - 1, -29, a + 26, 11, 11, 2, lit);
        box(x - 1, -29, a + 31, 11, 11, 3, white);
      }
      block(-40, -22, 56, 45, a, 1, 13, stone, 0.75);
      dome(-12, 0, 67, 43);
      const b = block(23, -7, 23, 37, 2, 3, 17, dark, 0.65);
      for (let y = 0; y < 30; y += 6) box(45, y, 3, 2, 2, b - 3, white);
      fan(28, 1, b);
      fan(28, 15, b);
      box(23, 30, 5, 23, 2, 48, stone);
      for (let i = 0; i < 7; i++) box(25, 32, 10 + 5.5 * i, 19, 1.5, 2.5, lit);
      block(-39, 17, 61, 21, 2, 1, 25, white, 0.9);
      box(-40, 16, 31, 63, 23, 2, lit);
      labelSign(-34, 38, 11, 18, 13, '03');
      door(-10, 38, 9, 20);
      steps(-12, 42, 24);
    }
    for (let [x, y, h] of [
      [51, -27, 23],
      [54, -9, 17],
      [53, 26, 24],
      [51, 39, 15],
      [-49, 45, 24],
      [-35, 50, 16],
      [38, 50, 18],
      [28, 51, 12],
    ])
      tree(x, y, h);
    for (let x of [-18, 18]) {
      box(x - 1, 53, 2, 2, 2, 9, stone);
      bulb(x, 54, 12, 1.8);
    }
    for (let x of [20, 27, 34, 41, 48]) box(x, 62, -2, 3, 1, 2, lit);
    for (let x of [-57, -42, -27, -12, 3, 18, 33, 48]) box(62, x, -3, 1, 7, 1.7, lit);
    bulb(0, 63, -4, 1.6);
    bulb(63, 1, -4, 1.6);
    c.restore();
  }
  function trail(c) {
    const w = c.canvas.width,
      h = c.canvas.height,
      r = randomize(987);
    const color = colors[0];
    c.clearRect(0, 0, w, h);
    c.save();
    c.scale(w, h);
    c.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 140; k++) {
      const off = r() - 0.5,
        alpha = 0.068;
      c.globalAlpha = (1 - Math.abs(off) * 1.55) * alpha;
      c.strokeStyle = color;
      c.lineWidth = 0.001 + r() * 0.004;
      c.beginPath();
      c.moveTo(-0.02, 1.06 + off * 0.18);
      c.bezierCurveTo(0.36, 0.83 + off * 0.24, 0.45, 1 + off * 0.28, 0.586, 0.74 + off * 0.17);
      c.bezierCurveTo(0.685, 0.56 + off * 0.1, 0.75, 0.45 + off * 0.13, 0.81, 0.46 + off * 0.05);
      c.quadraticCurveTo(0.96, 0.48 + off * 0.13, 1.02, 0.16 + off * 0.27);
      c.stroke();
    }
    c.restore();
    c.save();
    c.globalCompositeOperation = 'source-in';
    c.fillStyle = gradient(c.createLinearGradient(0, 0, w, 0), [
      [0, '#0fab71'],
      [0.5, '#23ed83'],
      [0.78, '#91ffdf'],
      [1, '#2affae'],
    ]);
    c.fillRect(0, 0, w, h);
    c.restore();

    const mask = gradient(c.createLinearGradient(0, 0, w, 0), [
      [0, '#0000'],
      [0.34, '#0001'],
      [0.52, '#000a'],
      [0.68, '#0003'],
      [0.79, '#0000'],
      [1, '#000b'],
    ]);
    c.save();
    c.globalCompositeOperation = 'destination-in';
    c.fillStyle = mask;
    c.fillRect(0, 0, w, h);
    c.restore();
    for (let i = 0; i < 145; i++) {
      const x = w * (0.32 + r() * 0.68),
        y = h * r();
      disk(c, x, y, 0.5 + r() * 1.5, '#68efa861');
    }
  }

  // All labels and links remain accessible when the decorative canvases are unavailable.
  function paint(root) {
    const draw = (selector, render) =>
      root.querySelectorAll(selector).forEach((canvas) => {
        if (canvas.getContext('2d')) render(canvas);
      });
    draw('[data-sonar]', sonarArt);
    draw('.rd-wake', (canvas) => trail(canvas.getContext('2d')));
    draw('[data-cover]', (canvas) => miniCover(canvas, Number(canvas.dataset.cover)));
    draw('[data-lab]', (canvas) => building(canvas, Number(canvas.dataset.lab)));
    const scan = root.querySelector('[data-scan]');
    if (scan) {
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) scan.setAttribute('aria-pressed', 'false');
      scan.onclick = () => scan.setAttribute('aria-pressed', String(scan.getAttribute('aria-pressed') !== 'true'));
    }
    const track = root.querySelector('.race-track');
    if (!track) return;
    const canvas = track.querySelector('canvas');
    const buttons = [...track.querySelectorAll('.race-lanes button')];
    const leaders = buttons.map((b, i) => ({
      rank: Number(b.dataset.rank),
      lane: buttons.findIndex((item) => item.dataset.rank === b.dataset.rank),
    }));
    const cars = [...track.querySelectorAll('.race-car')];
    function select(index) {
      buttons.forEach((button, i) => {
        for (const target of [button, cars[i]]) {
          target.style.setProperty('--lane', colors[i]);
          target.setAttribute('aria-pressed', String(i === index));
        }
        cars[i].style.left = (carX[leaders[i].lane] * 100) / 0.59 + '%';
      });
      if (canvas.getContext('2d')) circuit(canvas, index, leaders);
    }
    function replay() {
      if (matchMedia('(prefers-reduced-motion: reduce)').matches || !canvas.animate) return;
      const easing = 'cubic-bezier(.2,.78,.2,1)';
      cars.forEach((car, i) =>
        car.animate(
          [
            { opacity: 0, left: '-9%' },
            { opacity: 1, left: car.style.left },
          ],
          { duration: 760 + i * 100, easing },
        ),
      );
      canvas.animate([{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0)' }], { duration: 950, easing });
    }
    buttons.forEach((button, i) => {
      button.onclick = cars[i].onclick = () => {
        select(i);
        root.querySelectorAll('.race-summary').forEach((summary, n) => {
          summary.hidden = n !== i || !summary.hidden;
        });
      };
    });
    select(0);
    root.querySelector('[data-replay]').onclick = replay;
    if (!root.querySelector('.mb-result')) replay();
  }
  return { paint };
})();
