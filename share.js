/* =========================================================
   share.js ― ストーリー用の結果画像（1080×1920 PNG）
   ・ボタンを押したときだけ、端末の中で作ります。
   ・顔写真は、スイッチをオンにしたときだけ入ります。
   ========================================================= */
(function (global) {
  "use strict";
  const W = 1080, H = 1920, FONT = '"Title Maru", system-ui, -apple-system, "Hiragino Sans", "Yu Gothic UI", "Noto Sans JP", Meiryo, sans-serif';
  const PINK = "#ff6bd6", YEL = "#ffe600", PUR = "#a884ff", BLK = "#14112b";
  const img = (src) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
  function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function box(g, x, y, w, h, r, fill, sh) { if (sh) { g.fillStyle = BLK; rr(g, x + sh, y + sh, w, h, r); g.fill(); } rr(g, x, y, w, h, r); g.fillStyle = fill; g.fill(); g.lineWidth = 8; g.strokeStyle = BLK; g.stroke(); }
  function text(g, t, x, y, size, maxW, w) { const f = () => { g.font = `${w || 900} ${size}px ${FONT}`; }; f(); while (maxW && g.measureText(t).width > maxW && size > 18) { size -= 2; f(); } g.fillText(t, x, y); }
  function stripes(g) { g.fillStyle = "rgba(255,255,255,.28)"; for (let i = -H; i < W; i += 88) { g.beginPath(); g.moveTo(i, H); g.lineTo(i + H, 0); g.lineTo(i + H + 44, 0); g.lineTo(i + 44, H); g.fill(); } }
  function pic(g, im, x, y, w, h, r) {          // 枠いっぱいに切り抜いて描く（上寄せ）
    const iw = im.naturalWidth || im.width, ih = im.naturalHeight || im.height, k = Math.max(w / iw, h / ih);
    g.save(); rr(g, x, y, w, h, r); g.clip(); g.drawImage(im, x + (w - iw * k) / 2, y + (h - ih * k) * 0.25, iw * k, ih * k); g.restore();
    rr(g, x, y, w, h, r); g.lineWidth = 8; g.strokeStyle = BLK; g.stroke();
  }

  async function makePng({ top, type, photo, siteName, brand }) {
    if (document.fonts && document.fonts.load) await document.fonts.load('900 60px "Title Maru"', "髪型").catch(() => {});
    const [a, b, c] = await Promise.all(top.map((t) => img("./" + t.style.image)));
    if (!a || !b || !c) throw new Error("image");
    const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
    const g = cv.getContext("2d"); g.lineJoin = "round"; g.textAlign = "center";
    const bg = g.createLinearGradient(0, 0, W, H); bg.addColorStop(0, PINK); bg.addColorStop(1, PUR); g.fillStyle = bg; g.fillRect(0, 0, W, H); stripes(g);

    box(g, 230, 120, 620, 88, 44, "#fff", 8); g.fillStyle = BLK; text(g, siteName, W / 2, 181, 46, 560);
    g.lineWidth = 18; g.strokeStyle = "#fff"; g.font = `900 84px ${FONT}`; g.strokeText("俺に似合う髪型", W / 2, 308); g.fillText("俺に似合う髪型", W / 2, 308);

    // 1位
    box(g, 70, 350, 940, 830, 52, "#fff", 14);
    if (photo) { pic(g, photo, 106, 420, 340, 425, 30); pic(g, a, 474, 386, 500, 625, 34); g.fillStyle = BLK; text(g, "今の俺", 276, 902, 38); text(g, "→ 次はこれ", 276, 958, 38); }
    else pic(g, a, 230, 386, 620, 625, 34);
    g.save(); g.translate(photo ? 500 : 236, 420); g.rotate(-0.09); box(g, -86, -48, 190, 96, 26, YEL, 7); g.fillStyle = BLK; text(g, "👑1位", 8, 20, 52, 170); g.restore();
    g.fillStyle = BLK; text(g, top[0].style.name, W / 2, 1104, 78, 860); text(g, "マッチ度 " + Math.round(top[0].total) + "%", W / 2, 1156, 36, 800);

    // 2位・3位
    [[b, top[1], 70, "2位"], [c, top[2], 555, "3位"]].forEach(([im, t, x, no]) => {
      box(g, x, 1226, 455, 372, 40, "#fff", 10); pic(g, im, x + 24, 1250, 190, 238, 22);
      box(g, x + 236, 1262, 116, 60, 18, PUR, 0); g.fillStyle = BLK; text(g, no, x + 294, 1306, 38);
      text(g, Math.round(t.total) + "%", x + 330, 1408, 72, 190); text(g, "マッチ度", x + 330, 1450, 26);
      text(g, t.style.name, x + 228, 1560, 44, 410);
    });
    box(g, 70, 1640, 940, 108, 54, YEL, 10); g.fillStyle = BLK; text(g, `顔タイプ：${type}`, W / 2, 1711, 48, 860);
    g.fillStyle = "#fff"; g.lineWidth = 12; g.strokeStyle = BLK; g.font = `900 42px ${FONT}`; g.strokeText(brand, W / 2, 1814); g.fillText(brand, W / 2, 1814);
    g.fillStyle = BLK; text(g, "※似合いやすさの提案です。髪型は参考イラスト", W / 2, 1858, 24, 0, 700);
    const blob = await new Promise((ok, ng) => cv.toBlob((x) => x ? ok(x) : ng(new Error("png")), "image/png"));
    cv.width = cv.height = 0; return blob;
  }
  /* 参考画像を JPG にする（どのスマホの写真アプリ・ChatGPTでも開けるように） */
  async function refJpg(src) {
    const im = await img("./" + src); if (!im) throw new Error("image");
    const cv = document.createElement("canvas"); cv.width = im.naturalWidth; cv.height = im.naturalHeight; cv.getContext("2d").drawImage(im, 0, 0);
    return new Promise((ok, ng) => cv.toBlob((x) => x ? ok(x) : ng(new Error("jpg")), "image/jpeg", 0.93));
  }
  global.HairShare = { makePng, refJpg };
})(window);
