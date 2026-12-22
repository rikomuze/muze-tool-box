/* 締め切りボードのデータの自動チェック
   使い方（リポジトリの一番上で）：node deadline-board/check.mjs [くらべる版]
   くらべる版を省くと origin/main とくらべて、追加・変更した予定が「だれのカレンダーに入るか」も出す。
   「まちがい」が1つでもあると失敗（終了コード1）。「確認」は失敗にしない。
   推しと放送の種類の判別は、購読カレンダーと同じ subscribe/feed.js を使う。 */
import fs from "node:fs";
import { execFileSync } from "node:child_process";

const dir = new URL("./", import.meta.url);
const feed = await import("data:text/javascript;base64," + fs.readFileSync(new URL("subscribe/feed.js", dir)).toString("base64"));
const { MEMBERS, KINDS, membersOf, kindOf } = feed;
const FILES = ["deadlines.json", "appearances.json"];
const KEYS = {
  "deadlines.json": "id short title category flow tag start end url note source resultNote saleGroup resultAt addedAt parentId officialUrl resultEnd endsOnSellout eventDate members membersTba",
  "appearances.json": "id short title media station start airEnd url note source xUrl end officialUrl members membersTba band"
};
const CATEGORIES = ["serial", "stream", "ticket", "event", "goods", "payment"];
const FLOWS = ["lottery", "entry", "buy", "watch", "listen", "pay"];
const MEDIA = ["tv", "radio", "stream"];
/* 地上波とわかっている局。ここにない局が「地上波」になったら確認に出す */
const GROUND = /^(NHK(総合|Eテレ)?|NHK(札幌|仙台|名古屋|大阪|広島|松山|福岡|熊本)|日本テレビ|日テレ|テレビ朝日|テレ朝|TBS|テレ東|テレビ東京|フジテレビ|東海テレビ|関西テレビ|カンテレ|読売テレビ|朝日放送|ABCテレビ|MBS|毎日放送|中京テレビ|メ[〜～]テレ|CBC|テレビ愛知|テレビ大阪|TOKYO MX|tvk|テレ玉|チバテレ|KBS京都|サンテレビ)/;

const DAY = 864e5, now = Date.now();
const bad = [], ask = [], diff = [];
const norm = s => String(s || "").normalize("NFKC");
const isDay = s => /^\d{4}-\d{2}-\d{2}$/.test(s);
const ms = s => Date.parse(isDay(s) ? s + "T00:00:00+09:00" : s);
/* 日付だけの終わりは、その日いっぱい */
const msEnd = s => ms(s) + (isDay(s) ? DAY - 1 : 0);
function dateError(s) {
  if (typeof s !== "string") return "日時は文字で書いてください";
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2})(?::(\d{2}))?(\+09:00)?(.*))?$/);
  if (!m) return "日時の書き方が違います（例：2026-12-25T12:00:00+09:00）";
  if (s.includes("T") && (!m[7] || m[8])) return "日本時間の印 +09:00 がありません。時刻がずれます";
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  if (d.getUTCMonth() !== +m[2] - 1 || d.getUTCDate() !== +m[3]) return "カレンダーにない日付です";
  if (+(m[4] || 0) > 23 || +(m[5] || 0) > 59 || +(m[6] || 0) > 59) return "時刻が正しくありません（深夜25時は翌日の01時と書きます）";
  return "";
}
const jst = s => {
  if (!s || dateError(s)) return s || "なし";
  const t = new Date(ms(s) + 9 * 3600e3), p = n => String(n).padStart(2, "0");
  return `${t.getUTCFullYear()}/${t.getUTCMonth() + 1}/${t.getUTCDate()}(${"日月火水木金土"[t.getUTCDay()]})` + (isDay(s) ? "" : ` ${p(t.getUTCHours())}:${p(t.getUTCMinutes())}`);
};
const namesIn = s => { const w = String(s || "").match(/[A-Za-z]+/g) || []; return MEMBERS.filter(m => w.includes(m)); };
/* 1文字違い（抜け・余分・置き換え・隣どうしの入れ替わり） */
function near(a, b) {
  if (a === b || Math.abs(a.length - b.length) > 1) return false;
  let i = 0, j = 0; while (i < a.length && a[i] === b[i]) i++;
  while (j < Math.min(a.length, b.length) - i && a.at(-1 - j) === b.at(-1 - j)) j++;
  const x = a.slice(i, a.length - j), y = b.slice(i, b.length - j);
  return (x.length <= 1 && y.length <= 1) || (x.length === 2 && x === [...y].reverse().join(""));
}
const NOT_NAMES = ["RANK", "RAIN", "RUN", "TRAN"];
function nameTypo(s) {
  for (const w of norm(s).match(/[A-Za-z]+/g) || []) {
    if (String(s).includes(w) && MEMBERS.includes(w)) continue;
    const u = w.toUpperCase();
    if (MEMBERS.includes(u) && u !== "RAN") return [w, u];
    if (w === "Ran" || (u === "RAN" && !String(s).includes(w))) return [w, u];
    if (w === u && u.length >= 4 && !NOT_NAMES.includes(u)) { const m = MEMBERS.find(m => m.length >= 4 && near(u, m)); if (m) return [w, m]; }
  }
  return null;
}
const last = it => Math.max(...["start", "end", "airEnd", "resultAt", "resultEnd"].map(k => it[k] ? msEnd(it[k]) : NaN).filter(n => !Number.isNaN(n)), -Infinity);
const who = it => { const m = membersOf(it); return it.membersTba === true ? "全員（出演者未発表の印つき）" : m.length ? m.join("・") + " を選んだ人" : "全員"; };

function check(file, it, i, items) {
  const label = `${it.short || it.title || `上から${i + 1}番目の予定`}（${it.id || "idなし"}）`;
  const B = t => bad.push([file, label, t]), A = t => ask.push([file, label, t]);
  const app = file === "appearances.json";

  if (typeof it.id !== "string" || !it.id) B("id がありません");
  else {
    if (/[^\w.-]/.test(it.id)) B("id に使えない文字があります。英数字と - _ . だけにしてください");
    if (items.findIndex(x => x && x.id === it.id) !== i) B("同じ id の予定がほかにもあります");
  }
  let dateOk = true;
  for (const k of ["start", "end", "airEnd", "resultAt", "resultEnd", "addedAt"]) if (it[k] !== undefined && it[k] !== "") { const e = dateError(it[k]); if (e) { dateOk = false; B(`${k}：${e}（今の値：${it[k]}）`); } }
  for (const k of app ? ["short", "title", "media", "station", "start"] : ["short", "title", "category"]) if (!it[k]) B(`${k} がありません`);
  /* 締め切りが未定のものは "end": "" と書く。カレンダーには入らない */
  if (!app && it.end === undefined) B('end がありません。未定なら "end": "" と書いてください');
  if (dateOk && (app || it.end) && last(it) < now - DAY) return; // 終わった予定は、ここから先は見ない

  for (const k of Object.keys(it)) if (!KEYS[file].split(" ").includes(k)) A(`「${k}」は知らない項目です。書き間違いではないですか`);
  if (app && it.media && !MEDIA.includes(it.media)) B(`media「${it.media}」は使えません（${MEDIA.join(" / ")}）`);
  if (!app && it.category && !CATEGORIES.includes(it.category)) B(`category「${it.category}」は使えません（${CATEGORIES.join(" / ")}）`);
  if (it.flow !== undefined && !FLOWS.includes(it.flow)) B(`flow「${it.flow}」は使えません（${FLOWS.join(" / ")}）`);
  if (it.band !== undefined && !Object.hasOwn(KINDS, it.band)) B(`band「${it.band}」は使えません（${Object.keys(KINDS).join(" / ")}）`);
  if (it.members !== undefined && (!Array.isArray(it.members) || it.members.some(m => !MEMBERS.includes(m)))) B("members は [\"EIKI\"] のように、大文字のメンバー名で書いてください");
  if (it.membersTba !== undefined && it.membersTba !== true) B("membersTba は true だけが使えます。決まったら項目ごと消してください");
  for (const k of ["url", "xUrl", "officialUrl"]) if (it[k] && !/^https?:\/\/[^\s]+$/.test(it[k])) B(`${k} が正しい URL ではありません（${it[k]}）`);
  if (!app && !it.start && !it.addedAt) B("start も addedAt もありません。開始日時がわからなければ addedAt に登録した日時を入れてください");

  if (dateOk) {
    if (!app && it.start && it.end && msEnd(it.end) <= ms(it.start)) B(`終わり（${jst(it.end)}）が始まり（${jst(it.start)}）より前です`);
    if (app && it.airEnd && it.start && msEnd(it.airEnd) <= ms(it.start)) B(`放送の終わり（${jst(it.airEnd)}）が始まり（${jst(it.start)}）より前です。日をまたぐ番組は翌日の日付にしてください`);
    else if (app && it.airEnd && it.start && !isDay(it.airEnd) && ms(it.airEnd) - ms(it.start) > 12 * 3600e3) A("放送時間が12時間より長くなっています");
    if (app && !it.airEnd && ["tv", "radio"].includes(it.media) && ms(it.start) > now) A("放送の終わり（airEnd）がありません。番組ページで確認できれば入れてください");
    if (!app && it.resultAt && it.end && msEnd(it.resultAt) < ms(it.end)) A(`当落（${jst(it.resultAt)}）が締め切り（${jst(it.end)}）より前です`);
    if (last(it) > now + 400 * DAY) A(`1年以上先の日付です（${jst(it.end || it.start)}）。年の間違いではないですか`);
    const d = app && it.start && String(it.id).match(/^app-(\d{4})(\d{2})(\d{2})-/);
    /* 深夜番組は前日の日付で id を付けることがあるので、1日違いまでは見逃す */
    if (d && Math.abs(ms(it.start.slice(0, 10)) - ms(`${d[1]}-${d[2]}-${d[3]}`)) > DAY) A(`id の日付（${+d[2]}/${+d[3]}）と放送日（${jst(it.start)}）が違います`);
    if (app && it.start && !isDay(it.start) && items.findIndex(x => x && x.start === it.start && x.station === it.station) !== i) A("同じ局・同じ時刻の予定がもう1つあります。重複ではないですか");
  }

  /* 推し分け：出演と見逃しだけ */
  if (!app && !(["watch", "listen"].includes(it.flow) || (!it.flow && it.category === "stream"))) return;
  const typo = nameTypo(it.short) || nameTypo(it.title);
  if (typo) B(`「${typo[0]}」は「${typo[1]}」の書き間違いではないですか。メンバー名は半角の大文字で書かないと、推しのカレンダーに入りません`);
  if (!Array.isArray(it.members)) {
    const text = `${it.short || ""} ${it.title || ""}`, group = /[（(]MAZZEL/.test(text), s = namesIn(it.short), t = namesIn(it.title);
    if (!group && s.join() !== t.join()) B(`short（${s.join("・") || "名前なし"}）と title（${t.join("・") || "名前なし"}）でメンバーが違います。両方を同じにしてください`);
    const n = namesIn(it.note).filter(m => !s.includes(m) && !t.includes(m));
    if (n.length && !group && !it.membersTba) A(`note に ${n.join("・")} の名前がありますが、予定名にはありません。今は「${who(it)}」に入ります`);
  }
  const unknown = /(出演(者|メンバー)|メンバー)[^。\n]{0,8}(未発表|未定|後日|追って)/.test(`${it.short} ${it.title} ${it.note || ""}`);
  if (unknown && !it.membersTba) B("出演者が未発表と書いてありますが、\"membersTba\": true がありません");
  if (/館内放送/.test(it.short || "") && !it.membersTba && !membersOf(it).length) A("館内放送なのに、出演メンバーの名前も membersTba もありません");
  if (it.membersTba && dateOk && ms(it.start || it.end) < now) A("始まった予定ですが、まだ「出演者未発表」のままです");
  if (app && !it.band && kindOf(it) === "GROUND" && !GROUND.test(norm(it.station))) A(`「${it.station}」は知らない局なので、地上波として扱われます。違うときは band を付けてください`);
}

/* 前の版とのちがい */
let base = process.argv[2] || "origin/main";
function before(file) {
  if (/^0+$/.test(base)) return null;
  try { return JSON.parse(execFileSync("git", ["show", `${base}:./${file}`], { cwd: dir, encoding: "utf8", maxBuffer: 1 << 26, stdio: ["ignore", "pipe", "ignore"] })).items; } catch { return null; }
}
const LOOK = { start: "始まり", end: "終わり", airEnd: "放送終了", resultAt: "当落" };
let total = 0;
for (const file of FILES) {
  let items;
  try {
    items = JSON.parse(fs.readFileSync(new URL(file, dir), "utf8")).items;
    if (!Array.isArray(items) || !items.length) throw new Error("items が空です");
  } catch (e) { bad.push([file, "ファイル全体", `読み込めません。ボードもカレンダーも更新が止まります（${e.message}）`]); continue; }
  total += items.length;
  items.forEach((it, i) => it && typeof it === "object" ? check(file, it, i, items) : bad.push([file, `上から${i + 1}番目`, "予定の形になっていません"]));
  const old = before(file); if (!old) continue;
  const was = new Map(old.map(x => [x.id, x])), ids = new Set(items.map(x => x && x.id));
  const split = it => file === "appearances.json" || ["watch", "listen"].includes(it.flow) || (!it.flow && it.category === "stream");
  const to = it => split(it) ? who(it) : "応募・チケットを登録した人";
  for (const it of items) {
    if (!it || last(it) < now - DAY) continue;
    const o = was.get(it.id), name = it.short || it.id;
    if (!o) diff.push(["追加", name, `${jst(it.start || it.end)}${file === "deadlines.json" && it.start ? " 〜 " + jst(it.end) : ""}`, to(it)]);
    else if (JSON.stringify(o) !== JSON.stringify(it)) {
      const c = Object.keys(LOOK).filter(k => o[k] !== it[k]).map(k => `${LOOK[k]} ${jst(o[k])} → ${jst(it[k])}`);
      if (to(o) !== to(it)) c.push(`入る人 ${to(o)} → ${to(it)}`);
      diff.push(["変更", name, c.join("、") || "日時と入る人は同じ", to(it)]);
    }
  }
  for (const o of old) if (!ids.has(o.id) && last(o) > now) {
    diff.push(["削除", o.short || o.id, jst(o.start || o.end), "カレンダーから消えます"]);
    ask.push([file, `${o.short}（${o.id}）`, "まだ終わっていない予定が消えています。日時や名前の変更なら、id は変えないでください"]);
  }
}

const out = [`# 締め切りボードのデータチェック`, "", bad.length ? `**まちがいが ${bad.length} 件あります。直してください。**` : `まちがいはありません（${total}件を確認）。`];
const list = (title, rows) => { if (rows.length) out.push("", `## ${title}（${rows.length}件）`, "", ...rows.map(([f, l, t]) => `- **${l}**：${t}（${f}）`)); };
list("まちがい", bad); list("確認してほしいこと", ask);
const cell = s => String(s).replace(/\|/g, "\\|").replace(/\n/g, " ");
if (diff.length) out.push("", `## 追加・変更した予定（${diff.length}件）`, "", "| | 予定 | 日時 | カレンダーに入る人 |", "|---|---|---|---|", ...diff.map(r => `| ${r.map(cell).join(" | ")} |`));
const text = out.join("\n") + "\n";
console.log(text);
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, text);
process.exitCode = bad.length ? 1 : 0;
