// sets.js
var STAGES = ["Dragon's Keep", "The Forge", "Sanctum"];
var DATA = [[
  [1400, 1500, "Adam Bartas"],
  [1500, 1600, "Niotech"],
  [1600, 1700, "Havana Brown"],
  [1700, 1800, "Darude", 1],
  [1800, 1900, "Crusy"],
  [1900, 2e3, "Claptone", 1],
  [2e3, 2200, "Boris Brejcha", 1, "120 mins"],
  [2200, 2300, "Steve Aoki", 1]
], [
  [1400, 1500, "Efesian"],
  [1500, 1600, "Para\xE7ek"],
  [1600, 1700, "ASL\xD8"],
  [1700, 1800, "Nik Kastel", 1],
  [1800, 1900, "Samuel Moriero"],
  [1900, 2e3, "6EJOU"],
  [2e3, 2100, "Holy Priest", 1],
  [2100, 2200, "Sub Zero Project", 1],
  [2200, 2245, "Anderex", 1, "Simulation live set"]
], [
  [1400, 1500, "Mar\xE1kus"],
  [1500, 1550, "Blaize Bass"],
  [1550, 1640, "Kitsune"],
  [1640, 1740, "Kaya"],
  [1740, 1830, "Ben Zen"],
  [1830, 2e3, "Ish K b2b Miss Jade", 0, "90 mins"],
  [2e3, 2100, "Dekel"],
  [2100, 2200, "Neelix", 1],
  [2200, 2300, "Shtuby"]
]];
var mins = (t) => (t / 100 | 0) * 60 + t % 100;
var SETS = DATA.flatMap((a, g) => a.map(([s, e, name, big, note]) => ({ id: g + "-" + s, g, s: mins(s), e: mins(e), name, big, note })));
var MIDNIGHT = Date.UTC(2027, 0, 15, 13);
var OPEN = 840;
var CLOSE = 1380;

// firebase-config.js
var firebase_config_default = {
  apiKey: "AIzaSyCcn5ak-H43cRenwS4-YH_2EH66lDpjaR4",
  authDomain: "setlist-dg-xxl.firebaseapp.com",
  projectId: "setlist-dg-xxl",
  appId: "1:1013019356646:web:ca8fc4e42fd07a5806ba27"
};

// worker/index.js
var ORIGIN = "https://theggatonklenner.github.io";
var PLACES = [...STAGES, "the bar", "the food stalls"];
var HOSTS = /^(fcm\.googleapis\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)*push\.services\.mozilla\.com|([a-z0-9-]+\.)*notify\.windows\.com)$/;
var enc = new TextEncoder();
var b64 = (b) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
var un = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
var cat = (...a) => {
  const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0));
  let i = 0;
  for (const x of a) {
    o.set(x, i);
    i += x.length;
  }
  return o;
};
var made;
var setup = (db) => made ||= db.batch(["CREATE TABLE IF NOT EXISTS subs(endpoint TEXT PRIMARY KEY,uid TEXT,p256dh TEXT,auth TEXT,picks INTEGER,lead INTEGER,crew INTEGER)", "CREATE INDEX IF NOT EXISTS subs_uid ON subs(uid)", "CREATE TABLE IF NOT EXISTS meta(k TEXT PRIMARY KEY,v TEXT)", "CREATE TABLE IF NOT EXISTS sent(k TEXT PRIMARY KEY,t INTEGER)"].map((q) => db.prepare(q))).catch((e) => {
  made = null;
  throw e;
});
async function vapid(db) {
  const read = () => db.prepare("SELECT v FROM meta WHERE k='vapid'").first("v");
  let v = await read();
  if (!v) {
    const k = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
    await db.prepare("INSERT OR IGNORE INTO meta VALUES('vapid',?)").bind(JSON.stringify({ pub: b64(await crypto.subtle.exportKey("raw", k.publicKey)), jwk: await crypto.subtle.exportKey("jwk", k.privateKey) })).run();
    v = await read();
  }
  return JSON.parse(v);
}
var hkdf = async (salt, ikm, info, n) => new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info }, await crypto.subtle.importKey("raw", ikm, "HKDF", false, ["deriveBits"]), n * 8));
async function encrypt(sub, text) {
  const ua = un(sub.p256dh), k = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]), as = new Uint8Array(await crypto.subtle.exportKey("raw", k.publicKey));
  const peer = await crypto.subtle.importKey("raw", ua, { name: "ECDH", namedCurve: "P-256" }, false, []), ecdh = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: peer }, k.privateKey, 256));
  const ikm = await hkdf(un(sub.auth), ecdh, cat(enc.encode("WebPush: info\0"), ua, as), 32), salt = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, ikm, enc.encode("Content-Encoding: aes128gcm\0"), 16), nonce = await hkdf(salt, ikm, enc.encode("Content-Encoding: nonce\0"), 12);
  const body = await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]), cat(enc.encode(text), new Uint8Array([2])));
  return cat(salt, new Uint8Array([0, 0, 16, 0, 65]), as, new Uint8Array(body));
}
async function push(db, v, sub, note, ttl) {
  try {
    const aud = new URL(sub.endpoint).origin, h = b64(enc.encode('{"typ":"JWT","alg":"ES256"}')) + "." + b64(enc.encode(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1e3) + 3600 * 6, sub: ORIGIN })));
    const key = await crypto.subtle.importKey("jwk", v.jwk, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]), sig = b64(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, enc.encode(h)));
    const r = await fetch(sub.endpoint, { method: "POST", headers: { authorization: `vapid t=${h}.${sig}, k=${v.pub}`, "content-encoding": "aes128gcm", "content-type": "application/octet-stream", ttl: String(ttl), urgency: "high" }, body: await encrypt(sub, JSON.stringify(note)) });
    if (r.status === 404 || r.status === 410) await db.prepare("DELETE FROM subs WHERE endpoint=?").bind(sub.endpoint).run();
    return r.ok;
  } catch {
    return false;
  }
}
var who = async (t) => {
  if (typeof t !== "string" || t.length > 4096) return;
  const r = await fetch("https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=" + firebase_config_default.apiKey, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ idToken: t }) });
  return r.ok ? (await r.json()).users?.[0]?.localId : void 0;
};
var doc = async (p, t) => {
  const r = await fetch(`https://firestore.googleapis.com/v1/projects/${firebase_config_default.projectId}/databases/(default)/documents/${p}`, { headers: { authorization: "Bearer " + t } });
  return r.ok ? r.json() : null;
};
var once = async (db, k) => (await db.prepare("INSERT OR IGNORE INTO sent VALUES(?,?)").bind(k, Date.now()).run()).meta.changes > 0;
var int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
async function handle(req, env) {
  const db = env.DB, path = new URL(req.url).pathname, J = (o, s = 200) => Response.json(o, { status: s });
  await setup(db);
  if (req.method === "GET" && path === "/key") return J({ key: (await vapid(db)).pub });
  if (req.method !== "POST") return J({}, 404);
  const raw = await req.text();
  if (raw.length > 8192) return J({}, 413);
  let b;
  try {
    b = JSON.parse(raw);
  } catch {
    return J({}, 400);
  }
  const uid = await who(b.token);
  if (!uid) return J({}, 401);
  if (path === "/sub") {
    const s = b.sub;
    let u;
    try {
      u = new URL(s.endpoint);
    } catch {
      return J({}, 400);
    }
    if (u.protocol !== "https:" || !HOSTS.test(u.hostname) || s.endpoint.length > 1e3 || !/^[\w-]{87}$/.test(s.keys?.p256dh) || !/^[\w-]{22}$/.test(s.keys?.auth) || !int(b.picks, 0, 2 ** SETS.length - 1) || ![5, 10, 15, 30].includes(b.lead)) return J({}, 400);
    await db.batch([
      db.prepare("INSERT INTO subs VALUES(?1,?2,?3,?4,?5,?6,?7) ON CONFLICT(endpoint) DO UPDATE SET uid=?2,p256dh=?3,auth=?4,picks=?5,lead=?6,crew=?7").bind(s.endpoint, uid, s.keys.p256dh, s.keys.auth, b.picks, b.lead, b.crew ? 1 : 0),
      db.prepare("DELETE FROM subs WHERE uid=?1 AND rowid NOT IN(SELECT rowid FROM subs WHERE uid=?1 ORDER BY rowid DESC LIMIT 5)").bind(uid)
    ]);
    return J({ ok: 1 });
  }
  if (path === "/unsub") {
    await db.prepare("DELETE FROM subs WHERE endpoint=? AND uid=?").bind(String(b.endpoint), uid).run();
    return J({ ok: 1 });
  }
  if (path === "/test") {
    if (!await once(db, `t|${uid}|${Math.floor(Date.now() / 1e4)}`)) return J({}, 429);
    const v = await vapid(db), { results } = await db.prepare("SELECT * FROM subs WHERE uid=?").bind(uid).all();
    const ok = await Promise.all(results.map((s) => push(db, v, s, { title: "Alerts are working", body: "You will hear from us before your sets.", tag: "test" }, 60)));
    return ok.some(Boolean) ? J({ ok: 1 }) : J({}, 502);
  }
  if (path === "/ping") {
    const kind = b.kind;
    if (!/^[A-HJ-NP-Z2-9]{8}$/.test(b.crew) || !["join", "meet", "here", "lost"].includes(kind) || kind === "here" && !int(b.at, 0, 4)) return J({}, 400);
    if (!await once(db, `p|${uid}|${b.crew}|${kind}|${Math.floor(Date.now() / 3e4)}`)) return J({ sent: 0 }, 429);
    const [c, l] = await Promise.all([doc("crews/" + b.crew, b.token), doc(`crews/${b.crew}/members?pageSize=100`, b.token)]);
    if (!c || !l) return J({}, 403);
    const ids = (l.documents || []).map((d) => [d.name.split("/").pop(), d.fields.name.stringValue]), me = ids.find((i) => i[0] === uid);
    if (!me) return J({}, 403);
    const crew = c.fields.name.stringValue, n = me[1], text = { join: `${n} joined your crew`, meet: `Meet at: ${c.fields.meet.stringValue}`, here: `${n} is at ${PLACES[b.at]}`, lost: `${n} needs finding. Message or call them.` }[kind];
    const others = ids.map((i) => i[0]).filter((i) => i !== uid);
    if (!others.length) return J({ sent: 0 });
    const { results } = await db.prepare(`SELECT * FROM subs WHERE crew=1 AND uid IN(${others.map(() => "?").join()}) LIMIT 40`).bind(...others).all(), v = await vapid(db);
    const ok = await Promise.all(results.map((s) => push(db, v, s, { title: crew, body: text, tag: `${kind}-${uid}`, tab: "crew" }, kind === "here" ? 900 : 3600)));
    return J({ sent: ok.filter(Boolean).length });
  }
  return J({}, 404);
}
async function remind(env, now) {
  const m = (now - MIDNIGHT) / 6e4;
  if (m < OPEN - 31 || m > CLOSE) return 0;
  const db = env.DB;
  await setup(db);
  const v = await vapid(db), due = [];
  const rows = (await db.prepare("SELECT * FROM subs WHERE picks>0").all()).results, done = new Set((await db.prepare("SELECT k FROM sent WHERE k LIKE 'r|%' AND t>?").bind(now - 36e5).all()).results.map((r) => r.k));
  for (const s of rows) SETS.forEach((x, i) => {
    const at = x.s - s.lead, k = `r|${x.id}|${s.endpoint}`;
    if (Math.floor(s.picks / 2 ** i) % 2 && m >= at && m < Math.min(at + 4, x.s) && !done.has(k)) due.push([s, x, k]);
  });
  const ok = await Promise.all(due.slice(0, 20).map(async ([s, x, k]) => {
    const left = Math.max(1, Math.round(x.s - m));
    await db.prepare("INSERT OR IGNORE INTO sent VALUES(?,?)").bind(k, now).run();
    return push(db, v, s, { title: `${x.name} in ${left} min`, body: STAGES[x.g], tag: "set-" + x.id }, left * 60);
  }));
  return ok.filter(Boolean).length;
}
var index_default = {
  async fetch(req, env) {
    const cors = { "access-control-allow-origin": ORIGIN, "access-control-allow-headers": "content-type", "access-control-max-age": "86400", vary: "origin" };
    if (req.method === "OPTIONS") return new Response(null, { headers: cors });
    let r;
    try {
      r = await handle(req, env);
    } catch (e) {
      console.error(e);
      r = Response.json({}, { status: 500 });
    }
    const o = new Response(r.body, r);
    for (const k in cors) o.headers.set(k, cors[k]);
    return o;
  },
  async scheduled(e, env, ctx) {
    ctx.waitUntil(remind(env, Date.now()));
  }
};
export {
  index_default as default,
  encrypt,
  remind
};
