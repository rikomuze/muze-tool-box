/* MUZE DAY プリセット（公式発表をもとに手で更新する）
   kind: "LIVE"（ファンミ・単独）| "OTHER"（フェスなど、その他のイベント）
   official: 公式の時間（開場・開演）。今後は自動取得にしたい。
   終わった公演は自動でかくれる。時間や会場は必ず公式サイトでも確認すること。
   最終更新: 2026-12-25 */
window.MUZE_DAY_EVENTS = (function () {
  var FM = "MAZZEL 2nd Fan Meeting -Play at the MUZEUM Vol.2-";
  function fm(id, date, city, venue, open, start, part) {
    return {
      id: id, date: date, kind: "LIVE", tag: "FAN MEETING",
      name: "2nd Fan Meeting " + city + (part ? " " + part : ""),
      title: FM + " " + city + (part ? " " + part : ""),
      venue: venue,
      official: [{ label: "開場", time: open }, { label: "開演", time: start }]
    };
  }
  function bmsg(id, date, day, note) {
    return {
      id: id, date: date, kind: "OTHER", tag: "その他",
      name: "BMSG FES'26 " + day, title: "BMSG FES'26 " + day,
      venue: "お台場 BMSG FES 特設会場",
      official: [{ label: "開場", time: "13:00" }, { label: "開演", time: "15:00" }],
      note: note || ""
    };
  }
  /* 開場・開演は未発表（2026-12-24 時点）。発表されたら official に入れる。id は変えない */
  function dome(id, date, city, day, venue) {
    return {
      id: "dome27-" + id, date: date, kind: "LIVE", tag: "DOME TOUR",
      name: "DOME TOUR 2027 " + city + " " + day,
      title: "FINAL MISSION: MAZZEL DOME TOUR 2027 " + city + " " + day,
      venue: venue, official: [], source: "https://mazzel.tokyo/tour/final_mission"
    };
  }
  return [
    {
      id: "magurock26-1", date: "2026-10-03", kind: "OTHER", tag: "その他",
      name: "マグロック＆ポップ 2026 DAY1", title: "マグロック＆ポップ 2026 DAY1",
      venue: "清水マリンパーク（静岡）",
      official: [{ label: "開場", time: "10:00" }, { label: "開演", time: "11:00" }],
      note: "MAZZEL出演日"
    },
    bmsg("bmsg26-1", "2026-10-10", "DAY1", "トリ STARGLOW"),
    bmsg("bmsg26-2", "2026-10-11", "DAY2", "MAZZELがトリ"),
    bmsg("bmsg26-3", "2026-10-12", "DAY3", "トリ BE:FIRST"),
    Object.assign(fm("fm2-tokyo", "2026-10-22", "東京", "LINE CUBE SHIBUYA", "18:00", "19:00"), { note: "ファンミ初日" }),
    fm("fm2-sapporo", "2026-10-24", "札幌", "カナモトホール", "17:00", "18:00"),
    fm("fm2-hakodate", "2026-10-25", "函館", "函館（会場は公式で確認）", "16:00", "17:00"),
    {
      id: "vmaj26", date: "2026-10-29", kind: "OTHER", tag: "その他", name: "MTV VMAJ 2026", title: "MTV VMAJ 2026",
      venue: "東京ドーム", official: []
    },
    fm("fm2-fukushima", "2026-11-02", "福島", "とうほう・みんなの文化センター", "17:00", "18:00"),
    fm("fm2-miyagi", "2026-11-03", "宮城", "東京エレクトロンホール宮城", "16:00", "17:00"),
    fm("fm2-niigata", "2026-11-07", "新潟", "新潟テルサ", "16:00", "17:00"),
    fm("fm2-yokohama", "2026-11-10", "横浜", "パシフィコ横浜", "15:00", "16:00"),
    fm("fm2-okayama", "2026-11-17", "岡山", "倉敷市民会館", "17:00", "18:00"),
    fm("fm2-hiroshima", "2026-11-18", "広島", "広島文化学園HBGホール", "17:00", "18:00"),
    {
      id: "dreamfes26", date: "2026-11-23", kind: "OTHER", tag: "その他", name: "テレビ朝日ドリームフェスティバル2026",
      title: "15th Anniversary テレビ朝日ドリームフェスティバル2026", venue: "Kアリーナ横浜", official: [{ label: "開場", time: "13:30" }, { label: "開演", time: "15:00" }],
      note: "この日のトリ"
    },
    fm("fm2-kobe-1", "2026-11-25", "神戸", "神戸国際会館", "14:00", "15:00", "1部"),
    fm("fm2-kobe-2", "2026-11-25", "神戸", "神戸国際会館", "18:00", "19:00", "2部"),
    fm("fm2-osaka", "2026-11-26", "大阪", "大阪国際会議場", "17:00", "18:00"),
    fm("fm2-saitama", "2026-12-01", "埼玉", "大宮ソニックシティ", "17:00", "18:00"),
    fm("fm2-gunma", "2026-12-03", "群馬", "Gメッセ群馬", "17:00", "18:00"),
    fm("fm2-tochigi", "2026-12-04", "栃木", "宇都宮市文化会館", "17:00", "18:00"),
    fm("fm2-fukuoka-1", "2026-12-07", "福岡", "福岡サンパレス", "14:00", "15:00", "1部"),
    fm("fm2-fukuoka-2", "2026-12-07", "福岡", "福岡サンパレス", "18:00", "19:00", "2部"),
    fm("fm2-aichi", "2026-12-11", "愛知", "愛知県芸術劇場", "17:00", "18:00"),
    fm("fm2-kagawa", "2026-12-15", "香川", "レクザムホール", "17:00", "18:00"),
    fm("fm2-kochi", "2026-12-16", "高知", "新来島高知重工ホール", "17:00", "18:00"),
    fm("fm2-shizuoka", "2026-12-21", "静岡", "アクトシティ浜松", "17:00", "18:00"),
    fm("fm2-kumamoto", "2026-12-23", "熊本", "熊本城ホール", "15:30", "16:30"),
    {
      id: "cdj2627-1", date: "2026-12-26", kind: "OTHER", tag: "その他",
      name: "COUNTDOWN JAPAN 26/27 DAY1", title: "COUNTDOWN JAPAN 26/27 DAY1",
      venue: "幕張メッセ国際展示場1〜11ホール", official: [{ label: "開場", time: "09:30" }, { label: "開演", time: "12:00" }, { label: "MAZZEL出演", time: "15:20" }],
      note: "MAZZELはGALAXY STAGEに出演。", source: "https://countdownjapan.jp/2627/timetable/"
    },
    {
      id: "fukuoka-music-fes27", date: "2027-01-30", kind: "OTHER", tag: "その他",
      name: "FUKUOKA MUSIC FES. 2027", title: "FUKUOKA MUSIC FES. 2027 supported by Trunk",
      venue: "みずほPayPayドーム福岡",
      official: [{ label: "開場", time: "09:00" }, { label: "開演", time: "10:20" }, { label: "MAZZEL出演", time: "17:50" }],
      note: "MAZZELはRIGHT STAGEに出演。"
    },
    {
      id: "uniharu-2027-mazzel", date: "2027-02-20", kind: "OTHER", tag: "その他",
      name: "ユニ春！ライブ 2027", title: "ユニ春！ライブ 2027 MAZZEL",
      venue: "ユニバーサル・スタジオ・ジャパン グラマシーパーク特設会場",
      official: [{ label: "開場", time: "10:00" }, { label: "開演", time: "11:15" }],
      note: "MAZZEL出演日。", source: "https://www.usj.co.jp/web/ja/jp/events/students/spring-2027/live"
    },
    {
      id: "tgc2027ss-mazzel", date: "2027-03-06", kind: "OTHER", tag: "その他",
      name: "マイナビ TGC 2027 S/S", title: "マイナビ 東京ガールズコレクション 2027 SPRING/SUMMER",
      venue: "国立代々木競技場 第一体育館", official: [],
      note: "MAZZELスペシャルライブ出演。", source: "https://tgc.girlswalker.com/27ss/artist/"
    },
    {
      id: "central27-day2", date: "2027-04-04", kind: "OTHER", tag: "その他",
      name: "CENTRAL27 DAY2", title: "CENTRAL27 Curated by THE FIRST TAKE",
      venue: "横浜・みなとみらい（複数会場）", official: [],
      note: "MAZZEL出演日。", source: "https://central-fest.com/message-detail.html"
    },
    {
      id: "piafes-okinawa-2027-2", date: "2027-04-18", kind: "OTHER", tag: "その他",
      name: "ぴあふぇす in OKINAWA 2027 DAY2", title: "ぴあふぇす in OKINAWA 2027～琉球海音祭～",
      venue: "AEC オープンエアーシアターぎのわん",
      official: [{ label: "開場", time: "13:00" }, { label: "開演", time: "14:00" }],
      note: "MAZZEL出演日。", source: "https://corporate.pia.jp/sp/news/detail_piafes_20261210.html"
    },
    {
      id: "japanjam27-day1", date: "2027-05-01", kind: "OTHER", tag: "その他",
      name: "JAPAN JAM 2027 DAY1", title: "JAPAN JAM 2027 DAY1",
      venue: "千葉市蘇我スポーツ公園", official: [{ label: "開場（予定）", time: "09:00" }, { label: "開演（予定）", time: "11:30" }],
      note: "MAZZEL出演日。", source: "https://mazzel.tokyo/live/5818/"
    },
    dome("nagoya-1", "2027-05-04", "愛知", "DAY1", "バンテリンドーム ナゴヤ"),
    dome("nagoya-2", "2027-05-05", "愛知", "DAY2", "バンテリンドーム ナゴヤ"),
    dome("tokyo-1", "2027-05-19", "東京", "DAY1", "東京ドーム"),
    dome("tokyo-2", "2027-05-20", "東京", "DAY2", "東京ドーム"),
    dome("osaka-1", "2027-06-05", "大阪", "DAY1", "京セラドーム大阪"),
    dome("osaka-2", "2027-06-06", "大阪", "DAY2", "京セラドーム大阪")
  ];
})();

/* 新規入力の候補だけに使う。過去公演の元データは変更・削除しない。 */
window.MUZE_UPCOMING_EVENTS = function (now) {
  var today = new Date((now == null ? Date.now() : now) + 9 * 3600 * 1000).toISOString().slice(0, 10);
  return (window.MUZE_DAY_EVENTS || []).filter(function (e) { return e.date >= today; })
    .sort(function (a, b) { return a.date === b.date ? 0 : a.date < b.date ? -1 : 1; });
};

/* イベントのまとまり（交換ログで「終わったイベント」を自動で薄くするのに使う）
   ids: そのまとまりに入る公演IDの頭文字。いちばん遅い日付がすぎたら「終了」あつかい。
   series: 交換ログのグッズのシリーズ名（あれば）。match: 交換ログの会場・イベント欄で拾う言葉。
   新しいイベントを足したら、ここにも1行足す。 */
window.MUZE_EVENT_GROUPS = [
  { label: "BMSG FES ’26", ids: "bmsg26-", series: "BMSG FES ’26", match: "BMSG\\s*FES" },
  { label: "マグロック 2026", ids: "magurock26", match: "マグロック" },
  { label: "2nd Fan Meeting", ids: "fm2-", series: "Play at the MUZEUM vol.2", match: "2nd\\s*Fan\\s*Meeting|MUZEUM" },
  { label: "MTV VMAJ 2026", ids: "vmaj26", match: "VMAJ" },
  { label: "ドリームフェスティバル2026", ids: "dreamfes26", match: "ドリーム\\s*フェス|ドリフェス|Dream\\s*Fes" },
  { label: "COUNTDOWN JAPAN 26/27", ids: "cdj2627", match: "COUNTDOWN\\s*JAPAN|CDJ|カウントダウン\\s*ジャパン" },
  { label: "ユニ春！ライブ 2027", ids: "uniharu-2027", match: "ユニ春" },
  { label: "マイナビ TGC 2027 S/S", ids: "tgc2027ss-", match: "TGC.*2027|東京ガールズコレクション.*2027" },
  { label: "CENTRAL27", ids: "central27-", match: "CENTRAL\\s*27|セントラルフェス" },
  { label: "ぴあふぇす in OKINAWA 2027", ids: "piafes-okinawa-2027", match: "ぴあふぇす.*OKINAWA" },
  { label: "JAPAN JAM 2027", ids: "japanjam27-", match: "JAPAN\\s*JAM|ジャパン\\s*ジャム" },
  { label: "MAZZEL DOME TOUR 2027", ids: "dome27-", match: "DOME\\s*TOUR|FINAL\\s*MISSION|ドームツアー" }
].map(function (g) {
  var dates = (window.MUZE_DAY_EVENTS || []).filter(function (e) { return e.id.indexOf(g.ids) === 0; }).map(function (e) { return e.date; }).sort();
  g.lastDate = dates[dates.length - 1] || "";
  return g;
});
