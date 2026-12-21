require("dotenv").config();
const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const { createClient } = require("@supabase/supabase-js");
const crypto = require("crypto");

const required = ["SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY", "ADMIN_PASSWORD"];
for (const key of required) {
  if (!process.env[key]) {
    console.error(`Missing required environment variable: ${key}`);
    process.exit(1);
  }
}
if (process.env.ADMIN_PASSWORD.length < 12) {
  console.error("ADMIN_PASSWORD must be at least 12 characters.");
  process.exit(1);
}

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false }
});
const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: true } });
const PORT = process.env.PORT || 3000;
const MAX = Number(process.env.MAX_PARTICIPANTS || 300);
const EVENT = process.env.EVENT_NAME || "Learn In Winter Wonderland 2026";

app.use(express.json({ limit: "30kb" }));
app.use(express.static("public"));

function adminOnly(req, res, next) {
  const supplied = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  const expected = process.env.ADMIN_PASSWORD;
  const a = Buffer.from(supplied);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  next();
}
function clean(value, max = 120) {
  return String(value || "").trim().replace(/[<>]/g, "").slice(0, max);
}
async function counts() {
  const { count: total, error: e1 } = await supabase.from("participants").select("*", { count: "exact", head: true });
  const { count: arrived, error: e2 } = await supabase.from("participants").select("*", { count: "exact", head: true }).eq("checked_in", true);
  if (e1 || e2) throw e1 || e2;
  return { total: total || 0, arrived: arrived || 0, capacity: MAX };
}
async function broadcastCounts() {
  try { io.emit("counts", await counts()); } catch (e) { console.error("Count update:", e.message); }
}

app.get("/api/config", (req, res) => res.json({ eventName: EVENT, capacity: MAX }));
app.post("/api/register", async (req, res) => {
  const full_name = clean(req.body.full_name, 100);
  const phone = clean(req.body.phone, 30).replace(/\s+/g, "");
  const email = clean(req.body.email, 120).toLowerCase();
  if (full_name.length < 2 || phone.length < 6) {
    return res.status(400).json({ error: "Please enter a valid name and phone number." });
  }
  try {
    const current = await counts();
    if (current.total >= MAX) return res.status(409).json({ error: "Registration is full. Please contact the organizers." });
    const { data, error } = await supabase.from("participants")
      .insert({ full_name, phone, email: email || null })
      .select("id, full_name, qr_token, registered_at").single();
    if (error) {
      if (error.code === "23505") return res.status(409).json({ error: "This phone number is already registered." });
      throw error;
    }
    await broadcastCounts();
    res.status(201).json({ participant: data, eventName: EVENT });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Registration could not be completed. Please try again." });
  }
});
app.post("/api/admin/login", (req, res) => {
  const supplied = String(req.body.password || "");
  const expected = process.env.ADMIN_PASSWORD;
  const a = Buffer.from(supplied), b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return res.status(401).json({ error: "Incorrect password." });
  res.json({ token: expected });
});
app.get("/api/admin/participants", adminOnly, async (req, res) => {
  try {
    const { data, error } = await supabase.from("participants")
      .select("id,full_name,phone,email,qr_token,registered_at,checked_in,checked_in_at")
      .order("registered_at", { ascending: false }).limit(500);
    if (error) throw error;
    res.json({ participants: data, counts: await counts() });
  } catch (e) { console.error(e); res.status(500).json({ error: "Could not load participants." }); }
});
app.post("/api/admin/checkin", adminOnly, async (req, res) => {
  const token = clean(req.body.qr_token, 80);
  if (!token) return res.status(400).json({ error: "QR token missing." });
  try {
    const { data: person, error: lookupError } = await supabase.from("participants")
      .select("id,full_name,phone,checked_in").eq("qr_token", token).maybeSingle();
    if (lookupError) throw lookupError;
    if (!person) return res.status(404).json({ error: "QR code not recognized." });
    if (person.checked_in) return res.status(409).json({ error: `${person.full_name} is already checked in.` });
    const { data, error } = await supabase.from("participants")
      .update({ checked_in: true, checked_in_at: new Date().toISOString() })
      .eq("id", person.id).eq("checked_in", false)
      .select("id,full_name,phone,checked_in,checked_in_at").maybeSingle();
    if (error) throw error;
    if (!data) return res.status(409).json({ error: "This participant was just checked in on another device." });
    await broadcastCounts();
    res.json({ participant: data, counts: await counts() });
  } catch (e) { console.error(e); res.status(500).json({ error: "Check-in failed." }); }
});
app.get("/api/admin/state", adminOnly, async (req, res) => {
  try {
    const { data, error } = await supabase.from("event_state").select("lighting").eq("id", 1).single();
    if (error) throw error;
    res.json({ lighting: data.lighting });
  } catch (e) { console.error(e); res.status(500).json({ error: "Could not load lighting state." }); }
});
app.post("/api/admin/lighting", adminOnly, async (req, res) => {
  const body = req.body || {};
  const color = /^#[0-9a-fA-F]{6}$/.test(body.color) ? body.color : "#d9c28a";
  const mode = ["solid", "pulse", "rainbow", "flash", "off"].includes(body.mode) ? body.mode : "solid";
  const brightness = Math.max(5, Math.min(100, Number(body.brightness) || 100));
  const effect = ["none", "pulse", "sparkle"].includes(body.effect) ? body.effect : "none";
  const lighting = { mode, color, brightness, effect, active: mode !== "off" };
  try {
    const { error } = await supabase.from("event_state").upsert({ id: 1, lighting, updated_at: new Date().toISOString() });
    if (error) throw error;
    io.emit("lighting", lighting);
    res.json({ lighting });
  } catch (e) { console.error(e); res.status(500).json({ error: "Could not update lighting." }); }
});
io.on("connection", async socket => {
  try {
    const { data } = await supabase.from("event_state").select("lighting").eq("id", 1).single();
    if (data) socket.emit("lighting", data.lighting);
    socket.emit("counts", await counts());
  } catch (e) { console.error("Socket initialization:", e.message); }
});
app.get("/health", (req, res) => res.json({ status: "ok" }));

server.listen(PORT, () => console.log(`${EVENT} server listening on ${PORT}`));
