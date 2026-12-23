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

// Smooth scrolling starts only after the page has loaded, so "Back to projects" lands straight away
addEventListener('load', () => setTimeout(() => document.documentElement.classList.add('settled'), 300));

// ---------- 2. Problems solved with code: messy dots turn into a chart when the code runs ----------
const ask = document.querySelector('.ask');
if (ask) {
  const QUESTIONS = [
    { question: 'Can the tests run faster?',
      code: '# Only for tests, not real logins\nreal = bcrypt.gensalt\nbcrypt.gensalt = (\n  lambda rounds=12, prefix=b"2b":\n    real(4, prefix))',
      bars: [['Before', 260], ['After', 31]], full: 290, digits: 0, unit: ' sec',
      finding: 'One small fix cut the wait by 88%.' },
    { question: 'Does pricier skincare rate higher?',
      code: "SELECT price_tier, AVG(rating)\nFROM products\nWHERE category = 'Skincare'\nGROUP BY price_tier;",
      bars: [['Budget', 4.22], ['Mid-price', 4.35], ['Pricey', 4.32]], full: 5, digits: 2, unit: '',
      finding: 'Paying twice as much didn’t help.' },
    { question: 'Which Drake album suits lifting?',
      code: "SELECT album, AVG(score) AS lifting\nFROM zone_scores\nWHERE zone = 'Lifting'\nGROUP BY album\nORDER BY lifting DESC LIMIT 3;",
      bars: [['Thank Me Later', 78], ['ICEMAN', 72.5], ['So Far Gone', 71.1]], full: 100, digits: 1, unit: '',
      finding: 'Thank Me Later comes out on top.' },
  ];
  const TYPING = 1.7, HOLD = 8.5; // seconds
  const canvas = ask.querySelector('canvas'), pen = canvas.getContext('2d');
  const picks = [...ask.querySelectorAll('.picks button:not(#pause)')];
  const pause = document.getElementById('pause');
  const code = ask.querySelector('code'), question = ask.querySelector('.question'), finding = ask.querySelector('.finding');
  const ROWS = 4;
  let current = 0, clock = 0, width = 0, height = 0, across = 0, dots = [], pointer = null;
  let playing = !calm, visible = true, frame = 0, last = 0;

  // Where every dot belongs once the data is sorted into bars
  function plan() {
    const { bars, full } = QUESTIONS[current];
    const left = Math.min(130, width * 0.33), room = width - left - 74;
    const gap = room / across, lane = height / bars.length;
    const step = Math.min(gap, lane * 0.62 / ROWS);
    const homes = [];
    bars.forEach(([, value], b) => {
      const columns = Math.round(value / full * across);
      for (let x = 0; x < columns; x++) for (let y = 0; y < ROWS; y++)
        homes.push([left + (x + 0.5) * gap, lane * (b + 0.5) + (y - (ROWS - 1) / 2) * step]);
    });
    // Mix the order so dots fly in from everywhere
    dots.forEach((dot, i) => { dot.home = homes[dot.seat] || null; dot.r = Math.min(gap, step) * 0.4; });
    return { left, room, lane };
  }

  function resize() {
    const sharp = Math.min(devicePixelRatio || 1, 2);
    width = canvas.clientWidth; height = canvas.clientHeight;
    canvas.width = width * sharp; canvas.height = height * sharp;
    pen.setTransform(sharp, 0, 0, sharp, 0, 0);
    const fit = Math.max(20, Math.min(40, Math.round(width / 13)));
    if (fit !== across) {
      across = fit;
      const count = across * ROWS * 3, seats = [...Array(count).keys()].sort(() => Math.random() - 0.5);
      dots = seats.map(seat => ({ seat, x: Math.random() * width, y: Math.random() * height, vx: 0, vy: 0, wander: Math.random() * 6.3, size: 0.6 + Math.random() * 0.9 }));
    }
    if (!playing) settle();
    draw();
  }

  // Show the finished answer at once (used for pause and for "less motion")
  function settle() {
    clock = Math.max(clock, TYPING + 2.2);
    plan();
    dots.forEach(d => { if (d.home) [d.x, d.y] = d.home; d.vx = d.vy = 0; });
    words();
  }

  function choose(n) {
    current = n; clock = 0;
    picks.forEach((b, i) => b.setAttribute('aria-pressed', i === n));
    question.textContent = QUESTIONS[n].question;
    finding.textContent = QUESTIONS[n].finding;
    if (!playing) settle(); else words();
    draw(); run();
  }

  // Type the code. The letters still to come are there but invisible, so nothing jumps around.
  let typed = -1, shown = -1;
  function words() {
    const { code: text } = QUESTIONS[current];
    const n = Math.min(text.length, Math.floor(clock / TYPING * text.length));
    if (n !== typed || shown !== current) {
      typed = n; shown = current;
      const rest = document.createElement('span');
      rest.className = 'todo'; rest.textContent = text.slice(n);
      code.replaceChildren(text.slice(0, n), rest);
    }
    finding.style.opacity = clock > TYPING + 1.3 ? 1 : 0;
  }

  function move(dt) {
    const sorted = clock > TYPING;
    for (const d of dots) {
      if (sorted && d.home) { // a spring pulls the dot to its place
        d.vx += ((d.home[0] - d.x) * 38 - d.vx * 10) * dt;
        d.vy += ((d.home[1] - d.y) * 38 - d.vy * 10) * dt;
      } else {                // messy data drifts about
        d.wander += (Math.random() - 0.5) * 6 * dt;
        d.vx += (Math.cos(d.wander) * 60 - d.vx) * 2 * dt;
        d.vy += (Math.sin(d.wander) * 60 - d.vy) * 2 * dt;
        if (d.x < 6) d.vx += 300 * dt; if (d.x > width - 6) d.vx -= 300 * dt;
        if (d.y < 6) d.vy += 300 * dt; if (d.y > height - 6) d.vy -= 300 * dt;
      }
      if (pointer) { // the mouse pushes dots away
        const dx = d.x - pointer[0], dy = d.y - pointer[1], far = Math.hypot(dx, dy) || 1;
        if (far < 60) { d.vx += dx / far * (60 - far) * 60 * dt; d.vy += dy / far * (60 - far) * 60 * dt; }
      }
      d.x += d.vx * dt; d.y += d.vy * dt;
    }
  }

  function draw() {
    if (width < 220) return; // the page is still being laid out, so there is no room to draw yet
    const { bars, full, digits, unit } = QUESTIONS[current];
    const { left, room, lane } = plan();
    const tidy = Math.max(0, Math.min(1, (clock - TYPING) / 0.9));
    pen.clearRect(0, 0, width, height);
    pen.fillStyle = '#111';
    for (const d of dots) {
      pen.globalAlpha = d.home ? 1 : 1 - tidy; // dots with no place fade out
      pen.beginPath(); pen.arc(d.x, d.y, d.r * (d.size + (1 - d.size) * tidy), 0, 7); pen.fill();
    }
    pen.globalAlpha = Math.max(0, Math.min(1, (clock - TYPING - 0.7) / 0.5));
    pen.textBaseline = 'middle';
    bars.forEach(([name, value], b) => {
      const y = lane * (b + 0.5);
      pen.font = '500 16px Instrument, Arial, sans-serif';
      pen.fillText(name, 0, y, left - 10);
      pen.font = '700 18px Instrument, Arial, sans-serif';
      pen.fillText(value.toFixed(digits) + unit, left + Math.round(value / full * across) / across * room + 10, y);
    });
    pen.globalAlpha = 1;
  }

  function loop(now) {
    frame = 0;
    if (!playing || !visible) return;
    const dt = Math.min((now - last) / 1000, 0.03); last = now;
    clock += dt;
    if (clock > HOLD) choose((current + 1) % QUESTIONS.length);
    move(dt); words(); draw();
    run(now);
  }
  function run() { if (!frame && playing && visible) { if (performance.now() - last > 100) last = performance.now(); frame = requestAnimationFrame(loop); } }

  picks.forEach((b, i) => b.addEventListener('click', () => choose(i)));
  pause.addEventListener('click', () => {
    playing = !playing; pause.textContent = playing ? 'Pause' : 'Play';
    if (!playing) settle();
    draw(); run();
  });
  canvas.addEventListener('pointermove', e => { const box = canvas.getBoundingClientRect(); pointer = [e.clientX - box.left, e.clientY - box.top]; });
  for (const end of ['pointerleave', 'pointercancel']) canvas.addEventListener(end, () => { pointer = null; });
  // Stop working when it is off the screen, to save battery
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; run(); }).observe(canvas);
  new ResizeObserver(resize).observe(canvas);
  if (calm) pause.textContent = 'Play';
  resize(); choose(0);
  document.fonts.ready.then(draw);
}

// ---------- 3. The little desktop: projects open as windows you can drag ----------
const desk = document.querySelector('.desk');
if (desk) {
  // button, window title, picture, link, and where it starts (percent from the left and top)
  const WINDOWS = [
    ['EasyTime', 'EasyTime', 'easytime.jpg', 'project-easytime.html', 4, 5],
    ['Capstone', 'Lost In Translation', 'capstone.jpg', 'project-lostintranslation.html', 55, 4],
    ['Beauty', 'Is expensive beauty worth it?', 'beauty.jpg', 'https://gamurrrrr.github.io/is-expensive-beauty-worth-it/', 10, 20],
    ['Drake', 'Drake at the gym', 'drake.jpg', 'https://gamurrrrr.github.io/drake-at-the-gym/', 50, 22],
  ];
  const dock = desk.querySelector('.dock');
  let top = 1, touched = false;
  const openers = WINDOWS.map(([label, title, picture, link, x, y], i) => {
    const win = document.createElement('article');
    win.className = 'win';
    win.innerHTML = `<header><span>${title}</span><button type="button" aria-label="Close ${title}">×</button></header>
      <a href="${link}"><img src="images/desktop/${picture}" alt="" draggable="false"><span>Open this project</span></a>`;
    const small = desk.clientWidth < 700; // on a phone the windows stack like cards
    win.style.left = (small ? (i % 2 ? 21 : 3) : x) + '%';
    win.style.top = (small ? 3 + i * 12 : y) + '%';
    const button = document.createElement('button');
    button.type = 'button'; button.textContent = label;
    const show = on => {
      win.classList.toggle('open', on);
      button.setAttribute('aria-pressed', on);
      if (on) win.style.zIndex = ++top;
    };
    show(false);
    button.addEventListener('click', () => { touched = true; show(!win.classList.contains('open')); });
    win.querySelector('button').addEventListener('click', () => { touched = true; show(false); });
    win.addEventListener('pointerdown', () => { win.style.zIndex = ++top; });

    // Drag by the black bar
    const bar = win.querySelector('header');
    let grab = null;
    bar.addEventListener('pointerdown', e => {
      if (e.target.closest('button')) return;
      bar.setPointerCapture(e.pointerId);
      grab = [e.clientX - win.offsetLeft, e.clientY - win.offsetTop];
    });
    bar.addEventListener('pointermove', e => {
      if (!grab) return;
      const half = win.offsetWidth / 2; // always keep part of the window in view
      win.style.left = Math.max(-half, Math.min(desk.clientWidth - half, e.clientX - grab[0])) + 'px';
      win.style.top = Math.max(0, Math.min(desk.clientHeight - 110, e.clientY - grab[1])) + 'px';
    });
    for (const end of ['pointerup', 'pointercancel']) bar.addEventListener(end, () => { grab = null; });
    desk.append(win); dock.append(button);
    return show;
  });
  // Open them one by one when the desktop comes into view
  new IntersectionObserver(([e], watcher) => {
    if (!e.isIntersecting) return;
    watcher.disconnect();
    openers.forEach((show, i) => setTimeout(() => { if (!touched) show(true); }, calm ? 0 : 300 + i * 500));
  }, { threshold: 0.3 }).observe(desk);
}

// ---------- 4. The skill map: lines join each skill to where I used it ----------
const map = document.querySelector('.map');
if (map) {
  const svg = map.querySelector('svg');
  const skills = [...map.querySelectorAll('[data-used]')], places = [...map.querySelectorAll('[data-place]')];
  const shape = name => svg.appendChild(document.createElementNS('http://www.w3.org/2000/svg', name));
  let lines = [], chosen = skills[0], balls = [], began = 0, tour = 0;

  function middle(el) { // measured without the little sideways nudge
    let y = el.offsetHeight / 2;
    for (let e = el; e !== map; e = e.offsetParent) y += e.offsetTop;
    return y;
  }
  function draw() {
    svg.replaceChildren(); balls = [];
    lines = skills.flatMap(skill => skill.dataset.used.split(' ').map(key => {
      const place = places.find(p => p.dataset.place === key), path = shape('path');
      const x1 = skill.offsetLeft + skill.offsetWidth + 20, x2 = place.offsetLeft - 22, half = (x1 + x2) / 2;
      const y1 = middle(skill), y2 = middle(place);
      path.setAttribute('d', `M${x1} ${y1}C${half} ${y1} ${half} ${y2} ${x2} ${y2}`);
      return { skill, place, path };
    }));
    choose(chosen);
  }
  function choose(button) {
    chosen = button;
    const lit = lines.filter(l => l.skill === button || l.place === button);
    for (const l of lines) l.path.classList.toggle('lit', lit.includes(l));
    for (const b of [...skills, ...places]) {
      const on = b === button || lit.some(l => l.skill === b || l.place === b);
      b.className = on ? 'lit' : 'dim';
      b.setAttribute('aria-pressed', b === button);
    }
    balls.forEach(b => b.dot.remove());
    lit.forEach(l => svg.append(l.path)); // dark lines go on top
    balls = calm ? [] : lit.map(l => { const dot = shape('circle'); dot.setAttribute('r', 7); return { dot, path: l.path, long: l.path.getTotalLength() }; });
    began = performance.now(); roll(began);
  }
  function roll(now) { // a ball runs along each dark line, once
    const t = Math.max(0, Math.min(1, (now - began) / 1100)), eased = t * t * (3 - 2 * t);
    for (const { dot, path, long } of balls) {
      const spot = path.getPointAtLength(long * eased);
      dot.setAttribute('cx', spot.x); dot.setAttribute('cy', spot.y);
    }
    if (t < 1 && balls.length) { cancelAnimationFrame(roll.next); roll.next = requestAnimationFrame(roll); }
  }
  const stop = () => { clearInterval(tour); tour = -1; };
  for (const b of [...skills, ...places]) for (const act of ['click', 'pointerenter', 'focus']) b.addEventListener(act, () => { stop(); if (chosen !== b) choose(b); });

  new ResizeObserver(draw).observe(map);
  document.fonts.ready.then(draw);
  // Show every skill once, then rest. It stops as soon as a visitor picks one.
  if (!calm) new IntersectionObserver(([e]) => {
    if (tour < 0) return;
    clearInterval(tour);
    if (e.isIntersecting) tour = setInterval(() => {
      const next = skills.indexOf(chosen) + 1;
      if (next < skills.length) choose(skills[next]); else { choose(skills[0]); stop(); }
    }, 2600);
  }, { threshold: 0.3 }).observe(map);
}
