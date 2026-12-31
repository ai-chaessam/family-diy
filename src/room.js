// 우리 가족 방: 방 이름과 암호로 들어오는 가족 캘린더. 방마다 자료를 따로 두고, 모든 요청에서 들어온 방을 확인해요.
const DAYS = 30, MAX_TRY = 5, MAX_ROOM = 30, MAX_MAKE = 40, LOCK = 10 * 60e3, DAY = 864e5, MIN_PW = 8, ROUNDS = 10000, MAX_EVENTS = 3000, KEEP = 365;
const COLORS = ["#e2452f", "#2f6fed", "#7c4dff", "#12995a", "#c97a00", "#d1366f", "#0c8f9c", "#5c6372"];
const FACES = ["mom", "dad", "girl", "boy", "gma", "gpa", "baby", "cat"];
const enc = new TextEncoder();
const json = (data, status = 200, headers = {}) => new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers } });
const fail = (status, message) => json({ message }, status);

let ready;
const setup = (db) => (ready ??= db.batch([
  "CREATE TABLE IF NOT EXISTS rooms (id INTEGER PRIMARY KEY AUTOINCREMENT, code TEXT NOT NULL UNIQUE, name TEXT NOT NULL, k TEXT NOT NULL UNIQUE, salt TEXT NOT NULL, hash TEXT NOT NULL, secret TEXT NOT NULL, used TEXT NOT NULL)",
  "CREATE TABLE IF NOT EXISTS room_members (id INTEGER PRIMARY KEY AUTOINCREMENT, room INTEGER NOT NULL, name TEXT NOT NULL, color TEXT NOT NULL, face TEXT NOT NULL DEFAULT '')",
  "CREATE TABLE IF NOT EXISTS room_events (id INTEGER PRIMARY KEY AUTOINCREMENT, room INTEGER NOT NULL, date TEXT NOT NULL, time TEXT NOT NULL, title TEXT NOT NULL, member INTEGER NOT NULL, note TEXT NOT NULL DEFAULT '', changed INTEGER NOT NULL DEFAULT 0)",
  "CREATE TABLE IF NOT EXISTS room_checks (room INTEGER NOT NULL, event INTEGER NOT NULL, member INTEGER NOT NULL, PRIMARY KEY (room, event, member))",
  "CREATE TABLE IF NOT EXISTS room_tries (who TEXT PRIMARY KEY, n INTEGER NOT NULL, at INTEGER NOT NULL)",
  "CREATE TABLE IF NOT EXISTS room_salt (id INTEGER PRIMARY KEY CHECK (id = 1), v TEXT NOT NULL)",
  "CREATE INDEX IF NOT EXISTS room_members_room ON room_members (room)",
  "CREATE INDEX IF NOT EXISTS room_events_date ON room_events (room, date)",
].map((q) => db.prepare(q)).concat(db.prepare("INSERT OR IGNORE INTO room_salt (id, v) VALUES (1, ?1)").bind(random()), db.prepare("SELECT v FROM room_salt WHERE id = 1")))
  .then((r) => r.at(-1).results[0].v).catch((e) => { ready = undefined; throw e; }));

const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
const random = () => hex(crypto.getRandomValues(new Uint8Array(32)));
const key = (secret) => crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
const sign = async (secret, text) => hex(await crypto.subtle.sign("HMAC", await key(secret), enc.encode(text)));
async function same(secret, text, sig) {
  if (!/^[0-9a-f]{64}$/.test(sig || "")) return false;
  return crypto.subtle.verify("HMAC", await key(secret), Uint8Array.from(sig.match(/../g), (h) => parseInt(h, 16)), enc.encode(text));
}
// 암호는 그대로 적지 않고, 되돌릴 수 없는 글자로 바꾸어 보관해요.
async function scramble(password, salt) {
  const k = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  return hex(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: enc.encode(salt), iterations: ROUNDS }, k, 256));
}
const rightPw = async (room, pw) => same(room.secret, room.hash, await sign(room.secret, await scramble(String(pw ?? "").trim().slice(0, 100), room.salt)));
const goodPw = (v) => typeof v === "string" && [...v.trim()].length >= MIN_PW && v.length <= 100;
async function lockWith(pw) { const salt = random(); return { salt, hash: await scramble(pw.trim(), salt), secret: random() }; }
const nameOf = (v) => String(v ?? "").normalize("NFC").trim().replace(/\s+/g, " ").slice(0, 20);
const keyOf = (n) => n.replace(/\s/g, "").toLowerCase(); // 띄어쓰기만 다른 이름은 같은 방이에요
const kst = () => new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10);
// 헷갈리는 글자(0, o, 1, l)를 뺀 32글자로 만든 초대 글자. 방 이름은 링크에 넣지 않아요.
const newCode = () => [...crypto.getRandomValues(new Uint8Array(12))].map((x) => "abcdefghijkmnpqrstuvwxyz23456789"[x & 31]).join("");

const cookie = (value, age) => `room=${value}; Path=/api/room; HttpOnly; Secure; SameSite=Strict; Max-Age=${age}`;
async function enter(room, status = 200) {
  const until = Date.now() + DAYS * DAY;
  return json({ ok: true, code: room.code, room: room.name }, status, { "set-cookie": cookie(`${room.id}.${until}.${await sign(room.secret, `room:${room.id}:${until}`)}`, DAYS * 86400) });
}
async function inside(req, db) {
  const m = /(?:^|;\s*)room=(\d+)\.(\d+)\.([0-9a-f]{64})/.exec(req.headers.get("cookie") || "");
  if (!m || +m[2] < Date.now()) return null;
  const room = await db.prepare("SELECT * FROM rooms WHERE id = ?1").bind(+m[1]).first();
  return room && (await same(room.secret, `room:${m[1]}:${m[2]}`, m[3])) ? room : null;
}

// 먼저 세고 나서 암호를 견주어요. 정한 횟수를 넘으면 span 동안 막혀요.
async function over(db, who, max, span) {
  const now = Date.now(), r = await db.prepare(`INSERT INTO room_tries (who, n, at) VALUES (?1, 1, ?2) ON CONFLICT (who) DO UPDATE SET
    n = CASE WHEN at < ?2 - ?4 THEN 1 WHEN n > ?3 THEN n ELSE n + 1 END,
    at = CASE WHEN at >= ?2 - ?4 AND n >= ?3 THEN at ELSE ?2 END RETURNING n`).bind(who, now, max, span).first();
  return r.n > max;
}
const LATE = "여러 번 틀렸어요. 10분 뒤에 다시 해 주세요.";
async function check(db, ip, room, pw, say) {
  const mine = `${ip}:${room ? room.id : 0}`;
  if (await over(db, mine, MAX_TRY, LOCK)) return fail(429, LATE);
  // 인터넷 주소를 바꿔 가며 맞혀 보는 것도 막으려고, 방마다 합친 횟수도 함께 세어요.
  if (room && (await over(db, `room:${room.id}`, MAX_ROOM, LOCK))) return fail(429, LATE);
  // 없는 방이어도 같은 만큼 계산하고 같은 말로 답해서, 어떤 방이 있는지 알 수 없게 해요.
  if (!(room ? await rightPw(room, pw) : (await scramble(String(pw ?? "").slice(0, 100), "x"), false))) return fail(400, say);
  await db.prepare("DELETE FROM room_tries WHERE who IN (?1, ?2)").bind(mine, `room:${room.id}`).run();
  return null;
}

const face = (v) => (FACES.includes(v) ? v : "");
const text = (v, max) => String(v ?? "").trim().slice(0, max);
function readEvent(b) {
  const e = { date: String(b.date ?? ""), time: String(b.time ?? ""), title: text(b.title, 40), member: Number(b.member) || 0, note: text(b.note, 60) };
  const [y, m, d] = e.date.split("-").map(Number), t = new Date(Date.UTC(y, m - 1, d));
  if (!/^\d{4}-\d\d-\d\d$/.test(e.date) || t.getUTCMonth() !== m - 1 || t.getUTCDate() !== d) return null;
  if (e.time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(e.time)) return null;
  return e.title && Number.isInteger(e.member) && e.member >= 0 ? e : null;
}
const wipe = (db, where, ...v) => ["room_checks", "room_events", "room_members"].map((t) => db.prepare(`DELETE FROM ${t} WHERE room IN (SELECT id FROM rooms WHERE ${where})`).bind(...v)).concat(db.prepare(`DELETE FROM rooms WHERE ${where}`).bind(...v));

export async function rooms(req, env, url) {
  const db = env.DB, path = url.pathname.slice("/api/room/".length), write = req.method !== "GET";
  let body = {};
  if (write) {
    const from = req.headers.get("origin");
    if (from && from !== url.origin) return fail(403, "이 앱에서 보낸 요청이 아니에요.");
    if (!(req.headers.get("content-type") || "").startsWith("application/json")) return fail(415, "보내는 방식이 맞지 않아요.");
    if (+(req.headers.get("content-length") || 0) > 4000) return fail(413, "내용이 너무 길어요.");
    body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") return fail(400, "내용을 읽을 수 없어요.");
  }
  const salt = await setup(db), post = req.method === "POST";
  const ip = () => sign(salt, `${kst()}:${req.headers.get("cf-connecting-ip") || "local"}`); // 인터넷 주소는 날마다 바뀌는 글자로만 남겨요

  if (path === "make" && post) {
    const name = nameOf(body.name), k = keyOf(name);
    if ([...k].length < 2) return fail(400, "방 이름을 두 글자 이상으로 적어 주세요.");
    if (!goodPw(body.password)) return fail(400, `암호는 ${MIN_PW}글자 이상으로 정해 주세요.`);
    if (body.adult !== true) return fail(400, "보호자가 확인하고 표시해 주세요.");
    const me = await ip();
    if (await db.prepare("SELECT 1 FROM rooms WHERE k = ?1").bind(k).first()) return (await over(db, `${me}:look`, 40, LOCK)) ? fail(429, "잠시 뒤에 다시 해 주세요.") : fail(409, "이미 쓰고 있는 이름이에요. 뒤에 우리 집만의 말을 붙여 주세요.");
    if (await over(db, `${me}:make`, MAX_MAKE, DAY)) return fail(429, "오늘은 방을 더 만들 수 없어요. 내일 다시 해 주세요.");
    const l = await lockWith(body.password), code = newCode();
    const r = await db.prepare("INSERT OR IGNORE INTO rooms (code, name, k, salt, hash, secret, used) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7) RETURNING id").bind(code, name, k, l.salt, l.hash, l.secret, kst()).first();
    return r ? enter({ id: r.id, code, name, secret: l.secret }, 201) : fail(409, "이미 쓰고 있는 이름이에요. 뒤에 우리 집만의 말을 붙여 주세요.");
  }
  if (path === "login" && post) {
    const room = body.code ? await db.prepare("SELECT * FROM rooms WHERE code = ?1").bind(String(body.code)).first() : await db.prepare("SELECT * FROM rooms WHERE k = ?1").bind(keyOf(nameOf(body.name))).first();
    return (await check(db, await ip(), room, body.password, body.code ? "암호가 맞지 않아요. 다시 적어 주세요." : "방 이름이나 암호가 맞지 않아요.")) ?? enter(room);
  }
  if (path === "logout" && post) return json({ ok: true }, 200, { "set-cookie": cookie("", 0) });
  const room = await inside(req, db);
  if (!room) return fail(401, "방 이름과 암호로 먼저 들어와 주세요.");
  const R = room.id;

  if (path === "password" && post) {
    if (!goodPw(body.next)) return fail(400, `새 암호는 ${MIN_PW}글자 이상으로 정해 주세요.`);
    const no = await check(db, await ip(), room, body.password, "지금 쓰는 암호가 맞지 않아요.");
    if (no) return no;
    const l = await lockWith(body.next); // 비밀값도 새로 만들어서, 다른 기기는 모두 다시 들어와야 해요
    await db.prepare("UPDATE rooms SET salt = ?2, hash = ?3, secret = ?4 WHERE id = ?1").bind(R, l.salt, l.hash, l.secret).run();
    return enter({ ...room, secret: l.secret });
  }
  if (path === "remove" && post) {
    const no = await check(db, await ip(), room, body.password, "암호가 맞지 않아요. 다시 적어 주세요.");
    if (no) return no;
    await db.batch(wipe(db, "id = ?1", R));
    return json({ ok: true }, 200, { "set-cookie": cookie("", 0) });
  }
  if (path === "calendar" && !write) {
    const month = url.searchParams.get("month") || "", today = url.searchParams.get("today") || "";
    const soon = new Date(Date.parse(`${today}T00:00:00Z`) + 14 * DAY);
    if (!/^\d{4}-\d\d$/.test(month) || !/^\d{4}-\d\d-\d\d$/.test(today) || isNaN(soon)) return fail(400, "날짜가 맞지 않아요.");
    if (room.used !== kst()) await db.prepare("UPDATE rooms SET used = ?2 WHERE id = ?1").bind(R, kst()).run();
    const where = "e.room = ?1 AND (e.date BETWEEN ?2 AND ?3 OR e.date BETWEEN ?4 AND ?5)", v = [R, `${month}-01`, `${month}-31`, today, soon.toISOString().slice(0, 10)];
    const [m, e, c] = await db.batch([db.prepare("SELECT id, name, color, face FROM room_members WHERE room = ?1 ORDER BY id").bind(R),
      db.prepare(`SELECT id, date, time, title, member, note, changed FROM room_events e WHERE ${where} ORDER BY date, time = '', time, id`).bind(...v),
      db.prepare(`SELECT c.event, c.member FROM room_checks c JOIN room_events e ON e.id = c.event AND e.room = c.room WHERE ${where}`).bind(...v)]);
    const by = {};
    for (const x of c.results) (by[x.event] ??= []).push(x.member);
    return json({ room: room.name, code: room.code, members: m.results, events: e.results.map((x) => ({ ...x, checks: by[x.id] || [] })) });
  }
  const mine = async (id) => id === 0 || !!(await db.prepare("SELECT 1 FROM room_members WHERE room = ?1 AND id = ?2").bind(R, id).first());
  const who = /^members\/(\d+)$/.exec(path);
  if ((path === "members" && post) || (who && req.method === "PUT")) {
    const name = text(body.name, 6);
    if (!name) return fail(400, "이름이나 별명을 적어 주세요.");
    if (who) {
      const r = await db.prepare("UPDATE room_members SET name = ?3, face = ?4 WHERE room = ?1 AND id = ?2").bind(R, +who[1], name, face(body.face)).run();
      return r.meta.changes ? json({ ok: true }) : fail(404, "가족 이름을 찾을 수 없어요.");
    }
    const { n } = await db.prepare("SELECT COUNT(*) AS n FROM room_members WHERE room = ?1").bind(R).first();
    if (n >= COLORS.length) return fail(400, "가족은 여덟 명까지 적을 수 있어요.");
    return json(await db.prepare("INSERT INTO room_members (room, name, color, face) VALUES (?1, ?2, ?3, ?4) RETURNING id, name, color, face").bind(R, name, COLORS[n], face(body.face)).first(), 201);
  }
  if (path === "events" && post) {
    const e = readEvent(body);
    if (!e || !(await mine(e.member))) return fail(400, "약속 이름과 날짜를 확인해 주세요.");
    const { n } = await db.prepare("SELECT COUNT(*) AS n FROM room_events WHERE room = ?1").bind(R).first();
    if (n >= MAX_EVENTS) return fail(400, "약속이 가득 찼어요. 지난 약속을 지우고 다시 적어 주세요.");
    return json(await db.prepare("INSERT INTO room_events (room, date, time, title, member, note) VALUES (?1, ?2, ?3, ?4, ?5, ?6) RETURNING id").bind(R, e.date, e.time, e.title, e.member, e.note).first(), 201);
  }
  const m = /^events\/(\d+)(\/check)?$/.exec(path);
  if (m) {
    const id = +m[1], old = await db.prepare("SELECT * FROM room_events WHERE room = ?1 AND id = ?2").bind(R, id).first();
    if (!old) return fail(404, "이미 지워진 약속이에요.");
    if (m[2] && post) {
      const w = Number(body.member);
      if (!w || !(await mine(w))) return fail(400, "누구인지 먼저 골라 주세요.");
      await db.prepare(body.on === false ? "DELETE FROM room_checks WHERE room = ?1 AND event = ?2 AND member = ?3" : "INSERT OR IGNORE INTO room_checks (room, event, member) VALUES (?1, ?2, ?3)").bind(R, id, w).run();
      return json({ ok: true });
    }
    const clear = db.prepare("DELETE FROM room_checks WHERE room = ?1 AND event = ?2").bind(R, id);
    if (!m[2] && req.method === "PUT") {
      const e = readEvent(body);
      if (!e || !(await mine(e.member))) return fail(400, "약속 이름과 날짜를 확인해 주세요.");
      const moved = e.date !== old.date || e.time !== old.time; // 시간이 바뀌면 확인도 처음부터 다시
      await db.batch([db.prepare("UPDATE room_events SET date = ?3, time = ?4, title = ?5, member = ?6, note = ?7, changed = ?8 WHERE room = ?1 AND id = ?2").bind(R, id, e.date, e.time, e.title, e.member, e.note, moved ? 1 : old.changed), ...(moved ? [clear] : [])]);
      return json({ ok: true });
    }
    if (!m[2] && req.method === "DELETE") {
      await db.batch([clear, db.prepare("DELETE FROM room_events WHERE room = ?1 AND id = ?2").bind(R, id)]);
      return json({ ok: true });
    }
  }
  return fail(404, "없는 주소예요.");
}

// 하루에 한 번: 1년 동안 아무도 열지 않은 방과, 하루가 지난 암호 시도 횟수를 지워요.
export async function sweep(env) {
  await setup(env.DB);
  const old = new Date(Date.now() + 9 * 36e5 - KEEP * DAY).toISOString().slice(0, 10);
  await env.DB.batch([...wipe(env.DB, "used < ?1", old), env.DB.prepare("DELETE FROM room_tries WHERE at < ?1").bind(Date.now() - DAY)]);
}
