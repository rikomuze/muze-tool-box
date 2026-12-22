/* 購読カレンダーを配信する Worker（名前：muze-calendar）
   公開中の deadlines.json / appearances.json を読み、カレンダー形式にして返すだけ。保存はしない。
   交換ログなどの muze-toolbox-api とは別のWorker。

   /apply.ics 応募・チケット ／ /watch.ics 見逃し・配信の期限 ／ /onair.ics 出演
   watch と onair は推しで選べる：/onair-eiki.ics、/onair-ran-eiki.ics（推し＋グループ全体の予定）
   onair は放送の種類でも選べる：/onair-eiki-ground-radio.ics（ground / bs / cs / radio / stream）

   POST /count 登録ページの「カレンダーアプリを開く」が押された回数を数える。
   保存するのは「日付・カレンダー・選んだ項目・回数」だけ。だれが押したか、IPアドレスなどは保存しない。
   保存先は D1 の muze-calendar-count（変数名 DB）。数えるのに失敗しても、カレンダーの配信には影響しない。

   更新のしかた：この worker と deadline-board/subscribe/feed.js を、
   "worker.js" と "feed.js" という名前の2つのモジュールとしてアップロードする。
   D1 の接続（DB）も一緒に指定する。
   予定の追加・変更だけなら更新は不要（JSONを直せば自動で反映される）。 */
import { FEEDS, BOARD_URL, buildEvents, buildIcs, normalize, tokensOf } from "./feed.js";

async function load(file) {
  const r = await fetch(BOARD_URL + file, { cf: { cacheTtl: 300, cacheEverything: true } });
  if (!r.ok) throw new Error(file + " " + r.status);
  const items = (await r.json()).items;
  if (!Array.isArray(items) || !items.length) throw new Error(file + " is empty");
  return items;
}
const text = (body, status) => new Response(body, { status, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });

/* "/onair-eiki-ground.ics" のような path を、カレンダー名と選んだ項目に分ける。正しくなければ null */
function parse(path) {
  const m = /^\/([a-z]+)((?:-[a-z]+)*)\.ics$/.exec(path);
  if (!m || !Object.hasOwn(FEEDS, m[1])) return null;
  const names = m[2].toUpperCase().split("-").filter(Boolean);
  if (names.some(n => !tokensOf(m[1]).includes(n))) return null;
  return { feed: m[1], picked: normalize(names, m[1]) };
}
const PAGE_ORIGIN = "https://rikomuze.github.io";
async function count(request, env) {
  if (request.method !== "POST" || request.headers.get("Origin") !== PAGE_ORIGIN) return text("not allowed", 403);
  if (Number(request.headers.get("Content-Length") || 0) > 200) return text("too large", 413);
  const p = parse((await request.text()).slice(0, 200));
  if (!p) return text("bad request", 400);
  const day = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
  try {
    const add = env.DB.prepare("INSERT INTO counts (day, feed, item, n) VALUES (?1, ?2, ?3, 1) ON CONFLICT (day, feed, item) DO UPDATE SET n = n + 1");
    await env.DB.batch(["TOTAL", ...p.picked].map(item => add.bind(day, p.feed, item)));
  } catch (e) { /* 数えられなくても何もしない */ }
  return new Response(null, { status: 204, headers: { "Access-Control-Allow-Origin": PAGE_ORIGIN } });
}

export default {
  async fetch(request, env) {
    if (new URL(request.url).pathname === "/count") return count(request, env);
    if (request.method !== "GET" && request.method !== "HEAD") return text("GET only", 405);
    const p = parse(new URL(request.url).pathname);
    if (!p) return text("not found", 404);
    const { feed, picked } = p;
    try {
      const items = await load(feed === "onair" ? "appearances.json" : "deadlines.json");
      const events = feed === "onair" ? buildEvents(feed, [], items, picked) : buildEvents(feed, items, [], picked);
      return new Response(request.method === "HEAD" ? null : buildIcs(feed, events, picked), {
        headers: {
          "Content-Type": "text/calendar; charset=utf-8",
          "Content-Disposition": 'inline; filename="muze-' + feed + '.ics"',
          "Cache-Control": "public, max-age=600",
          "X-Content-Type-Options": "nosniff"
        }
      });
    } catch (e) {
      // 空のカレンダーを返すと登録済みの予定が消えるので、エラーにして前回の内容を残してもらう
      return text("temporarily unavailable", 503);
    }
  }
};
