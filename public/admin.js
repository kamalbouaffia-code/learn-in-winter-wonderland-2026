let token = sessionStorage.getItem("learnin_admin") || "";
let people = [], scanner = null;
const $ = id => document.getElementById(id);
async function api(path, options={}) {
  const r = await fetch(path, { ...options, headers:{ "Content-Type":"application/json", ...(token?{Authorization:`Bearer ${token}`} : {}), ...(options.headers||{}) } });
  const raw = await r.text(); let d={}; try { d=raw?JSON.parse(raw):{}; } catch { throw new Error("The server returned an invalid response."); } if (!r.ok) throw new Error(d.error || `Request failed (HTTP ${r.status})`); return d;
}
function showDashboard() { $("loginPanel").hidden=true; $("dashboard").hidden=false; load(); }
$("loginForm").onsubmit = async e => {
  e.preventDefault(); $("loginMessage").textContent="";
  try { const d=await api("/api/admin/login",{method:"POST",body:JSON.stringify({password:$("password").value})}); token=d.token;sessionStorage.setItem("learnin_admin",token);showDashboard(); }
  catch(err){$("loginMessage").textContent=err.message;}
};
$("logout").onclick=()=>{token="";sessionStorage.removeItem("learnin_admin");location.reload();};
function renderStats(c){$("total").textContent=c.total;$("arrived").textContent=c.arrived;$("remaining").textContent=Math.max(0,c.capacity-c.total);}
function renderPeople(){const q=$("filter").value.toLowerCase();$("people").innerHTML="";people.filter(p=>(p.full_name+" "+p.phone).toLowerCase().includes(q)).forEach(p=>{const tr=document.createElement("tr");[p.full_name,p.phone].forEach(v=>{const td=document.createElement("td");td.textContent=v;tr.append(td);});const td=document.createElement("td");td.innerHTML=p.checked_in?'<span class="status yes">ARRIVED</span>':'<span class="status no">EXPECTED</span>';tr.append(td);$("people").append(tr);});}
async function load(){try{const d=await api("/api/admin/participants");people=d.participants;renderStats(d.counts);renderPeople();const s=await api("/api/admin/state");$("mode").value=s.lighting.mode;$("color").value=s.lighting.color;$("brightness").value=s.lighting.brightness;$("brightnessValue").textContent=s.lighting.brightness+"%";$("effect").value=s.lighting.effect;}catch(e){$("loginMessage").textContent=e.message;}}
$("refresh").onclick=load;$("filter").oninput=renderPeople;
$("brightness").oninput=()=> $("brightnessValue").textContent=$("brightness").value+"%";
async function checkin(qr){try{const d=await api("/api/admin/checkin",{method:"POST",body:JSON.stringify({qr_token:qr})});$("scanMessage").textContent=`✓ ${d.participant.full_name} — CHECKED IN`; $("scanMessage").className="message success";await load();}catch(e){$("scanMessage").textContent=e.message;$("scanMessage").className="message error";}}
$("manualCheck").onclick=()=>checkin($("manualToken").value.trim());
$("startScan").onclick=async()=>{try{if(scanner){await scanner.stop();scanner.clear();scanner=null;$("startScan").textContent="START CAMERA SCANNER";return;}scanner=new Html5Qrcode("reader");await scanner.start({facingMode:"environment"},{fps:10,qrbox:{width:230,height:230}},async decoded=>{await scanner.stop();scanner.clear();scanner=null;$("startScan").textContent="START CAMERA SCANNER";await checkin(decoded);},()=>{});$("startScan").textContent="STOP CAMERA SCANNER";}catch(e){$("scanMessage").textContent="Camera unavailable. Check browser permission and HTTPS.";}}
$("applyLighting").onclick=async()=>{try{await api("/api/admin/lighting",{method:"POST",body:JSON.stringify({mode:$("mode").value,color:$("color").value,brightness:Number($("brightness").value),effect:$("effect").value})});$("lightingMessage").textContent="Lighting broadcast sent to connected screens.";}catch(e){$("lightingMessage").textContent=e.message;}}
if(token)showDashboard();
setInterval(()=>{ if(token && !$("dashboard").hidden) load(); }, 15000);
