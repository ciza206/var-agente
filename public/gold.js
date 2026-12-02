// Pepitas de ouro no fundo (papel de parede "Ônix & Ouro").
// Cada pepita é um polígono irregular com degradê metálico; de vez em quando uma delas solta um brilho.
(function () {
  const reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  let canvas, ctx, nuggets = [], glints = [], raf = 0, running = false, W = 0, H = 0, dpr = 1;

  const rand = (a, b) => a + Math.random() * (b - a);

  function makeNugget() {
    // Maioria pequena (pó de ouro), algumas médias e poucas grandes.
    const r = Math.random();
    const size = r < 0.7 ? rand(0.8, 2.2) : r < 0.93 ? rand(2.5, 5) : rand(5.5, 9);
    const pts = Math.floor(rand(6, 10));
    const shape = Array.from({ length: pts }, (_, i) => {
      const ang = (i / pts) * Math.PI * 2 + rand(-0.25, 0.25);
      const rad = size * rand(0.62, 1.12);
      return [Math.cos(ang) * rad, Math.sin(ang) * rad * rand(0.75, 1)];
    });
    return {
      x: rand(0, W), y: rand(0, H), size, shape,
      rot: rand(0, Math.PI * 2), vr: rand(-0.002, 0.002),
      vx: rand(-0.04, 0.04), vy: rand(-0.09, -0.015), // sobem devagar, como poeira no ar
      phase: rand(0, Math.PI * 2),
      depth: rand(0.45, 1), // mais longe = mais fraco
    };
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = innerWidth; H = innerHeight;
    canvas.width = W * dpr; canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const count = Math.round(Math.min(90, (W * H) / 16000));
    nuggets = Array.from({ length: count }, makeNugget);
  }

  function drawNugget(n, t) {
    const shimmer = 0.75 + 0.25 * Math.sin(t / 900 + n.phase); // reflexo que vai e volta
    ctx.save();
    ctx.translate(n.x, n.y);
    ctx.rotate(n.rot);
    ctx.globalAlpha = n.depth * (0.55 + 0.45 * shimmer);
    const s = n.size;
    const g = ctx.createLinearGradient(-s, -s, s, s);
    g.addColorStop(0, "#fff4c9");
    g.addColorStop(0.3 * shimmer, "#f2c75a");
    g.addColorStop(0.6, "#b8841b");
    g.addColorStop(1, "#5e3f07");
    ctx.beginPath();
    n.shape.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.fillStyle = g;
    if (s > 2.5) {
      ctx.shadowColor = "rgba(241, 199, 90, .55)";
      ctx.shadowBlur = s * 2.2;
    }
    ctx.fill();
    // ponto de luz (reflexo do metal)
    if (s > 1.8) {
      ctx.shadowBlur = 0;
      ctx.globalAlpha *= shimmer;
      ctx.fillStyle = "rgba(255,255,255,.85)";
      ctx.beginPath();
      ctx.ellipse(-s * 0.3, -s * 0.35, s * 0.28, s * 0.16, -0.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawGlint(gl, t) {
    // Estrelinha de brilho de 4 pontas que cresce e some.
    const p = (t - gl.t0) / gl.dur;
    if (p >= 1) return false;
    const k = Math.sin(p * Math.PI);
    const L = gl.len * k;
    ctx.save();
    ctx.translate(gl.x, gl.y);
    ctx.rotate(gl.rot);
    ctx.globalAlpha = k;
    ctx.strokeStyle = "rgba(255, 246, 214, .95)";
    ctx.lineCap = "round";
    ctx.lineWidth = 1.2;
    ctx.shadowColor = "rgba(255, 220, 130, .9)";
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.moveTo(-L, 0); ctx.lineTo(L, 0);
    ctx.moveTo(0, -L * 1.4); ctx.lineTo(0, L * 1.4);
    ctx.stroke();
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.arc(0, 0, 1.6 * k, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return true;
  }

  function frame(t) {
    ctx.clearRect(0, 0, W, H);
    for (const n of nuggets) {
      if (!reduce) {
        n.x += n.vx * n.depth; n.y += n.vy * n.depth; n.rot += n.vr;
        if (n.y < -12) { n.y = H + 12; n.x = rand(0, W); }
        if (n.x < -12) n.x = W + 12;
        if (n.x > W + 12) n.x = -12;
      }
      drawNugget(n, reduce ? 0 : t);
    }
    if (!reduce && Math.random() < 0.035) {
      const big = nuggets.filter((n) => n.size > 2.5);
      const n = big[Math.floor(Math.random() * big.length)];
      if (n) glints.push({ x: n.x, y: n.y, t0: t, dur: rand(700, 1200), len: n.size * rand(2.2, 3.4), rot: rand(-0.3, 0.3) });
    }
    glints = glints.filter((g) => drawGlint(g, t));
    if (running && !reduce) raf = requestAnimationFrame(frame);
  }

  function start() {
    if (running) return;
    if (!canvas) {
      canvas = document.createElement("canvas");
      canvas.id = "gold";
      canvas.setAttribute("aria-hidden", "true");
      document.body.prepend(canvas);
      ctx = canvas.getContext("2d");
      addEventListener("resize", () => { if (running) { resize(); if (reduce) frame(0); } });
      document.addEventListener("visibilitychange", () => {
        if (!running || reduce) return;
        cancelAnimationFrame(raf);
        if (!document.hidden) raf = requestAnimationFrame(frame);
      });
    }
    canvas.style.display = "";
    running = true;
    resize();
    reduce ? frame(0) : (raf = requestAnimationFrame(frame));
  }

  function stop() {
    running = false;
    cancelAnimationFrame(raf);
    if (canvas) canvas.style.display = "none";
  }

  window.gold = { toggle: (on) => (on ? start() : stop()) };
  window.gold.toggle(document.body.dataset.wall === "ouro");
})();
