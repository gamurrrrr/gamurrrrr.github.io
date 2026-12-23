// Moving parts of the home page. If this file fails to load, the page still works without it.
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches; // visitors who ask for less motion

// ---------- 1. The big project numbers count up when you scroll to them ----------
if (!calm && 'IntersectionObserver' in window) {
  const countUp = new IntersectionObserver(entries => {
    for (const { isIntersecting, target } of entries) {
      if (!isIntersecting) continue;
      countUp.unobserve(target);
      const text = target.textContent;
      const [part] = text.match(/[\d,.]+/);
      const end = parseFloat(part.replace(/,/g, ''));
      const decimals = (part.split('.')[1] || '').length;
      const start = performance.now();
      const step = now => {
        const t = Math.min((now - start) / 1100, 1);
        const value = end * (1 - (1 - t) ** 3); // quick at first, then slows down
        target.textContent = t < 1
          ? text.replace(part, value.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals }))
          : text;
        if (t < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }
  }, { threshold: 0.6 });
  document.querySelectorAll('.project .big').forEach(n => countUp.observe(n));
}

// ---------- 2. Tennis balls bouncing along a bar chart ----------
const rally = document.querySelector('.rally');
if (rally) {
  const canvas = rally.querySelector('canvas');
  const pen = canvas.getContext('2d');
  const pause = document.getElementById('pause');
  const GRAVITY = 1500;
  let width, height, bars = [], balls = [], pointer = null, playing = !calm, visible = true, last = 0, frame = 0;

  // The bars rise from left to right, with ups and downs like real data
  const shape = i => {
    const x = i / (bars.length - 1);
    return height * (0.13 + 0.33 * x + 0.055 * Math.sin(i * 1.9) + 0.04 * Math.sin(i * 0.7 + 1));
  };
  const barWidth = () => width / bars.length;
  const top = i => height - shape(i) + bars[i].push;

  function resize() {
    const sharp = Math.min(devicePixelRatio || 1, 2);
    width = canvas.clientWidth; height = canvas.clientHeight;
    canvas.width = width * sharp; canvas.height = height * sharp;
    pen.setTransform(sharp, 0, 0, sharp, 0, 0);
    const count = Math.max(9, Math.round(width / 58));
    if (count !== bars.length) {
      bars = Array.from({ length: count }, () => ({ push: 0, speed: 0, glow: 0 }));
      balls = [];
    }
    if (!balls.length) serve(calm ? 0.55 : 0.12);
    draw();
  }

  const radius = () => Math.max(13, Math.min(21, width / 60));

  // Work out the speed needed to land on a chosen bar
  function hop(ball, from) {
    const to = from + (Math.random() < 0.35 ? 2 : 1);
    ball.to = to;
    const endX = (to + 0.5) * barWidth();
    const endY = (to < bars.length ? height - shape(to) : height * 0.5) - radius();
    const peak = Math.max(radius() + 4, Math.min(ball.y, endY) - height * (0.16 + Math.random() * 0.2));
    const up = Math.sqrt(2 * GRAVITY * Math.max(ball.y - peak, 1));
    const time = up / GRAVITY + Math.sqrt(2 * Math.max(endY - peak, 1) / GRAVITY);
    ball.vy = -up; ball.vx = (endX - ball.x) / time;
  }

  function serve(place) {
    const at = Math.max(0, Math.min(bars.length - 1, Math.floor(place * bars.length)));
    const ball = { x: (at + 0.5) * barWidth(), y: height - shape(at) - radius(), turn: 0 };
    hop(ball, at);
    balls.push(ball);
    if (balls.length > 6) balls.shift();
  }

  function move(dt) {
    bars.forEach((bar, i) => {
      // Each bar is a spring. The pointer lifts the ones near it.
      const near = pointer === null ? 0 : Math.max(0, 1 - Math.abs((i + 0.5) * barWidth() - pointer) / 150);
      bar.speed += (-210 * (bar.push + near * height * 0.13) - 13 * bar.speed) * dt;
      bar.push += bar.speed * dt;
      bar.glow = Math.max(0, bar.glow - dt * 1.6);
    });
    for (const ball of balls) {
      ball.vy += GRAVITY * dt; ball.x += ball.vx * dt; ball.y += ball.vy * dt;
      ball.turn += ball.vx * dt / radius();
      if (ball.vy > 0 && ball.to < bars.length && ball.x >= ball.to * barWidth() && ball.y + radius() >= top(ball.to)) {
        ball.y = top(ball.to) - radius();
        bars[ball.to].speed += 230; bars[ball.to].glow = 1;
        hop(ball, ball.to);
      }
    }
    balls = balls.filter(b => b.x < width + 60 && b.y < height + 60);
    if (!balls.length) serve(0);
  }

  function draw() {
    pen.clearRect(0, 0, width, height);
    const w = barWidth(), gap = Math.min(8, w * 0.14);
    bars.forEach((bar, i) => {
      pen.fillStyle = '#111';
      pen.fillRect(i * w + gap / 2, top(i), w - gap, height);
      if (bar.glow > 0) { // the bar that was just hit lights up
        pen.globalAlpha = bar.glow; pen.fillStyle = '#fff';
        pen.fillRect(i * w + gap / 2, top(i), w - gap, height);
        pen.globalAlpha = 1;
      }
    });
    const r = radius();
    for (const ball of balls) {
      pen.save();
      pen.translate(ball.x, ball.y); pen.rotate(ball.turn);
      pen.beginPath(); pen.arc(0, 0, r, 0, 7); pen.clip();
      pen.fillStyle = '#dcf24a'; pen.fillRect(-r, -r, 2 * r, 2 * r);
      pen.strokeStyle = '#fff'; pen.lineWidth = r * 0.17;
      for (const side of [-1, 1]) { pen.beginPath(); pen.arc(side * r * 1.25, 0, r * 0.85, 0, 7); pen.stroke(); }
      pen.restore();
      pen.beginPath(); pen.arc(ball.x, ball.y, r, 0, 7);
      pen.strokeStyle = '#111'; pen.lineWidth = 1.5; pen.stroke();
    }
  }

  function loop(now) {
    frame = 0;
    if (!playing || !visible) return;
    const dt = Math.min((now - last) / 1000, 0.03); last = now;
    move(dt / 2); move(dt / 2); draw();
    frame = requestAnimationFrame(loop);
  }
  const run = () => { if (!frame && playing && visible) { last = performance.now(); frame = requestAnimationFrame(loop); } };
  const label = () => { pause.textContent = playing ? 'Pause' : 'Play'; };

  const place = e => e.clientX - canvas.getBoundingClientRect().left;
  canvas.addEventListener('pointermove', e => { pointer = place(e); });
  for (const end of ['pointerleave', 'pointercancel']) canvas.addEventListener(end, () => { pointer = null; });
  canvas.addEventListener('click', e => { if (playing) serve(place(e) / width); });
  pause.addEventListener('click', () => { playing = !playing; label(); run(); });
  // Stop working when the chart is off the screen, to save battery
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; run(); }).observe(canvas);
  new ResizeObserver(resize).observe(canvas);
  rally.classList.add('ready'); label(); resize(); run();
}
