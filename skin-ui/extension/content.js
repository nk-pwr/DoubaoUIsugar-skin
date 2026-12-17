(() => {
  "use strict";
  if (window.top !== window) return;
  if (window.__dbSkinLoaded) return;
  window.__dbSkinLoaded = true;

  const TIERS = [
    { name: "呆豆", file: "01-呆豆.png" },
    { name: "乖豆", file: "02-乖豆.png" },
    { name: "懂豆", file: "03-懂豆.png" },
    { name: "学豆", file: "04-学豆.png" },
    { name: "豆神", file: "05-豆神.png" }
  ];

  // 极光青蓝 -> 紫罗兰全程渐变色板
  const PALETTE = [
    [56, 189, 248],
    [59, 130, 246],
    [99, 102, 241],
    [139, 92, 246],
    [192, 132, 252]
  ];

  const SPRING_K = 520;
  const SPRING_D = 38;
  const STORAGE_KEY = "db_skin_tier";

  let current = 2;
  try {
    const saved = Number(localStorage.getItem(STORAGE_KEY));
    if (Number.isInteger(saved) && saved >= 0 && saved < TIERS.length) current = saved;
  } catch (e) {}

  let pos = current / (TIERS.length - 1);
  let targetPos = pos;
  let velocity = 0;
  let dragging = false;
  let open = false;
  let lockedTier = -1;

  // DOM 引用
  let chip = null;
  let chipVal = null;
  let popover = null;
  let tierNameEl = null;
  let horizonGlow = null;
  let sliderZone = null;
  let track = null;
  let fillEl = null;
  let thumbEl = null;
  let canvas = null;
  let ctx = null;
  let riderImgs = [];
  let tickDots = [];

  // Canvas 像素能量矩阵状态
  let cw = 306;
  let ch = 24;
  let dpr = Math.min(2, window.devicePixelRatio || 1);
  let cols = 76;
  let rows = 6;
  let bursts = [];
  let rafId = 0;
  let prevFrameTime = 0;

  // 布局调度与观察器（避免流式输出期间每帧强制重排）
  let observedInput = null;
  let inputResizeObserver = null;
  let layoutRaf = 0;
  let mutationTimer = 0;
  let lastInputRectKey = "";
  const prefersReducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const assetUrl = (f) => {
    try { return chrome.runtime.getURL("assets/" + f); }
    catch (e) { return "assets/" + f; }
  };

  const lerp = (a, b, t) => a + (b - a) * t;

  function samplePalette(t) {
    const scaled = Math.max(0, Math.min(1, t)) * (PALETTE.length - 1);
    const i0 = Math.floor(scaled);
    const i1 = Math.min(PALETTE.length - 1, i0 + 1);
    const frac = scaled - i0;
    const c0 = PALETTE[i0];
    const c1 = PALETTE[i1];
    return [
      Math.round(lerp(c0[0], c1[0], frac)),
      Math.round(lerp(c0[1], c1[1], frac)),
      Math.round(lerp(c0[2], c1[2], frac))
    ];
  }

  function brighten(c, factor) {
    return [
      Math.min(255, Math.round(c[0] + (255 - c[0]) * factor)),
      Math.min(255, Math.round(c[1] + (255 - c[1]) * factor)),
      Math.min(255, Math.round(c[2] + (255 - c[2]) * factor))
    ];
  }

  const rgbStr = (c) => `${c[0]}, ${c[1]}, ${c[2]}`;
  const rgbCss = (c) => `rgb(${c[0]}, ${c[1]}, ${c[2]})`;

  function buildTrackGradient(t) {
    const c0 = samplePalette(0);
    const cMid = samplePalette(t * 0.5);
    const c1 = samplePalette(t);
    return `linear-gradient(90deg, ${rgbCss(c0)} 0%, ${rgbCss(cMid)} 55%, ${rgbCss(c1)} 100%)`;
  }

  function retrigger(el, cls) {
    if (!el || prefersReducedMotion) return;
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
  }

  function persistTier(i) {
    try { localStorage.setItem(STORAGE_KEY, String(i)); } catch (e) {}
  }

  function syncChipColor(p) {
    if (!chip) return;
    const col = samplePalette(p);
    chip.style.setProperty("--chip-accent", rgbCss(col));
    chip.style.setProperty("--chip-accent-rgb", rgbStr(col));
  }

  function triggerCrispTierChange(nextTier, withDetentFx) {
    current = Math.max(0, Math.min(TIERS.length - 1, nextTier));
    persistTier(current);

    if (chipVal) chipVal.textContent = TIERS[current].name;
    if (tierNameEl) tierNameEl.textContent = TIERS[current].name;
    if (sliderZone) sliderZone.setAttribute("aria-valuenow", String(current));

    riderImgs.forEach((img, idx) => {
      img.classList.toggle("active", idx === current);
    });

    if (withDetentFx) {
      retrigger(tierNameEl, "crisp-enter");
      retrigger(horizonGlow, "pulse");
      retrigger(thumbEl, "bump");
      if (tickDots[current]) retrigger(tickDots[current], "ping");
    }
  }

  function initBursts() {
    bursts = [];
    for (let i = 0; i < 8; i++) {
      bursts.push({
        col: Math.random() * cols,
        row: Math.random() * rows,
        phase: Math.random() * Math.PI * 2,
        speed: 1.1 + Math.random() * 1.3,
        radius: 6 + Math.random() * 10
      });
    }
  }

  function resizeCanvas() {
    if (!canvas || !ctx) return;
    const r = canvas.getBoundingClientRect();
    if (r.width < 10 || r.height < 10) return;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    cw = r.width;
    ch = r.height;
    canvas.width = Math.round(cw * dpr);
    canvas.height = Math.round(ch * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cols = Math.max(20, Math.floor(cw / 4));
    rows = Math.max(4, Math.floor(ch / 4));
    initBursts();
  }

  function drawRoundedRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
    ctx.fill();
  }

  function renderPixelMatrix(nowSec, dt, p, thumbCenterPx) {
    if (!ctx) return;
    ctx.clearRect(0, 0, cw, ch);

    const pitch = 4;
    const cellSize = 3;
    const offsetY = (ch - rows * pitch) / 2;
    const speedScale = prefersReducedMotion ? 0 : (0.55 + p * 0.95);

    for (let b = 0; b < bursts.length; b++) {
      const br = bursts[b];
      br.phase += dt * br.speed * speedScale;
      if (br.phase > Math.PI * 2) {
        br.phase -= Math.PI * 2;
        br.col = Math.random() * cols;
        br.row = Math.random() * rows;
      }
    }

    const activeEdgeX = Math.max(16, thumbCenterPx + 2);

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = c * pitch + 0.5;
        const y = offsetY + r * pitch + 0.5;
        const u = c / Math.max(1, cols - 1);
        const cellBase = samplePalette(u);
        const hash = Math.sin(c * 12.9898 + r * 78.233) * 43758.5453;
        const noise = hash - Math.floor(hash);

        if (x <= activeEdgeX) {
          let wave = 0;
          if (!prefersReducedMotion) {
            for (let b = 0; b < bursts.length; b++) {
              const br = bursts[b];
              const dist = Math.abs(c - br.col) + Math.abs(r - br.row) * 2.1;
              const front = (br.phase / (Math.PI * 2)) * br.radius * 2.1;
              const delta = Math.abs(dist - front);
              if (delta < 2.6) {
                wave += (1 - delta / 2.6) * Math.sin(br.phase * 0.5);
              }
            }
          }

          const distToThumb = Math.max(0, (activeEdgeX - x) / Math.max(40, activeEdgeX));
          const thumbHot = Math.pow(1 - Math.min(1, distToThumb), 1.6) * 0.35;
          let energy = 0.28 + p * 0.32 + thumbHot + wave * (0.24 + p * 0.26) + (noise - 0.5) * 0.22;
          energy = Math.max(0, Math.min(1, energy));

          const step = Math.min(4, Math.floor(energy * 5));
          const hotBoost = step === 4 ? 0.52 : step === 3 ? 0.24 : 0;
          const colRgb = hotBoost > 0 ? brighten(cellBase, hotBoost) : cellBase;

          const breathe = (!prefersReducedMotion && step === 4)
            ? (0.76 + 0.24 * Math.sin(nowSec * 5.0 + c * 0.4 + r))
            : 1;
          const alpha = Math.min(0.96, (0.42 + step * 0.13) * breathe);

          ctx.fillStyle = `rgba(${colRgb[0]},${colRgb[1]},${colRgb[2]},${alpha.toFixed(3)})`;
          drawRoundedRect(x, y, cellSize, cellSize, 0.9);
        } else {
          const subtle = 0.11 + noise * 0.09 + (1 - u) * 0.04;
          ctx.fillStyle = `rgba(${cellBase[0]},${cellBase[1]},${cellBase[2]},${subtle.toFixed(3)})`;
          drawRoundedRect(x, y, cellSize, cellSize, 0.9);
        }
      }
    }
  }

  function renderFrame(p, nowSec, dt) {
    if (!popover || !track || !thumbEl || !fillEl) return;
    const clamped = Math.max(0, Math.min(1, p));
    const trackW = track.clientWidth || 308;
    const thumbCenter = 10 + (trackW - 20) * clamped;

    thumbEl.style.left = thumbCenter.toFixed(2) + "px";
    fillEl.style.width = Math.max(20, thumbCenter + 6).toFixed(2) + "px";
    fillEl.style.background = buildTrackGradient(clamped);

    const curColor = samplePalette(clamped);
    const rgb = rgbStr(curColor);
    const css = rgbCss(curColor);

    popover.style.setProperty("--db-accent-rgb", rgb);
    popover.style.setProperty("--db-accent-hex", css);
    syncChipColor(clamped);

    const exactStep = clamped * (TIERS.length - 1);
    tickDots.forEach((dot, idx) => {
      dot.classList.toggle("passed", idx <= exactStep + 0.05);
    });

    const nearest = Math.round(exactStep);
    if (lockedTier === -1 && nearest !== current) {
      triggerCrispTierChange(nearest, true);
    }

    renderPixelMatrix(nowSec, dt, clamped, thumbCenter);
  }

  function tickLoop(now) {
    if (!open) {
      rafId = 0;
      return;
    }
    const dt = prevFrameTime ? Math.min(0.05, (now - prevFrameTime) / 1000) : 0.016;
    prevFrameTime = now;

    if (dragging) {
      const alpha = 1 - Math.exp(-dt * 45);
      pos += (targetPos - pos) * alpha;
      velocity = 0;
    } else if (prefersReducedMotion) {
      pos = targetPos;
      velocity = 0;
    } else {
      let remain = dt;
      const step = 0.006;
      while (remain > 0) {
        const h = Math.min(step, remain);
        const force = (targetPos - pos) * SPRING_K - velocity * SPRING_D;
        velocity += force * h;
        pos += velocity * h;
        remain -= h;
      }
      if (Math.abs(targetPos - pos) < 0.0004 && Math.abs(velocity) < 0.001) {
        pos = targetPos;
        velocity = 0;
        lockedTier = -1;
      }
    }

    renderFrame(pos, now / 1000, dt);
    rafId = requestAnimationFrame(tickLoop);
  }

  function startLoop() {
    if (rafId) return;
    prevFrameTime = performance.now();
    rafId = requestAnimationFrame(tickLoop);
  }

  function stopLoop() {
    if (!rafId) return;
    cancelAnimationFrame(rafId);
    rafId = 0;
  }

  function createChip() {
    const el = document.createElement("button");
    el.id = "db-skin-chip";
    el.type = "button";
    el.setAttribute("aria-expanded", "false");
    el.innerHTML = `<span class="db-chip-k">思考强度</span><span class="db-chip-v"></span><span class="db-chip-caret"></span>`;
    chipVal = el.querySelector(".db-chip-v");
    chipVal.textContent = TIERS[current].name;
    el.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      setOpen(!open);
    });
    return el;
  }

  function createPopover() {
    const el = document.createElement("div");
    el.id = "db-skin-popover";
    el.innerHTML = `
      <div class="db-ambient"></div>
      <div class="db-head">
        <div class="db-tier-name"></div>
      </div>
      <div class="db-rider-stage"></div>
      <div class="db-slider-zone" role="slider" aria-label="思考强度" aria-valuemin="0" aria-valuemax="${TIERS.length - 1}" aria-valuenow="${current}" tabindex="0">
        <div class="db-horizon-glow"></div>
        <div class="db-track">
          <div class="db-fill-clip"><div class="db-fill"></div></div>
          <canvas class="db-fx-canvas"></canvas>
          <div class="db-ticks" aria-hidden="true"></div>
          <div class="db-thumb" aria-hidden="true"></div>
        </div>
      </div>
    `;

    tierNameEl = el.querySelector(".db-tier-name");
    horizonGlow = el.querySelector(".db-horizon-glow");
    sliderZone = el.querySelector(".db-slider-zone");
    track = el.querySelector(".db-track");
    fillEl = el.querySelector(".db-fill");
    thumbEl = el.querySelector(".db-thumb");
    canvas = el.querySelector(".db-fx-canvas");
    ctx = canvas.getContext("2d");

    const riderStage = el.querySelector(".db-rider-stage");
    riderImgs = TIERS.map((t, idx) => {
      const img = document.createElement("img");
      img.className = "db-rider-img" + (idx === current ? " active" : "");
      img.src = assetUrl(t.file);
      img.alt = t.name;
      img.decoding = "async";
      img.draggable = false;
      riderStage.appendChild(img);
      return img;
    });

    const ticksEl = el.querySelector(".db-ticks");
    tickDots = TIERS.map((_, i) => {
      const dot = document.createElement("span");
      dot.className = "db-tick-dot";
      dot.style.left = `calc(10px + (100% - 20px) * ${i / (TIERS.length - 1)})`;
      ticksEl.appendChild(dot);
      return dot;
    });

    const fractionFromClientX = (clientX) => {
      const r = track.getBoundingClientRect();
      const inner = Math.max(1, r.width - 20);
      return Math.max(0, Math.min(1, (clientX - r.left - 10) / inner));
    };

    track.addEventListener("pointerdown", (e) => {
      dragging = true;
      lockedTier = -1;
      track.classList.add("dragging");
      try { track.setPointerCapture(e.pointerId); } catch (err) {}
      targetPos = fractionFromClientX(e.clientX);
      pos = targetPos;
      velocity = 0;
    });

    track.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      targetPos = fractionFromClientX(e.clientX);
    });

    const endDrag = () => {
      if (!dragging) return;
      dragging = false;
      track.classList.remove("dragging");
      const nearest = Math.round(pos * (TIERS.length - 1));
      lockedTier = nearest;
      targetPos = nearest / (TIERS.length - 1);
      if (nearest !== current) triggerCrispTierChange(nearest, true);
    };
    track.addEventListener("pointerup", endDrag);
    track.addEventListener("pointercancel", endDrag);

    const jumpToTier = (idx) => {
      const clampedIdx = Math.max(0, Math.min(TIERS.length - 1, idx));
      lockedTier = clampedIdx;
      targetPos = clampedIdx / (TIERS.length - 1);
      if (prefersReducedMotion || !open) {
        pos = targetPos;
        velocity = 0;
        lockedTier = -1;
      }
      if (clampedIdx !== current) triggerCrispTierChange(clampedIdx, true);
    };

    sliderZone.addEventListener("keydown", (e) => {
      if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
        e.preventDefault(); e.stopPropagation(); jumpToTier(current - 1);
      } else if (e.key === "ArrowRight" || e.key === "ArrowUp") {
        e.preventDefault(); e.stopPropagation(); jumpToTier(current + 1);
      } else if (e.key === "Home") {
        e.preventDefault(); e.stopPropagation(); jumpToTier(0);
      } else if (e.key === "End") {
        e.preventDefault(); e.stopPropagation(); jumpToTier(TIERS.length - 1);
      } else if (/^[1-5]$/.test(e.key)) {
        e.preventDefault(); e.stopPropagation(); jumpToTier(Number(e.key) - 1);
      }
    });

    tierNameEl.textContent = TIERS[current].name;
    return el;
  }

  function setOpen(v) {
    open = !!v;
    if (!chip || !popover) return;
    chip.classList.toggle("open", open);
    chip.setAttribute("aria-expanded", String(open));
    popover.classList.toggle("open", open);
    if (open) {
      pos = current / (TIERS.length - 1);
      targetPos = pos;
      velocity = 0;
      layout();
      resizeCanvas();
      renderFrame(pos, performance.now() / 1000, 0.016);
      startLoop();
    } else {
      dragging = false;
      if (track) track.classList.remove("dragging");
      stopLoop();
    }
  }

  function ensureElements() {
    if (!document.body) return;
    if (!chip || !document.body.contains(chip)) {
      chip = createChip();
      document.body.appendChild(chip);
      syncChipColor(current / (TIERS.length - 1));
    }
    if (!popover || !document.body.contains(popover)) {
      popover = createPopover();
      document.body.appendChild(popover);
    }
  }

  function isUsableElement(el) {
    if (!el || !el.getBoundingClientRect) return false;
    const r = el.getBoundingClientRect();
    if (r.width < 80 || r.height < 24) return false;
    if (r.bottom < 0 || r.top > window.innerHeight) return false;
    try {
      const style = window.getComputedStyle(el);
      return style.display !== "none" && style.visibility !== "hidden" && Number(style.opacity || "1") > 0.05;
    } catch (e) {
      return true;
    }
  }

  function findModelSelector(input) {
    if (!input || !input.querySelectorAll) return null;
    const ir = input.getBoundingClientRect();
    const buttons = [...input.querySelectorAll('button,[role="button"]')].filter((b) => {
      const r = b.getBoundingClientRect();
      return r.width > 20 && r.height > 16 && b.getClientRects().length > 0;
    });
    if (!buttons.length) return null;
    const hint = /快速|专家|思考|工作任务|DeepSeek|Kimi|GLM|Qwen|豆包|模型|工作/;
    const bad = /更多|发送|语音|按住|关闭|新建|上传|文件/;
    const scored = buttons.map((b) => {
      const r = b.getBoundingClientRect();
      const text = (b.innerText || b.getAttribute("aria-label") || "").trim().replace(/\s+/g, " ");
      let score = 0;
      if (hint.test(text)) score += 10;
      if (r.left > ir.left + ir.width * 0.45) score += 8;
      if (bad.test(text)) score -= 20;
      if (text.length <= 24) score += 2;
      return { b, r, text, score };
    }).filter((x) => x.text && x.score > 0);
    scored.sort((a, b2) => b2.score - a.score || b2.r.right - a.r.right);
    return scored.length ? scored[0].b : null;
  }

  function findComposerBox(editor) {
    let node = editor;
    let best = null;
    let bestScore = -Infinity;

    for (let depth = 0; depth <= 8 && node; depth += 1, node = node.parentElement) {
      const r = node.getBoundingClientRect();
      if (r.width < 240 || r.height < 44 || r.bottom < window.innerHeight * 0.45) continue;
      if (!node.querySelector('textarea,[contenteditable="true"],[data-testid="chat_input_input"]')) continue;

      const buttonCount = node.querySelectorAll('button,[role="button"]').length;
      let score = Math.min(buttonCount, 12) * 4;
      if (findModelSelector(node)) score += 30;
      if (r.bottom > window.innerHeight - 240) score += 20;
      if (r.width <= 980) score += 12;
      score -= depth * 1.5;

      if (score > bestScore) {
        bestScore = score;
        best = node;
      }
    }
    return best;
  }

  function findChatInput() {
    const direct = document.querySelector('[data-testid="chat_input"]');
    if (isUsableElement(direct)) return direct;

    const inner = document.querySelector('[data-testid="chat_input_input"]');
    if (isUsableElement(inner)) return findComposerBox(inner) || inner;

    const candidates = [...document.querySelectorAll('textarea,[contenteditable="true"]')]
      .filter(isUsableElement)
      .filter((el) => el.getBoundingClientRect().bottom > window.innerHeight * 0.45)
      .sort((a, b) => {
        const ra = a.getBoundingClientRect();
        const rb = b.getBoundingClientRect();
        const scoreA = ra.width * ra.height + ra.bottom * ra.width;
        const scoreB = rb.width * rb.height + rb.bottom * rb.width;
        return scoreB - scoreA;
      });

    if (candidates[0]) return findComposerBox(candidates[0]) || candidates[0];
    return null;
  }

  function observeInput(input) {
    if (observedInput === input) return;
    if (inputResizeObserver) {
      try { inputResizeObserver.disconnect(); } catch (e) {}
    }
    observedInput = input;
    if (input && typeof ResizeObserver !== "undefined") {
      inputResizeObserver = new ResizeObserver(() => scheduleLayout());
      inputResizeObserver.observe(input);
    }
  }

  function layout() {
    layoutRaf = 0;
    ensureElements();
    if (!chip || !popover) return;

    const input = findChatInput();
    observeInput(input);

    if (!input) {
      chip.style.display = "none";
      if (open) setOpen(false);
      return;
    }

    const ir = input.getBoundingClientRect();
    if (ir.width < 10 || ir.height < 10) {
      chip.style.display = "none";
      if (open) setOpen(false);
      return;
    }

    let anchor = findModelSelector(input);
    let ar = anchor ? anchor.getBoundingClientRect() : null;
    if (!ar || ar.left < ir.left + ir.width * 0.35) {
      anchor = null;
      ar = null;
    }

    chip.style.display = "inline-flex";
    const chipW = chip.offsetWidth || 104;
    const chipH = chip.offsetHeight || 30;
    const rawRight = ar
      ? window.innerWidth - ar.left + 8
      : window.innerWidth - ir.right;
    const maxRight = Math.max(8, window.innerWidth - chipW - 8);
    chip.style.right = Math.max(8, Math.min(maxRight, Math.round(rawRight))) + "px";

    let rawTop = ar
      ? ar.top + (ar.height - chipH) / 2
      : ir.top - chipH - 8;
    if (!ar && rawTop < 8) rawTop = ir.bottom - chipH - 8;
    chip.style.top = Math.max(8, Math.min(window.innerHeight - chipH - 8, Math.round(rawTop))) + "px";

    if (open) {
      const cr = chip.getBoundingClientRect();
      const pr = popover.getBoundingClientRect();
      const pw = pr.width || 348;
      const ph = pr.height || 292;
      let left = cr.right - pw;
      left = Math.max(12, Math.min(window.innerWidth - pw - 12, left));
      popover.style.left = Math.round(left) + "px";

      // 视口上下空间检测：优先向上弹出，上方空间不足时自动翻转至下方
      const spaceAbove = cr.top - 12;
      const spaceBelow = window.innerHeight - cr.bottom - 12;
      if (spaceAbove < ph && spaceBelow > spaceAbove) {
        popover.classList.add("below");
        popover.style.bottom = "auto";
        popover.style.top = Math.round(cr.bottom + 10) + "px";
      } else {
        popover.classList.remove("below");
        popover.style.top = "auto";
        popover.style.bottom = Math.round(window.innerHeight - cr.top + 10) + "px";
      }
    }
  }

  function scheduleLayout() {
    if (layoutRaf) return;
    layoutRaf = requestAnimationFrame(layout);
  }

  document.addEventListener("click", (e) => {
    if (!open) return;
    if (chip && chip.contains(e.target)) return;
    if (popover && popover.contains(e.target)) return;
    setOpen(false);
  }, true);

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && open) setOpen(false);
  }, true);

  // 节流监听 DOM 变更，避免豆包流式输出时每帧强制重排
  const observer = new MutationObserver(() => {
    if (mutationTimer) return;
    mutationTimer = window.setTimeout(() => {
      mutationTimer = 0;
      const curInput = findChatInput();
      if (curInput !== observedInput || !chip || !document.body.contains(chip)) {
        scheduleLayout();
      }
    }, 180);
  });
  observer.observe(document.documentElement, { childList: true, subtree: true });

  window.addEventListener("resize", () => {
    scheduleLayout();
    if (open) requestAnimationFrame(resizeCanvas);
  }, { passive: true });

  document.addEventListener("scroll", () => {
    if (!observedInput) return;
    if (open) {
      scheduleLayout();
      return;
    }
    const r = observedInput.getBoundingClientRect();
    const key = `${Math.round(r.left)},${Math.round(r.top)},${Math.round(r.right)},${Math.round(r.bottom)}`;
    if (key !== lastInputRectKey) {
      lastInputRectKey = key;
      scheduleLayout();
    }
  }, { passive: true, capture: true });

  ensureElements();
  scheduleLayout();
  window.setInterval(scheduleLayout, 1500);
})();
