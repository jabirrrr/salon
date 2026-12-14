/* Salon Desk welcome page: page-local choreography.
   The scroll-craft engine owns scrolling, pinning (sticky stages) and the simple devices (cues, kinetic, reveal, pan,
   drift, tilt, magnet). GSAP ScrollTrigger scrubs the bespoke timelines on the SAME sections without pinning anything
   itself, so the two never fight. */
(function () {
  'use strict';

  // PLACEHOLDER: set the real demo address before launch (example.com is reserved and goes nowhere).
  var DEMO_EMAIL = 'demo@example.com';

  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;

  ScrollCraft.mount(document.body);
  gsap.registerPlugin(ScrollTrigger);

  /* ------------------------------------------------------------------ 0 · loader: the mirror lights up */
  // The 12 bulbs follow real progress (the 3 first-screen photos and the font), lighting at most one per 80 ms so
  // even a cached visit shows the whole sequence. At least 1.5 s, and the exit starts by 4 s whatever happens.
  // A click, tap or key skips it. The exit only moves things the scroll timelines and the engine don't own:
  // the loader's --hole, the far photo's <img>, the h1, the description, the button and the top bar.
  (function () {
    var html = document.documentElement;
    var loader = document.getElementById('loader');
    if (!loader) return;
    if (!html.classList.contains('is-loading')) { loader.remove(); return; }   // ?noloader, or the 4.5 s cap already fired
    clearInterval(window.__loaderTimer);   // take over from the slow pre-script chase in index.html
    var bulbs = loader.querySelectorAll('.loader__b');
    var tasks = Array.prototype.map.call(document.querySelectorAll('.hero picture img'), function (img) {
      return new Promise(function (res) {
        if (img.complete) res();
        else { img.addEventListener('load', res, { once: true }); img.addEventListener('error', res, { once: true }); }
      });
    });
    tasks.push(document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve());
    var total = tasks.length, done = 0, lit = loader.querySelectorAll('.loader__b.is-lit').length, exiting = false;
    tasks.forEach(function (p) { p.then(function () { done++; }); });
    var MIN = reduce ? 600 : 1500, MAX = 4000, STEP = 80;   // ms since the page started loading

    function light(n) { while (lit < n) bulbs[lit++].classList.add('is-lit'); }
    function tick() {
      if (exiting) return;
      var now = performance.now();
      var target = now >= MAX ? bulbs.length : Math.round(bulbs.length * done / total);
      if (reduce || now >= MAX) light(bulbs.length);
      else if (lit < target) light(lit + 1);
      if (lit >= bulbs.length && done >= total && now >= MIN) return exit();
      if (lit >= bulbs.length && now >= MAX) return exit();
      setTimeout(tick, STEP);
    }
    function finish() {
      loader.remove();
      html.classList.remove('is-loading');
      document.removeEventListener('keydown', onKey);
      ScrollTrigger.refresh();
    }
    function exit() {
      if (exiting) return;
      exiting = true;
      loader.dataset.exiting = '1';   // tells the 4.5 s cap in index.html to stand down
      light(bulbs.length);
      loader.classList.add('is-ready');
      if (reduce) { gsap.to(loader, { opacity: 0, duration: 0.3, delay: 0.1, onComplete: finish }); return; }
      var hole = Math.hypot(innerWidth, innerHeight) / 2 + 40;
      // The page unlocks as soon as the circle is fully open; the first screen keeps settling for a moment after.
      // clearProps hands each element back clean (the button has its own hover/press transition on transform).
      var btn = document.querySelector('.hero__copy .btn');
      var clean = { clearProps: 'transform,opacity' };
      gsap.timeline({ delay: 0.45 })
        .fromTo(loader, { '--hole': '0px' }, { '--hole': hole + 'px', duration: 0.95, ease: 'power3.inOut' }, 0)
        .call(finish, null, 0.95)
        .from('.hero__far img',   Object.assign({ scale: 1.08, duration: 1.4, ease: 'power2.out' }, clean), 0)
        .from('#hero-title',      Object.assign({ y: 34, opacity: 0, duration: 0.8, ease: 'power3.out' }, clean), 0.35)
        .from('.hero__lede',      Object.assign({ y: 20, opacity: 0, duration: 0.7, ease: 'power3.out' }, clean), 0.5)
        .from(btn, { y: 20, opacity: 0, duration: 0.7, ease: 'power3.out', clearProps: 'transform,opacity,transition',
                     onStart: function () { btn.style.transition = 'none'; } }, 0.6)
        .from('.bar',             { opacity: 0, duration: 0.6, clearProps: 'opacity' }, 0.7);
    }
    function onKey(e) { if (/^(Escape|Enter| |Tab)$/.test(e.key)) exit(); }
    loader.addEventListener('pointerdown', exit);
    document.addEventListener('keydown', onKey);
    tick();
  })();

  /* ------------------------------------------------------------------ 1 · hero planes */
  var mm = gsap.matchMedia();
  mm.add({ phone: '(max-width: 760px)', wide: '(min-width: 761px)' }, function (ctx) {
    var phone = ctx.conditions.phone;
    var k = phone ? 0.6 : 1;   // phones travel less: shorter screen, same story
    var tl = gsap.timeline({ defaults: { ease: 'none' } });
    tl.to('.hero__far',     { scale: 1 + 0.07 * k, yPercent: -2 * k }, 0)
      .to('.hero__haze',    { x: -40 * k, opacity: 0.55 }, 0)
      .to('.hero__subject', { scale: 1 + 0.16 * k, y: -18 * k }, 0)
      .to('.hero__near',    { scale: 1 + 0.32 * k, x: 40 * k, y: 28 * k }, 0)
      .to('.hero__title',   phone ? { y: -30, opacity: 0 } : { x: '24vw', y: 36, scale: 0.9, opacity: 0.55 }, 0.05)   // desktop: drifts right, BEHIND the stylist (subject plane is above it)
      .to('.hero__copy',    { opacity: 0, y: -16, duration: 0.25 }, 0.28)
      .to('.hero__second',  { opacity: 1, y: 0, duration: 0.25 }, 0.62);
    gsap.set('.hero__second', { y: 18 });
    if (reduce) { tl.pause(0); return; }   // still composition with depth; nothing moves (pause, or the timeline autoplays to its end)
    ScrollTrigger.create({ trigger: '.hero', start: 'top top', end: 'bottom bottom', scrub: 0.5, animation: tl });
  });

  // Subtle pointer depth on desktop only (additive; touch, keyboard and reduced motion get the full composition).
  if (finePointer && !reduce) {
    var stage = document.querySelector('.hero__stage');
    var sx = gsap.quickTo('.hero__subject img', 'x', { duration: 0.8, ease: 'power3' });
    var nx = gsap.quickTo('.hero__near img', 'x', { duration: 0.8, ease: 'power3' });
    var ny = gsap.quickTo('.hero__near img', 'y', { duration: 0.8, ease: 'power3' });
    stage.addEventListener('pointermove', function (e) {
      var r = stage.getBoundingClientRect();
      var dx = (e.clientX - r.left) / r.width - 0.5, dy = (e.clientY - r.top) / r.height - 0.5;
      sx(dx * -10); nx(dx * -24); ny(dy * -14);
    });
  }

  /* ------------------------------------------------------------------ 4 · WhatsApp scene */
  // Motion: as the scene scrolls in, the heading rises word by word and the chat window slides up. While it is
  // pinned, the photo slowly zooms out as the iris opens and drifts against the chat column. The engine owns the
  // iris clip, the cues and the pin; GSAP only moves elements the engine never touches (words, img, figure, window).
  (function () {
    var head = document.querySelector('.wa__head');
    if (!head) return;
    if (!reduce) {
      var words = head.textContent.trim().split(/\s+/);
      head.setAttribute('aria-label', head.textContent.trim());
      head.innerHTML = words.map(function (w) { return '<span class="wa__word" aria-hidden="true">' + w + '</span>'; }).join(' ');
    }
    mm.add({ phone: '(max-width: 760px)', wide: '(min-width: 761px)' }, function (ctx) {
      if (reduce) return;
      var k = ctx.conditions.phone ? 0.6 : 1;
      var entry = gsap.timeline({ defaults: { ease: 'power2.out' } });
      entry.from('.wa__word',      { yPercent: 70, opacity: 0, stagger: 0.06, duration: 0.5 }, 0)
           .from('.chat-window',   { y: 70 * k, opacity: 0, duration: 0.6 }, 0.25);
      ScrollTrigger.create({ trigger: '.wa', start: 'top 85%', end: 'top top', scrub: 0.5, animation: entry });

      var pinned = gsap.timeline({ defaults: { ease: 'none' } });
      pinned.fromTo('.wa__photo img', { scale: 1.22 }, { scale: 1, duration: 0.6 }, 0)
            .fromTo('.wa__photo', { y: 36 * k }, { y: -36 * k, duration: 1 }, 0);
      ScrollTrigger.create({ trigger: '.wa', start: 'top top', end: 'bottom bottom', scrub: 0.5, animation: pinned });
    });
  })();

  // The chat window. On short screens the conversation is taller than its window: keep the newest visible message
  // in view and let older ones slide up and out, like a real chat. Before each bot reply a "typing" bubble shows.
  // Runs only while the WhatsApp scene is on screen.
  (function () {
    var win = document.querySelector('.chat-window'), list = document.querySelector('.chat');
    if (!win || !list) return;
    var msgs = Array.prototype.slice.call(list.querySelectorAll('.msg'));
    var typing = document.createElement('li');
    typing.className = 'msg msg--out msg--typing';
    typing.setAttribute('aria-hidden', 'true');
    typing.innerHTML = '<i></i><i></i><i></i>';
    list.appendChild(typing);
    var running = false, shown = -1, typingTop = -1;
    var opOf = function (el) { return parseFloat(el.style.opacity || getComputedStyle(el).opacity); };
    function frame() {
      var last = -1;
      for (var i = 0; i < msgs.length; i++) if (opOf(msgs[i]) > 0.04) last = i;
      var lastEl = last >= 0 ? msgs[last] : null;
      var next = msgs[last + 1];
      var isTyping = !reduce && lastEl && next && next.classList.contains('msg--out') && opOf(lastEl) > 0.35;
      var bottom = lastEl ? lastEl.offsetTop + lastEl.offsetHeight : 0;
      if (isTyping) {
        var top = bottom + 8;
        if (top !== typingTop) { typing.style.top = top + 'px'; typingTop = top; }
        bottom = top + typing.offsetHeight;
      }
      typing.classList.toggle('is-on', !!isTyping);
      var shift = Math.max(0, Math.round(bottom + 14 - win.clientHeight));   // 14 = list padding
      if (shift !== shown) { list.style.transform = shift ? 'translate3d(0,' + (-shift) + 'px,0)' : ''; shown = shift; }
      if (running) requestAnimationFrame(frame);
    }
    new IntersectionObserver(function (entries) {
      var on = entries[0].isIntersecting;
      if (on && !running) { running = true; requestAnimationFrame(frame); }
      else if (!on) running = false;
    }).observe(document.querySelector('.wa'));
  })();

  /* ------------------------------------------------------------------ 3 · the peak: real calendar logic */
  var DAY_START = 10 * 60, DAY_END = 19 * 60;                       // 10:00 to 19:00
  var COLS = ['Anna Nagar', 'Chrompet', 'Tambaram'];
  var STYLIST = ['Priya', 'Arjun', 'Sana'];
  var min = function (hhmm) { var p = hhmm.split(':'); return +p[0] * 60 + +p[1]; };
  var label = function (m) { var h = Math.floor(m / 60), mm2 = m % 60, ap = h >= 12 ? 'PM' : 'AM'; return ((h + 11) % 12 + 1) + ':' + String(mm2).padStart(2, '0') + ' ' + ap; };

  // Already on the calendar before the scroll starts (sample data).
  var booked = [
    { col: 1, start: min('16:00'), dur: 45, who: 'Riya', svc: 'Haircut, women' },
    { col: 0, start: min('17:00'), dur: 60, who: 'Anjali', svc: 'Hair spa' },
  ];
  // The Saturday scraps, each becoming a booking (sample data).
  var incoming = [
    { col: 0, start: min('11:00'), dur: 45,  who: 'Meera',   svc: 'Haircut, women', kind: 'paper', text: 'Meera, 11am, Anna Nagar' },
    { col: 2, start: min('10:30'), dur: 60,  who: 'Divya',   svc: 'Hair spa',        kind: 'chat',  text: 'Can I get a spa at 10:30?' },
    { col: 0, start: min('14:00'), dur: 120, who: 'Lakshmi', svc: 'Hair colour',     kind: 'call',  text: 'Missed call · colour at 2' },
    { col: 1, start: min('12:15'), dur: 30,  who: 'Arun',    svc: 'Beard trim',      kind: 'chat',  text: 'Beard trim around 12?' },
    { col: 2, start: min('15:00'), dur: 45,  who: 'Rahul',   svc: 'Haircut, men',    kind: 'paper', text: 'Rahul 3pm Tambaram' },
    { col: 1, start: min('10:00'), dur: 45,  who: 'Vikram',  svc: 'Haircut, men',    kind: 'chat',  text: 'Earliest slot please' },
  ];
  // The one that asks for a chair that is already taken.
  var conflict = { col: 1, start: min('16:00'), dur: 45, who: 'Kiran', svc: 'Haircut, men', kind: 'paper', text: 'Kiran 4pm with Arjun' };

  function overlaps(a, b) { return a.col === b.col && a.start < b.start + b.dur && b.start < a.start + a.dur; }
  function isFree(req, list) { return !list.some(function (b) { return overlaps(req, b); }); }
  function nextFree(req, list) {   // earliest start at or after the request, on the 15-minute grid, that fits
    for (var t = req.start; t + req.dur <= DAY_END; t += 15) {
      var c = { col: req.col, start: t, dur: req.dur };
      if (isFree(c, list)) return t;
    }
    return null;
  }

  var grid = document.querySelector('.cal__grid');
  var times = document.querySelector('.cal__times');
  var flyersEl = document.querySelector('.flyers');
  var peakStage = document.querySelector('.peak__stage');
  var status = document.getElementById('peak-status');

  for (var h = DAY_START; h < DAY_END; h += 60) {
    var tEl = document.createElement('span');
    tEl.className = 'cal__time';
    tEl.style.top = ((h - DAY_START) / (DAY_END - DAY_START) * 100) + '%';
    tEl.textContent = label(h).replace(':00', '');
    times.appendChild(tEl);
  }
  var lanes = COLS.map(function () { var l = document.createElement('div'); l.className = 'cal__lane'; grid.appendChild(l); return l; });

  function slotHTML(b) { return '<b>' + b.who + '</b><span class="slot__more">' + b.svc + ' · ' + label(b.start) + '</span>'; }
  function placeStatic(b, cls) {
    var s = document.createElement('div');
    s.className = 'slot' + (cls ? ' ' + cls : '');
    s.style.top = ((b.start - DAY_START) / (DAY_END - DAY_START) * 100) + '%';
    s.style.height = 'calc(' + (b.dur / (DAY_END - DAY_START) * 100) + '% - 3px)';
    s.innerHTML = slotHTML(b);
    lanes[b.col].appendChild(s);
    return s;
  }
  booked.forEach(function (b) { placeStatic(b); });

  // Decide where the conflict really lands, with the same rule the product uses: refused if taken, else it books.
  var landed = booked.concat(incoming);
  var conflictRefused = !isFree(conflict, landed);
  var conflictLands = conflictRefused ? nextFree(conflict, landed) : conflict.start;
  var ghost = placeStatic({ col: conflict.col, start: conflict.start, dur: conflict.dur, who: '', svc: '' }, 'slot--ghost');
  ghost.style.opacity = 0;

  var all = incoming.concat([conflict]);
  var flyers = all.map(function (b, i) {
    var f = document.createElement('div');
    f.className = 'flyer';
    f.innerHTML = '<div class="flyer__scrap scrap scrap--' + b.kind + '">' + b.text + '</div>' +
                  '<div class="flyer__slot slot">' + slotHTML(i === all.length - 1 ? { who: b.who, svc: b.svc, start: conflictLands } : b) + '</div>';
    flyersEl.appendChild(f);
    return f;
  });

  // Scattered start positions (as fractions of the stage), deterministic so every visit looks the same.
  var scatter = [[0.08, 0.62, -7], [0.30, 0.78, 5], [0.16, 0.86, -3], [0.56, 0.08, 6], [0.82, 0.12, -5], [0.70, 0.88, 4], [0.44, 0.70, -6]];

  function rectIn(el) { var a = el.getBoundingClientRect(), s = peakStage.getBoundingClientRect(); return { x: a.left - s.left, y: a.top - s.top, w: a.width, h: a.height }; }
  function slotRect(col, start, dur) {
    var L = rectIn(lanes[col]);
    var top = L.y + (start - DAY_START) / (DAY_END - DAY_START) * L.h;
    return { x: L.x + 4, y: top, w: L.w - 8, h: dur / (DAY_END - DAY_START) * L.h - 3 };
  }

  var peakTl, peakST;
  function buildPeak() {
    if (peakTl) { peakTl.kill(); }
    if (peakST) { peakST.kill(); }
    var S = { w: peakStage.clientWidth, h: peakStage.clientHeight };
    peakTl = gsap.timeline({ defaults: { ease: 'power2.inOut' }, paused: true });

    flyers.forEach(function (f, i) {
      var b = all[i], isC = i === all.length - 1;
      var to = slotRect(b.col, b.start, b.dur);
      var sc = scatter[i];
      gsap.set(f, { width: to.w, height: Math.max(to.h, 34), x: sc[0] * S.w, y: sc[1] * S.h, rotation: sc[2], opacity: 0, scale: 0.92 });
      gsap.set(f.querySelector('.flyer__scrap'), { opacity: 1 });
      gsap.set(f.querySelector('.flyer__slot'), { opacity: 0, height: '100%' });
      peakTl.to(f, { opacity: 1, scale: 1, duration: 0.06 }, 0.02 + i * 0.012);
      if (!isC) {
        var at = 0.14 + i * 0.075;
        peakTl.to(f, { x: to.x, y: to.y, rotation: 0, height: to.h, duration: 0.12 }, at)
              .to(f.querySelector('.flyer__scrap'), { opacity: 0, duration: 0.05 }, at + 0.07)
              .to(f.querySelector('.flyer__slot'), { opacity: 1, duration: 0.05 }, at + 0.07);
      } else {
        var aim = slotRect(b.col, b.start, b.dur), land = slotRect(b.col, conflictLands, b.dur);
        peakTl.to(f, { x: aim.x, y: aim.y - 6, rotation: 0, height: aim.h, duration: 0.08 }, 0.6)
              .to(f.querySelector('.flyer__scrap'), { opacity: 0, duration: 0.03 }, 0.65)
              .to(f.querySelector('.flyer__slot'), { opacity: 1, duration: 0.03 }, 0.65)
              .to(ghost, { opacity: 1, duration: 0.02 }, 0.68)
              .to(f, { keyframes: { x: [aim.x - 12, aim.x + 12, aim.x - 8, aim.x + 8, aim.x - 3, aim.x], easeEach: 'sine.inOut' }, duration: 0.07, ease: 'none' }, 0.69)
              .to(f, { x: land.x, y: land.y, duration: 0.09, ease: 'back.out(1.6)' }, 0.77)
              .to(ghost, { opacity: 0, duration: 0.03 }, 0.84);
      }
    });
    peakTl.to({}, { duration: 0.08 }, 0.92);   // hold the calm calendar at the end

    var lastState = '';
    function setStatus(p) {
      var state = p < 0.66 ? '' : p < 0.77 ? 'refused' : 'moved';
      if (state === lastState) return;
      lastState = state;
      var cf = flyers[flyers.length - 1];
      cf.classList.toggle('is-taken', state === 'refused');
      // The card shows the time it asked for until it has been moved, then the time it really got.
      cf.querySelector('.flyer__slot').innerHTML = slotHTML({ who: conflict.who, svc: conflict.svc, start: state === 'moved' ? conflictLands : conflict.start });
      status.classList.toggle('is-refused', state === 'refused');
      status.textContent = state === 'refused' ? ('Refused: ' + STYLIST[conflict.col] + ' is already booked at ' + label(conflict.start) + '.')
                        : state === 'moved'   ? ('Moved to the next free time: ' + label(conflictLands) + '.')
                        : '';
    }

    if (reduce) { peakTl.progress(1); setStatus(1); return; }   // final calm state, conflict already resolved
    peakST = ScrollTrigger.create({
      trigger: '.peak', start: 'top top', end: 'bottom bottom', scrub: 0.5, animation: peakTl,
      onUpdate: function (st) { setStatus(st.progress); },
    });
    setStatus(0);
  }

  /* ------------------------------------------------------------------ 7 · branch picker → Book a demo email */
  var input = document.getElementById('branches');
  var out = document.getElementById('branches-out');
  var cols = document.querySelector('.picker__cols');
  var demo = document.getElementById('demo-link');
  for (var c = 0; c < 30; c++) cols.appendChild(document.createElement('i'));
  function renderPicker() {
    var n = +input.value;
    out.textContent = n + (n === 1 ? ' branch' : ' branches');
    Array.prototype.forEach.call(cols.children, function (el, i) { el.style.opacity = i < n ? 1 : 0.12; });
    var subject = 'Salon Desk demo for ' + n + (n === 1 ? ' branch' : ' branches');
    var body = 'Hello,\n\nWe run ' + n + (n === 1 ? ' salon branch' : ' salon branches') + ' and would like a demo of Salon Desk.\n\nSalon name:\nCity:\nBest time to talk:\n';
    demo.href = 'mailto:' + DEMO_EMAIL + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
  }
  input.addEventListener('input', renderPicker);
  renderPicker();

  /* ------------------------------------------------------------------ 7b · close: the lights come on */
  // As the last scene scrolls in (one screen of scroll), the night salon brightens and settles, the heading rises
  // word by word, the picker and its branch bars grow in, then the button and the footer. Everything has landed by
  // the time the scene pins, so the close holds still. Reduced motion: no split, no movement, all visible.
  (function () {
    var head = document.querySelector('.close__head');
    if (!head || reduce) return;
    var words = head.textContent.trim().split(/\s+/);
    head.setAttribute('aria-label', head.textContent.trim());
    head.innerHTML = words.map(function (w) { return '<span class="close__word" aria-hidden="true">' + w + '</span>'; }).join(' ');
    mm.add({ phone: '(max-width: 760px)', wide: '(min-width: 761px)' }, function (ctx) {
      var k = ctx.conditions.phone ? 0.6 : 1;
      var tl = gsap.timeline({ defaults: { ease: 'power2.out' } });
      tl.fromTo('.close__photo img', { scale: 1.16 }, { scale: 1, ease: 'none', duration: 1 }, 0)
        .fromTo('.close__dim', { opacity: 0.85 }, { opacity: 0, ease: 'power1.inOut', duration: 0.7 }, 0.1)
        .from('.close__word', { yPercent: 70, opacity: 0, stagger: 0.05, duration: 0.3 }, 0.35)
        .from('.picker', { y: 30 * k, opacity: 0, duration: 0.25 }, 0.58)
        .from('.picker__cols i', { scaleY: 0, stagger: 0.008, duration: 0.2 }, 0.62)
        .from('.close__cta', { y: 30 * k, opacity: 0, duration: 0.25 }, 0.72)
        .from('.foot', { opacity: 0, duration: 0.2 }, 0.82);
      ScrollTrigger.create({ trigger: '.close', start: 'top bottom', end: 'top top', scrub: 0.6, animation: tl });
    });
    // Keyboard: the close copy is hidden until the scene has scrolled in. When focus lands inside it (Tab from
    // earlier on the page), bring the scene in so the focused control is visible, like the engine does for cues.
    var closeEl = document.querySelector('.close');
    document.addEventListener('focusin', function (e) {
      if (!closeEl.contains(e.target)) return;
      var top = closeEl.getBoundingClientRect().top + scrollY;
      if (scrollY < top - 1) window.scrollTo(0, top);
    });
  })();

  /* ------------------------------------------------------------------ 7c · close: the 3D scissors */
  // The model is built by Sculta (tools/scissors.sculta → assets/scissors.glb) and drawn live by scissors3d.js
  // (three.js, bundled). It is only fetched when the close is about a screen away. It follows the same entrance as the
  // "lights come on" timeline: turns into view, then the blades snip shut. Without WebGL the still image stays.
  (function () {
    var box = document.querySelector('.close__3d'), closeSec = document.querySelector('.close');
    if (!box || !closeSec) return;
    var api = null, progress = 0, started = false;
    ScrollTrigger.create({ trigger: closeSec, start: 'top bottom', end: 'top top',
      onUpdate: function (s) { progress = s.progress; if (api) api.setProgress(progress); } });
    if (finePointer && !reduce) closeSec.addEventListener('pointermove', function (e) {
      if (!api) return;
      var r = closeSec.getBoundingClientRect();
      api.pointer((e.clientX - r.left) / r.width - 0.5, (e.clientY - r.top) / r.height - 0.5);
    });
    var io = new IntersectionObserver(function (entries) {
      if (!entries[0].isIntersecting || started) return;
      started = true; io.disconnect();
      var gl = false;   // test for a real WebGL context first, so three.js is never even fetched where it cannot draw
      try { var t = document.createElement('canvas'); gl = !!(t.getContext('webgl2') || t.getContext('webgl')); } catch (e) { gl = false; }
      if (!gl) return;
      import('./scissors3d.js')
        .then(function (m) { return m.mountScissors(box, { reduce: reduce, phone: innerWidth <= 760 }); })
        .then(function (a) { api = a; api.setProgress(progress); window.__scissors = a; })
        .catch(function () { /* no WebGL or the model failed to load: keep the still */ });
    }, { rootMargin: '100% 0px' });
    io.observe(closeSec);
  })();

  /* ------------------------------------------------------------------ 8 · code-drawn motion graphics */
  // Both SVGs are authored in their finished state, so without JavaScript or with reduced motion they simply show.
  (function () {
    if (reduce) return;
    var roles = document.querySelector('.mg--roles');
    if (roles) {
      var lines = roles.querySelectorAll('.mg__lines line'), pulses = roles.querySelectorAll('.mg__pulses circle');
      var draw = gsap.timeline({ defaults: { ease: 'power2.out' } })
        .from(roles.querySelector('.mg__hub'), { scale: 0, opacity: 0, transformOrigin: '50% 50%', duration: 0.3 }, 0)
        .fromTo(lines, { strokeDasharray: 1, strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 0.5, stagger: 0.08 }, 0.15)
        .from(roles.querySelectorAll('.mg__node'), { scale: 0, opacity: 0, transformOrigin: '50% 50%', duration: 0.3, stagger: 0.08 }, 0.35);
      ScrollTrigger.create({ trigger: '.roles', start: 'top 80%', end: 'top 5%', scrub: 0.5, animation: draw });
      // data pulses travel from the app out to each role, on a gentle loop while the graphic is on screen
      var loop = gsap.timeline({ repeat: -1, paused: true });
      Array.prototype.forEach.call(pulses, function (dot, i) {
        var l = lines[i], x1 = +l.getAttribute('x1'), y1 = +l.getAttribute('y1'), x2 = +l.getAttribute('x2'), y2 = +l.getAttribute('y2');
        loop.fromTo(dot, { attr: { cx: x1, cy: y1 }, opacity: 0 }, { attr: { cx: x2, cy: y2 }, opacity: 1, duration: 1.1, ease: 'power1.inOut' }, i * 0.4)
            .to(dot, { opacity: 0, duration: 0.25 }, i * 0.4 + 1.05);
      });
      new IntersectionObserver(function (es) { es[0].isIntersecting ? loop.play() : loop.pause(); }).observe(roles);
    }
    var paid = document.querySelector('.mg--paid');
    if (paid) {
      var q = function (s) { return paid.querySelector(s); };
      var pay = gsap.timeline({ defaults: { ease: 'power1.inOut' } })
        .fromTo(q('.mg__pay1'), { attr: { cx: 70 }, opacity: 1 }, { attr: { cx: 226 }, duration: 0.3 }, 0)
        .to(q('.mg__pay1'), { opacity: 0, duration: 0.05 }, 0.3)
        .from(q('.mg__amount'), { opacity: 0, scale: 0.7, transformOrigin: '50% 50%', duration: 0.12 }, 0.3)
        .from(q('.mg__count'), { opacity: 0, duration: 0.1 }, 0.36)
        .fromTo(q('.mg__pay2'), { attr: { cx: 70 }, opacity: 0 }, { attr: { cx: 214 }, opacity: 1, duration: 0.25 }, 0.5)
        .to(q('.mg__ledger rect'), { attr: { stroke: '#E2725B' }, duration: 0.05, yoyo: true, repeat: 1 }, 0.74)
        .to(q('.mg__pay2'), { attr: { cx: 166 }, duration: 0.12, ease: 'power2.out' }, 0.75)
        .from(q('.mg__dup'), { opacity: 0, y: 6, duration: 0.1 }, 0.78)
        .to(q('.mg__pay2'), { opacity: 0, duration: 0.08 }, 0.86);
      ScrollTrigger.create({ trigger: paid, start: 'top 92%', end: 'top 40%', scrub: 0.5, animation: pay });   // done while it sits mid-screen
    }
  })();

  /* ------------------------------------------------------------------ 9 · more parallax */
  // Only elements the engine never moves: the Saturday photo and the scraps' own translate, the role photos inside
  // their frames, and the payment frames and bill bubble.
  mm.add({ phone: '(max-width: 760px)', wide: '(min-width: 761px)' }, function (ctx) {
    if (reduce) return;
    var k = ctx.conditions.phone ? 0.5 : 1;
    var sat = { trigger: '.saturday', start: 'top bottom', end: 'bottom bottom', scrub: 0.5 };
    gsap.fromTo('.saturday__photo', { scale: 1.12, yPercent: 3 }, { scale: 1, yPercent: -3, ease: 'none', scrollTrigger: sat });
    var depth = [40, 90, 25, 70, 55];
    gsap.utils.toArray('.saturday .scrap').forEach(function (el, i) {
      var d = depth[i % depth.length] * k;
      gsap.fromTo(el, { '--py': (d * 0.6) + 'px' }, { '--py': (-d) + 'px', ease: 'none', scrollTrigger: Object.assign({}, sat) });
    });
    gsap.utils.toArray('.role__img img').forEach(function (img) {
      gsap.fromTo(img, { xPercent: 7, scale: 1.16 }, { xPercent: -7, scale: 1.16, ease: 'none',
        scrollTrigger: { trigger: '.roles', start: 'top top', end: 'bottom bottom', scrub: 0.5 } });
    });
    var tr = { trigger: '.trust', start: 'top bottom', end: 'bottom top', scrub: 0.5 };
    gsap.fromTo('.pay--wa .pay__frame', { y: 30 * k }, { y: -30 * k, ease: 'none', scrollTrigger: tr });
    gsap.fromTo('.pay--qr .pay__frame', { y: 70 * k }, { y: -50 * k, ease: 'none', scrollTrigger: Object.assign({}, tr) });
    gsap.from('.paybubble', { scale: 0.6, opacity: 0, transformOrigin: '0% 100%', ease: 'back.out(2)',
      scrollTrigger: { trigger: '.pay--wa', start: 'top 80%', end: 'top 45%', scrub: 0.5 } });
  });

  /* ------------------------------------------------------------------ layout */
  function relayout() { buildPeak(); ScrollTrigger.refresh(); }
  window.addEventListener('load', relayout);
  var rt;
  window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(relayout, 180); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(relayout);
  buildPeak();
})();
