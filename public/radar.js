'use strict';
const radar = (() => {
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
    const css = getComputedStyle(canvas);
    const accent = css.getPropertyValue('--accent').trim();
    const muted = css.getPropertyValue('--muted').trim();
    c.clearRect(0, 0, canvas.width, canvas.height);
    c.save();
    c.translate(610, 610);
    for (let i = 0; i < 7500; i++) {
      const a = rnd() * 2 * pi,
        r = 65 + Math.sqrt(rnd()) * 442;
      const band = Math.sin(a * 5 + 1.2 * Math.cos(r / 65)) * Math.sin(a * 6 - r / 51);
      if (band > 0.16 || rnd() < 0.08) disk(c, r * Math.cos(a), r * Math.sin(a), 0.4 + 1.65 * rnd(), accent + '42');
    }
    for (let k = 1; k <= 12; k++) {
      c.beginPath();
      c.arc(0, 0, k * 41.6, 0, 2 * pi);
      c.strokeStyle = k % 3 ? accent + '28' : accent + '60';
      c.lineWidth = k === 12 ? 2 : 1.3;
      c.stroke();
    }
    for (let a = 0; a < 360; a++) {
      c.save();
      c.rotate((pi * a) / 180);
      if (a % 30 === 0) line(c, 0, 0, 0, -508, a % 90 === 0 ? accent + '85' : accent + '38', 1);
      line(
        c,
        0,
        -508,
        0,
        -(a % 10 === 0 ? 529 : a % 5 === 0 ? 520 : 514),
        a % 10 === 0 ? accent : accent + '70',
        a % 5 === 0 ? 2.5 : 1.5,
      );
      c.restore();
    }
    for (const a of [0, 45, 90, 135, 180, 225, 270, 315]) {
      const t = (pi * a) / 180;
      c.font = '23px Menlo,monospace';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = muted;
      c.fillText(String(a).padStart(3, '0') + '°', Math.sin(t) * 570, -Math.cos(t) * 562);
    }
    for (let i = 0; i < 24; i++) {
      const a = rnd() * 2 * pi,
        r = rnd() * 395 + 78,
        x = r * Math.cos(a),
        y = r * Math.sin(a);
      glow(c, x, y, 16, accent + '53');
      disk(c, x, y, 2 + rnd() * 2.7, accent);
    }
    c.strokeStyle = accent + '65';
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
    glow(c, 0, 0, 52, accent + '64');
    disk(c, 0, 0, 6, accent);
    c.restore();
  }

  let running;
  function paint(root) {
    const canvas = root.querySelector('[data-sonar]');
    if (!canvas) return;
    if (canvas.getContext('2d')) sonarArt(canvas);
    const scan = root.querySelector('[data-scan]');
    running ??= !matchMedia('(prefers-reduced-motion: reduce)').matches;
    scan.setAttribute('aria-pressed', String(running));
    scan.onclick = () => scan.setAttribute('aria-pressed', String(running = !running));
  }
  return { paint };
})();
