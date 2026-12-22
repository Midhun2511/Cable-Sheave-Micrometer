(function () {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const SAVE = "gondola-micrometer-v1";
  const CROSS_SEC = 1.6;          // time the marble spends on one bridge
  const DECK_Y = 470;             // ledge height on the canvas
  const CELL = { x0: 190, y0: 55, w: 96, h: 70 };
  const SWITCH_KEYS = ["a", "s", "d", "f"];

  const view = $("view"), ctx = view.getContext("2d");
  const dial = $("dial"), dctx = dial.getContext("2d");

  let S = null;                   // state of the running level
  let save = load();
  let soundOn = true, audio = null;

  function load() {
    try { return JSON.parse(localStorage.getItem(SAVE)) || { stars: [] }; }
    catch (e) { return { stars: [] }; }
  }
  function store() { try { localStorage.setItem(SAVE, JSON.stringify(save)); } catch (e) { /* private mode */ } }

  function beep(freq, sec) {
    if (!soundOn) return;
    try {
      audio = audio || new AudioContext();
      const o = audio.createOscillator(), g = audio.createGain();
      o.frequency.value = freq; g.gain.value = 0.05;
      o.connect(g); g.connect(audio.destination);
      o.start(); o.stop(audio.currentTime + sec);
    } catch (e) { /* no audio available */ }
  }

  const mm = (v) => (v / 100).toFixed(2);

  /* ---------- mirror puzzle ---------- */
  function reflect(angle, dx, dy) {
    if (angle === 1) return [-dy, -dx];                   // "/"
    if (angle === 3) return [dy, dx];                     // "\"
    if (angle === 0) return dy ? [dx, -dy] : [dx, dy];    // flat: bounces vertical light
    return dx ? [-dx, dy] : [dx, dy];                     // upright: bounces sideways light
  }

  function trace(level, angles) {
    let x = -1, y = level.source, dx = 1, dy = 0, lit = false;
    const path = [[x, y]];
    for (let i = 0; i < 60; i++) {
      x += dx; y += dy;
      path.push([x, y]);
      if (x === level.sensor[0] && y === level.sensor[1]) { lit = true; break; }
      if (x < -1 || x > 8 || y < 0 || y > 3) break;
      const m = level.mirrors.findIndex((p) => p[0] === x && p[1] === y);
      if (m >= 0) [dx, dy] = reflect(angles[m], dx, dy);
    }
    return { path, lit };
  }

  function turned(level, angles, sw, times) {
    const out = angles.slice();
    level.switches[sw].forEach((m) => { out[m] = (out[m] + times + 400) % 4; });
    return out;
  }

  function startAngles(level) {
    let a = level.mirrors.map((m) => m[2]);
    level.presses.forEach((n, sw) => { a = turned(level, a, sw, -n); });
    return a;
  }

  /* Breadth-first search: fewest switch flips that light the sensor. */
  function solve(level, angles) {
    const seen = new Set([angles.join("")]);
    let queue = [{ a: angles, first: -1, n: 0 }];
    while (queue.length) {
      const cur = queue.shift();
      if (trace(level, cur.a).lit) return cur;
      for (let sw = 0; sw < level.switches.length; sw++) {
        const a = turned(level, cur.a, sw, 1), key = a.join("");
        if (!seen.has(key)) { seen.add(key); queue.push({ a, first: cur.first < 0 ? sw : cur.first, n: cur.n + 1 }); }
      }
    }
    return null;
  }

  /* ---------- flow ---------- */
  function showMenu() {
    S = null;
    $("game").hidden = true; $("modal").hidden = true; $("dialogue").hidden = true;
    $("menu").hidden = false;
    const list = $("levelList");
    list.innerHTML = "";
    LEVELS.forEach((lv, i) => {
      const b = document.createElement("button");
      const locked = i > 0 && !save.stars[i - 1];
      b.disabled = locked;
      const got = save.stars[i] || 0;
      b.innerHTML = `<b>${locked ? "🔒" : i + 1}</b><span>${lv.name} · ${lv.tag}<small>${lv.skill}</small></span>` +
        `<span class="stars">${"★".repeat(got)}${"☆".repeat(3 - got)}</span>`;
      b.onclick = () => startLevel(i, true);
      list.appendChild(b);
    });
  }

  function startLevel(i, withStory) {
    const lv = LEVELS[i];
    S = {
      i, lv,
      angles: startAngles(lv),
      flips: lv.switches.map(() => 0),
      values: lv.bridges.map((b) => b.start),
      sel: 0, at: 0, roll: null, fall: null,
      lives: 3, falls: 0, hints: 0,
      left: lv.time, windT: 0, gusting: false,
      lit: false, over: false
    };
    $("menu").hidden = true; $("modal").hidden = true; $("game").hidden = false;
    $("radio").hidden = true;
    $("levelName").textContent = `Station ${i + 1} · ${lv.name} (${lv.tag})`;
    buildControls();
    refresh();
    if (withStory) talk(STORY[i].intro);
  }

  let lines = [], lineAt = 0, afterTalk = null, typing = 0;
  function talk(script, done) {
    lines = script; lineAt = 0; afterTalk = done || null;
    $("dialogue").hidden = false;
    showLine();
    $("dNext").focus();
  }
  function showLine() {
    const [who, text] = lines[lineAt];
    const c = CAST[who];
    $("dFace").textContent = c.face;
    $("dName").textContent = c.name;
    $("dName").style.color = c.color;
    $("dRole").textContent = c.role;
    clearInterval(typing);
    let n = 0;
    $("dText").textContent = "";
    typing = setInterval(() => {
      $("dText").textContent = text.slice(0, ++n);
      if (n >= text.length) { clearInterval(typing); typing = 0; }
    }, 18);
  }
  function nextLine() {
    if (typing) { clearInterval(typing); typing = 0; $("dText").textContent = lines[lineAt][1]; return; }
    if (++lineAt < lines.length) showLine(); else endTalk();
  }
  function endTalk() {
    clearInterval(typing); typing = 0;
    $("dialogue").hidden = true;
    document.activeElement.blur();
    const fn = afterTalk; afterTalk = null;
    if (fn) fn();
  }

  let radioTimer = 0;
  function radio(key) {
    const [who, text] = RADIO[key], c = CAST[who], box = $("radio");
    box.querySelector(".face").textContent = c.face;
    box.querySelector("p").textContent = `${c.name}: ${text}`;
    box.style.borderColor = c.color;
    box.hidden = false;
    clearTimeout(radioTimer);
    radioTimer = setTimeout(() => { box.hidden = true; }, 3800);
  }

  function modal(title, html, buttons) {
    $("mTitle").textContent = title;
    $("mBody").innerHTML = html;
    const row = $("mButtons");
    row.innerHTML = "";
    buttons.forEach(([label, fn, primary]) => {
      const b = document.createElement("button");
      b.textContent = label;
      if (primary) b.className = "primary";
      b.onclick = () => { $("modal").hidden = true; fn(); };
      row.appendChild(b);
    });
    $("modal").hidden = false;
  }

  function showHelp() {
    modal("How to play",
      `<p><b>1. Light the beam.</b> Each switch flip turns its mirrors 45°. Get the light to the green sensor.</p>
       <p><b>2. Set each bridge.</b> Turn the micrometer until the reading matches the target.</p>
       <p><b>3. Roll.</b> Press Space while the wind bar says SAFE. The marble crosses one bridge at a time. Three falls ends the run.</p>
       <p><small>Switches: A S D F · Pick bridge: 1–4 · Dial: ↑ ↓ (Shift = fine, PageUp/Down = 1 mm), mouse wheel or drag · Hint: H · Pause: P or Esc · Restart: R</small></p>`,
      [["Got it", () => {}, true]]);
  }

  function pause() {
    modal("Paused", "<p>The wind and the clock are stopped.</p>", [
      ["Resume", () => {}, true],
      ["How to play", showHelp],
      ["Replay story", () => talk(STORY[S.i].intro)],
      ["Restart", () => startLevel(S.i, false)],
      ["Main menu", showMenu]
    ]);
  }

  /* ---------- actions ---------- */
  function paused() { return !S || S.over || !$("modal").hidden || !$("dialogue").hidden; }

  function flip(sw) {
    if (paused() || sw >= S.lv.switches.length || S.roll) return;
    S.angles = turned(S.lv, S.angles, sw, 1);
    S.flips[sw]++;
    beep(330, 0.06);
    const was = S.lit;
    refresh();
    if (S.lit && !was) { radio("lit"); beep(660, 0.2); }
  }

  function adjust(delta) {
    if (paused() || S.sel < S.at || (S.roll && S.sel === S.at)) return;
    S.values[S.sel] = Math.max(0, Math.min(2500, S.values[S.sel] + delta));
    beep(Math.abs(delta) === 1 ? 900 : 700, 0.02);
    refresh();
  }

  function select(i) {
    if (!S || i < 0 || i >= S.values.length) return;
    S.sel = i;
    refresh();
  }

  function roll() {
    if (paused() || S.roll || S.fall || S.at >= S.values.length) return;
    if (!S.lit) { radio("unlit"); return; }
    S.sel = S.at;
    S.roll = { p: 0 };
    refresh();
  }

  function hint() {
    if (paused()) return;
    const sol = solve(S.lv, S.angles);
    if (sol && sol.n > 0) {
      S.hints++;
      const b = $("switches").children[sol.first];
      b.classList.add("hinted");
      setTimeout(() => b.classList.remove("hinted"), 2500);
    }
  }

  /* ---------- wind ---------- */
  function wind() {
    const w = S.lv.wind;
    if (!w) return { env: 0, calmLeft: Infinity, gustLeft: 0 };
    const t = S.windT % (w.calm + w.gust);
    if (t < w.calm) return { env: 0, calmLeft: w.calm - t, gustLeft: 0 };
    const g = t - w.calm;
    return { env: Math.min(1, g / 0.3, (w.gust - g) / 0.3), calmLeft: 0, gustLeft: w.gust - g };
  }
  function sway(i) {
    const w = S.lv.wind;
    return w ? w.amp * wind().env * Math.sin(S.windT * 6 + i * 1.7) : 0;
  }

  function creep() {
    const open = S.values.map((_, i) => i).filter((i) => i > S.at || (i === S.at && !S.roll));
    const set = open.filter((i) => Math.abs(S.values[i] - S.lv.bridges[i].target) <= S.lv.tol);
    if (!set.length) return false;
    const i = set[Math.floor(Math.random() * set.length)];
    S.values[i] = Math.max(0, Math.min(2500, S.values[i] + (Math.random() < 0.5 ? -1 : 1) * S.lv.creep));
    return true;
  }

  /* ---------- update ---------- */
  function update(dt) {
    if (paused()) return;
    S.windT += dt;
    const w = wind();
    const gusting = w.gustLeft > 0;
    if (gusting && !S.gusting) {
      if (S.lv.creep && creep()) { radio("creep"); refresh(); } else radio("gust");
      beep(180, 0.3);
    }
    S.gusting = gusting;

    if (S.lv.time) {
      S.left -= dt;
      if (S.left <= 0) { S.left = 0; lose("Night fell before the marble got across."); return; }
    }

    if (S.fall) {
      S.fall.t += dt;
      if (S.fall.t > 1) {
        S.fall = null;
        if (S.lives <= 0) { lose("All three test marbles fell into the gorge."); return; }
        refresh();
      }
    } else if (S.roll) {
      S.roll.p += dt / CROSS_SEC;
      const i = S.at, b = S.lv.bridges[i];
      const set = S.values[i] - b.target;
      const err = set + sway(i);
      if (Math.abs(err) > S.lv.tol) {
        S.fall = { t: 0, p: Math.min(S.roll.p, 1) };
        S.roll = null; S.lives--; S.falls++;
        radio(Math.abs(set) <= S.lv.tol ? "sway" : set > 0 ? "high" : "low");
        beep(110, 0.5);
        refresh();
      } else if (S.roll.p >= 1) {
        S.roll = null; S.at++;
        beep(880, 0.15);
        if (S.at >= S.values.length) { win(); return; }
        S.sel = S.at;
        radio("crossed");
        refresh();
      }
    }
  }

  function win() {
    S.over = true;
    const stars = S.falls === 0 && S.hints === 0 ? 3 : S.falls <= 1 ? 2 : 1;
    save.stars[S.i] = Math.max(save.stars[S.i] || 0, stars);
    store();
    const i = S.i, last = i === LEVELS.length - 1;
    refresh();
    talk(STORY[i].outro, () => {
      const buttons = [["Replay", () => startLevel(i, false)], ["Main menu", showMenu, last]];
      if (!last) buttons.unshift(["Next station ▶", () => startLevel(i + 1, true), true]);
      modal(last ? "🏆 The tramway is open!" : "Station complete!",
        `<p class="stars" style="font-size:36px">${"★".repeat(stars)}${"☆".repeat(3 - stars)}</p>
         <p>Falls: ${S.falls} · Hints used: ${S.hints}<br><small>Three stars: no falls and no hints.</small></p>`, buttons);
    });
  }

  function lose(why) {
    S.over = true;
    const i = S.i;
    refresh();
    modal("Station failed", `<p>${why}</p><p>Raman Thatha: “The mountain will wait. Try once more.”</p>`,
      [["Try again", () => startLevel(i, false), true], ["Main menu", showMenu]]);
  }

  /* ---------- controls ---------- */
  function buildControls() {
    $("switches").innerHTML = "";
    S.lv.switches.forEach((bound, i) => {
      const b = document.createElement("button");
      b.onclick = () => flip(i);
      $("switches").appendChild(b);
    });
    $("tabs").innerHTML = "";
    S.lv.bridges.forEach((_, i) => {
      const b = document.createElement("button");
      b.textContent = "Bridge " + (i + 1);
      b.onclick = () => select(i);
      $("tabs").appendChild(b);
    });
  }

  function refresh() {
    const lv = S.lv;
    S.lit = trace(lv, S.angles).lit;
    [...$("switches").children].forEach((b, i) => {
      const names = lv.switches[i].map((m) => "M" + (m + 1)).join("+");
      b.textContent = `${SWITCH_KEYS[i].toUpperCase()} → ${names}`;
      b.classList.toggle("on", S.flips[i] % 2 === 1);
    });
    const good = (i) => Math.abs(S.values[i] - lv.bridges[i].target) <= lv.tol;
    [...$("tabs").children].forEach((b, i) => {
      b.className = (i === S.sel ? "sel " : "") + (good(i) ? "ok" : "");
    });
    const b = lv.bridges[S.sel], diff = S.values[S.sel] - b.target;
    $("reading").textContent = mm(S.values[S.sel]) + " mm";
    $("target").textContent = `Target ${mm(b.target)} ± ${mm(lv.tol)} mm`;
    const v = $("verdict");
    if (S.sel < S.at) { v.textContent = "Crossed ✓"; v.style.color = "#34d399"; }
    else if (good(S.sel)) { v.textContent = "READY ✓"; v.style.color = "#34d399"; }
    else { v.textContent = `${diff > 0 ? "Too high, turn down" : "Too low, turn up"} ${mm(Math.abs(diff))}`; v.style.color = "#fbbf24"; }
    $("lives").textContent = "Marbles " + "●".repeat(S.lives) + "○".repeat(3 - S.lives);
    $("next").textContent = nextStep(good);
    $("btnRoll").disabled = !S.lit || Boolean(S.roll || S.fall) || S.over;
    drawDial();
  }

  function nextStep(good) {
    if (S.at >= S.values.length) return "✅ The marble is across!";
    if (!S.lit) return "👉 Step 1: flip switches until the light beam reaches the green SENSOR.";
    if (!good(S.at)) return `👉 Step 2: set Bridge ${S.at + 1} to ${mm(S.lv.bridges[S.at].target)} mm.`;
    return S.lv.wind ? "👉 Step 3: press Roll while the wind says SAFE." : "👉 Step 3: press Roll!";
  }

  /* ---------- drawing ---------- */
  function drawDial() {
    const v = S.values[S.sel], W = dial.width;
    dctx.clearRect(0, 0, W, 130);
    // sleeve with whole millimetres
    dctx.fillStyle = "#64748b"; dctx.fillRect(0, 35, 110, 60);
    dctx.strokeStyle = "#e2e8f0"; dctx.lineWidth = 2;
    dctx.beginPath(); dctx.moveTo(0, 65); dctx.lineTo(110, 65); dctx.stroke();
    dctx.fillStyle = "#fff"; dctx.font = "bold 16px Consolas, monospace"; dctx.textAlign = "center";
    const whole = Math.floor(v / 100);
    for (let k = -2; k <= 0; k++) {
      if (whole + k < 0) continue;
      const x = 92 + k * 36;
      dctx.fillRect(x, 52, 2, 13); dctx.fillText(whole + k, x, 45);
    }
    if (v % 100 >= 50) dctx.fillRect(110, 65, 2, 12);
    // thimble: 50 divisions, 0.5 mm per turn
    const g = dctx.createLinearGradient(0, 0, 0, 130);
    g.addColorStop(0, "#475569"); g.addColorStop(0.5, "#e2e8f0"); g.addColorStop(1, "#334155");
    dctx.fillStyle = g; dctx.fillRect(112, 5, 120, 120);
    dctx.fillStyle = "#0f172a"; dctx.textAlign = "left";
    const tick = v % 50;
    for (let k = -6; k <= 6; k++) {
      const n = (tick + k + 50) % 50, y = 65 + k * 10;
      dctx.fillRect(112, y, n % 5 === 0 ? 26 : 14, 2);
      if (n % 5 === 0) dctx.fillText(n, 144, y + 5);
    }
    dctx.fillStyle = "#334155"; dctx.fillRect(232, 40, 28, 50);
    dctx.fillStyle = "#fbbf24"; dctx.fillRect(100, 64, 24, 3);
  }

  const gx = (c) => CELL.x0 + c * CELL.w;
  const gy = (r) => CELL.y0 + r * CELL.h;

  function box(x, y, w, h, color) { ctx.fillStyle = color; ctx.fillRect(x, y, w, h); }
  function label(text, x, y, color, size) {
    ctx.fillStyle = color || "#e8f1fb"; ctx.font = `bold ${size || 16}px Segoe UI, sans-serif`;
    ctx.textAlign = "center"; ctx.fillText(text, x, y);
  }
  function line(points, color, width) {
    ctx.strokeStyle = color; ctx.lineWidth = width;
    ctx.beginPath();
    points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
  }

  function layout() {
    const n = S.values.length, ledge = 110;
    const span = (view.width - ledge * (n + 1)) / n;
    return { ledge, span, ledgeX: (i) => i * (ledge + span), bridgeX: (i) => ledge + i * (ledge + span) };
  }

  function draw() {
    const storm = S.i / 4, w = wind();
    const sky = ctx.createLinearGradient(0, 0, 0, 600);
    sky.addColorStop(0, `rgb(${40 - storm * 25},${90 - storm * 60},${150 - storm * 90})`);
    sky.addColorStop(1, `rgb(${120 - storm * 80},${160 - storm * 110},${200 - storm * 130})`);
    box(0, 0, 1200, 600, sky);
    ctx.fillStyle = "rgba(15,30,48,.55)";
    ctx.beginPath(); ctx.moveTo(0, 520);
    for (let x = 0; x <= 1200; x += 150) ctx.lineTo(x, x % 300 ? 300 + S.i * 8 : 430);
    ctx.lineTo(1200, 600); ctx.lineTo(0, 600); ctx.fill();

    drawRelay();
    drawCanyon();

    if (w.env > 0) {
      for (let k = 0; k < 24; k++) {
        const x = (k * 211 + S.windT * 700) % 1300 - 80, y = 330 + (k * 67) % 250;
        line([[x, y], [x + 55, y - 6]], `rgba(255,255,255,${0.45 * w.env})`, 2);
      }
    }
  }

  function drawRelay() {
    const lv = S.lv;
    box(90, 15, 1020, 290, "rgba(8,16,28,.72)");
    for (let c = 0; c < 9; c++) for (let r = 0; r < 4; r++) box(gx(c) - 2, gy(r) - 2, 4, 4, "#3b5474");

    const t = trace(lv, S.angles);
    const pts = t.path.map(([c, r]) => [gx(c), gy(r)]);
    line(pts, t.lit ? "rgba(52,211,153,.35)" : "rgba(251,191,36,.3)", 12);
    line(pts, t.lit ? "#6ee7b7" : "#fde68a", 3);
    box(gx(-1) - 16, gy(lv.source) - 16, 32, 32, "#f59e0b");
    label("LAMP", gx(-1), gy(lv.source) + 32, "#fde68a", 13);

    const sx = gx(lv.sensor[0]), sy = gy(lv.sensor[1]);
    ctx.fillStyle = t.lit ? "#34d399" : "#14532d";
    ctx.beginPath(); ctx.arc(sx, sy, 17, 0, 7); ctx.fill();
    ctx.strokeStyle = "#34d399"; ctx.lineWidth = 3; ctx.stroke();
    label(t.lit ? "POWER ON" : "SENSOR", sx, sy + 34, "#6ee7b7", 13);

    lv.mirrors.forEach(([c, r], i) => {
      const x = gx(c), y = gy(r), a = -S.angles[i] * Math.PI / 4;
      const dx = Math.cos(a) * 26, dy = Math.sin(a) * 26;
      box(x - 30, y - 30, 60, 60, "rgba(56,189,248,.14)");
      line([[x - dx, y - dy], [x + dx, y + dy]], "#e0f2fe", 7);
      label("M" + (i + 1), x - 22, y - 16, "#7dd3fc", 13);
    });
  }

  function drawCanyon() {
    const L = layout(), lv = S.lv, n = S.values.length;
    box(0, 575, 1200, 25, "#0b3a52");
    for (let i = 0; i <= n; i++) {
      const x = L.ledgeX(i);
      box(x, DECK_Y, L.ledge, 130, "#3f4d5f");
      box(x, DECK_Y, L.ledge, 9, "#a3b3c6");
      line([[x + L.ledge / 2, DECK_Y], [x + L.ledge / 2, 340]], "#94a3b8", 6);
    }
    line([[0, 340], [1200, 340]], "#cbd5e1", 2);
    label("START", L.ledge / 2, 535);
    label("SUMMIT ⛑", L.ledgeX(n) + L.ledge / 2, 535);

    for (let i = 0; i < n; i++) {
      const x = L.bridgeX(i), b = lv.bridges[i];
      const done = i < S.at;
      const err = done ? 0 : S.values[i] - b.target + sway(i);
      const y = DECK_Y - Math.max(-60, Math.min(60, err * 0.4));
      const ok = done || Math.abs(S.values[i] - b.target) <= lv.tol;
      line([[x, 340], [x + L.span / 2, y - 45], [x + L.span, 340]], "#64748b", 2);
      line([[x + L.span / 2, y - 45], [x + L.span / 2, y]], "#64748b", 2);
      line([[x, DECK_Y], [x + L.span, DECK_Y]], "rgba(56,189,248,.5)", 1);
      box(x + 2, y, L.span - 4, 9, ok ? "#34d399" : "#b7791f");
      if (i === S.sel) { ctx.strokeStyle = "#fbbf24"; ctx.lineWidth = 3; ctx.strokeRect(x, y - 4, L.span, 17); }
      label(done ? "✓ crossed" : `${mm(S.values[i])} / ${mm(b.target)}`, x + L.span / 2, 550, ok ? "#6ee7b7" : "#fde68a");
    }

    let mx = L.ledgeX(S.at) + L.ledge / 2, my = DECK_Y - 14;
    const p = S.roll ? S.roll.p : S.fall ? S.fall.p : null;
    if (p !== null) {
      const from = mx, to = L.ledgeX(S.at + 1) + L.ledge / 2;
      mx = from + (to - from) * Math.min(1, p);
      const onBridge = mx > L.bridgeX(S.at) && mx < L.bridgeX(S.at) + L.span;
      if (onBridge) my -= Math.max(-60, Math.min(60, (S.values[S.at] - lv.bridges[S.at].target + sway(S.at)) * 0.4));
      if (S.fall) my += 220 * S.fall.t * S.fall.t;
    }
    const g = ctx.createRadialGradient(mx - 4, my - 4, 2, mx, my, 14);
    g.addColorStop(0, "#fff"); g.addColorStop(1, "#dc2626");
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(mx, my, 13, 0, 7); ctx.fill();
  }

  function drawHud() {
    const w = wind(), t = $("windText"), bar = $("windBar").firstElementChild;
    if (!S.lv.wind) {
      t.textContent = "🌤 No wind. SAFE"; t.style.color = "#34d399";
      bar.style.width = "100%"; bar.style.background = "#34d399";
    } else if (w.calmLeft >= CROSS_SEC) {
      t.textContent = `SAFE to roll (${w.calmLeft.toFixed(1)}s of calm)`; t.style.color = "#34d399";
      bar.style.width = (100 * w.calmLeft / S.lv.wind.calm) + "%"; bar.style.background = "#34d399";
    } else {
      const wait = w.calmLeft + (w.calmLeft ? S.lv.wind.gust : w.gustLeft);
      t.textContent = `WAIT, ${w.calmLeft ? "gust coming" : "gusting"} (${wait.toFixed(1)}s)`; t.style.color = "#f87171";
      bar.style.width = (100 * Math.min(1, wait / S.lv.wind.gust)) + "%"; bar.style.background = "#f87171";
    }
    const s = Math.ceil(S.left);
    $("timer").textContent = S.lv.time ? `⏱ ${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}` : "⏱ no limit";
  }

  /* ---------- input ---------- */
  document.querySelectorAll("[data-step]").forEach((b) => { b.onclick = () => adjust(Number(b.dataset.step)); });
  $("btnRoll").onclick = roll;
  $("btnHint").onclick = hint;
  $("btnMenu").onclick = pause;
  $("btnRestart").onclick = () => startLevel(S.i, false);
  $("btnSound").onclick = () => { soundOn = !soundOn; $("btnSound").textContent = soundOn ? "🔊" : "🔇"; };
  $("btnHow").onclick = showHelp;
  $("btnReset").onclick = () => modal("Reset progress?", "<p>All stars will be cleared and stations 2–5 locked.</p>",
    [["Cancel", () => {}, true], ["Reset", () => { save = { stars: [] }; store(); showMenu(); }]]);
  $("dNext").onclick = nextLine;
  $("dSkip").onclick = endTalk;

  let dragX = null, carry = 0;
  dial.addEventListener("pointerdown", (e) => { dragX = e.clientX; carry = 0; dial.setPointerCapture(e.pointerId); });
  dial.addEventListener("pointermove", (e) => {
    if (dragX === null) return;
    carry += (e.clientX - dragX) * (e.shiftKey ? 0.2 : 2);
    dragX = e.clientX;
    const whole = Math.trunc(carry);
    if (whole) { carry -= whole; adjust(whole); }
  });
  dial.addEventListener("pointerup", () => { dragX = null; });
  dial.addEventListener("pointercancel", () => { dragX = null; });
  dial.addEventListener("wheel", (e) => {
    e.preventDefault();
    adjust((e.deltaY < 0 || e.deltaX < 0 ? 1 : -1) * (e.shiftKey ? 1 : 10));
  }, { passive: false });

  view.addEventListener("click", (e) => {
    if (!S) return;
    // the canvas is letterboxed by object-fit: contain
    const r = view.getBoundingClientRect();
    const k = Math.min(r.width / view.width, r.height / view.height);
    const x = (e.clientX - r.left - (r.width - view.width * k) / 2) / k;
    const y = (e.clientY - r.top - (r.height - view.height * k) / 2) / k;
    if (y < 340) return;
    const L = layout();
    S.values.forEach((_, i) => { if (x >= L.bridgeX(i) && x <= L.bridgeX(i) + L.span) select(i); });
  });

  window.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || !S) return;
    const key = e.key.toLowerCase();
    if (!$("dialogue").hidden) {
      if (key === "enter" || key === " ") { e.preventDefault(); if (!e.repeat) nextLine(); }
      if (key === "escape") endTalk();
      return;
    }
    if (!$("modal").hidden) { if ((key === "escape" || key === "p") && !S.over) $("modal").hidden = true; return; }
    const step = e.shiftKey ? 1 : 10;
    if (key === " ") { e.preventDefault(); roll(); }
    else if (key === "arrowup" || key === "arrowright") { e.preventDefault(); adjust(step); }
    else if (key === "arrowdown" || key === "arrowleft") { e.preventDefault(); adjust(-step); }
    else if (key === "pageup") { e.preventDefault(); adjust(100); }
    else if (key === "pagedown") { e.preventDefault(); adjust(-100); }
    else if (SWITCH_KEYS.includes(key)) { if (!e.repeat) flip(SWITCH_KEYS.indexOf(key)); }
    else if (key >= "1" && key <= "4") select(Number(key) - 1);
    else if (key === "h") hint();
    else if (key === "r") startLevel(S.i, false);
    else if (key === "p" || key === "escape") pause();
  });

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (S) {
      update(dt);
      if (S) { draw(); drawHud(); }
    }
    requestAnimationFrame(frame);
  }

  window.GondolaDebug = { trace, solve, startAngles, state: () => S };
  showMenu();
  requestAnimationFrame(frame);
})();
