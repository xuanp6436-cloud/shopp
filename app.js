const API = (window.API_BASE || "https://YOUR-RENDER-SERVICE.onrender.com").replace(/\/+$/,"");
let currentAccount = "";
let currentTool = "";
const $ = (id)=>document.getElementById(id);
const result = (id,data)=>$(id).textContent=typeof data==="string"?data:JSON.stringify(data,null,2);

async function callApi(path, method="GET", body=null, extra={}) {
  const url = new URL(`${API}/api/proxy`);
  url.searchParams.set("path",path.replace(/^\/+/,""));
  for(const [k,v] of Object.entries(extra)) if(k!=="idempotencyKey" && v!=="" && v!=null) url.searchParams.set(k,v);
  const res = await fetch(url,{method,headers:{"Content-Type":"application/json",...(extra.idempotencyKey?{"Idempotency-Key":extra.idempotencyKey}:{})},body:method==="GET"?undefined:JSON.stringify(body||{})});
  const text = await res.text();
  let data; try{data=JSON.parse(text)}catch{data=text}
  if(!res.ok) throw new Error(`${res.status}: ${typeof data==="string"?data:JSON.stringify(data)}`);
  return data;
}
function showResult(data){result("result",data)}
function accountPath(suffix=""){if(!currentAccount)throw new Error("Hãy tra cứu username trước.");return `accounts/${encodeURIComponent(currentAccount)}${suffix}`}

document.querySelectorAll(".tab").forEach(btn=>btn.onclick=()=>{
  document.querySelectorAll(".tab").forEach(x=>x.classList.toggle("active",x===btn));
  document.querySelectorAll(".page").forEach(x=>x.classList.toggle("hidden",x.id!==btn.dataset.tab));
  $("toolPanel").classList.add("hidden");
});
$("refresh").onclick=async()=>{try{const h=await fetch(`${API}/health`);result("result",await h.json())}catch(e){showResult(e.message)}};
$("lookup").onclick=async()=>{
  const u=$("username").value.trim().replace(/^@/,"");if(!u)return alert("Nhập username trước.");
  currentAccount=u;$("accountLabel").textContent="@"+u;$("statusText").textContent="● Đang tra cứu";
  try{const d=await callApi("lookup","GET",null,{input:u});$("statusText").textContent="● Đã tra cứu";showResult(d)}
  catch(e){$("statusText").textContent="● Cần kiểm tra";showResult(e.message)}
};
$("trial").onclick=async()=>{try{showResult(await callApi("trials","POST",{username:currentAccount}))}catch(e){showResult(e.message)}};
$("createOrder").onclick=async()=>{
  const username=$("orderUser").value.trim().replace(/^@/,"");if(!username)return alert("Nhập username khách.");
  try{const d=await callApi("orders","POST",{username,plan_id:$("orderPlan").value},{"idempotencyKey":`web-${Date.now()}`});showResult(d);alert("Đã gửi yêu cầu tạo đơn. Kiểm tra kết quả bên dưới.")}
  catch(e){showResult(e.message)}
};
document.querySelectorAll("[data-action]").forEach(b=>b.onclick=async()=>{
  try{
    const p=accountPath("/dns");
    if(b.dataset.action==="dns"){showResult(await callApi(p,"GET",null,{include_mobileconfig:"1"}))}
    if(b.dataset.action==="dns-copy"){const d=await callApi(p);showResult(d);const link=d.dns_url;if(link){await navigator.clipboard.writeText(link);alert("Đã sao chép DNS.")}}
    if(b.dataset.action==="dns-rotate")showResult(await callApi(accountPath("/dns/rotate"),"POST",{}));
  }catch(e){showResult(e.message)}
});

const tools = {
 "bonus":{title:"5 App tặng kèm",path:"/bonus-apps",method:"GET",fields:[]},
 "pinned-note":{title:"Ghim Note",path:"/pinned-note",method:"POST",fields:[["text","Nội dung","text","☕ Cà phê"],["theme","Nền (preset/random)","text","random"],["snow","Bật tuyết (true/false)","text","true"]]},
 "notes":{title:"Ghi chú riêng",path:"/notes",method:"GET",fields:[]},
 "frames":{title:"Khung Photobooth",path:"/frames",method:"GET",fields:[]},
 "widgets":{title:"Widget 7 ngày",path:"/widgets",method:"GET",fields:[]},
 "music-note":{title:"Đĩa nhạc",path:"/music-note",method:"GET",fields:[]},
 "preferences":{title:"Cá nhân hóa",path:"/preferences",method:"GET",fields:[]},
 "gold-since":{title:"Ngày Gold",path:"/gold-since",method:"GET",fields:[]},
 "ai-key":{title:"AI Key",path:"/ai-key",method:"GET",fields:[]},
 "diagnose":{title:"Tự kiểm tra lỗi",path:"/diagnose",method:"GET",fields:[]},
 "fun":{title:"Góc vui & XP",path:"fun",method:"GET",fields:[]},
 "wallet":{title:"Ví đại lý",path:"me",method:"GET",fields:[]}
};
document.querySelectorAll("[data-open]").forEach(b=>b.onclick=()=>openTool(b.dataset.open));
function openTool(key){
  currentTool=key;const t=tools[key];$("toolTitle").textContent=t.title;$("toolFields").innerHTML="";
  t.fields.forEach(([name,label,type,val])=>addField(name,label,type,val));
  $("toolResult").textContent="";$("toolPanel").classList.remove("hidden");$("toolPanel").scrollIntoView({behavior:"smooth",block:"start"});
  $("runTool").textContent=t.method==="GET"?"Tải dữ liệu":"Gửi yêu cầu";
}
function addField(name,label,type="text",value=""){
  const wrap=document.createElement("div");wrap.className="field";
  const l=document.createElement("label");l.textContent=label;l.htmlFor="f-"+name;
  const i=document.createElement("input");i.id="f-"+name;i.dataset.name=name;i.type=type;i.value=value;
  wrap.append(l,i);$("toolFields").append(wrap);
}
$("closeTool").onclick=()=>$("toolPanel").classList.add("hidden");
$("runTool").onclick=async()=>{
  try{
    const t=tools[currentTool];let body={};
    document.querySelectorAll("#toolFields [data-name]").forEach(i=>{let v=i.value;if(v==="true")v=true;else if(v==="false")v=false;body[i.dataset.name]=v});
    const p=currentTool==="fun"?"fun":currentTool==="wallet"?"me":accountPath(t.path);
    const d=await callApi(p,t.method,body);
    result("toolResult",d);
  }catch(e){result("toolResult",e.message)}
};

$("actionList").innerHTML=Object.entries(tools).map(([k,v])=>`<button data-action-tool="${k}">${v.title}</button>`).join("");
document.querySelectorAll("[data-action-tool]").forEach(b=>b.onclick=()=>openTool(b.dataset.actionTool));
$("health").textContent=`✓ Giao diện đã sẵn sàng · Backend: ${API.includes("YOUR-RENDER")?"chưa cấu hình":"đã khai báo"}`;
