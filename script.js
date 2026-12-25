/* =========================================================
   script.js ― 画面の切りかえ・写真・解析の演出・質問・結果・保存
   ---------------------------------------------------------
   測定 = measure.js / 顔の解析 = analyzer.js / 診断ルール = diagnosis.js / 髪型データ = hairstyles.js
   ========================================================= */
(function () {
  "use strict";
  const CFG = window.APP_CONFIG, A = window.FaceAnalyzer, D = window.HairDiagnosis, R = window.FaceReport, STYLES = window.HAIRSTYLES;
  const $ = (id) => document.getElementById(id), wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const btn = (cls, text, fn) => { const b = el("button", "btn btn-block " + cls, text); b.type = "button"; b.onclick = fn; return b; };
  const pic = (s, lazy) => { const i = el("img"); i.src = "./" + s.image; i.width = 960; i.height = 1200; i.alt = s.name + "の参考イラスト"; if (lazy) i.loading = "lazy"; return i; };

  /* 写真・回答・結果はこの変数の中だけ（保存しない・URLに入れない・送信しない） */
  const st = { photo: null, face: null, answers: {}, q: 0, result: null, view: "none", run: 0, stream: null, facing: "user", camNG: false, share: null, ref: null };

  /* ---------- タイトル画面の台詞（開くたびにランダムで1つ） ---------- */
  const SERIFU = ["いつもの、で頼んでへん？", "その前髪、ほんまに合ってる？", "美容室で困ってるやろ？", "似合う髪型、見つけたるわ！", "髪型変えたら、世界変わるで！"];
  const serifu = () => { const b = $("top-say"), rest = SERIFU.filter((t) => t !== b.textContent); b.textContent = rest[Math.floor(Math.random() * rest.length)]; };

  function show(id) {
    if (id === "s-top") serifu();
    document.querySelectorAll(".screen").forEach((s) => s.classList.toggle("is-active", s.id === id));
    window.scrollTo(0, 0);
  }
  function toast(t) { const b = $("toast"), d = [...document.querySelectorAll("dialog[open]")].pop(); (d || document.body).append(b); b.textContent = t; b.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => { b.hidden = true; }, 2600); }
  const wipe = (c) => { if (c) c.width = c.height = 0; };

  function dropShare() { if (st.share) URL.revokeObjectURL(st.share.url); st.share = null; $("share-img").removeAttribute("src"); }
  function clearResult() { dropShare(); $("share-panel").hidden = true; $("share-photo").checked = false; st.answers = {}; st.result = null; $("top3").replaceChildren(); $("all").replaceChildren(); }
  /* 写真・結果をメモリから消す */
  function forget() {
    st.run++; clearResult();
    wipe(st.photo); ["pre-canvas", "scan-canvas", "res-photo", "try-me"].forEach((id) => wipe($(id)));
    st.photo = null; st.face = null; $("file-album").value = ""; $("file-camera").value = "";
    document.querySelectorAll("dialog[open]").forEach((d) => d.close());
    stopCamera();
  }
  function pickMode() { $("pick").hidden = false; $("preview").hidden = true; $("shoot-say").textContent = "まず、顔見せてもらおか！"; }
  function toShoot() { forget(); hideError(); pickMode(); show("s-shoot"); A.load().catch(() => {}); }   // 先に読み込んでおく（失敗しても、解析のときにもう一度試す）

  /* ---------- エラー ---------- */
  const ERRORS = {
    noface: ["顔が見つからへん", "写真の中に顔を見つけられませんでした。診断はしていません。", ["正面を向いて、顔全体が入るように撮る", "マスク・サングラス・手で隠さない", "明るい場所で撮る"]],
    multi: ["2人以上写ってるで", "誰の髪型を診断したらええか分からへん。1人だけの写真を使ってな。", ["1人だけで撮り直す", "後ろのポスターや友達も入らないようにする"]],
    small: ["顔が小さすぎる", "輪郭の細かい形が測れませんでした。", ["もう少し近づいて撮る", "顔が写真の3分の1以上になるようにする"]],
    cut: ["顔がはみ出してる", "輪郭が写真の外に切れてます。", ["おでこからあごまで、全部入れて撮る"]],
    dark: ["暗すぎて見えへん", "顔が暗くて、輪郭が分かりませんでした。", ["窓のほうを向いて撮る", "部屋の電気をつける"]],
    bright: ["まぶしすぎる", "顔が白く飛んで、輪郭が分かりませんでした。", ["直射日光やフラッシュを避ける"]],
    flat: ["顔がぼんやりしてる", "明暗の差がなくて、輪郭の境目が分かりませんでした。", ["レンズを拭く", "明るい場所でピントを合わせて撮る"]],
    sidelight: ["顔の半分が影になってる", "片側だけ暗いと、輪郭が正しく測れません。", ["光のほうを正面にして撮る"]],
    yaw: ["ちょっと横向いてるで", "横向きの写真では、顔の幅が正しく測れません。", ["レンズに鼻先を向けて、真正面で撮る"]],
    pitch: ["上か下を向いてるで", "上下に傾くと、縦横比とあごの形が変わってしまいます。", ["スマホを目の高さまで上げて撮る"]],
    roll: ["首、かしげすぎや", "顔が大きく傾いてます。", ["首をまっすぐにして撮る"]],
    mouth: ["口、開いてるで", "口が開いていると、顔の長さが変わってしまいます。", ["口を閉じて、真顔で撮る"]],
    unstable: ["輪郭がうまく測れへん", "測るたびに値がブレたので、診断するのをやめました。", ["ピントの合った、明るい正面の写真で試す", "髪や手でフェイスラインが隠れていない写真を使う", "加工アプリを通す前の写真を使う"]],
    decode: ["この写真、開かれへん", "画像を読み込めませんでした。", ["JPG・PNG・WebPの写真を選ぶ", "スクリーンショットを撮って、それを選ぶ"]],
    load: ["解析の準備に失敗した", "顔解析のデータを読み込めませんでした。写真はまだ残ってます。", ["電波のええ場所で「この写真で診断する」をもう一回押す", "Wi-Fiにつなぐ（最初の1回だけ約18MB読み込みます）"]],
    unsupported: ["このブラウザでは動かへん", "顔解析に必要な機能が入っていません。", ["SafariかChromeの最新版で開く", "iPhoneはiOS 16.4以上にアップデートする"]],
    camera: ["カメラが使われへん", "カメラの許可がないか、ほかのアプリが使っています。", ["「フォルダから写真を選ぶ」なら許可なしで使えます", "「カメラで撮影」をもう一回押すと、スマホのカメラアプリで撮れます"]]
  };
  function hideError() { $("err").hidden = true; }
  function showError(code) {
    const e = ERRORS[code] || ERRORS.load;
    $("err-title").textContent = e[0]; $("err-text").textContent = e[1]; $("err-tips").replaceChildren(...e[2].map((t) => el("li", "", t)));
    if (code !== "load" && code !== "unsupported") { wipe(st.photo); st.photo = null; wipe($("pre-canvas")); wipe($("scan-canvas")); pickMode(); $("shoot-say").textContent = "もう1枚、頼むわ！"; }
    $("err").hidden = false; show("s-shoot");
  }

  /* ---------- 写真を受け取る → プレビュー ---------- */
  async function takeFile(file) {
    if (!file) return;
    hideError();
    const url = URL.createObjectURL(file), im = new Image();
    try {
      im.src = url;
      await (im.decode ? im.decode() : new Promise((ok, ng) => { im.onload = ok; im.onerror = ng; }));
      wipe(st.photo); st.photo = A.toCanvas(im);
    } catch (e) { return showError("decode"); }
    finally { URL.revokeObjectURL(url); im.removeAttribute("src"); $("file-album").value = ""; $("file-camera").value = ""; }
    preview();
  }
  function preview() {
    const p = st.photo, c = $("pre-canvas"), k = Math.min(1, 900 / Math.max(p.width, p.height));
    c.width = Math.round(p.width * k); c.height = Math.round(p.height * k); c.getContext("2d").drawImage(p, 0, 0, c.width, c.height);
    hideError(); $("pick").hidden = true; $("preview").hidden = false; $("shoot-say").textContent = "おっ、ええやん！"; show("s-shoot");
  }
  async function openCamera() {
    if (st.camNG || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { $("file-camera").click(); return; }
    hideError();
    try { st.stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: st.facing, width: { ideal: 1920 }, height: { ideal: 1080 } } }); }
    catch (e) { st.camNG = true; return showError("camera"); }
    const v = $("cam-video"); v.srcObject = st.stream; v.classList.toggle("is-front", st.facing === "user"); show("s-camera"); v.play().catch(() => {});
  }
  function stopCamera() { if (st.stream) st.stream.getTracks().forEach((t) => t.stop()); st.stream = null; $("cam-video").srcObject = null; }
  function shoot() { const v = $("cam-video"); if (!v.videoWidth) return; wipe(st.photo); st.photo = A.toCanvas(v); stopCamera(); preview(); }

  /* ---------- STEP2 顔の分析 ---------- */
  function bar(name, p) { $(name + "-fill").style.width = p + "%"; $(name + "-pct").textContent = Math.round(p) + "%"; $(name + "-bar").setAttribute("aria-valuenow", Math.round(p)); }
  function log(name, v) { const li = el("li", "", name); li.append(el("b", "", v)); $("scan-log").append(li); }
  const beat = (ms) => wait(calm ? 60 : ms);     // 見えるように間をあけるだけ。処理が終わっていないのに進めることはしない

  async function scan() {
    if (!st.photo) return;
    const run = ++st.run, alive = () => run === st.run, photo = st.photo, cv = $("scan-canvas"), g = cv.getContext("2d"), say = (t) => { $("scan-msg").textContent = t; };
    show("s-scan"); $("scan-log").replaceChildren(); bar("scan", 0); say(A.isLoaded() ? "顔を探してる…👀" : "解析の準備中…👀");
    cv.width = 800; cv.height = 1000;
    const k = Math.max(800 / photo.width, 1000 / photo.height); g.drawImage(photo, (800 - photo.width * k) / 2, (1000 - photo.height * k) / 2, photo.width * k, photo.height * k);
    let crop = null; const paint = (view, pts) => { R.drawPhoto(g, photo, crop, 800); R.drawLines(g, view, pts, crop, 800); };
    try {
      await A.load((p) => { if (alive()) bar("scan", p * 40); });     // 0〜40%：実際の受信量
      if (!alive()) return; bar("scan", 40); say("顔を探してる…👀"); await beat(300); if (!alive()) return;
      const face = await A.analyze(photo, async (name, d) => {
        if (!alive()) return;
        if (name === "found") { crop = R.cropRect(d.pts); say("顔の輪郭を分析中…🔍"); bar("scan", 50); paint("scan", d.pts); log("見つけた点", d.pts.length + "個"); await beat(600); }
        else if (name === "pass") { bar("scan", 50 + 30 * d.index / d.total); if (d.pts) paint("scan", d.pts); await beat(150); }
        else if (name === "measured") {
          say("黄金バランスをチェック中…📐");
          for (const [v, key, p] of [["ratio", "faceRatio", 85], ["width", "cheekOut", 90], ["width", "jawWidth", 94], ["jaw", "chinAngle", 98]]) {
            if (!alive()) return; const it = R.ITEMS.find((x) => x.k === key); paint(v, d.pts); log(it.name, it.f(d.value[key])); bar("scan", p); await beat(480);
          }
        }
      });
      if (!alive()) return;
      st.face = face; bar("scan", 100); say("輪郭、測れたで！次は質問や"); await beat(900); if (!alive()) return;
      startQuiz();
    } catch (e) { if (alive()) showError(e && e.code ? e.code : "load"); }
  }

  /* ---------- STEP3 質問 ---------- */
  function startQuiz() { clearResult(); st.q = 0; renderQ(); show("s-quiz"); }
  function renderQ() {
    const Q = D.QUESTIONS, q = Q[st.q];
    $("q-no").textContent = `Q${st.q + 1} / ${Q.length}`; $("q-fill").style.width = (st.q + 1) / Q.length * 100 + "%"; $("q-bar").setAttribute("aria-valuenow", st.q + 1);
    $("q-say").textContent = q.say; $("q-title").textContent = q.q; $("q-back").hidden = st.q === 0;
    $("q-opts").replaceChildren(...q.options.map((o) => {
      const b = el("button", "opt"); b.type = "button"; b.append(el("span", "opt__e", o.e)); const t = el("span", "opt__t", o.t); if (o.d) t.append(el("small", "", o.d)); b.append(t);
      if (st.answers[q.id] === o.v) b.classList.add("is-on");
      b.onclick = () => { st.answers[q.id] = o.v; if (st.q < Q.length - 1) { st.q++; renderQ(); window.scrollTo(0, 0); $("q-title").focus({ preventScroll: true }); } else match(); };
      return b;
    }));
  }

  /* ---------- STEP4 照合（計算は先に終わらせてから、計算した順に見せる） ---------- */
  async function match() {
    const run = ++st.run, alive = () => run === st.run, say = (t) => { $("match-msg").textContent = t; };
    show("s-match"); bar("match", 0); say("似合う髪型を照合中…💇"); $("match-name").textContent = "";
    const res = D.rank(st.face.value, st.face.excluded, st.answers, STYLES); st.result = res;
    const byData = res.all.slice().sort((a, b) => a.order - b.order), n = byData.length;
    const put = (r) => { $("match-img").src = "./" + r.style.image; $("match-name").textContent = `${r.style.name}　${Math.round(r.total)}%`; };
    for (let i = 0; i < n; i++) {
      const im = new Image(); im.src = "./" + byData[i].style.image; await Promise.race([im.decode ? im.decode().catch(() => {}) : 0, wait(2500)]); if (!alive()) return;   // 画像が本当に読めてから進む
      put(byData[i]); bar("match", (i + 1) / n * 75); await beat(170); if (!alive()) return;
    }
    say("あなたのベストヘアを選定中…👑"); for (const r of res.top.slice().reverse().slice(0, 2)) { put(r); bar("match", r === res.top[2] ? 84 : 92); await beat(420); if (!alive()) return; }
    $("match-name").textContent = "？？？"; $("match-img").removeAttribute("src");
    renderResult();                                                    // 結果の画面を作り終えてから「診断完了」と出す
    bar("match", 100); say("診断完了！🎉"); await beat(750); if (!alive()) return;
    show("s-result"); confetti();
  }
  function confetti() {
    if (calm) return; const box = $("reveal"), cols = ["#ffe600", "#ff6bd6", "#a884ff", "#fff", "#ffa632"];
    for (let i = 0; i < 36; i++) { const c = el("i", "confetti"); c.style.cssText = `left:${Math.random() * 100}%;background:${cols[i % 5]};--dx:${(Math.random() - .5) * 160}px;--rot:${Math.random() * 900}deg;animation-duration:${2 + Math.random() * 2}s;animation-delay:${Math.random() * .6}s`; c.addEventListener("animationend", () => c.remove()); box.append(c); }
  }

  /* ---------- 結果 ---------- */
  const VIEWS = [["none", "写真だけ"], ["ratio", "縦横比"], ["width", "おでこ・頬・エラ"], ["jaw", "あごの形"]];
  function drawFace(view) {
    st.view = view; const f = st.face, cv = $("res-photo"), crop = R.cropRect(f.pts); cv.width = 800; cv.height = 1000;
    const g = cv.getContext("2d"); R.drawPhoto(g, st.photo, crop, 800); if (view !== "none") R.drawLines(g, view, f.pts, crop, 800);
    [...$("m-tabs").children].forEach((b) => b.setAttribute("aria-pressed", b.dataset.v === view));
  }
  $("m-tabs").append(...VIEWS.map(([v, t]) => { const b = el("button", "", t); b.type = "button"; b.dataset.v = v; b.onclick = () => { drawFace(v); $("res-photo").scrollIntoView({ block: "center", behavior: calm ? "auto" : "smooth" }); }; return b; }));

  function renderResult() {
    const res = st.result, ft = res.face, f = st.face, t = D.typeText(ft);
    $("res-type").textContent = ft.label; $("res-lead").textContent = t.lead; $("res-hair").textContent = t.hair; drawFace("none");
    const ex = [];
    $("m-list").replaceChildren(...R.ITEMS.map((it) => {
      const li = el("li"), off = f.excluded[it.k], z = ft.z[it.k];
      li.append(el("span", "m-name", it.name)); const b = el("b", "", off ? "測定なし" : it.f(f.value[it.k])); li.append(b);
      if (off) ex.push(it.name); li.append(el("span", "m-tag" + (Math.abs(z) >= 0.6 ? " is-on" : ""), off ? "—" : z >= 0.6 ? it.up : z <= -0.6 ? it.down : "標準的"), el("em", "", it.how)); return li;
    }));
    $("m-note").textContent = (ex.length ? `${ex.join("・")}は、写真を少しずつ変えて測ると値が安定しなかったので、診断に使っていません。` : "") + "「縦長め」などは、このサイトの基準と比べた目安です。写真1枚からの推定なので、角度やレンズで変わります。";
    $("top3").replaceChildren(...res.top.map((r, i) => rankCard(r, i)));
    $("all").replaceChildren(...res.all.map((r, i) => {
      const li = el("li"), b = el("button", "all__b"); b.type = "button"; b.append(pic(r.style, true)); const d = el("span", "all__t"); d.append(el("small", "", `${i + 1}位`), el("b", "", r.style.name), el("span", "all__s", `${Math.round(r.total)}%`)); b.append(d);
      if (res.top.includes(r)) b.classList.add("is-top"); b.onclick = () => { $("style-body").replaceChildren(...details(r)); $("dlg-style").showModal(); $("dlg-style").scrollTop = 0; }; li.append(b); return li;
    }));
  }

  function rankCard(r, i) {
    const c = el("article", "rank-card rank-" + (i + 1)), h = el("header", "rank-head");
    h.append(el("span", "rank-badge", ["👑 第1位", "🥈 第2位", "🥉 第3位"][i])); const m = el("p", "rank-score"); m.append(el("small", "", "マッチ度"), document.createTextNode(String(Math.round(r.total))), el("small", "", "%")); h.append(m);
    c.append(h, ...details(r)); return c;
  }
  /* 1つの髪型の中身（TOP3のカードと、一覧から開く画面で共通） */
  function details(r) {
    const s = r.style, v = st.face.value, ft = st.result.face, out = [], order = D.orderText(r, ft, st.answers);
    const fig = el("figure", "rank-pic"); fig.append(pic(s)); if (!r.ready) fig.append(el("span", "grow", "🌱 伸ばしてから"));
    out.push(fig, el("h3", "rank-name" + (s.name.length > 10 ? " is-long" : ""), s.name), el("p", "rank-catch", s.catch));

    const why = el("section", "rs"); why.append(el("h4", "", "おすすめ理由"));
    const ul = el("ul", "why"); D.reasons(r, v, ft, st.answers).forEach((x) => { const li = el("li"); li.append(el("span", "why__i", x.icon), el("span", "", x.text)); ul.append(li); }); why.append(ul);
    const care = D.cautions(r, st.answers); if (care.length) { const p = el("p", "care"); p.append(el("b", "", "気をつけること")); care.forEach((t) => p.append(el("span", "", t))); why.append(p); } out.push(why);

    const mood = el("p", "mood"); mood.append(el("b", "", "この髪型で"), document.createTextNode(s.mood + "になれる")); out.push(mood);

    const sp = el("dl", "spec"), row = (a, b) => { const d = el("div"); d.append(el("dt", "", a), el("dd", "", b)); sp.append(d); };
    row("セット難易度", "★".repeat(s.level) + "☆".repeat(5 - s.level)); row("朝の時間", `約${s.minutes}分`); row("必要な長さ", window.HAIR_LENGTH[s.length] + (s.length < 4 ? "〜" : "")); row("使うもの", s.tools); row("セット方法", s.set); out.push(sp);

    const od = el("section", "order"); od.append(el("h4", "", "💈 美容室でのオーダー文"), el("p", "order__t", order));
    const cp = btn("btn-primary", "📋 オーダー文をコピー", () => copy(order, "コピーしたで。美容室で見せたらOK！")), sh = btn("btn-ghost", "📱 美容師さんに見せる画面", () => salon(s, order)); od.append(cp, sh); out.push(od);
    out.push(btn("btn-pink btn-try", "🤳 この髪型を自分の顔で試す", () => tryOn(s)));
    return out;
  }
  function salon(s, order) { $("salon-name").textContent = s.name; $("salon-img").src = "./" + s.image; $("salon-img").alt = s.name + "の参考イラスト"; $("salon-text").textContent = order; $("dlg-salon").showModal(); $("dlg-salon").scrollTop = 0; }

  /* ---------- 自分の顔で試す ---------- */
  async function tryOn(s) {
    $("try-name").textContent = s.name; ["try-ref", "try-ref2"].forEach((id) => { $(id).src = "./" + s.image; $(id).alt = s.name + "の参考イラスト"; });
    $("try-prompt").value = CFG.PROMPT + CFG.PROMPT_NOTE.replace("{name}", s.name).replace("{feature}", s.feature);
    const c = $("try-me"); c.width = 400; c.height = 500; R.drawPhoto(c.getContext("2d"), st.photo, R.cropRect(st.face.pts), 400);
    st.ref = null; $("try-save").disabled = true; $("dlg-try").showModal(); $("dlg-try").scrollTop = 0;
    try { const blob = await window.HairShare.refJpg(s.image); st.ref = { blob, name: "hair-" + s.id + ".jpg", img: $("try-ref"), id: s.id }; } catch (e) { toast("参考画像を読み込めませんでした。画像を長押しして保存してな"); }
    $("try-save").disabled = false;
  }

  /* ---------- 保存・共有・コピー ---------- */
  /* iPhone・iPad は、Webページから直接「写真」アプリに保存できない決まりなので共有メニューを開く。Android・PC はそのままダウンロード */
  const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  document.querySelectorAll("[data-savehint]").forEach((p) => { p.textContent = IOS ? "押すと出てくるメニューで「画像を保存」を選ぶと、写真アプリに入るで。メニューが出えへん時は、画像を長押ししてな。" : "うまく保存できへん時は、画像を長押し（PCは右クリック）してな。"; });
  const longPress = (x) => { x.img.scrollIntoView({ block: "center" }); toast("画像を長押しして「写真に保存」を押してな"); };
  function download(x) {
    const url = URL.createObjectURL(x.blob), a = el("a"); a.href = url; a.download = x.name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 20000);
    toast(/Android/.test(navigator.userAgent) ? "保存したで。ギャラリーか「ダウンロード」を見てな" : "ダウンロードしたで");
  }
  async function openMenu(x) {
    const file = new File([x.blob], x.name, { type: x.blob.type });
    if (!(navigator.canShare && navigator.canShare({ files: [file] }))) return IOS ? longPress(x) : download(x);
    try { await navigator.share({ files: [file] }); } catch (e) { if (e.name !== "AbortError") IOS ? longPress(x) : download(x); }
  }
  const save = (x) => { if (x) IOS ? openMenu(x) : download(x); else toast("画像の準備ができてへん。少し待ってもう一回押してな"); };
  async function copy(text, ok) {
    try { await navigator.clipboard.writeText(text); toast(ok); return; } catch (e) { /* 下の方法で試す */ }
    const t = el("textarea"), box = [...document.querySelectorAll("dialog[open]")].pop() || document.body; t.value = text; t.style.cssText = "position:fixed;top:0;left:0;opacity:0"; t.readOnly = true; box.append(t); t.select(); t.setSelectionRange(0, text.length);
    let done = false; try { done = document.execCommand("copy"); } catch (e) { done = false; } t.remove(); toast(done ? ok : "コピーできへんかった。文章を長押しして選んでな");
  }
  async function buildShare() {
    if (!st.result) return; const run = st.run, on = $("share-photo").checked; dropShare();
    $("share-warn").textContent = on ? "⚠️ 顔写真が入ってます。ネットに出した画像は消しきれへんことがあるから、送る相手をよう考えてな。" : "今は顔写真なし。TOP3の髪型と顔タイプだけの画像です。";
    ["share-send", "share-save"].forEach((id) => { $(id).disabled = true; });
    let face = null; if (on) { face = el("canvas"); face.width = 720; face.height = 900; R.drawPhoto(face.getContext("2d"), st.photo, R.cropRect(st.face.pts), 720); }
    try {
      const blob = await window.HairShare.makePng({ top: st.result.top, type: st.result.face.label, photo: face, siteName: CFG.siteName, brand: CFG.brandName });
      if (run !== st.run || on !== $("share-photo").checked) return;
      dropShare(); st.share = { blob, url: URL.createObjectURL(blob), name: "niau-kamigata.png", img: $("share-img") }; $("share-img").src = st.share.url; ["share-send", "share-save"].forEach((id) => { $(id).disabled = false; });
    } catch (e) { toast("画像を作れませんでした。もう一回押してみて"); } finally { wipe(face); }
  }

  /* ---------- ボタン ---------- */
  document.querySelectorAll("[data-start]").forEach((b) => { b.onclick = () => { history.pushState({ in: 1 }, ""); toShoot(); }; });
  $("shoot-back").onclick = () => { forget(); show("s-top"); };
  $("btn-camera").onclick = openCamera; $("btn-album").onclick = () => $("file-album").click();
  $("file-album").onchange = (e) => takeFile(e.target.files[0]); $("file-camera").onchange = (e) => takeFile(e.target.files[0]);
  $("btn-analyze").onclick = () => { hideError(); scan(); }; $("btn-repick").onclick = toShoot; $("btn-delete").onclick = () => { toShoot(); toast("写真を消したで"); };
  $("cam-close").onclick = () => { stopCamera(); show("s-shoot"); }; $("cam-shot").onclick = shoot;
  $("cam-flip").onclick = () => { stopCamera(); st.facing = st.facing === "user" ? "environment" : "user"; openCamera(); };
  $("q-back").onclick = () => { if (st.q > 0) { st.q--; renderQ(); } };
  $("btn-expose").onclick = () => { $("share-panel").hidden = false; buildShare(); }; $("share-photo").onchange = buildShare;
  $("share-send").onclick = () => st.share && openMenu(st.share); $("share-save").onclick = () => save(st.share);
  $("btn-friend").onclick = async () => {
    const text = `自分に似合う髪型、実は知らんくない？\n写真1枚で、似合う髪型TOP3が分かるで。写真はどこにも送られへん。\n${CFG.SHARE_URL || location.origin + location.pathname}`;
    if (navigator.share) { try { await navigator.share({ text }); return; } catch (e) { if (e.name === "AbortError") return; } } copy(text, "コピーしたで。好きなとこに貼ってな");
  };
  $("btn-again").onclick = () => { st.run++; startQuiz(); }; $("btn-other").onclick = toShoot;
  $("try-save").onclick = () => save(st.ref); $("try-copy").onclick = () => copy($("try-prompt").value, "プロンプトをコピーしたで！"); $("try-open").href = CFG.CHATGPT_URL;
  document.querySelectorAll("[data-open]").forEach((b) => { b.onclick = () => $(b.dataset.open).showModal(); });
  document.querySelectorAll("[data-close]").forEach((b) => { b.onclick = () => b.closest("dialog").close(); });
  document.querySelectorAll("dialog").forEach((d) => d.addEventListener("close", () => document.body.append($("toast"))));

  const insta = $("insta");
  if (/^https:\/\/(www\.)?instagram\.com\//.test(CFG.INSTAGRAM_URL)) insta.href = CFG.INSTAGRAM_URL;
  else { insta.setAttribute("aria-disabled", "true"); insta.querySelector(".btn-link-label").textContent = "Instagramは準備中"; }

  /* 端末の「戻る」でトップへ。ページを離れるときは写真をメモリから消す（リンクで別タブを開いただけなら残る） */
  window.addEventListener("popstate", () => { forget(); show("s-top"); });
  window.addEventListener("pagehide", forget);
  window.addEventListener("pageshow", (e) => { if (e.persisted) { forget(); show("s-top"); } });

  $("top-say").textContent = ""; serifu();
  $("style-strip").append(...STYLES.map((s) => { const li = el("li"); li.append(pic(s, true), el("p", "", s.name)); return li; }));
})();
