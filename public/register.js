const form = document.getElementById("registerForm");
const msg = document.getElementById("formMessage");
const pass = document.getElementById("pass");
let currentQr = "";
let currentName = "";
form.addEventListener("submit", async e => {
  e.preventDefault();
  const button = form.querySelector("button");
  button.disabled = true; button.textContent = "PLEASE WAIT…"; msg.textContent = "";
  const payload = Object.fromEntries(new FormData(form).entries());
  try {
    const response = await fetch("/api/register", { method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify(payload) });
    const raw = await response.text();
    let result;
    try { result = raw ? JSON.parse(raw) : {}; }
    catch { throw new Error("The server returned an invalid response. Please try again later."); }
    if (!response.ok) throw new Error(result.error || `Registration failed (HTTP ${response.status}).`);
    if (!result.participant || !result.participant.qr_token) throw new Error("Registration was not confirmed. Please contact the event team.");
    currentQr = result.participant.qr_token;
    currentName = result.participant.full_name;
    document.getElementById("passName").textContent = currentName;
    document.getElementById("passEvent").textContent = result.eventName;
    const box = document.getElementById("qrCode"); box.innerHTML = "";
    const canvas = document.createElement("canvas");
    box.appendChild(canvas);
    await QRCode.toCanvas(canvas, currentQr, { width:220, margin:2, color:{dark:"#17251f",light:"#ffffff"} });
    pass.hidden = false;
    form.reset();
  } catch (err) { msg.textContent = err.message || "Something went wrong. Please try again."; msg.className = "message error"; }
  finally { button.disabled = false; button.innerHTML = 'GET MY DIGITAL PASS <span>→</span>'; }
});
document.getElementById("closePass").onclick = () => pass.hidden = true;
document.getElementById("downloadPass").onclick = () => {
  const canvas = document.querySelector("#qrCode canvas");
  const link = document.createElement("a"); link.download = `LearnIn-Pass-${currentName.replace(/\s+/g,"-")}.png`;
  link.href = canvas.toDataURL("image/png"); link.click();
};
