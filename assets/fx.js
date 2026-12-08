/* Neesil site effects, v6. Plain JS, no libraries.
   - live circuit-board background in the dark heroes and footer (reacts to the cursor; click sends a signal)
   - dot grid that lights up around the cursor, scroll progress, frosted nav
   - scroll reveal, count-up figures, card spotlight, gentle tilt on the waveform plate
   - one dismissible popup about BugSeed, and a small toast when an address is copied
   Everything still works without this file, and motion is skipped under prefers-reduced-motion. */
(function () {
  var doc = document.documentElement;
  doc.classList.add('js');
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine = window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches;
  var raf = window.requestAnimationFrame || function (f) { return setTimeout(f, 16); };
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }

  /* ---------- circuit board canvas ---------- */
  function Board(host, opts) {
    var cv = document.createElement('canvas');
    cv.className = 'circuit'; cv.setAttribute('aria-hidden', 'true');
    host.insertBefore(cv, host.firstChild);
    var ctx = cv.getContext('2d'), base = document.createElement('canvas'), bctx = base.getContext('2d');
    var W = 0, H = 0, dpr = 1, G = 26, traces = [], pads = [], buckets = {}, pulses = [];
    var mouse = { x: -9999, y: -9999, on: false }, visible = true, running = false, last = 0, spawnT = 0;
    var COL = { trace: 'rgba(160,180,255,', hot: [120, 160, 255], amber: [244, 181, 34], mint: [110, 230, 200] };
    var density = opts.density || 1;

    function rnd(a, b) { return a + Math.random() * (b - a); }
    function build() {
      var r = host.getBoundingClientRect();
      W = Math.max(1, Math.round(r.width)); H = Math.max(1, Math.round(r.height));
      dpr = Math.min(2, window.devicePixelRatio || 1);
      [cv, base].forEach(function (c) { c.width = W * dpr; c.height = H * dpr; });
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); bctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      G = W < 640 ? 22 : 26;
      traces = []; pads = []; buckets = {}; pulses = [];
      var cols = Math.ceil(W / G) + 1, rows = Math.ceil(H / G) + 1, used = {};
      var n = Math.round(cols * rows / 9 * density);
      var dirs = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
      for (var t = 0; t < n; t++) {
        var cx = Math.floor(Math.random() * cols), cy = Math.floor(Math.random() * rows);
        if (used[cx + ',' + cy]) continue;
        var d = Math.random() < 0.7 ? (Math.random() < 0.5 ? 0 : 2) * (Math.random() < 0.5 ? 1 : 1) : Math.floor(Math.random() * 8);
        if (Math.random() < 0.5) d = (d + 4) % 8;
        var pts = [[cx, cy]], len = Math.floor(rnd(4, 16));
        used[cx + ',' + cy] = 1;
        for (var s = 0; s < len; s++) {
          if (Math.random() < 0.22) d = (d + (Math.random() < 0.5 ? 1 : 7)) % 8; // 45 degree bends, like real routing
          var nx = cx + dirs[d][0], ny = cy + dirs[d][1];
          if (nx < 0 || ny < 0 || nx > cols || ny > rows || used[nx + ',' + ny]) break;
          cx = nx; cy = ny; used[cx + ',' + cy] = 1; pts.push([cx, cy]);
        }
        if (pts.length < 3) continue;
        var P = pts.map(function (p) { return [p[0] * G, p[1] * G]; });
        var segs = [], total = 0;
        for (var i = 1; i < P.length; i++) {
          var dx = P[i][0] - P[i - 1][0], dy = P[i][1] - P[i - 1][1], l = Math.sqrt(dx * dx + dy * dy);
          segs.push({ a: P[i - 1], b: P[i], l: l, o: total }); total += l;
        }
        var tr = { p: P, segs: segs, len: total, heat: 0 };
        traces.push(tr);
        pads.push({ x: P[0][0], y: P[0][1], tr: tr, end: 0 }, { x: P[P.length - 1][0], y: P[P.length - 1][1], tr: tr, end: 1 });
        // bucket each trace by the grid cells it touches, so the cursor only checks nearby ones
        P.forEach(function (q) { var k = Math.floor(q[0] / 120) + ',' + Math.floor(q[1] / 120); (buckets[k] = buckets[k] || []).indexOf(tr) < 0 && buckets[k].push(tr); });
      }
      // static layer: faint traces, pads, a few chips
      bctx.clearRect(0, 0, W, H);
      bctx.lineCap = 'round'; bctx.lineJoin = 'round';
      traces.forEach(function (tr) { path(bctx, tr); bctx.strokeStyle = COL.trace + '0.09)'; bctx.lineWidth = 1.4; bctx.stroke(); });
      pads.forEach(function (p) { bctx.beginPath(); bctx.arc(p.x, p.y, 2.6, 0, 6.3); bctx.strokeStyle = COL.trace + '0.18)'; bctx.lineWidth = 1.2; bctx.stroke(); });
      var chips = Math.max(1, Math.round(W / 700));
      for (var c = 0; c < chips; c++) chip(bctx, rnd(W * 0.55, W - 120), rnd(30, H - 120), Math.round(rnd(3, 5)) * G);
      draw(0);
    }
    function chip(g, x, y, s) {
      x = Math.round(x / G) * G; y = Math.round(y / G) * G;
      g.fillStyle = 'rgba(20,26,60,0.55)'; g.strokeStyle = COL.trace + '0.16)'; g.lineWidth = 1.2;
      g.beginPath(); if (g.roundRect) g.roundRect(x, y, s, s, 6); else g.rect(x, y, s, s); g.fill(); g.stroke();
      for (var i = 1; i < s / 8; i++) {
        var o = i * 8; if (o > s - 4) break;
        g.beginPath(); g.moveTo(x + o, y); g.lineTo(x + o, y - 6); g.moveTo(x + o, y + s); g.lineTo(x + o, y + s + 6);
        g.moveTo(x, y + o); g.lineTo(x - 6, y + o); g.moveTo(x + s, y + o); g.lineTo(x + s + 6, y + o); g.stroke();
      }
      g.beginPath(); g.arc(x + 9, y + 9, 2.5, 0, 6.3); g.fillStyle = COL.trace + '0.25)'; g.fill();
    }
    function path(g, tr) { g.beginPath(); g.moveTo(tr.p[0][0], tr.p[0][1]); for (var i = 1; i < tr.p.length; i++) g.lineTo(tr.p[i][0], tr.p[i][1]); }
    function at(tr, dist) {
      for (var i = 0; i < tr.segs.length; i++) { var s = tr.segs[i]; if (dist <= s.o + s.l) { var f = (dist - s.o) / s.l; return [s.a[0] + (s.b[0] - s.a[0]) * f, s.a[1] + (s.b[1] - s.a[1]) * f]; } }
      var e = tr.p[tr.p.length - 1]; return [e[0], e[1]];
    }
    function spawn(tr, color, rev) {
      if (pulses.length > 60) return;
      pulses.push({ tr: tr, d: 0, v: rnd(140, 260), rev: !!rev, c: color || (Math.random() < 0.6 ? COL.hot : (Math.random() < 0.6 ? COL.amber : COL.mint)) });
    }
    function near(x, y, R) {
      var out = [], seen = [], k0 = Math.floor(x / 120), k1 = Math.floor(y / 120), r = Math.ceil(R / 120);
      for (var i = -r; i <= r; i++) for (var j = -r; j <= r; j++) (buckets[(k0 + i) + ',' + (k1 + j)] || []).forEach(function (tr) { if (seen.indexOf(tr) < 0) { seen.push(tr); out.push(tr); } });
      return out;
    }
    function draw(dt) {
      ctx.clearRect(0, 0, W, H);
      ctx.drawImage(base, 0, 0, W, H);
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      // traces near the cursor warm up and stay warm for a moment
      if (mouse.on) near(mouse.x, mouse.y, 200).forEach(function (tr) {
        var best = 1e9; tr.p.forEach(function (q) { var dx = q[0] - mouse.x, dy = q[1] - mouse.y, dd = dx * dx + dy * dy; if (dd < best) best = dd; });
        var h = Math.max(0, 1 - Math.sqrt(best) / 190); if (h > tr.heat) tr.heat = h;
        if (h > 0.55 && Math.random() < dt * 1.2) spawn(tr, null, Math.random() < 0.5);
      });
      traces.forEach(function (tr) {
        if (tr.heat < 0.01) return;
        path(ctx, tr); ctx.strokeStyle = 'rgba(' + COL.hot.join(',') + ',' + (tr.heat * 0.55).toFixed(3) + ')'; ctx.lineWidth = 1.6; ctx.stroke();
        tr.heat *= Math.pow(0.12, dt);
      });
      if (mouse.on) {
        var g = ctx.createRadialGradient(mouse.x, mouse.y, 0, mouse.x, mouse.y, 220);
        g.addColorStop(0, 'rgba(110,140,255,0.16)'); g.addColorStop(1, 'rgba(110,140,255,0)');
        ctx.fillStyle = g; ctx.fillRect(mouse.x - 220, mouse.y - 220, 440, 440);
      }
      // signals racing along the traces
      for (var i = pulses.length - 1; i >= 0; i--) {
        var p = pulses[i]; p.d += p.v * dt;
        if (p.d > p.tr.len + 40) { pulses.splice(i, 1); continue; }
        var c = p.c, tail = 46;
        for (var k = 0; k < 6; k++) {
          var dd = p.d - k * (tail / 6); if (dd < 0 || dd > p.tr.len) continue;
          var q = at(p.tr, p.rev ? p.tr.len - dd : dd), a = (1 - k / 6);
          ctx.beginPath(); ctx.arc(q[0], q[1], 2.4 * a + 0.6, 0, 6.3);
          ctx.fillStyle = 'rgba(' + c.join(',') + ',' + (0.9 * a).toFixed(3) + ')'; ctx.fill();
        }
        if (p.d <= p.tr.len) {
          var h = at(p.tr, p.rev ? p.tr.len - p.d : p.d), gl = ctx.createRadialGradient(h[0], h[1], 0, h[0], h[1], 16);
          gl.addColorStop(0, 'rgba(' + c.join(',') + ',0.55)'); gl.addColorStop(1, 'rgba(' + c.join(',') + ',0)');
          ctx.fillStyle = gl; ctx.fillRect(h[0] - 16, h[1] - 16, 32, 32);
        } else {
          // arrival: the pad flashes
          var e = p.rev ? p.tr.p[0] : p.tr.p[p.tr.p.length - 1], f = 1 - (p.d - p.tr.len) / 40;
          ctx.beginPath(); ctx.arc(e[0], e[1], 3 + (1 - f) * 8, 0, 6.3); ctx.strokeStyle = 'rgba(' + c.join(',') + ',' + (f * 0.8).toFixed(3) + ')'; ctx.lineWidth = 1.5; ctx.stroke();
        }
      }
    }
    function loop(t) {
      if (!visible || document.hidden) { running = false; return; }
      var dt = Math.min(0.05, last ? (t - last) / 1000 : 0.016); last = t;
      spawnT += dt;
      var rate = (opts.rate || 1.6) * (W / 1200);
      while (spawnT > 1 / Math.max(0.3, rate)) { spawnT -= 1 / Math.max(0.3, rate); if (traces.length) spawn(traces[Math.floor(Math.random() * traces.length)], null, Math.random() < 0.5); }
      draw(dt);
      raf(loop);
    }
    function start() { if (reduce || running || !visible) return; running = true; last = 0; raf(loop); }
    function pos(e) { var r = cv.getBoundingClientRect(); mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top; }
    host.addEventListener('pointermove', function (e) { pos(e); mouse.on = true; if (reduce) draw(0); });
    host.addEventListener('pointerleave', function () { mouse.on = false; if (reduce) draw(0); });
    host.addEventListener('pointerdown', function (e) {
      if (reduce || e.target.closest('a,button,input,select,textarea,summary,.scope')) return;
      pos(e);
      // a burst from every pad close to the click
      pads.forEach(function (p) { var dx = p.x - mouse.x, dy = p.y - mouse.y; if (dx * dx + dy * dy < 160 * 160) spawn(p.tr, Math.random() < 0.5 ? COL.amber : COL.mint, p.end === 1); });
    });
    if ('IntersectionObserver' in window) new IntersectionObserver(function (en) { visible = en[0].isIntersecting; if (visible) start(); }).observe(host);
    var rt; window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(function () { var r = host.getBoundingClientRect(); if (Math.abs(r.width - W) > 2 || Math.abs(r.height - H) > 40) build(); }, 200); });
    document.addEventListener('visibilitychange', function () { if (!document.hidden) start(); });
    build(); start();
  }
  $$('.hero, .page-head').forEach(function (h) { Board(h, { density: 1, rate: 1.8 }); });
  $$('.mast').forEach(function (h) { Board(h, { density: 0.6, rate: 0.8 }); });
  var hero = document.querySelector('.hero');
  if (hero && fine && !reduce) { var hint = document.createElement('span'); hint.className = 'board-hint'; hint.textContent = 'move the cursor over the board, click to send a signal'; hero.appendChild(hint); }

  /* ---------- cursor dot grid, progress bar, frosted nav ---------- */
  var bar = document.querySelector('.bar'), prog = document.createElement('div');
  prog.className = 'progress'; prog.setAttribute('aria-hidden', 'true'); document.body.appendChild(prog);
  var mx = 0, my = 0, tick = false;
  if (fine) window.addEventListener('pointermove', function (e) { mx = e.clientX; my = e.clientY; if (!tick) { tick = true; raf(function () { doc.style.setProperty('--mx', mx + 'px'); doc.style.setProperty('--my', my + 'px'); tick = false; }); } }, { passive: true });
  function onScroll() {
    var h = doc.scrollHeight - innerHeight; prog.style.setProperty('--p', h > 0 ? Math.min(1, scrollY / h) : 0);
    if (bar) bar.classList.toggle('scrolled', scrollY > 40);
  }
  window.addEventListener('scroll', function () { raf(onScroll); }, { passive: true }); onScroll();

  /* ---------- headline words ---------- */
  var h1 = document.querySelector('.ledge h1');
  if (h1 && !reduce) {
    var i = 0;
    (function split(node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (n) {
        if (n.nodeType === 3) {
          var frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach(function (w) {
            if (!w) return;
            if (/^\s+$/.test(w)) { frag.appendChild(document.createTextNode(w)); return; }
            var s = document.createElement('span'); s.className = 'wd'; s.style.setProperty('--i', i++); s.textContent = w; frag.appendChild(s);
          });
          n.parentNode.replaceChild(frag, n);
        } else if (n.nodeType === 1) { n.classList.add('wd'); n.style.setProperty('--i', i++); }
      });
    })(h1);
    h1.setAttribute('aria-label', h1.textContent.replace(/\s+/g, ' ').trim());
  }

  /* ---------- scroll reveal ---------- */
  var groups = ['.split-head', '.head', '.rows > li', '.svc', '.svc-rows > li', '.steps', '.steps > li', '.word', '.story .text', '.faq details', '.mailbox', '.board-wrap', '.case > *', '.cs', '.timeline > li', '.brief', '.ledger', '.nda', '.models-wrap', '.kit dl', '.strip', '.tbl', '.note', '.finding', '.meta', '.more', '.board-foot', '.mast .word-mark'];
  if (!reduce && 'IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (en) { en.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }); }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    $$(groups.join(',')).forEach(function (el) {
      if (el.closest('.lost')) return;
      var sib = el.parentNode ? Array.prototype.indexOf.call(el.parentNode.children, el) : 0;
      el.classList.add('rv'); el.style.setProperty('--d', Math.min(sib, 6) * 80 + 'ms'); io.observe(el);
    });
  }

  /* ---------- count-up figures ---------- */
  function countUp(el) {
    var txt = el.textContent, m = txt.match(/^(\D*?)(\d[\d,]*)(\D*)$/);
    if (!m) return;
    var end = parseInt(m[2].replace(/,/g, ''), 10); if (!end || end > 100000) return;
    var t0 = 0, dur = 1300;
    function step(t) { if (!t0) t0 = t; var f = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - f, 3); el.textContent = m[1] + Math.round(end * e).toLocaleString('en-IN') + m[3]; if (f < 1) raf(step); else el.textContent = txt; }
    raf(step);
  }
  if (!reduce && 'IntersectionObserver' in window) {
    var co = new IntersectionObserver(function (en) { en.forEach(function (e) { if (e.isIntersecting) { co.unobserve(e.target); countUp(e.target); } }); }, { threshold: 0.6 });
    $$('.plate .figure, .strip b, .meta b').forEach(function (el) { co.observe(el); });
  }

  /* ---------- spotlight on cards, tilt on the waveform plate ---------- */
  if (fine) {
    $$('.svc, .word, .mailbox, .brief, .models-wrap, .note, .finding, .plate, .strip, .meta, .nda').forEach(function (el) {
      el.classList.add('glow');
      el.addEventListener('pointermove', function (e) { var r = el.getBoundingClientRect(); el.style.setProperty('--gx', (e.clientX - r.left) + 'px'); el.style.setProperty('--gy', (e.clientY - r.top) + 'px'); });
      el.addEventListener('pointerleave', function () { el.style.setProperty('--gx', '-999px'); });
    });
    var sc = document.querySelector('.hero .scope');
    if (sc && !reduce) {
      sc.addEventListener('pointermove', function (e) { var r = sc.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5; sc.style.setProperty('--ry', (x * 5).toFixed(2) + 'deg'); sc.style.setProperty('--rx', (-y * 5).toFixed(2) + 'deg'); });
      sc.addEventListener('pointerleave', function () { sc.style.setProperty('--ry', '0deg'); sc.style.setProperty('--rx', '0deg'); });
    }
  }

  /* ---------- popups ---------- */
  function toast(html, cls, life) {
    var t = document.createElement('div'); t.className = 'toast ' + (cls || ''); t.setAttribute('role', 'status'); t.innerHTML = html;
    document.body.appendChild(t); raf(function () { raf(function () { t.classList.add('show'); }); });
    function close() { t.classList.remove('show'); setTimeout(function () { t.remove(); }, 700); }
    var x = t.querySelector('.x'); if (x) x.addEventListener('click', close);
    if (life) setTimeout(close, life);
    return { el: t, close: close };
  }
  window.neesilToast = function (msg) { toast(msg.replace(/</g, '&lt;'), 'toast--mini', 2600); };
  // the copy buttons on the home and start pages: confirm with a small toast too
  $$('#copy').forEach(function (b) { b.addEventListener('click', function () { setTimeout(function () { var o = document.getElementById('copied'); if (o && o.textContent) window.neesilToast(o.textContent); }, 120); }); });

  // one BugSeed popup per visitor, not on the BugSeed pages, and only after they have looked around a little
  var KEY = 'neesil-popup-bugseed-v2', page = location.pathname.split('/').pop();
  if (!/bugseed/.test(page) && !store(KEY) && !document.querySelector('.lost')) {
    var shown = false;
    function show() {
      if (shown) return; shown = true; window.removeEventListener('scroll', check);
      var t = toast('<span class="ic" aria-hidden="true"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"><path d="M12 3v4M12 17v4M3 12h4M17 12h4"/><circle cx="12" cy="12" r="4.5"/></svg></span>' +
        '<b>New: BugSeed 0.9 reads VHDL</b><p>Plant realistic bugs in your VHDL or Verilog and see which ones your tests miss. Runs offline. Free for labs.</p>' +
        '<a class="go" href="bugseed.html">Try it free →</a><button class="x" type="button" aria-label="Close">×</button>');
      store(KEY, '1');
      t.el.querySelector('.go').addEventListener('click', function () { store(KEY, '1'); });
    }
    function check() { if (scrollY > innerHeight * 0.9) show(); }
    window.addEventListener('scroll', check, { passive: true });
    setTimeout(show, 12000);
  }
})();
