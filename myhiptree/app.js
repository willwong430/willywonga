// myhiptree: draws the tree (roots = interests, branches = hobbies, blossoms = passions)
// and picks one growth path per calendar day from interests.json.
(function () {
  'use strict';

  var NS = 'http://www.w3.org/2000/svg';
  var GX = 600, GY = 644;            // trunk base, in viewBox units (1200 x 900)

  // ---------- helpers ----------
  function el(name, attrs, parent) {
    var n = document.createElementNS(NS, name);
    for (var k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }
  function f(n) { return Math.round(n * 10) / 10; }
  function mulberry32(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
      var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  var rand = mulberry32(20260607);   // fixed seed: the same tree grows every visit
  function between(a, b) { return a + rand() * (b - a); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  // ---------- today (same scheme as qualityofthought: flips at local midnight) ----------
  var now = new Date();
  document.getElementById('date').textContent =
    now.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
  var dayNumber = Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000);

  // ---------- the tree ----------
  var svg = document.getElementById('tree');
  var rootsG = document.getElementById('roots');
  var branchesG = document.getElementById('branches');
  var bloomsG = document.getElementById('blooms');
  var marksG = document.getElementById('marks');

  var rootTips = [], branchEnds = [], blossoms = [];

  function seg(parent, cls, x0, y0, cx, cy, x1, y1, w, delay, dur) {
    var p = el('path', {
      'class': cls + ' draw', pathLength: 1, 'stroke-width': f(w),
      d: 'M' + f(x0) + ' ' + f(y0) + 'Q' + f(cx) + ' ' + f(cy) + ' ' + f(x1) + ' ' + f(y1)
    }, parent);
    p.style.setProperty('--d', f(delay) + 's');
    p.style.setProperty('--t', f(dur) + 's');
    return p;
  }

  // Roots: grow downward, glow gold, end in little seeds (interests).
  function growRoot(x, y, ang, len, w, depth, delay) {
    var nx = x + Math.cos(ang) * len, ny = y + Math.sin(ang) * len;
    if (ny > 880) {                              // keep roots on screen
      var k = (880 - y) / (ny - y);
      if (k < 0.2) { rootTips.push({ x: x, y: y }); return; }
      nx = x + (nx - x) * k; ny = 880;
    }
    var bend = (rand() - 0.5) * len * 0.55;
    var cx = (x + nx) / 2 - Math.sin(ang) * bend, cy = (y + ny) / 2 + Math.cos(ang) * bend;
    seg(rootsG, 'root', x, y, cx, cy, nx, ny, w, delay, 0.9 + len / 220);
    if (depth >= 3 || len < 34) { rootTips.push({ x: nx, y: ny }); return; }
    var kids = depth === 0 ? 2 : (rand() < 0.65 ? 2 : 1);
    for (var i = 0; i < kids; i++) {
      var side = kids === 1 ? (rand() < 0.5 ? -1 : 1) : (i === 0 ? -1 : 1);
      var a = clamp(ang + side * between(0.3, 0.75), 0.1, Math.PI - 0.1);
      growRoot(nx, ny, a, len * between(0.62, 0.78), w * 0.66, depth + 1, delay + 0.38);
    }
  }

  // Branches: grow upward, bark brown; depth 1-3 ends are the "hobbies".
  var MAXD = 7;
  function growBranch(x, y, ang, len, w, depth, delay) {
    var nx = x + Math.cos(ang) * len, ny = y + Math.sin(ang) * len;
    var bend = (rand() - 0.5) * len * 0.4;
    var cx = (x + nx) / 2 - Math.sin(ang) * bend, cy = (y + ny) / 2 + Math.cos(ang) * bend;
    var dur = 0.55 + len / 260;
    seg(branchesG, 'branch', x, y, cx, cy, nx, ny, w, delay, dur);
    if (depth <= 3 && w > 5) seg(branchesG, 'bark-hi', x - w * 0.16, y, cx - w * 0.16, cy, nx - w * 0.16, ny, w * 0.28, delay + 0.05, dur);

    if (depth >= 1 && depth <= 3) branchEnds.push({ x: nx, y: ny });
    var bloomAt = delay + dur;

    if (depth >= MAXD) {
      var n = 2 + (rand() < 0.5 ? 1 : 0);
      for (var i = 0; i < n; i++) addBlossom(nx + between(-14, 14), ny + between(-14, 14), between(0.7, 1.15), bloomAt);
      return;
    }
    if (depth >= 4 && rand() < 0.5) {
      var t = between(0.45, 0.85);
      addBlossom(x + (nx - x) * t + between(-9, 9), y + (ny - y) * t + between(-9, 9), between(0.6, 1), bloomAt);
    }

    var kids = depth === 0 ? 3 : (depth < 4 && rand() < 0.3 ? 3 : 2);
    for (var j = 0; j < kids; j++) {
      var spread = depth < 3 ? between(0.42, 0.85) : between(0.28, 0.62);
      var off = kids === 3 ? (j - 1) * spread : (j === 0 ? -spread : spread);
      var a = clamp(ang + off + between(-0.1, 0.1), -Math.PI + 0.28, -0.28);
      growBranch(nx, ny, a, len * between(0.74, 0.84), Math.max(w * 0.68, 1.4), depth + 1, delay + dur * 0.8);
    }
  }

  function addBlossom(x, y, s, delay) {
    blossoms.push({ x: x, y: y });
    var g = el('g', { transform: 'translate(' + f(x) + ' ' + f(y) + ') rotate(' + f(rand() * 72) + ') scale(' + f(s) + ')' }, bloomsG);
    var inner = el('g', { 'class': 'bloom' }, g);
    inner.style.setProperty('--d', f(delay + 0.35 + rand() * 1.1) + 's');
    inner.style.setProperty('--p', 'var(--p' + (1 + Math.floor(rand() * 4)) + ')');
    el('use', { href: '#flower' }, inner);
  }

  function buildTree() {
    // roots first (interests), then trunk + branches (hobbies), then blossoms (passions)
    var angles = [0.16, 0.5, 0.88, 1.3, 1.84, 2.26, 2.66, 2.98];
    for (var i = 0; i < angles.length; i++) {
      growRoot(GX + (i - 3.5) * 5, GY + 3, angles[i], between(150, 215), 9 - Math.abs(i - 3.5) * 0.7, 0, 0.15 + i * 0.07);
    }
    growBranch(GX, GY + 6, -Math.PI / 2 + 0.03, 150, 34, 0, 1.35);
    // seeds at the root tips
    rootTips.forEach(function (t, i) {
      var c = el('circle', { 'class': 'seed', cx: f(t.x), cy: f(t.y), r: 3.6 }, rootsG);
      c.style.setProperty('--d', f(1.7 + (i % 9) * 0.1) + 's');
    });
  }

  // ---------- falling petals + stars ----------
  function atmosphere() {
    var petals = document.getElementById('petals');
    for (var i = 0; i < 16; i++) {
      var p = document.createElement('span');
      p.className = 'petal';
      p.style.setProperty('--x', f(Math.random() * 100));
      p.style.setProperty('--s', f(8 + Math.random() * 9) + 'px');
      p.style.setProperty('--dur', f(13 + Math.random() * 12) + 's');
      p.style.setProperty('--delay', f(4.5 + Math.random() * 16) + 's');
      p.style.setProperty('--sway', f((Math.random() - 0.3) * 260) + 'px');
      petals.appendChild(p);
    }
    var stars = document.getElementById('stars');
    for (var j = 0; j < 70; j++) {
      var s = document.createElement('i');
      var z = 1 + Math.random() * 1.8;
      s.style.cssText = 'left:' + f(Math.random() * 100) + '%;top:' + f(Math.random() * 100) + '%;width:' + f(z) + 'px;height:' + f(z) + 'px';
      s.style.setProperty('--tw', f(3 + Math.random() * 5) + 's');
      s.style.setProperty('--td', f(Math.random() * 6) + 's');
      stars.appendChild(s);
    }
  }

  // ---------- legend: hover / focus / tap highlights a layer ----------
  function legend() {
    var locked = null;
    var buttons = document.querySelectorAll('[data-layer]');
    function show(layer) { if (layer) svg.setAttribute('data-focus', layer); else svg.removeAttribute('data-focus'); }
    Array.prototype.forEach.call(buttons, function (b) {
      var layer = b.getAttribute('data-layer');
      b.addEventListener('mouseenter', function () { show(layer); });
      b.addEventListener('focus', function () { show(layer); });
      b.addEventListener('mouseleave', function () { show(locked); });
      b.addEventListener('blur', function () { show(locked); });
      b.addEventListener('click', function () {
        locked = locked === layer ? null : layer;
        Array.prototype.forEach.call(buttons, function (o) {
          o.setAttribute('aria-pressed', String(o.getAttribute('data-layer') === locked));
        });
        show(locked);
      });
    });
  }

  // ---------- today's growth path: show it on the card and light it up in the tree ----------
  function pickNear(list, n, minX, maxX, maxY) {
    var c = list.filter(function (p) { return p.x > minX && p.x < maxX && (maxY ? p.y < maxY : true); });
    if (!c.length) c = list;
    return c[n % c.length];
  }
  function mark(kind, text, pt, delay) {
    var side = pt.x > GX ? 1 : -1;
    var h = el('circle', { 'class': 'halo', cx: f(pt.x), cy: f(pt.y), r: 20 }, marksG);
    h.style.setProperty('--d', delay + 's');
    var g = el('g', { 'class': 'mk-label' }, marksG);
    g.style.setProperty('--d', delay + 's');
    var tx = pt.x + side * 26, anchor = side > 0 ? 'start' : 'end';
    var t = el('text', { x: f(tx), y: f(pt.y - 4), 'text-anchor': anchor }, g);
    el('tspan', { 'class': 'k', x: f(tx) }, t).textContent = kind;
    el('tspan', { 'class': 'n', x: f(tx), dy: 17 }, t).textContent = text;
  }
  function showToday(entry) {
    document.getElementById('g-interest').textContent = entry.interest;
    document.getElementById('g-hobby').textContent = entry.hobby;
    document.getElementById('g-passion').textContent = entry.passion;
    document.getElementById('g-note').textContent = entry.note || '';

    var r = pickNear(rootTips, dayNumber * 3, 430, 770, 870);
    var b = pickNear(branchEnds, dayNumber * 5 + 1, 600, 820);
    var s = pickNear(blossoms, dayNumber * 7 + 2, 620, 780, 330);
    mark('Interest', entry.interest, r, 5.6);
    mark('Hobby', entry.hobby, b, 6.2);
    mark('Passion', entry.passion, s, 6.8);
  }

  buildTree();
  atmosphere();
  legend();

  fetch('interests.json')
    .then(function (res) { return res.json(); })
    .then(function (list) { showToday(list[dayNumber % list.length]); })
    .catch(function () {
      showToday({ interest: 'Something that makes you curious', hobby: 'Doing it a little every week', passion: 'The thing you cannot stop thinking about', note: 'Every tree starts below the surface.' });
    });
})();
