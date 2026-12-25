/* =========================================================
   hairstyles.js ― 髪型データ（髪型の追加・修正はこのファイルだけでOK）
   ---------------------------------------------------------
   1つの髪型 = 下の HAIRSTYLES の { ... } 1ブロック。
   追加するときは、ブロックを丸ごとコピーして id と image を変え、画像を同じ場所に置く。

   id      … 半角英数字。ほかと重ならない名前
   image   … 参考画像のファイル名（縦長 4:5。900×1125 くらい）
   group   … 似た髪型のグループ。TOP3 に同じグループが並びにくくなる
             mash = マッシュ / part = 前髪を分ける（長めも含む） / up = 短髪・上げる / short = 短め / perm = パーマ / long = 長め
   face    … 顔型との相性 0〜100（100 が一番合わせやすい）
             round 丸顔 / long 面長 / oval 卵型 / base ベース型 / invtri 逆三角形 / diamond ひし形
   shape   … 髪型のシルエット。測った顔の比率と直接かけ合わせる数字
             height トップの高さ   -1（低い）〜 +1（高い）
             side   横のボリューム -1（タイト）〜 +1（ふんわり）
             bangs  おでこの隠れ方  0（全部出す）〜 1（全部隠す）
             cover  ほほ・エラの隠れ方 0 〜 1
             soft   毛流れのやわらかさ 0（直線的）〜 1（曲線的）
   vibe    … なりたい雰囲気との一致 0〜100
             ikemen 王道イケメン / sawayaka 爽やか / korea 韓国アイドル / iroke 色気 / wild ワイルド / natural ナチュラル
   length  … 必要な髪の長さ 1 ベリーショート / 2 ショート / 3 ミディアム / 4 長め
   minutes … 朝のセット時間の目安（分）
   level   … セット難易度 1（かんたん）〜 5（むずい）
   ========================================================= */
window.HAIR_LENGTH = { 1: "ベリーショート", 2: "ショート", 3: "ミディアム", 4: "長め" };

window.HAIRSTYLES = [
  {
    id: "natural-mash", name: "ナチュラルマッシュ", image: "hair-natural-mash.webp", group: "mash",
    catch: "清潔感と親しみやすさの、ど定番。",
    feature: "眉にかかるくらいの前髪を自然に下ろした、丸みのあるシルエット",
    mood: "やわらかくて、話しかけやすい雰囲気",
    face: { round: 56, long: 90, oval: 88, base: 68, invtri: 84, diamond: 82 },
    shape: { height: -0.2, side: 0.3, bangs: 0.82, cover: 0.25, soft: 0.6 },
    vibe: { ikemen: 66, sawayaka: 82, korea: 60, iroke: 30, wild: 12, natural: 100 },
    length: 2, minutes: 4, level: 1, tools: "ドライヤー（あればバーム）",
    order: "ナチュラルマッシュにしたいです。前髪は眉に少しかかるくらいで、自然に下ろしたいです。全体は丸みを残しつつ、重くならないように量を減らして、耳まわりとえり足はすっきりさせてください。",
    set: "全体をぬらして、前髪を上から乾かすだけ。最後にバームを毛先に少し。"
  },
  {
    id: "korean-mash", name: "韓国風マッシュ", image: "hair-korean-mash.webp", group: "mash",
    catch: "つやと重さで、一気にアイドル感。",
    feature: "目の上ギリギリの長めの前髪と、耳にかかる重めの丸いシルエット",
    mood: "つやがあって、小ぎれいで今っぽい雰囲気",
    face: { round: 46, long: 94, oval: 86, base: 72, invtri: 82, diamond: 90 },
    shape: { height: -0.4, side: 0.5, bangs: 1, cover: 0.6, soft: 0.7 },
    vibe: { ikemen: 62, sawayaka: 50, korea: 100, iroke: 62, wild: 12, natural: 62 },
    length: 3, minutes: 8, level: 2, tools: "ドライヤー・ヘアオイル（あればアイロン）",
    order: "韓国風の重めマッシュにしたいです。前髪は目の上ギリギリの長さで厚めに残して、サイドは耳に少しかかるくらいにしてください。表面はすきすぎず、つやと丸みが出るようにお願いします。",
    set: "前髪を前に向かって乾かし、毛先だけ内側に軽く曲げる。オイルを1滴なじませて完成。"
  },
  {
    id: "seethrough-mash", name: "シースルーマッシュ", image: "hair-seethrough-mash.webp", group: "mash",
    catch: "前髪のすき間で、重さゼロ。",
    feature: "おでこがほんのり透ける薄めの前髪と、丸みのあるマッシュ",
    mood: "軽くて、さりげなくおしゃれな雰囲気",
    face: { round: 80, long: 80, oval: 92, base: 76, invtri: 86, diamond: 80 },
    shape: { height: 0, side: 0.1, bangs: 0.55, cover: 0.3, soft: 0.6 },
    vibe: { ikemen: 68, sawayaka: 84, korea: 88, iroke: 54, wild: 12, natural: 80 },
    length: 2, minutes: 6, level: 2, tools: "ドライヤー・軽めのワックスかバーム",
    order: "シースルーマッシュにしたいです。前髪は眉と目の間くらいの長さで、おでこが少し透けるように薄めにしてください。全体は丸みのあるマッシュで、サイドは広がらないように軽くしてほしいです。",
    set: "前髪を乾かしたら、バームをつけた指で細い束に分けるだけ。"
  },
  {
    id: "center-part", name: "センターパート", image: "hair-center-part.webp", group: "part",
    catch: "分けるだけで、3割増し大人。",
    feature: "前髪を真ん中で分けて、おでこを見せるゆるいカーブの毛流れ",
    mood: "大人っぽくて、ちょっと余裕のある雰囲気",
    face: { round: 88, long: 60, oval: 96, base: 80, invtri: 74, diamond: 76 },
    shape: { height: 0.3, side: 0.1, bangs: 0.25, cover: 0.45, soft: 0.6 },
    vibe: { ikemen: 88, sawayaka: 66, korea: 78, iroke: 100, wild: 34, natural: 58 },
    length: 3, minutes: 10, level: 3, tools: "ドライヤー・ワックスかバーム",
    order: "自然に分かれるセンターパートにしたいです。前髪は分けたときに頬骨くらいに来る長さで残して、サイドは広がりすぎないように、全体に軽さと動きが出るようにしてください。",
    set: "前髪の根元をぬらし、後ろに向かって乾かしてから真ん中で分ける。毛先にバーム。"
  },
  {
    id: "comma-hair", name: "コンマヘア", image: "hair-comma-hair.webp", group: "part",
    catch: "前髪のカーブが、全部もっていく。",
    feature: "分けた前髪の毛先を「,」の形に内巻きにした、おでこ半分見せのスタイル",
    mood: "韓国ドラマに出てきそうな、作り込んだ色っぽさ",
    face: { round: 82, long: 74, oval: 92, base: 76, invtri: 84, diamond: 82 },
    shape: { height: 0.2, side: 0.2, bangs: 0.5, cover: 0.35, soft: 0.9 },
    vibe: { ikemen: 78, sawayaka: 46, korea: 100, iroke: 90, wild: 18, natural: 34 },
    length: 3, minutes: 13, level: 4, tools: "ドライヤー・アイロン・スプレー",
    order: "コンマヘアにしたいです。分け目は7:3くらいで、前髪は目の下くらいの長さを残して、毛先が内側に丸まるようにしてください。サイドと後ろは短めにすっきり、トップは少しボリュームが出るようにお願いします。",
    set: "分け目をつけて乾かし、前髪の毛先をアイロンで内側に1回巻く。スプレーでキープ。"
  },
  {
    id: "feather-perm", name: "フェザーパーマ風", image: "hair-feather-perm.webp", group: "perm",
    catch: "毛先が羽みたいに、ふわっと。",
    feature: "毛先が外に軽くはねる、羽のようなレイヤーと動き",
    mood: "ふわっと軽くて、こなれた雰囲気",
    face: { round: 60, long: 88, oval: 88, base: 86, invtri: 92, diamond: 92 },
    shape: { height: 0, side: 0.7, bangs: 0.7, cover: 0.55, soft: 1 },
    vibe: { ikemen: 62, sawayaka: 62, korea: 84, iroke: 72, wild: 40, natural: 74 },
    length: 3, minutes: 8, level: 3, tools: "ドライヤー・ムースかバーム（パーマかアイロン）",
    order: "フェザーパーマ風にしたいです。全体にレイヤーを入れて軽くして、毛先が外にふわっと流れるようにしてください。前髪は眉にかかるくらいで、重く見えないようにお願いします。パーマをかけたほうがいいかも相談したいです。",
    set: "ムースをもみ込み、毛先を外に逃がすように乾かす。仕上げに毛先を軽くつまむ。"
  },
  {
    id: "nuance-perm", name: "ニュアンスパーマ風", image: "hair-nuance-perm.webp", group: "perm",
    catch: "クセ毛っぽさが、いちばんずるい。",
    feature: "全体にゆるいうねりがある、くしゃっとした無造作な質感",
    mood: "頑張ってなさそうなのにおしゃれに見える雰囲気",
    face: { round: 64, long: 86, oval: 86, base: 94, invtri: 82, diamond: 86 },
    shape: { height: 0.1, side: 0.6, bangs: 0.75, cover: 0.4, soft: 1 },
    vibe: { ikemen: 56, sawayaka: 46, korea: 72, iroke: 76, wild: 50, natural: 78 },
    length: 3, minutes: 6, level: 2, tools: "ムースかバーム（パーマが前提）",
    order: "ゆるいニュアンスパーマ風にしたいです。強いカールではなく、クセ毛っぽい自然なうねりが出る感じが希望です。前髪は目にかからない長さで、サイドが広がりすぎないように量を調整してください。",
    set: "ぬらしてムースをもみ込み、手でにぎりながら乾かす。朝はほぼこれだけ。"
  },
  {
    id: "upbang-short", name: "アップバングショート", image: "hair-upbang-short.webp", group: "up",
    catch: "おでこ全開。自信がある男に見える。",
    feature: "前髪を立ち上げて、おでこと眉をしっかり見せる短髪",
    mood: "爽やかで、ハキハキした雰囲気",
    face: { round: 96, long: 46, oval: 90, base: 74, invtri: 62, diamond: 58 },
    shape: { height: 0.9, side: -0.7, bangs: 0, cover: 0, soft: 0.2 },
    vibe: { ikemen: 90, sawayaka: 98, korea: 30, iroke: 58, wild: 76, natural: 44 },
    length: 2, minutes: 8, level: 3, tools: "ドライヤー・ハードワックス",
    order: "アップバングショートにしたいです。前髪は立ち上げやすい長さにして、サイドは短くすっきり、トップは少し長めに残して動きが出るようにしてください。",
    set: "前髪の根元を後ろに向かって乾かす。ワックスを手に広げて、下から上へかき上げる。"
  },
  {
    id: "classic-short", name: "王道ショート", image: "hair-classic-short.webp", group: "short",
    catch: "迷ったらこれ。ハズさない優等生。",
    feature: "短めの前髪を軽く横に流した、耳まわりすっきりのショート",
    mood: "清潔感があって、誰からも好かれやすい雰囲気",
    face: { round: 78, long: 76, oval: 96, base: 78, invtri: 80, diamond: 74 },
    shape: { height: 0.2, side: -0.3, bangs: 0.5, cover: 0.05, soft: 0.4 },
    vibe: { ikemen: 100, sawayaka: 96, korea: 34, iroke: 50, wild: 42, natural: 86 },
    length: 2, minutes: 4, level: 1, tools: "ドライヤー・軽めのワックス",
    order: "清潔感のあるショートにしたいです。前髪は眉の少し上で、軽く横に流せるようにしてください。耳まわりとえり足は短くすっきり、トップは自然に動く長さを残してほしいです。",
    set: "前髪を流したい方向に乾かして、ワックスを毛先に少しだけ。"
  },
  {
    id: "spiky-short", name: "スパイキーショート", image: "hair-spiky-short.webp", group: "up",
    catch: "攻めの毛束。体育祭で一番目立つ。",
    feature: "全体の毛束を立たせた、エッジのきいた短髪",
    mood: "元気で、ワイルドな雰囲気",
    face: { round: 90, long: 40, oval: 82, base: 66, invtri: 58, diamond: 52 },
    shape: { height: 1, side: -0.5, bangs: 0, cover: 0, soft: 0 },
    vibe: { ikemen: 58, sawayaka: 66, korea: 10, iroke: 40, wild: 100, natural: 18 },
    length: 2, minutes: 9, level: 3, tools: "ドライヤー・ハードワックス・スプレー",
    order: "スパイキーショートにしたいです。サイドと後ろは短く刈って、トップは束感が出るように長さに差をつけてください。ワックスで立たせやすいように、毛先は軽めでお願いします。",
    set: "根元を立てるように乾かし、ハードワックスで毛束をつまんで立たせる。スプレーで固定。"
  },
  {
    id: "two-block", name: "ツーブロックショート", image: "hair-two-block.webp", group: "short",
    catch: "横は短く、上は自由に。",
    feature: "サイドを刈り上げ、上の髪をかぶせたメリハリのあるショート",
    mood: "すっきりしていて、男らしい雰囲気",
    face: { round: 94, long: 58, oval: 88, base: 72, invtri: 70, diamond: 56 },
    shape: { height: 0.4, side: -1, bangs: 0.45, cover: 0, soft: 0.3 },
    vibe: { ikemen: 80, sawayaka: 86, korea: 48, iroke: 60, wild: 82, natural: 58 },
    length: 2, minutes: 5, level: 2, tools: "ドライヤー・ワックス",
    order: "ツーブロックにしたいです。サイドは6〜9mmくらいで刈り上げて、上の髪を自然にかぶせてください。トップは動きが出る長さを残して、前髪は眉の上くらいでお願いします。",
    set: "トップを乾かして、ワックスを全体になじませ、毛先を軽くつまむ。",
    school: "学校によっては校則で禁止されていることがあります。切る前に確認を。"
  },
  {
    id: "wolf-cut", name: "ウルフカット", image: "hair-wolf-cut.webp", group: "long",
    catch: "えり足で語る、上級者。",
    feature: "トップは短く、えり足を長く残した、段差のあるシルエット",
    mood: "個性があって、ちょっと危ない色気のある雰囲気",
    face: { round: 74, long: 66, oval: 86, base: 90, invtri: 92, diamond: 90 },
    shape: { height: 0.3, side: 0.2, bangs: 0.7, cover: 0.8, soft: 0.8 },
    vibe: { ikemen: 48, sawayaka: 22, korea: 86, iroke: 88, wild: 92, natural: 40 },
    length: 4, minutes: 10, level: 4, tools: "ドライヤー・バーム（あればアイロン）",
    order: "ウルフカットにしたいです。トップにレイヤーを入れて丸みを出し、えり足は首にそう長さで残してください。顔まわりは輪郭にそうように段をつけて、全体は軽くしてほしいです。",
    set: "トップをふんわり乾かし、えり足は首にそわせる。バームで毛先に束感を出す。",
    school: "えり足の長さは、校則で決まっている学校が多めです。切る前に確認を。"
  },
  {
    id: "side-part", name: "七三パート", image: "hair-side-part.webp", group: "part",
    catch: "きちんと感に、色気を足す。",
    feature: "7:3で分けて、前髪をななめに流した上品なスタイル",
    mood: "きちんとしていて、知的で大人な雰囲気",
    face: { round: 88, long: 66, oval: 92, base: 84, invtri: 70, diamond: 66 },
    shape: { height: 0.5, side: -0.4, bangs: 0.2, cover: 0.05, soft: 0.5 },
    vibe: { ikemen: 90, sawayaka: 76, korea: 44, iroke: 94, wild: 40, natural: 34 },
    length: 2, minutes: 9, level: 3, tools: "ドライヤー・ジェルかグリース",
    order: "七三分けのスタイルにしたいです。分け目は7:3で、前髪はななめに流せる長さにしてください。サイドは短めにおさえて、トップは少し立ち上がるようにお願いします。",
    set: "分け目をつけて、前髪の根元を立ち上げながら横に乾かす。ジェルを手ぐしで。"
  },
  {
    id: "very-short", name: "ベリーショート", image: "hair-very-short.webp", group: "up",
    catch: "素材で勝負。朝は1分。",
    feature: "全体を短く切りそろえた、ごまかしなしの短髪",
    mood: "男らしくて、さっぱりした雰囲気",
    face: { round: 80, long: 50, oval: 92, base: 64, invtri: 60, diamond: 50 },
    shape: { height: 0.4, side: -0.9, bangs: 0.05, cover: 0, soft: 0 },
    vibe: { ikemen: 62, sawayaka: 92, korea: 10, iroke: 36, wild: 90, natural: 66 },
    length: 1, minutes: 1, level: 1, tools: "なしでもOK（あればワックス少し）",
    order: "ベリーショートにしたいです。サイドと後ろは短く刈り上げて、上に向かって自然につながるようにしてください。トップは2〜3cmくらいで、前髪もおでこが見える短さでお願いします。",
    set: "タオルでふいて、ほぼ終わり。気になる日だけワックスを少し。"
  },
  {
    id: "long-center", name: "前下がりセンターパート", image: "hair-long-center.webp", group: "part",
    catch: "長めの前髪が、フェイスラインを味方に。",
    feature: "前にいくほど長くなる前髪を真ん中で分けた、ほほにかかるスタイル",
    mood: "ミステリアスで、大人の色気がある雰囲気",
    face: { round: 80, long: 54, oval: 88, base: 90, invtri: 76, diamond: 86 },
    shape: { height: 0.1, side: 0.1, bangs: 0.3, cover: 0.95, soft: 0.7 },
    vibe: { ikemen: 64, sawayaka: 32, korea: 88, iroke: 98, wild: 54, natural: 44 },
    length: 4, minutes: 11, level: 4, tools: "ドライヤー・アイロン・オイル",
    order: "前下がりのセンターパートにしたいです。前髪は口元くらいの長さを残して、後ろに向かって短くなるようにしてください。顔まわりは内側に軽く流れるように、えり足はすっきりでお願いします。",
    set: "真ん中で分けて乾かし、毛先を内側に軽く流す。オイルでつやを出す。",
    school: "前髪の長さは、校則で決まっている学校が多めです。切る前に確認を。"
  }
];
