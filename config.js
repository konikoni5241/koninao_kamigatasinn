/* =========================================================
   config.js ― 運営者が書きかえる設定
   ========================================================= */
window.APP_CONFIG = {
  siteName: "AI似合う髪型診断",
  brandName: "垢抜け関西人",

  /* Instagram（空 "" にすると、ボタンが「準備中」になります） */
  INSTAGRAM_URL: "https://www.instagram.com/koninao_52chan/",
  /* 友達に送るURL（空 "" なら、今開いているページのURLを自動で使います） */
  SHARE_URL: "",
  /* 「ChatGPTを開く」ボタンの行き先 */
  CHATGPT_URL: "https://chatgpt.com/",

  /* 自分の顔で試すときのプロンプト。{name} = 髪型名、{feature} = 髪型の特徴 に置きかわる */
  PROMPT: "1枚目の人物の顔を維持したまま、2枚目の参考画像の髪型に変更してください。目・眉・鼻・口・輪郭・肌質・顔の縦横比・表情は可能な限り変えず、髪型のみを自然に変更してください。美肌加工、小顔加工、顔の過度な美化はしないでください。正面から見たリアルなヘアスタイルシミュレーション画像を作成してください。",
  PROMPT_NOTE: "\n\n【補足】1枚目は私の顔写真、2枚目は「{name}」の参考イラストです（{feature}）。2枚目からは髪型の形だけを取り入れ、イラストの顔や画風は使わず、写真のような自然な髪の質感で仕上げてください。",

  /* MediaPipe Face Landmarker（顔の点の検出）。必要なファイルは全部このサイトの中に入っています */
  mediapipe: {
    version: "1.5.0",
    bundlePath: "./vision_bundle.mjs",
    wasmPath: ".",
    modelPath: "./face_landmarker.task",
    bytes: { model: 3758596, wasm: 13793926 },   // 読み込みの進み具合の計算用
    timeoutMs: 90000
  }
};
