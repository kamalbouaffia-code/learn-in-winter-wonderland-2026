const stage=document.getElementById("lightStage");let current={mode:"off",color:"#d9c28a",brightness:100,effect:"none"};
function apply(s){current=s;stage.style.setProperty("--glow",s.color);stage.style.setProperty("--brightness",s.brightness/100);stage.classList.remove("solid","pulse","rainbow","flash","off","sparkle");stage.classList.add(s.mode||"off");if(s.effect&&s.effect!=="none")stage.classList.add(s.effect);}
const socket=io();socket.on("lighting",apply);socket.on("counts",c=>document.getElementById("screenCount").textContent=c.total);
document.getElementById("fullscreen").onclick=()=>{if(document.documentElement.requestFullscreen)document.documentElement.requestFullscreen();document.getElementById("fullscreen").style.display="none";};
fetch("/api/config").then(r=>r.json()).then(d=>document.title=d.eventName+" · Light Show");
