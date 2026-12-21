const stage=document.getElementById("lightStage");
let current={mode:"off",color:"#d9c28a",brightness:100,effect:"none"};
function apply(s){current=s;stage.style.setProperty("--glow",s.color);stage.style.setProperty("--brightness",s.brightness/100);stage.classList.remove("solid","pulse","rainbow","flash","off","sparkle");stage.classList.add(s.mode||"off");if(s.effect&&s.effect!=="none")stage.classList.add(s.effect);}
async function refresh(){try{const r=await fetch("/api/public/state",{cache:"no-store"});if(r.ok){const d=await r.json();apply(d.lighting);}}catch(e){}try{const r=await fetch("/api/config",{cache:"no-store"});if(r.ok){const d=await r.json();document.title=d.eventName+" · Light Show";}}catch(e){}}
async function counts(){try{const r=await fetch("/api/public/counts",{cache:"no-store"});if(r.ok){const d=await r.json();document.getElementById("screenCount").textContent=d.total;}}catch(e){}}
refresh();counts();setInterval(refresh,10000);setInterval(counts,15000);
document.getElementById("fullscreen").onclick=()=>{if(document.documentElement.requestFullscreen)document.documentElement.requestFullscreen();document.getElementById("fullscreen").style.display="none";};
