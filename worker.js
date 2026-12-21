const EVENT_NAME = "Learn In Winter Wonderland 2026";
const MAX_PARTICIPANTS = 300;

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
  });
}
function clean(value, max = 120) {
  return String(value ?? "").trim().replace(/[<>]/g, "").slice(0, max);
}
async function readBody(request) {
  try { return await request.json(); } catch { return {}; }
}
function isAdmin(request, env) {
  const supplied = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  return Boolean(env.ADMIN_PASSWORD && supplied && supplied === env.ADMIN_PASSWORD);
}
async function db(env, path, options = {}) {
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error("The database is not configured yet. Ask the organizer to complete the setup.");
  }
  const base = env.SUPABASE_URL.replace(/\/$/, "");
  const response = await fetch(`${base}/rest/v1/${path}`, {
    ...options,
    headers: {
      apikey: env.SUPABASE_SERVICE_ROLE_KEY,
      authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
      "content-type": "application/json",
      ...(options.headers || {})
    }
  });
  const text = await response.text();
  let data = null;
  if (text) { try { data = JSON.parse(text); } catch { throw new Error("The database returned an unreadable response."); } }
  if (!response.ok) {
    const message = data?.message || data?.hint || data?.details || "Database request failed.";
    const error = new Error(message); error.status = response.status; error.code = data?.code; throw error;
  }
  return { data, response };
}
async function counts(env) {
  const { data } = await db(env, "participants?select=id");
  const { data: arrived } = await db(env, "participants?select=id&checked_in=eq.true");
  return { total: data.length, arrived: arrived.length, capacity: MAX_PARTICIPANTS };
}
async function handleApi(request, env, url) {
  const path = url.pathname;
  if (path === "/health" && request.method === "GET") return json({ status: "ok", event: EVENT_NAME });
  if (path === "/api/config" && request.method === "GET") return json({ eventName: EVENT_NAME, capacity: MAX_PARTICIPANTS });
  if (path === "/api/public/counts" && request.method === "GET") {
    try { return json(await counts(env)); }
    catch (error) { return json({ error: error.message }, error.status || 500); }
  }
  if (path === "/api/public/state" && request.method === "GET") {
    try {
      const { data } = await db(env, "event_state?select=lighting&id=eq.1&limit=1");
      return json({ lighting: data?.[0]?.lighting || { mode: "off", color: "#d9c28a", brightness: 100, effect: "none" } });
    } catch (error) { return json({ error: error.message }, error.status || 500); }
  }

  if (path === "/api/register" && request.method === "POST") {
    const body = await readBody(request);
    const full_name = clean(body.full_name, 100);
    const phone = clean(body.phone, 30).replace(/\s+/g, "");
    const email = clean(body.email, 120).toLowerCase();
    if (full_name.length < 2 || phone.length < 6) return json({ error: "Please enter a valid name and phone number." }, 400);
    try {
      const current = await counts(env);
      if (current.total >= MAX_PARTICIPANTS) return json({ error: "Registration is full. Please contact the organizers." }, 409);
      const { data } = await db(env, "participants?select=id,full_name,qr_token,registered_at", {
        method: "POST", headers: { prefer: "return=representation" },
        body: JSON.stringify({ full_name, phone, email: email || null })
      });
      const participant = Array.isArray(data) ? data[0] : data;
      if (!participant) return json({ error: "Registration was not confirmed. Please try again." }, 502);
      return json({ participant, eventName: EVENT_NAME }, 201);
    } catch (error) {
      if (error.code === "23505") return json({ error: "This phone number is already registered." }, 409);
      return json({ error: error.message || "Registration could not be completed." }, error.status || 500);
    }
  }

  if (path === "/api/admin/login" && request.method === "POST") {
    const body = await readBody(request);
    if (!env.ADMIN_PASSWORD) return json({ error: "Admin access is not configured yet." }, 503);
    if (String(body.password || "") !== env.ADMIN_PASSWORD) return json({ error: "Incorrect password." }, 401);
    return json({ token: env.ADMIN_PASSWORD });
  }

  if (path.startsWith("/api/admin/") && !isAdmin(request, env)) return json({ error: "Unauthorized" }, 401);

  if (path === "/api/admin/participants" && request.method === "GET") {
    try {
      const [{ data }, summary] = await Promise.all([
        db(env, "participants?select=id,full_name,phone,email,qr_token,registered_at,checked_in,checked_in_at&order=registered_at.desc&limit=500"),
        counts(env)
      ]);
      return json({ participants: data, counts: summary });
    } catch (error) { return json({ error: error.message }, error.status || 500); }
  }

  if (path === "/api/admin/checkin" && request.method === "POST") {
    const body = await readBody(request); const token = clean(body.qr_token, 80);
    if (!token) return json({ error: "QR token missing." }, 400);
    try {
      const { data: found } = await db(env, `participants?select=id,full_name,checked_in&qr_token=eq.${encodeURIComponent(token)}&limit=1`);
      const person = found?.[0];
      if (!person) return json({ error: "QR code not recognized." }, 404);
      if (person.checked_in) return json({ error: `${person.full_name} is already checked in.` }, 409);
      const { data } = await db(env, `participants?id=eq.${person.id}&checked_in=eq.false&select=id,full_name,phone,checked_in,checked_in_at`, {
        method: "PATCH", headers: { prefer: "return=representation" },
        body: JSON.stringify({ checked_in: true, checked_in_at: new Date().toISOString() })
      });
      if (!data?.length) return json({ error: "This participant was just checked in on another device." }, 409);
      return json({ participant: data[0], counts: await counts(env) });
    } catch (error) { return json({ error: error.message }, error.status || 500); }
  }

  if (path === "/api/admin/state" && request.method === "GET") {
    try {
      const { data } = await db(env, "event_state?select=lighting&id=eq.1&limit=1");
      return json({ lighting: data?.[0]?.lighting || { mode: "solid", color: "#d9c28a", brightness: 100, effect: "none", active: false } });
    } catch (error) { return json({ error: error.message }, error.status || 500); }
  }

  if (path === "/api/admin/lighting" && request.method === "POST") {
    const body = await readBody(request);
    const color = /^#[0-9a-fA-F]{6}$/.test(body.color) ? body.color : "#d9c28a";
    const mode = ["solid", "pulse", "rainbow", "flash", "off"].includes(body.mode) ? body.mode : "solid";
    const brightness = Math.max(5, Math.min(100, Number(body.brightness) || 100));
    const effect = ["none", "pulse", "sparkle"].includes(body.effect) ? body.effect : "none";
    const lighting = { mode, color, brightness, effect, active: mode !== "off" };
    try {
      await db(env, "event_state?on_conflict=id", { method: "POST", headers: { prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify({ id: 1, lighting, updated_at: new Date().toISOString() }) });
      return json({ lighting });
    } catch (error) { return json({ error: error.message }, error.status || 500); }
  }
  return json({ error: "Not found" }, 404);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/") || url.pathname === "/health") {
      try { return await handleApi(request, env, url); }
      catch (error) { return json({ error: "Unexpected server error. Please try again." }, 500); }
    }
    if (url.pathname === "/admin") url.pathname = "/admin.html";
    if (url.pathname === "/screen") url.pathname = "/screen.html";
    return env.ASSETS.fetch(new Request(url, request));
  }
};
