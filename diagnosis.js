/* =========================================================
   diagnosis.js ― 【診断】測った顔の比率 ＋ 3つの回答 → 顔型・髪型ランキング
   ---------------------------------------------------------
   ・乱数は使いません。同じ写真・同じ回答なら、必ず同じ結果になります。
   ・ここにあるのは、ヘアデザインで一般的に言われる考え方
     （丸顔は縦、面長は横と前髪、など）を数字にした、このサイト独自のルールです。
     科学的な基準ではなく「似合いやすさの提案」です。
   ========================================================= */
(function (global) {
  "use strict";

  /* ---------- 1) 配点（合計100。ここを変えるだけで重みを調整できる） ---------- */
  const WEIGHTS = { face: 50, vibe: 25, length: 15, time: 10 };
  /* face の中身：顔型の相性表（hairstyles.js の face）と、測った比率 × シルエット（shape）の割合 */
  const FACE_MIX = { type: 0.55, ratio: 0.45 };
  /* TOP3 を選ぶとき、すでに選んだ髪型と同じグループなら引く点数（大きいほどバラける） */
  const SAME_GROUP_PENALTY = 9;

  /* 今の長さから、これより大きく足りない髪型は TOP3 に入れない（2 = 半年くらい伸ばせば届くものまで） */
  const MAX_GROW = 2;

  /* ---------- 2) 質問 ---------- */
  const QUESTIONS = [
    { id: "vibe", q: "どんな雰囲気になりたい？", say: "なりたい自分、教えてや！", options: [
      { v: "ikemen", t: "王道イケメン系", e: "👑" }, { v: "sawayaka", t: "爽やか好青年系", e: "🌿" },
      { v: "korea", t: "韓国アイドル系", e: "🎤" }, { v: "iroke", t: "大人っぽい色気系", e: "🌙" },
      { v: "wild", t: "ワイルド系", e: "🔥" }, { v: "natural", t: "自然体・ナチュラル系", e: "☁️" }] },
    { id: "time", q: "朝のヘアセットにかけられる時間は？", say: "ウソついたら続かへんで。", options: [
      { v: 1, t: "ほぼ0分", e: "😴" }, { v: 5, t: "5分以内", e: "⏱️" }, { v: 10, t: "10分くらい", e: "💈" }, { v: 20, t: "15分以上でもOK", e: "✨" }] },
    { id: "length", q: "今の髪の長さは？", say: "これでラストや！", options: [
      { v: 1, t: "ベリーショート", e: "1️⃣", d: "指でつまめないくらい" }, { v: 2, t: "ショート", e: "2️⃣", d: "前髪が眉くらいまで" },
      { v: 3, t: "ミディアム", e: "3️⃣", d: "前髪が目〜鼻くらい" }, { v: 4, t: "長め", e: "4️⃣", d: "前髪が口元くらい、えり足も長い" }] }
  ];

  /* ---------- 3) 顔型の判定 ----------
     z = (測定値 - c) ÷ s（-2.5〜+2.5 に収める）
       c … このサイトの基準値、s … 差のつきやすさ。
       どちらも、動作テスト用の顔写真で一つの顔型に偏りすぎないように決めた数字。日本人の平均値ではない。
     顔型の合致度 = Σ(重み × z) ÷ √Σ(重み²)
     卵型は「どこにも大きなかたよりがない」顔型なので、かたよりが小さいほど点が上がる。 */
  const BASE = {
    faceRatio: { c: 1.188, s: 0.045 },  // 顔の縦横比
    foreWidth: { c: 0.850, s: 0.020 },  // おでこ幅 ÷ 顔幅
    jawWidth:  { c: 0.804, s: 0.020 },  // エラ幅 ÷ 顔幅
    cheekOut:  { c: 1.209, s: 0.016 },  // 頬骨の張り出し
    taper:     { c: 0.946, s: 0.038 },  // エラ幅 ÷ おでこ幅
    chinWidth: { c: 0.450, s: 0.018 },  // あご先まわりの幅 ÷ 顔幅
    chinAngle: { c: 140.8, s: 4.2 },    // あご先の角度
    jawAngle:  { c: 151.5, s: 3.6 }     // エラの角度
  };
  const TYPES = {
    round:   { name: "丸顔", w: { faceRatio: -1.1, chinAngle: 0.7, chinWidth: 0.3 } },
    long:    { name: "面長", w: { faceRatio: 1.2, cheekOut: -0.2 } },
    base:    { name: "ベース型", w: { jawWidth: 1, taper: 0.4, jawAngle: -0.8, chinWidth: 0.4 } },
    invtri:  { name: "逆三角形", w: { taper: -0.9, foreWidth: 0.6, chinAngle: -0.6, chinWidth: -0.5 } },
    diamond: { name: "ひし形", w: { cheekOut: 1.2, foreWidth: -0.8, chinAngle: -0.3 } },
    oval:    { name: "卵型", w: null }
  };
  const OVAL = { max: 1.5, slope: 0.85 };   // 卵型の点 = max - slope × かたよりの大きさ
  const SHARP = 0.42;                       // 小さいほど、いちばん近い顔型に寄せて考える
  const MIX_LIMIT = 0.45;                   // 2位の点がこの差以内なら「◯◯寄り」と表示

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  function faceType(value, excluded) {
    const z = {}, ex = excluded || {};
    for (const k in BASE) z[k] = ex[k] || !isFinite(value[k]) ? 0 : clamp((value[k] - BASE[k].c) / BASE[k].s, -2.5, 2.5);
    const score = {};
    for (const id in TYPES) {
      const w = TYPES[id].w; if (!w) continue;
      let s = 0, n = 0; for (const k in w) { s += w[k] * z[k]; n += w[k] * w[k]; }
      score[id] = s / Math.sqrt(n);
    }
    const key = ["faceRatio", "jawWidth", "cheekOut", "taper", "chinAngle"];
    const bias = Math.sqrt(key.reduce((s, k) => s + z[k] * z[k], 0) / key.length);
    score.oval = OVAL.max - OVAL.slope * bias;
    const ids = Object.keys(score).sort((a, b) => score[b] - score[a]);
    const top = score[ids[0]], ex2 = ids.map((id) => Math.exp((score[id] - top) / SHARP)), sum = ex2.reduce((s, v) => s + v, 0);
    const share = {}; ids.forEach((id, i) => { share[id] = ex2[i] / sum; });   // 6つの顔型への近さ（合計1）
    const main = ids[0], sub = score[ids[0]] - score[ids[1]] < MIX_LIMIT ? ids[1] : null;
    return { z, score, share, main, sub, label: sub ? `${TYPES[sub].name}寄りの${TYPES[main].name}` : TYPES[main].name };
  }

  /* ---------- 4) 測った比率 × 髪型のシルエット ----------
     gain(シルエット) … +なら相性アップ、-ならダウン（だいたい -1〜+1）
     z の向き（dir）に当てはまる人だけに効く。why は「おすすめ理由」、care は「気をつける点」に使う。 */
  const num = (v, d) => v.toFixed(d);
  const RULES = [
    { id: "long", k: "faceRatio", dir: 1, trait: "縦の長さが出やすい輪郭",
      gain: (s) => 0.9 * (s.bangs - 0.45) + 0.45 * s.side - 0.75 * s.height,
      fact: (v) => `顔の縦横比が1:${num(v, 2)}で、縦の印象が出やすい輪郭`,
      why: (s) => s.bangs >= 0.5 ? "前髪がおでこを隠して縦の長さをやわらげてくれる" : "横に丸みが出て、縦長に見えにくい",
      care: "トップの高さは出しすぎないほうがバランスを取りやすい", tweak: "トップの高さは出しすぎず、横に自然な丸みを残してください。" },
    { id: "short", k: "faceRatio", dir: -1, trait: "横の広がりが出やすい輪郭",
      gain: (s) => 0.65 * s.height - 0.5 * s.side - 0.5 * (s.bangs - 0.4),
      fact: (v) => `顔の縦横比が1:${num(v, 2)}で、丸みのある輪郭`,
      why: (s) => s.height >= 0.3 ? "トップの高さで縦のラインができて、すっきり見えやすい" : s.side < -0.2 ? "サイドがタイトやから、横に広がって見えにくい" : "前髪のすき間からおでこが見えて、縦のラインを作りやすい",
      care: "サイドがふくらむと丸さが強調されやすい", tweak: "サイドはふくらまないようにおさえて、トップに少し高さが出るようにしてください。" },
    { id: "jaw", k: "jawWidth", dir: 1, trait: "エラまわりがしっかりした輪郭",
      gain: (s) => 0.7 * (s.soft - 0.45) + 0.6 * (s.cover - 0.3) + 0.2 * s.height,
      fact: (v) => `エラの幅が顔幅の${num(v * 100, 0)}%で、しっかりめ`,
      why: (s) => s.cover >= 0.5 ? "顔まわりの毛がフェイスラインにかかって、角をやわらげてくれる" : "やわらかい毛流れが、直線的な輪郭とうまく中和する",
      care: "サイドを短くしすぎるとエラが目立ちやすい", tweak: "もみあげから顔まわりは短くしすぎず、やわらかい毛流れを残してください。" },
    { id: "slim", k: "taper", dir: -1, trait: "あごに向かって細くなる輪郭",
      gain: (s) => 0.5 * (s.bangs - 0.35) + 0.55 * s.side + 0.45 * (s.cover - 0.2),
      fact: (v) => `エラ幅がおでこ幅の${num(v * 100, 0)}%で、下に向かってシャープ`,
      why: (s) => s.side >= 0.2 || s.cover >= 0.5 ? "耳から下にふんわり感が出て、細いあごとのバランスが取れる" : "前髪でおでこの広さがおさえられて、上下のバランスが整う",
      care: "トップだけにボリュームが出ると、あごの細さが目立ちやすい", tweak: "耳まわりから下は軽くしすぎず、少し丸みを残してください。" },
    { id: "cheek", k: "cheekOut", dir: 1, trait: "頬骨のあたりがいちばん広い輪郭",
      gain: (s) => 0.6 * (s.bangs - 0.35) + 0.6 * s.side + 0.5 * (s.cover - 0.2),
      fact: () => "おでことエラより頬骨のあたりが広い輪郭",
      why: (s) => s.cover >= 0.5 ? "顔まわりの毛が頬骨にかかって、横幅が目立ちにくい" : "こめかみのあたりにボリュームが出て、頬骨との差がなだらかになる",
      care: "こめかみを刈り上げすぎると頬骨が目立ちやすい", tweak: "こめかみのあたりは短くしすぎず、ふんわり残してください。" },
    { id: "sharp", k: "chinAngle", dir: -1, trait: "あご先がシャープな輪郭",
      gain: (s) => 0.5 * (s.soft - 0.4) + 0.3 * (s.bangs - 0.4),
      fact: (v) => `あご先の角度が${num(v, 0)}度で、シャープめ`,
      why: (s) => s.soft >= 0.5 ? "曲線のある毛流れで、シャープなあご先がきつく見えにくい" : "前髪を下ろすと、シャープなあご先とのバランスが取りやすい",
      care: "直線的に立たせると、少しきつい印象になりやすい", tweak: "全体に直線的になりすぎないように、毛先に動きをつけてください。" }
  ];

  /* 顔の比率 → 0〜100。50が「可もなく不可もなく」。かたよりが小さい人は、どの髪型も合わせやすいので底上げ */
  function ratioScore(style, ft) {
    let sum = 0, load = 0; const parts = [];
    for (const r of RULES) {
      const a = Math.min(2, Math.max(0, ft.z[r.k] * r.dir - 0.25)); if (!a) continue;
      const g = a * r.gain(style.shape); sum += g; load += a; parts.push({ rule: r, g, a });
    }
    const free = Math.max(0, 1 - load / 3);     // かたよりの小ささ
    return { score: clamp(62 + 14 * free + 26 * sum, 0, 100), parts };
  }

  /* ---------- 5) 髪の長さ・セット時間 ---------- */
  function lengthFit(need, now) {              // 足りない = 伸ばす必要あり / 長い = 切ればできる
    const d = now - need;
    if (d >= 0) return [100, 95, 86, 78][d];
    return { "-1": 48, "-2": 18, "-3": 0 }[d];
  }
  function lengthNote(need, now) {
    const d = need - now;
    if (d <= 0) return { ok: true, text: d === 0 ? "今の長さのままで切ってもらえる" : "切るだけで今すぐできる" };
    return { ok: false, text: `伸ばしてから。目安はあと${["", "2〜4か月", "5〜8か月", "9か月以上"][d]}（髪は1か月に約1cm伸びる計算）` };
  }
  const timeFit = (need, has) => need <= has ? 100 : clamp(100 - (need - has) * 9, 5, 100);

  /* ---------- 6) ランキング ---------- */
  function rank(value, excluded, answers, styles) {
    const list = styles || global.HAIRSTYLES, ft = faceType(value, excluded), W = WEIGHTS, sumW = W.face + W.vibe + W.length + W.time;
    const all = list.map((s, order) => {
      const table = Object.keys(ft.share).reduce((t, id) => t + ft.share[id] * s.face[id], 0), ratio = ratioScore(s, ft);
      const sc = { face: FACE_MIX.type * table + FACE_MIX.ratio * ratio.score, vibe: s.vibe[answers.vibe], length: lengthFit(s.length, answers.length), time: timeFit(s.minutes, answers.time) };
      const total = (sc.face * W.face + sc.vibe * W.vibe + sc.length * W.length + sc.time * W.time) / sumW;
      return { style: s, sc, total, parts: ratio.parts, order, ready: s.length <= answers.length };
    }).sort((a, b) => b.total - a.total || a.style.level - b.style.level || a.order - b.order);

    // TOP3：同じグループが並ばないように選ぶ
    const top = [];
    while (top.length < 3 && top.length < all.length) {
      let best = null, bs = -Infinity;
      for (const r of all) {
        if (top.includes(r) || r.style.length - answers.length > MAX_GROW) continue;
        const v = r.total - SAME_GROUP_PENALTY * top.filter((t) => t.style.group === r.style.group).length;
        if (v > bs) { bs = v; best = r; }
      }
      if (!best) break;
      top.push(best);
    }
    // 3つとも「伸ばしてから」になったら、1つは今の長さでできる髪型にする
    if (!top.some((r) => r.ready)) { const now = all.find((r) => r.ready); if (now) { top[2] = now; } }
    top.sort((a, b) => b.total - a.total);
    return { face: ft, all, top };
  }

  /* ---------- 7) 文章 ---------- */
  const TYPE_TEXT = {
    round: ["縦と横の差が小さめで、丸みのあるやさしい輪郭。", "トップに高さを出したり、おでこを少し見せたりして、縦のラインを作る髪型と相性がいい傾向があります。サイドはふくらませないのがコツ。"],
    long: ["縦の印象がやや強く、すっきり大人っぽい輪郭。", "前髪を下ろしたり、横に丸みを出したりする髪型が似合いやすい傾向があります。トップの高さは出しすぎないのがコツ。"],
    oval: ["縦横のバランスに大きなかたよりがない輪郭。", "合わせられる髪型の幅が広いので、なりたい雰囲気で選んで大丈夫。おでこを出しても隠しても、まとまりやすい傾向があります。"],
    base: ["エラまわりがしっかりしていて、男らしい輪郭。", "やわらかい毛流れやパーマっぽい動き、顔まわりに毛を残す髪型と相性がいい傾向があります。サイドの刈りすぎには注意。"],
    invtri: ["おでこからあごに向かって細くなる、シャープな輪郭。", "前髪でおでこの広さをおさえて、耳から下にふんわり感を出す髪型が似合いやすい傾向があります。"],
    diamond: ["頬骨のあたりに存在感がある、立体的な輪郭。", "こめかみのあたりにボリュームを出したり、顔まわりに毛を残したりする髪型と相性がいい傾向があります。"]
  };
  function typeText(ft) {
    const m = TYPE_TEXT[ft.main], s = ft.sub && TYPE_TEXT[ft.sub];
    return { lead: m[0] + (s ? `${TYPES[ft.sub].name}の特徴も少し入っています。` : ""), hair: m[1] };
  }

  const VIBE_NAME = {}; QUESTIONS[0].options.forEach((o) => { VIBE_NAME[o.v] = o.t; });

  /* おすすめ理由（この人の測定値・回答から作る） */
  function reasons(r, value, ft, answers) {
    const s = r.style, out = [];
    const good = r.parts.filter((p) => p.g > 0.04 && p.a >= 0.35).sort((a, b) => b.g - a.g);
    if (good.length) good.slice(0, 2).forEach((p) => out.push({ icon: "📐", tag: "輪郭", text: `${p.rule.fact(value[p.rule.k])}。${p.rule.why(s.shape)}。` }));
    else if (s.face[ft.main] >= 80) out.push({ icon: "📐", tag: "輪郭", text: `${ft.label}の輪郭と合わせやすい形。${s.feature}がなじみやすい。` });
    else out.push({ icon: "📐", tag: "輪郭", text: `${ft.label}の輪郭には少し工夫がいるけど、雰囲気や長さの条件がよく合ってる。` });
    if (r.sc.vibe >= 75) out.push({ icon: "✨", tag: "雰囲気", text: `なりたい「${VIBE_NAME[answers.vibe]}」を作りやすい髪型。相性は15種類の中でも高め。` });
    else if (r.sc.vibe >= 55) out.push({ icon: "✨", tag: "雰囲気", text: `「${VIBE_NAME[answers.vibe]}」にも、セットしだいで寄せやすい。` });
    const L = lengthNote(s.length, answers.length);
    out.push({ icon: L.ok ? "✂️" : "🌱", tag: "長さ", text: L.text + "。" });
    if (r.sc.time >= 100) out.push({ icon: "⏰", tag: "朝", text: `セットは約${s.minutes}分。使える時間におさまる。` });
    return out;
  }
  function cautions(r, answers) {
    const s = r.style, out = [], bad = r.parts.filter((p) => p.g < -0.15).sort((a, b) => a.g - b.g)[0];
    if (bad) out.push(bad.rule.care + "。");
    if (r.sc.time < 100) out.push(`セットに約${s.minutes}分かかる。朝は少し早起きか、休みの日用に。`);
    if (s.school) out.push(s.school);
    return out;
  }
  /* 美容室で見せる文章：髪型の基本文 ＋ この人の輪郭に合わせた一言 ＋ 朝の時間 */
  function orderText(r, ft, answers) {
    const s = r.style, main = r.parts.slice().sort((a, b) => b.a - a.a)[0]; let t = s.order;
    if (main && main.a >= 0.35) t += main.rule.tweak;
    if (answers.time <= 1) t += "朝はほとんどセットしないので、乾かすだけでまとまるようにお願いします。";
    else if (answers.time < s.minutes) t += "朝のセットが短い時間で済むように、扱いやすくしてほしいです。";
    if (s.length > answers.length) t += "まだ長さが足りないと思うので、この髪型に向けて伸ばしていくための整え方でお願いします。";
    return t;
  }

  global.HairDiagnosis = { WEIGHTS, QUESTIONS, BASE, TYPES, RULES, faceType, rank, typeText, reasons, cautions, orderText, lengthNote, VIBE_NAME };
})(typeof window !== "undefined" ? window : globalThis);
