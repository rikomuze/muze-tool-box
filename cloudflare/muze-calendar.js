/* 購読カレンダーを配信する Worker（名前：muze-calendar）
   公開中の deadlines.json / appearances.json を読み、カレンダー形式にして返すだけ。保存はしない。
   交換ログなどの muze-toolbox-api とは別のWorker。

   /apply.ics 応募・チケット ／ /watch.ics 見逃し・配信の期限 ／ /onair.ics 出演
   watch と onair は推しで選べる：/onair-eiki.ics、/onair-ran-eiki.ics（推し＋グループ全体の予定）
   onair は放送の種類でも選べる：/onair-eiki-ground-radio.ics（ground / bs / cs / radio / stream）

   更新のしかた：この worker と deadline-board/subscribe/feed.js を、
   "worker.js" と "feed.js" という名前の2つのモジュールとしてアップロードする。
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

export default {
  async fetch(request) {
    if (request.method !== "GET" && request.method !== "HEAD") return text("GET only", 405);
    const m = /^\/([a-z]+)((?:-[a-z]+)*)\.ics$/.exec(new URL(request.url).pathname);
    if (!m || !Object.hasOwn(FEEDS, m[1])) return text("not found", 404);
    const feed = m[1], names = m[2].toUpperCase().split("-").filter(Boolean);
    if (names.some(n => !tokensOf(feed).includes(n))) return text("not found", 404);
    const picked = normalize(names, feed);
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
