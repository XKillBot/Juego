'use strict';
/* =====================================================================
 * FapWall Customizer — sistema de personalización
 * Réplica funcional (original, HTML/JS) de la arquitectura hallada en el
 * APK de FapWall v0.7 (ver docs/apk-analysis.md):
 *   · color del modelo base      → character_tone / *_colorize
 *   · proporciones               → *_settings (scale_x / scale_y / …)
 *   · ropa/accesorios encima     → capas *_over + painter masks
 *   · imagen en la pared         → ViewBackground_Painter_Mask / photo_*
 *   · ranuras de personaje       → presets DefineBinaryData
 * ===================================================================== */

/* ---------------- constantes de diseño ---------------- */
const DESIGN_W = 450;
const DESIGN_H = 640;
const FLOOR_Y = 560;               // línea de suelo (12.5 % inferior)
const STORAGE_KEY = 'fapwall.customizer.v1';

const DEFAULT_BASE = {
  color: '#e8b98a',
  height: 1, head: 1, torsoW: 1, torsoH: 1, arms: 1, legs: 1, limbs: 1
};

const BASE_LABELS = {
  height: 'Altura', head: 'Cabeza', torsoW: 'Torso (ancho)', torsoH: 'Torso (largo)',
  arms: 'Brazos', legs: 'Piernas', limbs: 'Grosor'
};

const PALETTE = [
  '#1a1a1a', '#ffffff', '#e74c3c', '#e67e22', '#f1c40f',
  '#2ecc71', '#3498db', '#9b59b6', '#e8b98a'
];

/* ---------------- estado ---------------- */
let base = { ...DEFAULT_BASE };
let wall = { src: null, scale: 1, fit: 'cover' };
let strokes = [];   // { type:'brush'|'erase', color, size, points:[[x,y],…] }
let brush = { color: '#1a1a1a', size: 12, mode: 'brush' };

let store = { active: null, slots: {} };
let storageOK = true;

/* ================= SONIDOS ORIGINALES (extraídos del SWF, scripts/extract_assets.py) ================= */
const SFX_SRC = {
  save: 'sfx/84.mp3', load: 'sfx/85.mp3', click: 'sfx/86.mp3',
  stroke: 'sfx/87.mp3', undo: 'sfx/88.mp3', clear: 'sfx/89.mp3',
  exp: 'sfx/90.mp3', imp: 'sfx/91.mp3', err: 'sfx/92.mp3',
  del: 'sfx/93.mp3', rename: 'sfx/94.mp3', fresh: 'sfx/95.mp3'
};
const MUSIC_SRC = 'sfx/83.mp3';
let sfxOn = true, musicOn = false, music = null;

function loadAudioPrefs() {
  try {
    sfxOn = localStorage.getItem('fapwall.audio.sfx') !== 'off';
    musicOn = localStorage.getItem('fapwall.audio.music') === 'on';
  } catch (_) { /* sin storage: defaults */ }
  syncAudioUI();
}

function persistAudioPrefs() {
  try {
    localStorage.setItem('fapwall.audio.sfx', sfxOn ? 'on' : 'off');
    localStorage.setItem('fapwall.audio.music', musicOn ? 'on' : 'off');
  } catch (_) { /* noop */ }
}

function playSfx(role) {
  if (!sfxOn || !SFX_SRC[role]) return;
  try {
    const a = new Audio(SFX_SRC[role]);
    a.volume = role === 'stroke' ? 0.35 : 0.7;
    const pr = a.play();
    if (pr && typeof pr.catch === 'function') pr.catch(() => {});
  } catch (_) { /* noop */ }
}

function syncAudioUI() {
  const bm = $('#btnMusic'), bs = $('#btnSfx');
  if (bm) bm.textContent = musicOn ? '🎵 Música: ON' : '🎵 Música: OFF';
  if (bs) bs.textContent = sfxOn ? '🔊 Efectos: ON' : '🔊 Efectos: OFF';
}

function toggleMusic() {
  musicOn = !musicOn;
  if (musicOn) {
    if (!music) {
      music = new Audio(MUSIC_SRC);
      music.loop = true;
      music.volume = 0.5;
    }
    const pr = music.play();
    if (pr && typeof pr.catch === 'function') pr.catch(() => { musicOn = false; syncAudioUI(); });
  } else if (music) {
    music.pause();
  }
  persistAudioPrefs();
  syncAudioUI();
}

function toggleSfx() {
  sfxOn = !sfxOn;
  persistAudioPrefs();
  syncAudioUI();
  if (sfxOn) playSfx('click');
}

/* ---------------- utilidades ---------------- */
const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => Array.from(document.querySelectorAll(sel));
const round1 = (n) => Math.round(n * 10) / 10;

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('No se pudo cargar la imagen'));
    img.src = src;
  });
}

/* ================= PERSONAJE 2D (SVG paramétrico) ================= */
function computeGeom(b) {
  const cx = DESIGN_W / 2;
  const h = b.height;
  const legL = 165 * b.legs * h;
  const torsoH = 135 * b.torsoH * h;
  const headR = 42 * b.head * h;
  const armT = 20 * b.limbs * h;
  const legT = 24 * b.limbs * h;
  const topW = 104 * b.torsoW * h;
  const botW = 78 * b.torsoW * h;
  const hipY = FLOOR_Y - legL;
  const shY = hipY - torsoH;
  const neckH = 14 * h;
  const headCy = shY - neckH - headR;
  const armLen = 150 * b.arms * h;
  const shX = topW / 2 - 2 * h;            // semiancho de hombro
  const handY = shY + armLen;
  const hipX = botW * 0.30;                // separación de caderas
  return {
    cx, h, legL, torsoH, headR, armT, legT, topW, botW,
    hipY, shY, neckH, headCy, armLen, shX, handY, hipX,
    feetY: FLOOR_Y
  };
}

function limbPath(d, w, fill) {
  const ow = Math.max(3, 4.5 * base.height);
  const outline = `fill="none" stroke="rgba(18,14,26,.55)" stroke-width="${(w + ow * 2).toFixed(1)}" stroke-linecap="round" stroke-linejoin="round"`;
  const inner = `fill="none" stroke="${fill}" stroke-width="${w.toFixed(1)}" stroke-linecap="round" stroke-linejoin="round"`;
  return `<path d="${d}" ${outline}/><path d="${d}" ${inner}/>`;
}

function renderCharacter() {
  const g = computeGeom(base);
  const fill = base.color;
  const ow = Math.max(3, 4.5 * g.h);
  const svg = $('#charSvg');

  // --- sombra en el suelo ---
  const shadow = `<ellipse cx="${g.cx}" cy="${g.feetY + 14}" rx="${(95 * g.h).toFixed(1)}" ry="13" fill="rgba(0,0,0,.22)"/>`;

  // --- piernas (detrás del torso) ---
  const legL1 = `M ${g.cx - g.hipX} ${g.hipY - 6}
     Q ${g.cx - g.hipX - 14 * g.h} ${g.hipY + g.legL * 0.5} ${g.cx - g.hipX - 6 * g.h} ${g.feetY - 8}`;
  const legL2 = `M ${g.cx + g.hipX} ${g.hipY - 6}
     Q ${g.cx + g.hipX + 14 * g.h} ${g.hipY + g.legL * 0.5} ${g.cx + g.hipX + 6 * g.h} ${g.feetY - 8}`;
  const feet = `
    <ellipse cx="${g.cx - g.hipX - 12 * g.h}" cy="${g.feetY - 5}" rx="${(17 * g.h).toFixed(1)}" ry="${(7.5 * g.h).toFixed(1)}" fill="${fill}" stroke="rgba(18,14,26,.55)" stroke-width="${ow}"/>
    <ellipse cx="${g.cx + g.hipX + 12 * g.h}" cy="${g.feetY - 5}" rx="${(17 * g.h).toFixed(1)}" ry="${(7.5 * g.h).toFixed(1)}" fill="${fill}" stroke="rgba(18,14,26,.55)" stroke-width="${ow}"/>`;

  // --- brazos (detrás del torso) ---
  const armR = `M ${g.cx + g.shX} ${g.shY + 8 * g.h}
     Q ${g.cx + g.shX + 20 * g.h} ${g.shY + g.armLen * 0.55} ${g.cx + g.shX + 8 * g.h} ${g.handY}`;
  const armL = `M ${g.cx - g.shX} ${g.shY + 8 * g.h}
     Q ${g.cx - g.shX - 20 * g.h} ${g.shY + g.armLen * 0.55} ${g.cx - g.shX - 8 * g.h} ${g.handY}`;

  // --- torso con hombros redondeados ---
  const r = Math.min(18 * g.h, g.topW / 3);
  const torso = `
    <path d="
      M ${g.cx - g.topW / 2} ${g.shY + r}
      Q ${g.cx - g.topW / 2} ${g.shY} ${g.cx - g.topW / 2 + r} ${g.shY}
      L ${g.cx + g.topW / 2 - r} ${g.shY}
      Q ${g.cx + g.topW / 2} ${g.shY} ${g.cx + g.topW / 2} ${g.shY + r}
      L ${g.cx + g.botW / 2} ${g.hipY - 8}
      Q ${g.cx + g.botW / 2 + 4} ${g.hipY + 6} ${g.cx + g.botW / 2 - 6} ${g.hipY + 8}
      L ${g.cx - g.botW / 2 + 6} ${g.hipY + 8}
      Q ${g.cx - g.botW / 2 - 4} ${g.hipY + 6} ${g.cx - g.botW / 2} ${g.hipY - 8}
      Z"
      fill="${fill}" stroke="rgba(18,14,26,.55)" stroke-width="${ow}" stroke-linejoin="round"/>`;

  // --- cuello ---
  const neck = limbPath(`M ${g.cx} ${g.shY + 2} L ${g.cx} ${g.shY - g.neckH - 4}`, 20 * g.h, fill);

  // --- cabeza + cara ---
  const head = `<circle cx="${g.cx}" cy="${g.headCy}" r="${g.headR.toFixed(1)}" fill="${fill}" stroke="rgba(18,14,26,.55)" stroke-width="${ow}"/>`;
  const eyeY = g.headCy - g.headR * 0.08;
  const eyeX = g.headR * 0.36;
  const face = `
    <ellipse cx="${g.cx - eyeX}" cy="${eyeY}" rx="${(4 * g.h).toFixed(1)}" ry="${(5.5 * g.h).toFixed(1)}" fill="#2b2433"/>
    <ellipse cx="${g.cx + eyeX}" cy="${eyeY}" rx="${(4 * g.h).toFixed(1)}" ry="${(5.5 * g.h).toFixed(1)}" fill="#2b2433"/>
    <path d="M ${g.cx - g.headR * 0.26} ${g.headCy + g.headR * 0.30}
             Q ${g.cx} ${g.headCy + g.headR * 0.55} ${g.cx + g.headR * 0.26} ${g.headCy + g.headR * 0.30}"
          fill="none" stroke="#2b2433" stroke-width="${(3 * g.h).toFixed(1)}" stroke-linecap="round"/>`;

  svg.innerHTML = [
    shadow,
    limbPath(legL1, g.legT, fill),
    limbPath(legL2, g.legT, fill),
    feet,
    limbPath(armL, g.armT, fill),
    limbPath(armR, g.armT, fill),
    torso,
    neck,
    head,
    face
  ].join('');
}

/* ================= PARED ================= */
function renderWall() {
  const img = $('#wallImg');
  if (wall.src) {
    if (img.getAttribute('src') !== wall.src) img.src = wall.src;
    img.hidden = false;
    img.style.objectFit = wall.fit;
    img.style.transform = `scale(${wall.scale})`;
    $('#wallDefault').style.opacity = '0';
  } else {
    img.hidden = true;
    img.removeAttribute('src');
    $('#wallDefault').style.opacity = '1';
  }
  $('#wallFit').value = wall.fit;
  $('#wallScale').value = Math.round(wall.scale * 100);
  $('#wallScaleVal').textContent = `${Math.round(wall.scale * 100)} %`;
}

async function onWallFile(ev) {
  const file = ev.target.files && ev.target.files[0];
  if (!file) return;
  try {
    const dataURL = await fileToResizedDataURL(file, 1280, 'image/jpeg', 0.82);
    wall.src = dataURL;
    renderWall();
    playSfx('fresh');
  } catch (e) {
    playSfx('err');
    alert('No se pudo leer la imagen: ' + e.message);
  }
  ev.target.value = '';
}

function fileToResizedDataURL(file, maxDim, mime, quality) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('error de lectura'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('formato no soportado'));
      img.onload = () => {
        try {
          let { width: w, height: h } = img;
          const k = Math.min(1, maxDim / Math.max(w, h));
          w = Math.round(w * k); h = Math.round(h * k);
          const c = document.createElement('canvas');
          c.width = w; c.height = h;
          const ctx = c.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
          resolve(c.toDataURL(mime, quality));
        } catch (err) { reject(err); }
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

/* ================= CAPA DE DIBUJO ================= */
let ctx = null;

function initCanvas() {
  const canvas = $('#drawCanvas');
  ctx = canvas.getContext ? canvas.getContext('2d') : null;
  if (ctx) {
    const S = canvas.width / DESIGN_W;          // 2× de resolución
    ctx.setTransform(S, 0, 0, S, 0, 0);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
  }

  let drawing = false;
  let current = null;

  const toDesign = (ev) => {
    const rect = canvas.getBoundingClientRect();
    return [
      (ev.clientX - rect.left) / rect.width * DESIGN_W,
      (ev.clientY - rect.top) / rect.height * DESIGN_H
    ];
  };

  canvas.addEventListener('pointerdown', (ev) => {
    if (ev.button !== undefined && ev.button !== 0) return;
    ev.preventDefault();
    canvas.setPointerCapture(ev.pointerId);
    drawing = true;
    current = {
      type: brush.mode === 'eraser' ? 'erase' : 'brush',
      color: brush.color,
      size: brush.size,
      points: [toDesign(ev)]
    };
    strokes.push(current);
    drawStroke(current);
    updateUndoState();
    playSfx('stroke');
  });

  canvas.addEventListener('pointermove', (ev) => {
    moveBrushCursor(ev);
    if (!drawing || !current) return;
    const p = toDesign(ev);
    const last = current.points[current.points.length - 1];
    if (Math.hypot(p[0] - last[0], p[1] - last[1]) < 1.6) return;
    current.points.push(p);
    drawSegment(current, current.points.length - 2);
  });

  const end = (ev) => {
    if (!drawing) return;
    drawing = false;
    current = null;
    try { canvas.releasePointerCapture(ev.pointerId); } catch (_) { /* noop */ }
  };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);
  canvas.addEventListener('pointerenter', (ev) => { $('#brushCursor').hidden = false; moveBrushCursor(ev); });
  canvas.addEventListener('pointerleave', () => { $('#brushCursor').hidden = true; });
}

function strokeStyle(stroke, c) {
  if (stroke.type === 'erase') {
    c.globalCompositeOperation = 'destination-out';
    c.strokeStyle = 'rgba(0,0,0,1)';
  } else {
    c.globalCompositeOperation = 'source-over';
    c.strokeStyle = stroke.color;
  }
  c.lineWidth = stroke.size;
}

function drawSegment(stroke, i) {
  if (!ctx || i < 0) return;
  const a = stroke.points[i];
  const b = stroke.points[i + 1];
  if (!a || !b) return;
  ctx.save();
  strokeStyle(stroke, ctx);
  ctx.beginPath();
  ctx.moveTo(a[0], a[1]);
  ctx.lineTo(b[0], b[1]);
  ctx.stroke();
  ctx.restore();
}

function drawStroke(stroke) {
  if (!ctx) return;
  if (stroke.points.length === 1) {
    // punto suelto
    ctx.save();
    strokeStyle(stroke, ctx);
    ctx.fillStyle = stroke.type === 'erase' ? 'rgba(0,0,0,1)' : stroke.color;
    ctx.beginPath();
    ctx.arc(stroke.points[0][0], stroke.points[0][1], stroke.size / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }
  for (let i = 0; i < stroke.points.length - 1; i++) drawSegment(stroke, i);
}

function redrawAllStrokes() {
  if (!ctx) return;
  const canvas = $('#drawCanvas');
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.restore();
  const S = canvas.width / DESIGN_W;
  ctx.setTransform(S, 0, 0, S, 0, 0);
  strokes.forEach(drawStroke);
}

function moveBrushCursor(ev) {
  const stage = $('#stage');
  const cur = $('#brushCursor');
  const rect = stage.getBoundingClientRect();
  const k = rect.width / DESIGN_W;
  const size = Math.max(4, brush.size * k);
  cur.style.width = size + 'px';
  cur.style.height = size + 'px';
  cur.style.left = (ev.clientX - rect.left) + 'px';
  cur.style.top = (ev.clientY - rect.top) + 'px';
  cur.style.opacity = brush.mode === 'eraser' ? '.45' : '.95';
}

function updateUndoState() {
  $('#btnUndo').disabled = strokes.length === 0;
  $('#btnClearDraw').disabled = strokes.length === 0;
}

/* ================= RANURAS (localStorage) ================= */
function loadStore() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && parsed.slots) store = parsed;
    }
    // prueba de escritura
    localStorage.setItem(STORAGE_KEY + '.probe', '1');
    localStorage.removeItem(STORAGE_KEY + '.probe');
  } catch (e) {
    storageOK = false;
    $('#storageNote').hidden = false;
  }
}

function persist() {
  if (!storageOK) return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    return true;
  } catch (e) {
    playSfx('err');
    alert('No se pudo guardar: el almacenamiento del navegador está lleno.\nPrueba a eliminar alguna ranura o usar una imagen de pared más pequeña.');
    return false;
  }
}

function collectData() {
  return {
    wall: { ...wall },
    base: { ...base },
    strokes: strokes.map(s => ({
      type: s.type, color: s.color, size: s.size,
      points: s.points.map(p => [round1(p[0]), round1(p[1])])
    }))
  };
}

function applyData(d) {
  base = { ...DEFAULT_BASE, ...(d.base || {}) };
  wall = { src: null, scale: 1, fit: 'cover', ...(d.wall || {}) };
  strokes = Array.isArray(d.strokes) ? d.strokes : [];
  syncBaseUI();
  renderCharacter();
  renderWall();
  redrawAllStrokes();
  updateUndoState();
}

function slotSummary(data) {
  const p = data.base || {};
  return `${BASE_LABELS.height} ${p.height?.toFixed?.(2)} · cabeza ${p.head?.toFixed?.(2)} · tono ${p.color || ''}`;
}

async function makeThumb() {
  try {
    const W = 135, H = 192;                       // 450:640 ≈ 135:192
    const k = W / DESIGN_W;
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const t = c.getContext ? c.getContext('2d') : null;
    if (!t) return '';

    // pared
    if (wall.src) {
      try {
        const img = await loadImage(wall.src);
        const wallH = FLOOR_Y * k;
        const aw = W, ah = wallH;
        const r = (wall.fit === 'contain'
          ? Math.min(aw / img.width, ah / img.height)
          : Math.max(aw / img.width, ah / img.height)) * wall.scale;
        const dw = img.width * r, dh = img.height * r;
        t.drawImage(img, (aw - dw) / 2, (ah - dh) / 2, dw, dh);
      } catch (_) {
        t.fillStyle = '#322b42'; t.fillRect(0, 0, W, FLOOR_Y * k);
      }
    } else {
      const grad = t.createLinearGradient(0, 0, 0, FLOOR_Y * k);
      grad.addColorStop(0, '#453b58');
      grad.addColorStop(1, '#2a2438');
      t.fillStyle = grad;
      t.fillRect(0, 0, W, FLOOR_Y * k);
    }
    // suelo
    t.fillStyle = '#2a2538';
    t.fillRect(0, FLOOR_Y * k, W, H - FLOOR_Y * k);
    t.fillStyle = '#4a4260';
    t.fillRect(0, FLOOR_Y * k, W, 2);

    // personaje (serializar SVG)
    try {
      const svg = $('#charSvg');
      const clone = svg.cloneNode(true);
      clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
      const svgStr = new XMLSerializer().serializeToString(clone);
      const svgImg = await loadImage('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgStr));
      t.drawImage(svgImg, 0, 0, W, H);
    } catch (_) { /* omitir personaje en la miniatura */ }

    // trazos de dibujo
    strokes.forEach(s => {
      t.save();
      t.scale(k, k);
      if (s.type === 'erase') {
        t.globalCompositeOperation = 'destination-out';
        t.strokeStyle = 'rgba(0,0,0,1)';
      } else {
        t.globalCompositeOperation = 'source-over';
        t.strokeStyle = s.color;
      }
      t.lineWidth = s.size;
      t.lineCap = 'round';
      t.lineJoin = 'round';
      if (s.points.length === 1) {
        t.fillStyle = s.type === 'erase' ? 'rgba(0,0,0,1)' : s.color;
        t.beginPath();
        t.arc(s.points[0][0], s.points[0][1], s.size / 2, 0, Math.PI * 2);
        t.fill();
      } else {
        t.beginPath();
        t.moveTo(s.points[0][0], s.points[0][1]);
        for (let i = 1; i < s.points.length; i++) t.lineTo(s.points[i][0], s.points[i][1]);
        t.stroke();
      }
      t.restore();
    });

    return c.toDataURL('image/jpeg', 0.65);
  } catch (e) {
    return '';
  }
}

function nextSlotName() {
  const n = Object.keys(store.slots).length + 1;
  let name = `Personaje ${n}`;
  const names = new Set(Object.values(store.slots).map(s => s.name));
  while (names.has(name)) { name = `Personaje ${parseInt(name.split(' ')[1], 10) + 1}`; }
  return name;
}

async function saveAsNewSlot() {
  const name = prompt('Nombre de la nueva ranura:', nextSlotName());
  if (name === null) return;
  const id = 'slot_' + Date.now().toString(36);
  const now = Date.now();
  const thumb = await makeThumb();
  store.slots[id] = { name: name.trim() || nextSlotName(), created: now, updated: now, thumb, data: collectData() };
  store.active = id;
  persist();
  renderSlots();
  playSfx('fresh');
}

async function saveActiveSlot() {
  if (!store.active || !store.slots[store.active]) return saveAsNewSlot();
  const slot = store.slots[store.active];
  slot.updated = Date.now();
  slot.data = collectData();
  slot.thumb = await makeThumb();
  persist();
  renderSlots();
  playSfx('save');
}

function loadSlot(id) {
  const slot = store.slots[id];
  if (!slot) return;
  store.active = id;
  applyData(slot.data || {});
  persist();
  renderSlots();
  playSfx('load');
}

function renameSlot(id) {
  const slot = store.slots[id];
  if (!slot) return;
  const name = prompt('Nuevo nombre:', slot.name);
  if (name === null) return;
  slot.name = name.trim() || slot.name;
  persist();
  renderSlots();
  playSfx('rename');
}

function deleteSlot(id) {
  const slot = store.slots[id];
  if (!slot) return;
  if (!confirm(`¿Eliminar la ranura "${slot.name}"?`)) return;
  delete store.slots[id];
  if (store.active === id) store.active = null;
  persist();
  renderSlots();
  playSfx('del');
}

function renderSlots() {
  const list = $('#slotList');
  list.innerHTML = '';
  const ids = Object.keys(store.slots).sort((a, b) => store.slots[b].updated - store.slots[a].updated);
  $('#slotsEmpty').hidden = ids.length > 0;

  ids.forEach(id => {
    const slot = store.slots[id];
    const li = document.createElement('li');
    li.className = 'slot' + (store.active === id ? ' active' : '');

    const thumb = slot.thumb
      ? `<img class="slot-thumb" src="${slot.thumb}" alt="">`
      : `<div class="slot-thumb"></div>`;

    const date = new Date(slot.updated).toLocaleString('es-MX', {
      day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit'
    });

    li.innerHTML = `
      ${thumb}
      <div class="slot-info">
        <div class="slot-name" title="Cargar ranura">${escapeHTML(slot.name)}</div>
        <div class="slot-date">${date} · ${slotSummary(slot.data || {})}</div>
      </div>
      <div class="slot-actions">
        <button class="icon-btn" data-act="save" title="Guardar en esta ranura">💾</button>
        <button class="icon-btn" data-act="rename" title="Renombrar">✏️</button>
        <button class="icon-btn del" data-act="delete" title="Eliminar">🗑</button>
      </div>`;

    li.querySelector('.slot-name').addEventListener('click', () => loadSlot(id));
    li.querySelector('[data-act="save"]').addEventListener('click', async () => {
      store.active = id;
      await saveActiveSlot();
    });
    li.querySelector('[data-act="rename"]').addEventListener('click', () => renameSlot(id));
    li.querySelector('[data-act="delete"]').addEventListener('click', () => deleteSlot(id));
    list.appendChild(li);
  });
}

function escapeHTML(s) {
  return String(s).replace(/[&<>"']/g, ch => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]
  ));
}

/* ================= UI: sliders del modelo base ================= */
function syncBaseUI() {
  $('#baseColor').value = base.color;
  $$('#baseSliders input[type="range"]').forEach(input => {
    const p = input.dataset.param;
    input.value = base[p];
    const out = $(`#baseSliders output[data-for="${p}"]`);
    if (out) out.textContent = Number(base[p]).toFixed(2);
  });
}

function bindBaseControls() {
  $('#baseColor').addEventListener('input', (e) => {
    base.color = e.target.value;
    renderCharacter();
  });
  $$('#baseSliders input[type="range"]').forEach(input => {
    input.addEventListener('input', (e) => {
      const p = e.target.dataset.param;
      base[p] = parseFloat(e.target.value);
      const out = $(`#baseSliders output[data-for="${p}"]`);
      if (out) out.textContent = base[p].toFixed(2);
      renderCharacter();
    });
  });
  $('#baseReset').addEventListener('click', () => {
    base = { ...DEFAULT_BASE };
    syncBaseUI();
    renderCharacter();
    playSfx('clear');
  });
}

/* ================= UI: dibujo ================= */
function bindDrawControls() {
  const paletteEl = $('#palette');
  PALETTE.forEach((hex, i) => {
    const b = document.createElement('button');
    b.className = 'swatch' + (i === 0 ? ' active' : '');
    b.style.background = hex;
    b.title = hex;
    b.addEventListener('click', () => {
      brush.color = hex;
      brush.mode = 'brush';
      $('#brushColor').value = hex;
      syncModeUI();
      $$('.swatch').forEach(s => s.classList.remove('active'));
      b.classList.add('active');
    });
    paletteEl.appendChild(b);
  });

  $('#brushColor').addEventListener('input', (e) => {
    brush.color = e.target.value;
    brush.mode = 'brush';
    syncModeUI();
    $$('.swatch').forEach(s => s.classList.remove('active'));
  });

  $('#brushSize').addEventListener('input', (e) => {
    brush.size = parseInt(e.target.value, 10);
    $('#brushSizeVal').textContent = brush.size;
  });

  $('#modeBrush').addEventListener('click', () => { brush.mode = 'brush'; syncModeUI(); });
  $('#modeEraser').addEventListener('click', () => { brush.mode = 'eraser'; syncModeUI(); });

  $('#btnUndo').addEventListener('click', undoStroke);
  $('#btnClearDraw').addEventListener('click', () => {
    if (!strokes.length) return;
    if (!confirm('¿Borrar todos los trazos de la capa de dibujo?')) return;
    strokes = [];
    redrawAllStrokes();
    updateUndoState();
    playSfx('clear');
  });

  window.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
      const tag = (document.activeElement && document.activeElement.tagName) || '';
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
      e.preventDefault();
      undoStroke();
    }
  });

  updateUndoState();
}

function undoStroke() {
  if (!strokes.length) return;
  strokes.pop();
  redrawAllStrokes();
  updateUndoState();
  playSfx('undo');
}

function syncModeUI() {
  $('#modeBrush').classList.toggle('active', brush.mode === 'brush');
  $('#modeEraser').classList.toggle('active', brush.mode === 'eraser');
}

/* ================= UI: pestañas, pared, acciones globales ================= */
function bindTabs() {
  $$('.tab').forEach(tab => {
    tab.addEventListener('click', () => {
      playSfx('click');
      $$('.tab').forEach(t => t.classList.remove('active'));
      $$('.tab-page').forEach(p => p.classList.remove('active'));
      tab.classList.add('active');
      $(`.tab-page[data-page="${tab.dataset.tab}"]`).classList.add('active');
    });
  });
}

function bindWallControls() {
  $('#wallFile').addEventListener('change', onWallFile);
  $('#wallClear').addEventListener('click', () => {
    if (wall.src) playSfx('clear');
    wall.src = null;
    renderWall();
  });
  $('#wallFit').addEventListener('change', (e) => {
    wall.fit = e.target.value;
    renderWall();
  });
  $('#wallScale').addEventListener('input', (e) => {
    wall.scale = parseInt(e.target.value, 10) / 100;
    renderWall();
  });
}

function bindGlobalActions() {
  $('#btnExport').addEventListener('click', () => {
    const json = JSON.stringify(collectData(), null, 2);
    let href;
    if (window.URL && URL.createObjectURL) {
      const blob = new Blob([json], { type: 'application/json' });
      href = URL.createObjectURL(blob);
      setTimeout(() => URL.revokeObjectURL(href), 3000);
    } else {
      href = 'data:application/json;charset=utf-8,' + encodeURIComponent(json);
    }
    const a = document.createElement('a');
    a.href = href;
    a.download = `fapwall-diseno-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    playSfx('exp');
  });

  $('#btnImport').addEventListener('click', () => $('#importFile').click());
  $('#importFile').addEventListener('change', async (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    try {
      const text = await file.text();
      const data = JSON.parse(text);
      if (!data || typeof data !== 'object' || (!data.base && !data.strokes && !data.wall)) {
        throw new Error('el JSON no parece un diseño exportado');
      }
      applyData(data);
      playSfx('imp');
    } catch (err) {
      playSfx('err');
      alert('No se pudo importar: ' + err.message);
    }
    e.target.value = '';
  });

  $('#btnResetAll').addEventListener('click', () => {
    if (!confirm('¿Restablecer el diseño actual? (las ranuras guardadas no se tocan)')) return;
    applyData({ wall: { src: null, scale: 1, fit: 'cover' }, base: { ...DEFAULT_BASE }, strokes: [] });
    playSfx('clear');
  });
}

/* ================= arranque ================= */
function init() {
  loadStore();
  loadAudioPrefs();
  bindTabs();
  bindWallControls();
  bindBaseControls();
  bindDrawControls();
  bindGlobalActions();
  initCanvas();

  $('#btnMusic').addEventListener('click', toggleMusic);
  $('#btnSfx').addEventListener('click', toggleSfx);
  $('#btnSaveNew').addEventListener('click', saveAsNewSlot);
  $('#btnSaveActive').addEventListener('click', saveActiveSlot);

  syncBaseUI();
  renderCharacter();
  renderWall();
  renderSlots();

  // restaurar ranura activa
  if (store.active && store.slots[store.active]) {
    applyData(store.slots[store.active].data || {});
  }
}

document.addEventListener('DOMContentLoaded', init);
