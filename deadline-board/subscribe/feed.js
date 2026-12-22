/* 購読カレンダーの中身を作る共通部品
   登録ページ（index.html）と配信用Worker（cloudflare/muze-calendar.js）の両方がこのファイルを使う。
   データは deadlines.json / appearances.json をそのまま読む。ここには予定を書かない。
   変更したら Worker も更新する（手順は cloudflare/muze-calendar.js の先頭）。 */
export const FEEDS = {
  apply: { name: "MUZE 応募・チケット", color: "#e27a94" },
  watch: { name: "MUZE 見逃し・配信の期限", color: "#a4c5af" },
  onair: { name: "MUZE 出演", color: "#bfaee3" }
};
export const MEMBERS = ["KAIRYU", "NAOYA", "RAN", "SEITO", "RYUKI", "TAKUTO", "HAYATO", "EIKI"];
export const BOARD_URL = "https://rikomuze.github.io/muze-tool-box/deadline-board/";
const DAY = 864e5;
/* きょうの0時（日本時間）。これより前に終わった予定は入れない */
const todayStart = now => Math.floor((now + 9 * 3600e3) / DAY) * DAY - 9 * 3600e3;

const isDate = s => /^\d{4}-\d{2}-\d{2}$/.test(s || "");
const toMs = s => s ? Date.parse(isDate(s) ? s + "T00:00:00+09:00" : s) : NaN;
const nameOf = it => it.short || it.title || "(無題)";
const FLOWS = ["lottery", "entry", "buy", "watch", "listen", "pay"];
const flowOf = it => FLOWS.includes(it.flow) ? it.flow : ({ stream: "watch", payment: "pay", goods: "buy" }[it.category] || "lottery");
const isWatch = it => ["watch", "listen"].includes(flowOf(it));

/* だれの予定か。空の配列はグループ全体（だれを選んでも入る）
   0. membersTba が true（出演者が未発表・追加発表待ち）なら、決まるまで全員に入れる
   1. members があればそれを使う（["EIKI"] など。全員なら []）
   2. （MAZZEL…）と書いてあれば全体。例：（MAZZEL／SP：RAN・SEITO）
   3. short と title にある名前。どこにもなければ全体 */
export function membersOf(it) {
  return it.membersTba === true ? [] : namedMembers(it);
}
function namedMembers(it) {
  if (Array.isArray(it.members)) return MEMBERS.filter(m => it.members.includes(m));
  const s = (it.short || "") + " " + (it.title || "");
  if (/[（(]MAZZEL/.test(s)) return [];
  const words = s.match(/[A-Za-z]+/g) || [];
  return MEMBERS.filter(m => words.includes(m));
}
/* 出演者が未発表のあいだ、予定名の頭につける印 */
const tbaMark = (it, ms, now) => it.membersTba === true && ms > now ? (namedMembers(it).length ? "【ほか出演者未発表】" : "【出演者未発表】") : "";
const TBA_NOTE = "出演メンバーは未発表です。発表後に更新します。";

/* 出演の放送の種類。地上波とBS・CSは放送局名で見分ける。見分けられないときは band（"BS" など）を付ける */
export const KINDS = { GROUND: "地上波", BS: "BS", CS: "CS", RADIO: "ラジオ", STREAM: "配信" };
export function kindOf(it) {
  if (Object.hasOwn(KINDS, it.band || "")) return it.band;
  if (it.media === "radio") return "RADIO";
  if (it.media === "stream") return "STREAM";
  const s = it.station || "";
  if (/WOWOWプラス|CS|MTV|エムオン|MUSIC ON|ミュージック・ジャパン|スペースシャワー|スペシャ|チャンネル|フジテレビ(NEXT|ONE|TWO)|日テレプラス|歌謡ポップス|スカパー|Mnet|KNTV/i.test(s)) return "CS";
  if (/WOWOW|(^|[^T])BS/i.test(s)) return "BS";
  return "GROUND";
}
/* 推しで選べるのは出演と見逃しだけ。応募・チケットは全員共通 */
export const canPick = feed => feed !== "apply";
/* そのカレンダーで選べるもの（メンバー名と放送の種類）。URLにもこの名前を使う */
export const tokensOf = feed => [...(canPick(feed) ? MEMBERS : []), ...(feed === "onair" ? Object.keys(KINDS) : [])];
/* 選んだものを決まった順にそろえる。メンバー全員、種類すべては、選んでいないのと同じ */
export function normalize(picked, feed = "onair") {
  const ok = tokensOf(feed).filter(t => picked.includes(t));
  const pick = all => { const p = all.filter(t => ok.includes(t)); return p.length === all.length ? [] : p; };
  return [...pick(MEMBERS), ...pick(Object.keys(KINDS))];
}
export const pathOf = (feed, picked = []) => "/" + [feed, ...normalize(picked, feed)].join("-").toLowerCase() + ".ics";
export const nameOfFeed = (feed, picked = []) => {
  const m = picked.filter(t => MEMBERS.includes(t)), k = picked.filter(t => KINDS[t]).map(t => KINDS[t]);
  const s = [m, k].filter(x => x.length).map(x => x.join("・")).join("／");
  return FEEDS[feed].name + (s ? "（" + s + "）" : "");
};

function describe(it, extra) {
  const long = it.title && it.title !== nameOf(it) ? it.title : "";
  return [it.membersTba === true ? TBA_NOTE : "", long, extra, it.note, "日時は変更されることがあります。公式の案内をご確認ください。", "締め切りボード（非公式）：" + BOARD_URL].filter(Boolean).join("\n");
}
function ev(it, kind, when, title, extra, end) {
  const ms = toMs(when), endMs = toMs(end);
  if (Number.isNaN(ms)) return null;
  const url = /^https?:\/\/\S+$/.test(it.url || "") ? it.url : "";
  return { uid: String(it.id).replace(/[^\w.-]/g, "") + "-" + kind, kind, title, allDay: isDate(when), ms,
    endMs: endMs > ms ? endMs : null, desc: describe(it, extra), url };
}

/* 1つのカレンダーに入る予定を、日時順の配列で返す */
export function buildEvents(feed, deadlines, appearances, picked = [], now = Date.now()) {
  const out = [];
  picked = normalize(picked, feed);
  const kinds = picked.filter(t => KINDS[t]), names = picked.filter(t => !KINDS[t]);
  if (kinds.length) appearances = appearances.filter(it => kinds.includes(kindOf(it)));
  if (names.length) {
    const mine = it => { const m = membersOf(it); return !m.length || m.some(x => names.includes(x)); };
    deadlines = deadlines.filter(mine); appearances = appearances.filter(mine);
  }
  if (feed === "onair") {
    for (const it of appearances) out.push(ev(it, "onair", it.start, tbaMark(it, toMs(it.start), now) + nameOf(it), it.station, it.airEnd));
  } else {
    for (const it of deadlines) {
      if (isWatch(it) !== (feed === "watch")) continue;
      const n = nameOf(it);
      out.push(ev(it, "end", it.end, "〆 " + tbaMark(it, toMs(it.end), now) + n, it.endsOnSellout ? "売り切れると、この日より前に終わることがあります。" : ""));
      if (feed === "apply") {
        out.push(ev(it, "start", it.start, (flowOf(it) === "pay" ? "入金開始 " : "受付開始 ") + n));
        out.push(ev(it, "result", it.resultAt, "当落 " + n, it.resultNote ? "当落：" + it.resultNote : ""));
      }
    }
  }
  const from = todayStart(now);
  return out.filter(e => e && (e.endMs ? e.endMs > from : e.ms >= from)).sort((a, b) => a.ms - b.ms);
}

const esc = t => String(t || "").replace(/\\/g, "\\\\").replace(/\r?\n/g, "\\n").replace(/([,;])/g, "\\$1");
const utc = ms => new Date(ms).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
const ymd = ms => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10).replace(/-/g, "");
const enc = new TextEncoder();
function fold(line) { // 1行75バイト以内（RFC 5545）
  const out = []; let cur = "", n = 0;
  for (const ch of line) {
    const b = enc.encode(ch).length;
    if (n + b > 73) { out.push(cur); cur = " "; n = 1; }
    cur += ch; n += b;
  }
  out.push(cur);
  return out.join("\r\n");
}

export function buildIcs(feed, events, picked = [], stampMs = Date.now()) {
  const f = FEEDS[feed], name = nameOfFeed(feed, picked);
  const L = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//MUZE TOOL BOX//Subscribe Calendar//JA", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
    "NAME:" + esc(name), "X-WR-CALNAME:" + esc(name), "X-WR-TIMEZONE:Asia/Tokyo", "X-APPLE-CALENDAR-COLOR:" + f.color, "COLOR:" + ({ apply: "palevioletred", watch: "darkseagreen", onair: "mediumpurple" })[feed],
    "REFRESH-INTERVAL;VALUE=DURATION:PT1H", "X-PUBLISHED-TTL:PT1H"];
  for (const e of events) {
    L.push("BEGIN:VEVENT", "UID:" + e.uid + "@muze-calendar", "DTSTAMP:" + utc(stampMs), "SUMMARY:" + esc(e.title));
    if (e.allDay) L.push("DTSTART;VALUE=DATE:" + ymd(e.ms), "DTEND;VALUE=DATE:" + ymd(e.ms + DAY));
    else L.push("DTSTART:" + utc(e.ms), "DTEND:" + utc(e.endMs || e.ms));
    L.push("DESCRIPTION:" + esc(e.desc));
    if (e.url) L.push("URL:" + e.url);
    L.push("TRANSP:TRANSPARENT", "END:VEVENT"); // 「予定あり」にはしない
  }
  L.push("END:VCALENDAR");
  return L.map(fold).join("\r\n") + "\r\n";
}
