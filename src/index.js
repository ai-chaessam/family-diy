// 방문 수를 세고, 가족 캘린더의 ‘우리 가족 방’을 맡는 서버예요. 나머지 앱의 기록은 모두 쓰는 기기에만 남아요.
import { rooms, sweep } from "./room.js";
let ready;
const head = { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" };
export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname.startsWith("/api/room/")) {
      try { return await rooms(req, env, url); } catch (e) { console.error(e); return new Response(JSON.stringify({ message: "잠시 문제가 생겼어요. 조금 뒤에 다시 해 주세요." }), { status: 500, headers: head }); }
    }
    if (url.pathname !== "/api/visit" || req.method !== "POST") return new Response("없는 주소예요.", { status: 404, headers: { "content-type": "text/plain; charset=utf-8" } });
    try {
      await (ready ??= env.DB.exec("CREATE TABLE IF NOT EXISTS visits (day TEXT PRIMARY KEY, n INTEGER NOT NULL)").catch((e) => { ready = undefined; throw e; }));
      const day = new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10);
      const [a, b] = await env.DB.batch([env.DB.prepare("INSERT INTO visits (day, n) VALUES (?1, 1) ON CONFLICT (day) DO UPDATE SET n = n + 1 RETURNING n").bind(day), env.DB.prepare("SELECT SUM(n) AS n FROM visits")]);
      return new Response(JSON.stringify({ today: a.results[0].n, total: b.results[0].n }), { headers: head });
    } catch (e) { console.error(e); return new Response("{}", { status: 500, headers: head }); }
  },
  async scheduled(_, env, ctx) { ctx.waitUntil(sweep(env)); },
};
