// 방문 수만 세는 서버. 날짜(한국 시간)와 숫자 말고는 아무것도 저장하지 않아요.
let ready;
export default {
  async fetch(req, env) {
    const url = new URL(req.url), head = { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" };
    if (url.pathname !== "/api/visit" || req.method !== "POST") return new Response("없는 주소예요.", { status: 404, headers: { "content-type": "text/plain; charset=utf-8" } });
    try {
      await (ready ??= env.DB.exec("CREATE TABLE IF NOT EXISTS visits (day TEXT PRIMARY KEY, n INTEGER NOT NULL)").catch((e) => { ready = undefined; throw e; }));
      const day = new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10);
      const [a, b] = await env.DB.batch([env.DB.prepare("INSERT INTO visits (day, n) VALUES (?1, 1) ON CONFLICT (day) DO UPDATE SET n = n + 1 RETURNING n").bind(day), env.DB.prepare("SELECT SUM(n) AS n FROM visits")]);
      return new Response(JSON.stringify({ today: a.results[0].n, total: b.results[0].n }), { headers: head });
    } catch (e) { console.error(e); return new Response("{}", { status: 500, headers: head }); }
  },
};
