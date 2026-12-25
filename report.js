/* =========================================================
   report.js ― 顔写真の切り抜きと、測定線を描く処理
   ・線は、診断に使ったのと同じ点の座標から描いています（かざりではない）。
   ========================================================= */
(function (global) {
  "use strict";
  const M = global.FaceMeasure, LM = M.LM;
  const PINK = "#ff3fc8", YEL = "#ffe600", WHITE = "#fff", CY = "#b98cff", INK = "#14112b";

  /* 顔のまわりを切り取る範囲（幅:高さ = 4:5）。髪型も見えるように少し広め */
  function cropRect(pts, zoom) {
    const w = Math.hypot(pts[454][0] - pts[234][0], pts[454][1] - pts[234][1]) * 1.9 / (zoom || 1);
    const cx = (pts[10][0] + pts[152][0]) / 2, cy = (pts[10][1] + pts[152][1]) / 2;
    return { x: cx - w / 2, y: cy - w * 1.25 * 0.55, w, h: w * 1.25 };
  }
  function drawPhoto(g, photo, c, W) {
    const k = W / c.w;
    g.fillStyle = INK; g.fillRect(0, 0, W, W * c.h / c.w);
    g.imageSmoothingQuality = "high";
    g.drawImage(photo, -c.x * k, -c.y * k, photo.width * k, photo.height * k);
  }
  function drawLines(g, view, pts, c, W) {
    const k = W / c.w, u = W / 100, P = (i) => [(pts[i][0] - c.x) * k, (pts[i][1] - c.y) * k];
    g.lineCap = g.lineJoin = "round";
    const stroke = (list, col, w) => { const path = () => { g.beginPath(); list.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.stroke(); }; g.strokeStyle = "rgba(20,17,43,.75)"; g.lineWidth = (w + 0.7) * u; path(); g.strokeStyle = col; g.lineWidth = w * u; path(); };
    const dot = (p, col, r) => { g.beginPath(); g.arc(p[0], p[1], r * u, 0, 7); g.fillStyle = INK; g.fill(); g.beginPath(); g.arc(p[0], p[1], r * u * 0.68, 0, 7); g.fillStyle = col; g.fill(); };
    const seg = (a, b, col) => { stroke([P(a), P(b)], col, 1.1); dot(P(a), col, 1.5); dot(P(b), col, 1.5); };
    const oval = (col, w) => stroke(M.PATHS.oval.map(P), col, w || 0.6);
    if (view === "scan") {
      g.fillStyle = "#fff"; for (let i = 0; i < 468; i++) { const p = P(i); g.beginPath(); g.arc(p[0], p[1], u * 0.36, 0, 7); g.fill(); }
      ["oval", "eyeR", "eyeL", "lips", "nose"].forEach((n) => stroke(M.PATHS[n].map(P), YEL, 0.45));
    } else if (view === "ratio") { oval(WHITE); seg(LM.top, LM.chin, YEL); seg(LM.cheekR, LM.cheekL, PINK); }
    else if (view === "width") { oval(WHITE); seg(54, 284, CY); seg(LM.cheekR, LM.cheekL, PINK); seg(LM.jawR, LM.jawL, YEL); }
    else if (view === "jaw") { oval(WHITE); stroke([132, 172, 149, 152, 378, 397, 361].map(P), PINK, 1.1); stroke([LM.chinSideR, LM.chin, LM.chinSideL].map(P), YEL, 1.1); [132, 172, 397, 361].forEach((i) => dot(P(i), PINK, 1.4)); [LM.chinSideR, LM.chin, LM.chinSideL].forEach((i) => dot(P(i), YEL, 1.5)); }
    else if (view === "line") { oval(YEL, 0.9); }
  }

  /* 画面に出す測定値 */
  const pct = (v) => (v * 100).toFixed(0) + "%";
  const ITEMS = [
    { k: "faceRatio", name: "顔の縦横比", f: (v) => "1:" + v.toFixed(2), up: "縦長め", down: "丸め", how: "横幅を1としたときの、おでこ上部〜あご先の長さ" },
    { k: "cheekOut", name: "頬骨の張り出し", f: (v) => v.toFixed(2), up: "広め", down: "なだらか", how: "頬骨の幅 ÷ おでことエラの平均の幅" },
    { k: "jawWidth", name: "エラの幅", f: pct, up: "しっかり", down: "すっきり", how: "頬骨の幅を100%としたとき" },
    { k: "foreWidth", name: "おでこの幅", f: pct, up: "広め", down: "せまめ", how: "見えている範囲だけで計算（生え際は測れない）" },
    { k: "taper", name: "下すぼまり", f: pct, up: "まっすぐ", down: "シャープ", how: "エラの幅 ÷ おでこの幅" },
    { k: "chinAngle", name: "あご先の角度", f: (v) => v.toFixed(0) + "°", up: "丸め", down: "シャープ", how: "あごの横〜あご先〜反対の横でできる角度" }
  ];
  global.FaceReport = { ITEMS, cropRect, drawPhoto, drawLines };
})(window);
