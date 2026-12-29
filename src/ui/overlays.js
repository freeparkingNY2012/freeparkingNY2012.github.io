// Drive America — in-game UI overlays (tasks 3.8.1.1, 6.1.x, 9.1.x).
// The game-first interface: boot screen, main menu with garage/simulation/
// graphics/weather selection, pause panel, toasts, and a single Canvas2D overlay
// that paints the instrument cluster, minimap, warnings and telemetry. Widget
// values come from DA.renderHUD (the tested HUD pipeline) so the overlay and the
// physics share one source of truth. DOM/canvas are injected for headless tests.
DA.ui_overlays = (function () {
  "use strict";

  const STYLE = `
.da-scrim{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;
  background:radial-gradient(ellipse at 50% 40%,rgba(20,32,46,.92),rgba(4,6,10,.97));z-index:30;
  font-family:"Segoe UI",system-ui,-apple-system,sans-serif;color:#dfe8f5}
.da-panel{width:min(880px,92vw);max-height:88vh;overflow:auto;padding:26px 30px;border-radius:14px;
  background:rgba(11,17,26,.92);border:1px solid rgba(120,160,210,.22);box-shadow:0 24px 70px rgba(0,0,0,.55)}
.da-panel h1{margin:0 0 4px;font-size:clamp(1.7rem,4.4vw,2.9rem);letter-spacing:.12em;text-transform:uppercase}
.da-panel h2{margin:18px 0 8px;font-size:.8rem;letter-spacing:.22em;text-transform:uppercase;color:#8fa6c0}
.da-panel .sub{color:#7f93a8;letter-spacing:.24em;text-transform:uppercase;font-size:.7rem;margin-bottom:16px}
.da-row{display:flex;flex-wrap:wrap;gap:10px;align-items:center}
.da-btn{cursor:pointer;padding:10px 16px;border-radius:9px;border:1px solid rgba(140,180,230,.3);
  background:rgba(38,58,84,.75);color:#e8f1fb;font:inherit;font-size:.92rem;letter-spacing:.04em}
.da-btn:hover{background:rgba(56,86,124,.9)}
.da-btn.primary{background:linear-gradient(180deg,#2f7d4f,#1e5c39);border-color:rgba(150,230,180,.4);font-weight:600}
.da-btn.on{outline:2px solid #6fd39a}
.da-cars{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px}
.da-car{padding:9px 11px;border-radius:9px;border:1px solid rgba(120,150,190,.22);background:rgba(22,30,42,.8);cursor:pointer}
.da-car.on{border-color:#6fd39a;background:rgba(28,52,42,.9)}
.da-car b{display:block;font-size:.92rem;letter-spacing:.03em}
.da-car span{font-size:.72rem;color:#8ea3ba}
.da-note{font-size:.76rem;color:#8ea3ba;line-height:1.5;margin-top:12px}
.da-kbd{display:inline-block;padding:1px 7px;border-radius:5px;border:1px solid rgba(150,180,210,.35);
  background:rgba(255,255,255,.06);font-size:.76rem;color:#cfe0f2}
#da-hud{position:fixed;inset:0;width:100%;height:100%;z-index:20;pointer-events:none}
.da-boot{position:fixed;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;
  gap:16px;background:radial-gradient(ellipse at center,#14202e,#05060a 70%);z-index:40;color:#dfe8f5;
  font-family:"Segoe UI",system-ui,sans-serif}
.da-boot h1{margin:0;font-size:clamp(1.9rem,6vw,4.2rem);letter-spacing:.14em;text-transform:uppercase}
.da-boot .sub{color:#7f93a8;letter-spacing:.3em;text-transform:uppercase;font-size:.72rem}
.da-boot .bar{width:min(420px,72vw);height:5px;border-radius:4px;background:rgba(255,255,255,.1);overflow:hidden}
.da-boot .fill{height:100%;width:0%;background:linear-gradient(90deg,#3ea6ff,#6fd39a);transition:width .18s}
.da-boot .status{font-size:.78rem;color:#93a7bd;letter-spacing:.06em}
.da-hidden{display:none!important}
`;

  const DEFAULTS = { hudScale: 1 };

  function ensureStyle(doc) {
    if (doc.getElementById && doc.getElementById("da-ui-style")) return;
    const el = doc.createElement("style");
    el.id = "da-ui-style";
    el.textContent = STYLE;
    if (doc.head && doc.head.appendChild) doc.head.appendChild(el);
    else if (doc.body && doc.body.appendChild) doc.body.appendChild(el);
  }

  function button(doc, parent, label, cls, onClick) {
    const b = doc.createElement("button");
    b.className = "da-btn" + (cls ? " " + cls : "");
    b.textContent = label;
    b.addEventListener("click", onClick || function () {});
    parent.appendChild(b);
    return b;
  }

  function create(env, opts) {
    const o = Object.assign({}, DEFAULTS, opts || {});
    const doc = (env && env.document) || (typeof document !== "undefined" ? document : null);
    const win = (env && env.window) || (typeof window !== "undefined" ? window : null);
    if (!doc) return null;
    ensureStyle(doc);

    const root = doc.getElementById("da-root") || doc.body;
    const shell = {
      hud: null, ctx: null, menu: null, pause: null, boot: null, toasts: [],
      buttons: {},
    };

    // ---- HUD canvas -----------------------------------------------------
    function mountHud() {
      if (shell.hud) return shell.hud;
      const c = doc.createElement("canvas");
      c.id = "da-hud";
      root.appendChild(c);
      shell.hud = c;
      shell.ctx = c.getContext("2d");
      resizeHud();
      return c;
    }

    function resizeHud() {
      if (!shell.hud) return;
      const dpr = Math.min(2, (win && win.devicePixelRatio) || 1);
      const w = (win && win.innerWidth) || 1280;
      const h = (win && win.innerHeight) || 720;
      shell.hud.width = Math.max(1, Math.round(w * dpr));
      shell.hud.height = Math.max(1, Math.round(h * dpr));
      shell.cssW = w; shell.cssH = h; shell.dpr = dpr;
      if (shell.ctx) { shell.ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }
    }

    // ---- boot screen ----------------------------------------------------
    function showBoot(label, pct) {
      if (!shell.boot) {
        const b = doc.createElement("div");
        b.id = "da-boot";
        b.className = "da-boot";
        const h1 = doc.createElement("h1"); h1.textContent = "Drive America"; b.appendChild(h1);
        const sub = doc.createElement("div"); sub.className = "sub"; sub.textContent = "Procedural American Open Road"; b.appendChild(sub);
        const bar = doc.createElement("div"); bar.className = "bar";
        const fill = doc.createElement("div"); fill.className = "fill"; fill.id = "da-boot-fill";
        bar.appendChild(fill); b.appendChild(bar);
        const st = doc.createElement("div"); st.className = "status"; st.id = "da-boot-status"; st.textContent = label || "Starting…";
        b.appendChild(st);
        root.appendChild(b);
        shell.boot = b;
      }
      const fill = doc.getElementById("da-boot-fill");
      if (fill && fill.style) fill.style.width = Math.max(0, Math.min(100, pct || 0)) + "%";
      const st = doc.getElementById("da-boot-status");
      if (st && label) st.textContent = label;
    }

    function hideBoot() {
      if (shell.boot && shell.boot.parentNode) shell.boot.parentNode.removeChild(shell.boot);
      shell.boot = null;
    }

    function showFatal(title, detail) {
      const s = doc.createElement("div");
      s.className = "da-scrim";
      const p = doc.createElement("div");
      p.className = "da-panel";
      const h = doc.createElement("h1"); h.textContent = title || "Unable to start";
      const d = doc.createElement("div"); d.className = "da-note"; d.textContent = detail || "";
      p.appendChild(h); p.appendChild(d);
      s.appendChild(p); root.appendChild(s);
      return s;
    }

    // ---- menu / pause ---------------------------------------------------
    function panel(id, title, subtitle) {
      const scrim = doc.createElement("div");
      scrim.className = "da-scrim";
      scrim.id = id;
      const p = doc.createElement("div");
      p.className = "da-panel";
      const h = doc.createElement("h1"); h.textContent = title; p.appendChild(h);
      if (subtitle) { const s = doc.createElement("div"); s.className = "sub"; s.textContent = subtitle; p.appendChild(s); }
      scrim.appendChild(p);
      root.appendChild(scrim);
      return { scrim: scrim, panel: p };
    }

    function choiceRow(parent, label, values, current, onPick) {
      const h = doc.createElement("h2"); h.textContent = label; parent.appendChild(h);
      const row = doc.createElement("div"); row.className = "da-row"; parent.appendChild(row);
      const btns = [];
      for (const v of values) {
        const b = button(doc, row, v.label, v.value === current ? "on" : "", function () {
          for (const other of btns) other.className = "da-btn";
          b.className = "da-btn on";
          onPick(v.value);
        });
        btns.push(b);
      }
      return btns;
    }

    function showMenu(cfg, handlers) {
      hideMenu();
      const p = panel("da-menu", "Drive America", "Procedural open-road driving");
      const h = doc.createElement("div");
      h.className = "da-row";
      button(doc, h, "Resume driving", "primary", handlers.resume);
      button(doc, h, "Restart drive", "", handlers.restart);
      p.panel.appendChild(h);

      choiceRow(p.panel, "Vehicle", cfg.vehicles, cfg.vehicleId, handlers.vehicle);

      const car = cfg.selectedVehicle;
      if (car) {
        const note = doc.createElement("div");
        note.className = "da-note";
        note.textContent = car.name + " — " + Math.round(car.mass) + " kg, " + Math.round(car.powerKw) +
          " kW, " + Math.round(car.topSpeedKmh) + " km/h (manufacturer specs are estimates: provenance labelled in the garage).";
        p.panel.appendChild(note);
      }

      choiceRow(p.panel, "Simulation profile", cfg.profiles, cfg.profile, handlers.profile);
      choiceRow(p.panel, "Graphics tier", cfg.tiers, cfg.tier, handlers.tier);
      choiceRow(p.panel, "Time of day", cfg.times, cfg.time, handlers.time);
      choiceRow(p.panel, "Weather", cfg.weathers, cfg.weather, handlers.weather);
      choiceRow(p.panel, "Camera", cfg.cameras, cfg.camera, handlers.camera);

      const keys = doc.createElement("div");
      keys.className = "da-note";
      keys.innerHTML = "";
      const lines = [
        ["Throttle", "↑ / W"], ["Brake", "↓ / S"], ["Steer", "← → / A D"],
        ["Handbrake", "Space"], ["Camera", "C"], ["Horn", "H"], ["Lights", "L"],
        ["Siren (when pursued)", "B"], ["Restart", "K"], ["Pause", "Esc"],
      ];
      const kb = doc.createElement("h2"); kb.textContent = "Controls"; p.panel.appendChild(kb);
      const wrap = doc.createElement("div"); wrap.className = "da-row"; p.panel.appendChild(wrap);
      for (const l of lines) {
        const span = doc.createElement("span");
        span.className = "da-note";
        span.textContent = l[0] + ": ";
        const code = doc.createElement("span");
        code.className = "da-kbd";
        code.textContent = l[1];
        span.appendChild(code);
        wrap.appendChild(span);
      }
      shell.menu = p.scrim;
      return p;
    }

    function hideMenu() {
      if (shell.menu && shell.menu.parentNode) shell.menu.parentNode.removeChild(shell.menu);
      shell.menu = null;
    }

    function showPause(info, handlers) {
      hidePause();
      const p = panel("da-pause", "Paused", info || "");
      const row = doc.createElement("div"); row.className = "da-row"; p.panel.appendChild(row);
      button(doc, row, "Resume", "primary", handlers.resume);
      button(doc, row, "Main menu / garage", "", handlers.menu);
      button(doc, row, "Restart drive", "", handlers.restart);
      shell.pause = p.scrim;
      return p;
    }

    function hidePause() {
      if (shell.pause && shell.pause.parentNode) shell.pause.parentNode.removeChild(shell.pause);
      shell.pause = null;
    }

    function toast(text, ms) {
      if (!text) return;
      shell.toasts.push({ text: text, until: (win && win.performance ? win.performance.now() : Date.now()) + (ms || 2600) });
      if (shell.toasts.length > 4) shell.toasts.shift();
    }

    // ---- HUD painting ---------------------------------------------------
    const hudState = { controller: null, fps: 60, _acc: 0, _frames: 0, mapZoom: 1 };

    function paint(input, session, dt) {
      const ctx = shell.ctx;
      if (!ctx) return null;
      const W = shell.cssW || 1280, H = shell.cssH || 720;
      ctx.clearRect(0, 0, W, H);
      if (!hudState.controller) hudState.controller = new DA.renderHUD.HUDController({ document: doc });
      const decision = hudState.controller.update({
        speedKmh: input.speedKmh, rpm: input.rpm, fuel: input.fuel,
        gear: input.gear, timeLabel: input.timeLabel,
      }, dt * 1000);
      const w = decision.widgets || {};

      // fps meter
      hudState._acc += dt; hudState._frames++;
      if (hudState._acc > 0.5) { hudState.fps = hudState._frames / hudState._acc; hudState._acc = 0; hudState._frames = 0; }

      drawCluster(ctx, W, H, w, input, session);
      drawTopBar(ctx, W, input, session);
      drawMinimap(ctx, session, input);
      drawToasts(ctx, W, H);
      return decision;
    }

    function arcGauge(ctx, cx, cy, r, value, min, max, label, color, redzone) {
      const geo = DA.renderHUD.gaugeArc(value, min, max, cx, cy, r);
      ctx.save();
      ctx.lineWidth = Math.max(3, r * 0.13);
      ctx.strokeStyle = "rgba(255,255,255,.13)";
      ctx.beginPath();
      ctx.arc(cx, cy, geo.radius || r, geo.start, geo.end);
      ctx.stroke();
      if (redzone) {
        const rz = DA.renderHUD.gaugeArc(min + (max - min) * redzone, min, max, cx, cy, r);
        ctx.strokeStyle = "rgba(220,70,70,.85)";
        ctx.beginPath();
        ctx.arc(cx, cy, (rz.radius || r), rz.start, rz.end);
        ctx.stroke();
      }
      ctx.strokeStyle = color;
      ctx.beginPath();
      ctx.arc(cx, cy, (geo.radius || r), geo.start, geo.start + (geo.end - geo.start) * geo.t);
      ctx.stroke();
      // needle
      const a = geo.start + (geo.end - geo.start) * geo.t;
      ctx.strokeStyle = "rgba(255,255,255,.9)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(a) * (geo.radius || r) * 0.86, cy + Math.sin(a) * (geo.radius || r) * 0.86);
      ctx.stroke();
      ctx.restore();
      void label;
    }

    function drawCluster(ctx, W, H, widgets, input, session) {
      const scale = Math.min(1, Math.max(0.62, Math.min(W, H) / 720));
      const r = 74 * scale;
      const cy = H - r - 26;
      const cx = W - r - 34;
      ctx.save();
      ctx.fillStyle = "rgba(8,12,18,.55)";
      roundRect(ctx, cx - r - 18, cy - r - 26, (r + 18) * 2, r * 2 + 44, 14);
      ctx.fill();

      arcGauge(ctx, cx, cy, r, widgets.rpm || 0, 0, 7000, "rpm", "rgba(255,176,64,.95)", 0.9);
      arcGauge(ctx, cx - (r * 2 + 44) * 0.92, cy, r, widgets.speedKmh || 0, 0, 240, "km/h", "rgba(110,205,255,.95)", 0);

      // digital readouts
      ctx.textAlign = "center";
      ctx.fillStyle = "#eaf2fb";
      ctx.font = "600 " + Math.round(26 * scale) + "px system-ui, sans-serif";
      ctx.fillText(Math.round(widgets.speedKmh || 0) + "", cx - (r * 2 + 44) * 0.92, cy + 6);
      ctx.font = Math.round(11 * scale) + "px system-ui, sans-serif";
      ctx.fillStyle = "#9fb6cc";
      ctx.fillText("km/h", cx - (r * 2 + 44) * 0.92, cy + 22);
      ctx.font = "600 " + Math.round(20 * scale) + "px system-ui, sans-serif";
      ctx.fillStyle = (widgets.rpm || 0) > 6300 ? "#ff8a8a" : "#eaf2fb";
      ctx.fillText(Math.round(widgets.rpm || 0) + "", cx, cy + 4);
      ctx.font = Math.round(11 * scale) + "px system-ui, sans-serif";
      ctx.fillStyle = "#9fb6cc";
      ctx.fillText("rpm", cx, cy + 20);

      const gear = DA.cockpit ? DA.cockpit.gearLabel(input.gear) : String(input.gear);
      ctx.font = "700 " + Math.round(30 * scale) + "px system-ui, sans-serif";
      ctx.fillStyle = "#8ff0b6";
      ctx.fillText(gear, cx - (r * 2 + 44) * 0.46, cy + 10);
      ctx.font = Math.round(10 * scale) + "px system-ui, sans-serif";
      ctx.fillStyle = "#9fb6cc";
      ctx.fillText("GEAR", cx - (r * 2 + 44) * 0.46, cy + 26);

      // fuel + temperature bars
      const bar = DA.renderHUD.barRect(widgets.fuel || 0, 0, 100, 0, 0, 120 * scale, 7);
      const bx = cx - (r * 2 + 44) * 1.4, by = cy - r - 8;
      ctx.fillStyle = "rgba(255,255,255,.12)";
      ctx.fillRect(bx, by, bar.width / (120 * scale) * (120 * scale), bar.height);
      ctx.fillStyle = (widgets.fuel || 0) < 15 ? "#ff7a7a" : "#7fd6a6";
      ctx.fillRect(bx, by, (widgets.fuel || 0) / 100 * (120 * scale), bar.height);
      ctx.font = Math.round(10 * scale) + "px system-ui, sans-serif";
      ctx.textAlign = "left";
      ctx.fillStyle = "#9fb6cc";
      ctx.fillText("FUEL", bx, by - 5);
      const tw = (input.temperature || 90);
      ctx.fillStyle = tw > 108 ? "#ff9c5a" : "rgba(255,255,255,.16)";
      ctx.fillRect(bx + 140 * scale, by, (Math.min(130, Math.max(60, tw)) - 60) / 70 * (60 * scale), bar.height);
      ctx.fillStyle = "#9fb6cc";
      ctx.fillText("TEMP", bx + 140 * scale, by - 5);

      // warning lamps
      const lamps = [];
      if (session && session.sim && session.sim.state.brake > 0.05) lamps.push(["BRAKE", "#ff6b6b"]);
      if (input.wanted > 0) lamps.push(["POLICE " + "★".repeat(Math.min(3, input.wanted)), "#7ab8ff"]);
      if (session && session.busted) lamps.push(["BUSTED", "#ff6b6b"]);
      if (session && session.damage > 0.25) lamps.push(["DAMAGE " + Math.round(session.damage * 100) + "%", "#ffb454"]);
      if (input.weather && input.weather !== "clear") lamps.push([input.weather.toUpperCase(), "#9fd0e8"]);
      ctx.font = "600 " + Math.round(11 * scale) + "px system-ui, sans-serif";
      ctx.textAlign = "center";
      for (let i = 0; i < lamps.length; i++) {
        ctx.fillStyle = lamps[i][1];
        ctx.fillText(lamps[i][0], cx - (r * 2 + 44) * 0.46, cy + r + 26 + i * 15);
      }
      ctx.restore();
    }

    function drawTopBar(ctx, W, input, session) {
      ctx.save();
      ctx.textAlign = "center";
      const speed = Math.round(input.speedKmh || 0);
      const limit = input.speedLimit ? Math.round(input.speedLimit * 3.6) : null;
      // speed-limit sign
      if (limit) {
        const x = W / 2, y = 20, w = 62, h = 78;
        ctx.fillStyle = "rgba(255,255,255,.94)";
        roundRect(ctx, x - w / 2, y, w, h, 6); ctx.fill();
        ctx.fillStyle = "#111";
        ctx.fillRect(x - w / 2 + 4, y + 4, w - 8, h - 8);
        ctx.fillStyle = "#fff";
        ctx.font = "600 10px system-ui, sans-serif";
        ctx.fillText("SPEED", x, y + 20);
        ctx.fillText("LIMIT", x, y + 32);
        ctx.font = "700 26px system-ui, sans-serif";
        ctx.fillText(String(limit), x, y + 60);
        if (speed > limit + 5) {
          ctx.strokeStyle = "rgba(255,90,90,.9)";
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(x - w / 2 + 2, y + h - 12); ctx.lineTo(x + w / 2 - 2, y + 12);
          ctx.stroke();
        }
      }
      // clock + distance
      ctx.fillStyle = "rgba(230,240,250,.85)";
      ctx.font = "600 15px system-ui, sans-serif";
      ctx.textAlign = "right";
      ctx.fillText((input.timeLabel || "") + "   " + ((input.distance || 0) / 1000).toFixed(2) + " km", W - 18, 26);
      ctx.font = "12px system-ui, sans-serif";
      ctx.fillStyle = "rgba(160,185,210,.8)";
      ctx.fillText(Math.round(hudState.fps) + " fps   " + (session && session.rendererStats ? session.rendererStats.drawCalls + " dc" : ""), W - 18, 46);
      ctx.restore();
    }

    function drawMinimap(ctx, session, input) {
      if (!session || !session.mapData) return;
      const size = Math.min(190, Math.max(120, (shell.cssW || 1280) * 0.16));
      const x = 18, y = (shell.cssH || 720) - size - 18;
      const data = session.mapData();
      const range = 520 / hudState.mapZoom;
      ctx.save();
      ctx.fillStyle = "rgba(8,12,18,.62)";
      roundRect(ctx, x, y, size, size, 12); ctx.fill();
      ctx.strokeStyle = "rgba(140,180,230,.28)";
      ctx.lineWidth = 1;
      roundRect(ctx, x + 0.5, y + 0.5, size - 1, size - 1, 12); ctx.stroke();
      ctx.beginPath();
      ctx.rect(x, y, size, size);
      ctx.clip();
      const cx = x + size / 2, cy = y + size / 2;
      const k = (size / 2) / range;
      // roads
      ctx.strokeStyle = "rgba(190,205,225,.55)";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (const seg of data.segments) {
        const ax = cx + (seg.from.x - data.player.x) * k, ay = cy + (seg.from.y - data.player.z) * k;
        const bx = cx + (seg.to.x - data.player.x) * k, by = cy + (seg.to.y - data.player.z) * k;
        if ((ax < x - 20 && bx < x - 20) || (ax > x + size + 20 && bx > x + size + 20)) continue;
        if ((ay < y - 20 && by < y - 20) || (ay > y + size + 20 && by > y + size + 20)) continue;
        ctx.moveTo(ax, ay); ctx.lineTo(bx, by);
      }
      ctx.stroke();
      // traffic + police
      for (const car of data.traffic) {
        const px = cx + (car.position[0] - data.player.x) * k, py = cy + (car.position[2] - data.player.z) * k;
        ctx.fillStyle = "rgba(150,200,255,.85)";
        ctx.fillRect(px - 1.5, py - 1.5, 3, 3);
      }
      for (const cop of data.police) {
        const px = cx + (cop.position[0] - data.player.x) * k, py = cy + (cop.position[2] - data.player.z) * k;
        ctx.fillStyle = cop.siren ? "#ff5d5d" : "#5da8ff";
        ctx.beginPath(); ctx.arc(px, py, 3.2, 0, Math.PI * 2); ctx.fill();
      }
      // player arrow (heading: forward = (-sin h, -cos h))
      const h = data.player.heading || 0;
      ctx.translate(cx, cy);
      ctx.rotate(Math.atan2(-Math.sin(h), -Math.cos(h)) * -1);
      ctx.fillStyle = "#8ff0b6";
      ctx.beginPath();
      ctx.moveTo(0, -7); ctx.lineTo(5, 6); ctx.lineTo(0, 3); ctx.lineTo(-5, 6);
      ctx.closePath(); ctx.fill();
      ctx.restore();
      // north marker
      ctx.save();
      ctx.fillStyle = "rgba(200,220,240,.75)";
      ctx.font = "600 10px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("N", x + size / 2, y + 12);
      ctx.restore();
      void input;
    }

    function drawToasts(ctx, W, H) {
      const now = (win && win.performance ? win.performance.now() : Date.now());
      shell.toasts = shell.toasts.filter((t) => t.until > now);
      ctx.save();
      ctx.textAlign = "center";
      for (let i = 0; i < shell.toasts.length; i++) {
        const t = shell.toasts[i];
        const a = Math.min(1, (t.until - now) / 600);
        ctx.fillStyle = "rgba(8,12,18," + (0.7 * a).toFixed(2) + ")";
        const y = H * 0.22 + i * 34;
        roundRect(ctx, W / 2 - 190, y - 20, 380, 30, 8); ctx.fill();
        ctx.fillStyle = "rgba(235,245,255," + a.toFixed(2) + ")";
        ctx.font = "600 14px system-ui, sans-serif";
        ctx.fillText(t.text, W / 2, y);
      }
      ctx.restore();
    }

    function roundRect(ctx, x, y, w, h, r) {
      if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); return; }
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
      ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.closePath();
    }

    return {
      options: o, shell: shell, hudState: hudState,
      mountHud, resizeHud, showBoot, hideBoot, showFatal,
      showMenu, hideMenu, showPause, hidePause, toast, paint,
      setZoom(z) { hudState.mapZoom = Math.max(0.5, Math.min(3, z || 1)); },
      get zoom() { return hudState.mapZoom; },
    };
  }

  return { create, DEFAULTS, STYLE };
})();
