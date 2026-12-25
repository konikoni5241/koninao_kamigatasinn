/* =========================================================
   analyzer.js ― 【解析】写真 → 顔のランドマーク → 特徴量
   ---------------------------------------------------------
   ・Google MediaPipe Face Landmarker を端末の中だけで動かします。写真は送信しません。
   ・同じ写真なら同じ結果になるように、乱数は使わず、いつも同じ CPU 処理で動かします。
   ・1枚の写真を「決まった6通りの切り抜き」で測り、平均を使います（ブレを減らすため）。
     6通りの間で値が安定しない項目は「測定が不安定」として診断から外します。
   ========================================================= */
(function (global) {
  "use strict";
  const CFG = global.APP_CONFIG.mediapipe;
  const M = global.FaceMeasure;

  /* ---- 写真チェックのしきい値 ---- */
  const TH = {
    maxSide: 1600,        // 解析用に縮小するときの長辺(px)
    minFacePx: 90,       // 顔幅の最小(px)。これより小さいと目や口の測定がつぶれる
    minFaceRatio: 0.12,   // 顔幅 ÷ 写真の短辺
    otherFace: 0.35,      // 2人目の顔幅が1人目のこの割合以上 → 複数人エラー
    maxYaw: 13, maxPitch: 20, maxRoll: 30,   // 向きの限界（度）
    minLuma: 48, maxLuma: 232,               // 顔の明るさ（0〜255）
    minContrast: 9,                          // 顔の中の明暗差（標準偏差）
    maxSideLight: 0.70,                      // 左右の明るさの差 ÷ 平均（片側が真っ暗）
    eyeClosed: 2,         // 目を閉じている度合い 0〜1。髪型診断では関係ないので、エラーにしない（2 = 使わない）
    jawOpen: 0.35,        // 口を開けている度合い
    smile: 0.5            // 笑っている度合い
  };

  /* 測り直しの6通り：scale = 切り抜きの広さ、rot = 傾き(度)、flip = 左右反転。固定値（乱数ではない） */
  const PASSES = [
    { scale: 1.00, rot: 0, flip: false }, { scale: 1.00, rot: 0, flip: true },
    { scale: 1.18, rot: 3, flip: false }, { scale: 1.18, rot: -3, flip: true },
    { scale: 0.90, rot: -3, flip: false }, { scale: 0.90, rot: 3, flip: true }
  ];
  const CROP = 640;       // 切り抜きの大きさ(px)

  /* 測定が安定しているかの基準。6通りの標準偏差がこれを超えた項目は診断から外す */
  const MAX_SD = {
    faceRatio: 0.03, eyeWidth: 0.008, eyeOpen: 0.045, eyeDiff: 12, eyeGap: 0.06, eyeTilt: 1.6,
    noseWidth: 0.012, mouthWidth: 0.016, midface: 0.012, jawWidth: 0.02, chinAngle: 3.5, asym: 0.5,
    vEye: 0.012, vNose: 0.012, vMouth: 0.012,
    foreWidth: 0.02, cheekOut: 0.03, taper: 0.03, chinWidth: 0.02, jawAngle: 4
  };

  /* エラー（画面に出す文は script.js の ERRORS） */
  class FaceError extends Error { constructor(code, detail) { super(code); this.code = code; this.detail = detail; } }

  /* ---------- モデルの読み込み（失敗したら呼び直すだけで再試行できる） ---------- */
  let landmarker = null, loading = null;
  const abs = (p) => new URL(p, document.baseURI).href;

  /* 実際に受信したバイト数で進み具合を出す（見せかけの進捗ではない） */
  const got = {}; let onLoad = null;
  const totalBytes = Object.values(CFG.bytes).reduce((s, v) => s + v, 0);
  async function fetchBytes(key, path, signal) {
    got[key] = 0;
    const res = await fetch(abs(path), { signal });
    if (!res.ok) throw new Error(key + " " + res.status);
    if (!res.body || !res.body.getReader) { const b = new Uint8Array(await res.arrayBuffer()); got[key] = b.length; return b; }
    const reader = res.body.getReader(), chunks = []; let n = 0;
    for (;;) {
      const { done, value } = await reader.read(); if (done) break;
      chunks.push(value); n += value.length; got[key] = n;
      if (onLoad) onLoad(Math.min(1, Object.values(got).reduce((s, v) => s + v, 0) / totalBytes));
    }
    const out = new Uint8Array(n); let o = 0; for (const c of chunks) { out.set(c, o); o += c.length; }
    return out;
  }

  let attempt = 0;
  function load(onProgress) {
    if (onProgress) onLoad = onProgress;
    if (landmarker) return Promise.resolve(landmarker);
    if (loading) return loading;
    if (typeof WebAssembly !== "object") return Promise.reject(new FaceError("unsupported"));
    const ctrl = new AbortController(); let timer;
    const work = (async () => {
      // import() は失敗を覚えてしまうブラウザがあるので、再試行のときはURLを変える
      const bust = attempt ? "?retry=" + attempt : ""; attempt++;
      const [mod, model, wasm] = await Promise.all([
        import(abs(CFG.bundlePath) + bust), fetchBytes("model", CFG.modelPath, ctrl.signal), fetchBytes("wasm", CFG.wasmPath + "/vision_wasm_internal.wasm", ctrl.signal)
      ]);
      const wasmUrl = URL.createObjectURL(new Blob([wasm], { type: "application/wasm" }));
      const files = { wasmLoaderPath: abs(CFG.wasmPath + "/vision_wasm_internal.js") + bust, wasmBinaryPath: wasmUrl };
      try { return await mod.FaceLandmarker.createFromOptions(files, {
        baseOptions: { modelAssetBuffer: model, delegate: "CPU" },   // 端末ごとの差が出にくい CPU に固定
        runningMode: "IMAGE",
        numFaces: 4,
        outputFaceBlendshapes: true,          // 「目を閉じている・笑っている」の確認だけに使う（診断には使わない）
        outputFacialTransformationMatrixes: false
      }); } finally { URL.revokeObjectURL(wasmUrl); }
    })();
    const timeout = new Promise((_, rej) => { timer = setTimeout(() => { ctrl.abort(); rej(new Error("timeout")); }, CFG.timeoutMs); });
    loading = Promise.race([work, timeout]).then(
      (l) => { clearTimeout(timer); landmarker = l; loading = null; return l; },
      (e) => { clearTimeout(timer); loading = null; throw e instanceof FaceError ? e : new FaceError("load", String(e && e.message)); }
    );
    return loading;
  }

  /* ---------- 画像の準備 ---------- */
  function toCanvas(src) {
    const w0 = src.naturalWidth || src.videoWidth || src.width, h0 = src.naturalHeight || src.videoHeight || src.height;
    if (!w0 || !h0) throw new FaceError("decode");
    const k = Math.min(1, TH.maxSide / Math.max(w0, h0));
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(w0 * k)); c.height = Math.max(1, Math.round(h0 * k));
    const g = c.getContext("2d", { willReadFrequently: true });
    g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);   // 透過PNG対策
    g.imageSmoothingQuality = "high";
    g.drawImage(src, 0, 0, c.width, c.height);
    return c;
  }

  const toPts = (lm, w, h) => lm.map((p) => [p.x * w, p.y * h, p.z * w]);
  const faceWidth = (pts) => Math.hypot(pts[454][0] - pts[234][0], pts[454][1] - pts[234][1], pts[454][2] - pts[234][2]);

  function detectFaces(canvas) {
    const r = landmarker.detect(canvas);
    return (r.faceLandmarks || []).map((lm, i) => ({
      pts: toPts(lm, canvas.width, canvas.height),
      blend: r.faceBlendshapes && r.faceBlendshapes[i] ? r.faceBlendshapes[i].categories : []
    }));
  }

  /* 全体で見つからないとき（顔が小さい写真）は、決まった範囲を拡大して探す */
  function findFaces(canvas) {
    let faces = detectFaces(canvas);
    if (faces.length) return faces;
    const { width: w, height: h } = canvas, s = Math.min(w, h);
    for (const [k, cx, cy] of [[0.7, 0.5, 0.35], [0.7, 0.5, 0.6], [0.45, 0.5, 0.3], [0.45, 0.5, 0.5]]) {
      const side = s * k, x = Math.max(0, Math.min(w - side, w * cx - side / 2)), y = Math.max(0, Math.min(h - side, h * cy - side / 2));
      const c = document.createElement("canvas"); c.width = c.height = CROP;
      c.getContext("2d").drawImage(canvas, x, y, side, side, 0, 0, CROP, CROP);
      faces = detectFaces(c);
      const r = side / CROP;
      faces.forEach((f) => { f.pts = f.pts.map((p) => [p[0] * r + x, p[1] * r + y, p[2] * r]); });
      c.width = c.height = 0;
      if (faces.length) return faces;
    }
    return faces;
  }

  /* 顔をまっすぐ・同じ大きさにそろえて切り抜き、もう一度測る。点は元の写真の座標に戻す */
  function measurePass(canvas, basePts, frame, pass) {
    const w = faceWidth(basePts);
    const size = w * 1.9 * pass.scale, k = CROP / size;
    const cx = (basePts[10][0] + basePts[152][0]) / 2, cy = (basePts[10][1] + basePts[152][1]) / 2;
    const a = -(frame.roll + pass.rot) * Math.PI / 180, cos = Math.cos(a), sin = Math.sin(a), f = pass.flip ? -1 : 1;
    const c = document.createElement("canvas"); c.width = c.height = CROP;
    const g = c.getContext("2d");
    g.fillStyle = "#808080"; g.fillRect(0, 0, CROP, CROP);
    g.imageSmoothingQuality = "high";
    g.translate(CROP / 2, CROP / 2); g.scale(f * k, k); g.rotate(a); g.translate(-cx, -cy);
    g.drawImage(canvas, 0, 0);
    const faces = detectFaces(c); c.width = c.height = 0;
    if (!faces.length) return null;
    // 中央にいちばん近い顔
    faces.sort((p, q) => Math.hypot(p.pts[1][0] - CROP / 2, p.pts[1][1] - CROP / 2) - Math.hypot(q.pts[1][0] - CROP / 2, q.pts[1][1] - CROP / 2));
    const raw = faces[0].pts;
    const pts = new Array(478);
    for (let i = 0; i < 478; i++) {
      const p = raw[pass.flip ? M.MIRROR[i] : i];
      const u = (p[0] - CROP / 2) * f / k, v = (p[1] - CROP / 2) / k;
      pts[i] = [cx + u * cos + v * sin, cy - u * sin + v * cos, p[2] / k];
    }
    return { pts, blend: faces[0].blend, flip: pass.flip };
  }

  /* ---------- 写真の品質チェック ---------- */
  function lighting(canvas, pts) {
    const g = canvas.getContext("2d", { willReadFrequently: true });
    const w = faceWidth(pts), r = Math.max(1, Math.round(w * 0.03));
    const luma = (i) => {
      const x = Math.max(0, Math.min(canvas.width - 2 * r - 1, Math.round(pts[i][0]) - r)), y = Math.max(0, Math.min(canvas.height - 2 * r - 1, Math.round(pts[i][1]) - r));
      const d = g.getImageData(Math.max(0, x), Math.max(0, y), 2 * r + 1, 2 * r + 1).data; let s = 0;
      for (let k = 0; k < d.length; k += 4) s += d[k] * 0.299 + d[k + 1] * 0.587 + d[k + 2] * 0.114;
      return s / (d.length / 4);
    };
    const R = [50, 118, 205, 187, 104, 33].map(luma), L = [280, 347, 425, 411, 333, 263].map(luma), C = [1, 9, 151, 199, 13].map(luma);
    const all = [...R, ...L, ...C], mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;
    const m = mean(all), mr = mean(R), ml = mean(L);
    return { mean: m, contrast: Math.sqrt(mean(all.map((v) => (v - m) ** 2))), side: Math.abs(mr - ml) / Math.max(1, m) };
  }
  const blendVal = (list, names) => names.reduce((s, n) => { const c = list.find((x) => x.categoryName === n); return s + (c ? c.score : 0); }, 0) / names.length;

  const nextFrame = () => new Promise((r) => setTimeout(r, 0));

  /* ---------------------------------------------------------
     メイン：onStep(名前, データ) は「本当にその処理が終わったとき」だけ呼ぶ
     --------------------------------------------------------- */
  async function analyze(source, onStep) {
    const step = async (name, data) => { if (onStep) await onStep(name, data); else await nextFrame(); };
    if (!landmarker) await load();
    const canvas = source instanceof HTMLCanvasElement ? source : toCanvas(source);
    try {
      const faces = findFaces(canvas);
      if (!faces.length) {
        const g = canvas.getContext("2d", { willReadFrequently: true }), d = g.getImageData(0, 0, canvas.width, canvas.height).data; let s = 0, n = 0;
        for (let i = 0; i < d.length; i += 4 * 97) { s += d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114; n++; }
        throw new FaceError(s / n < 40 ? "dark" : "noface");
      }
      faces.sort((a, b) => faceWidth(b.pts) - faceWidth(a.pts));
      const base = faces[0], w = faceWidth(base.pts), frame = M.faceFrame(base.pts);
      if (faces[1] && faceWidth(faces[1].pts) > w * TH.otherFace) throw new FaceError("multi", { count: faces.length });
      if (w < TH.minFacePx || w < TH.minFaceRatio * Math.min(canvas.width, canvas.height)) throw new FaceError("small");
      const out = [10, 152, 234, 454, 172, 397].some((i) => base.pts[i][0] < 0 || base.pts[i][1] < 0 || base.pts[i][0] > canvas.width || base.pts[i][1] > canvas.height);
      if (out) throw new FaceError("cut");
      const light = lighting(canvas, base.pts);
      if (light.mean < TH.minLuma) throw new FaceError("dark");
      if (light.mean > TH.maxLuma) throw new FaceError("bright");
      if (light.contrast < TH.minContrast) throw new FaceError("flat");
      if (light.side > TH.maxSideLight) throw new FaceError("sidelight");
      if (Math.abs(frame.roll) > TH.maxRoll) throw new FaceError("roll");
      await step("found", { pts: base.pts, canvas });

      const runs = [];
      for (let i = 0; i < PASSES.length; i++) {
        const r = measurePass(canvas, base.pts, frame, PASSES[i]);
        if (r) runs.push(r);
        await step("pass", { index: i + 1, total: PASSES.length, pts: r && r.pts });
      }
      if (runs.length < 4) throw new FaceError("unstable");

      // ランドマークの平均
      const pts = base.pts.map((_, i) => [0, 1, 2].map((k) => runs.reduce((s, r) => s + r.pts[i][k], 0) / runs.length));
      const { frame: fr, value } = M.measure(pts);
      if (Math.abs(fr.yaw) > TH.maxYaw) throw new FaceError("yaw");
      if (Math.abs(fr.pitch - M.PITCH0) > TH.maxPitch) throw new FaceError("pitch");
      const mb = (names) => runs.reduce((s, r) => s + blendVal(r.blend, names), 0) / runs.length;
      const expr = { closed: mb(["eyeBlinkLeft", "eyeBlinkRight"]), jawOpen: mb(["jawOpen"]), smile: mb(["mouthSmileLeft", "mouthSmileRight"]) };
      if (expr.closed > TH.eyeClosed) throw new FaceError("eyes");
      if (expr.jawOpen > TH.jawOpen) throw new FaceError("mouth");

      const each = runs.map((r) => M.measure(r.pts).value);
      const sd = {}, excluded = {};
      for (const k in value) {
        const m = each.reduce((s, e) => s + e[k], 0) / each.length;
        sd[k] = Math.sqrt(each.reduce((s, e) => s + (e[k] - m) ** 2, 0) / each.length);
        if (!(sd[k] <= MAX_SD[k])) excluded[k] = "写真を少しずつ変えて測ると値が安定しなかったため";
      }
      // 輪郭の測定がほとんど安定しない写真では、診断しない（適当な結果を出さないため）
      if (excluded.faceRatio || ["foreWidth", "jawWidth", "cheekOut", "taper", "chinWidth", "chinAngle", "jawAngle"].filter((k) => excluded[k]).length >= 4) throw new FaceError("unstable");
      if (expr.smile > TH.smile) { excluded.mouthWidth = "笑っていて口の幅が普段と変わるため"; excluded.eyeOpen = excluded.eyeOpen || "笑っていて目の開きが普段と変わるため"; }
      await step("measured", { pts, value });
      return { pts, frame: fr, value, sd, excluded, light, expr, runs: runs.length, width: canvas.width, height: canvas.height };
    } finally { if (canvas !== source) { canvas.width = canvas.height = 0; } }
  }

  global.FaceAnalyzer = { load, analyze, toCanvas, FaceError, TH, MAX_SD, isLoaded: () => !!landmarker };
})(window);
