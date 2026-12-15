// Chỉ đặt URL backend tại đây. API Key luôn nằm ở backend, tuyệt đối không đặt trong file này.
const API = (window.API_BASE || "https://YOUR-RENDER-SERVICE.onrender.com").replace(/\/+$/, "");
let currentAccount = "";
let currentFeature = "";
const $ = id => document.getElementById(id);
const pretty = value => typeof value === "string" ? value : JSON.stringify(value, null, 2);
const show = (id, value) => { const el = $(id); if (el) el.textContent = pretty(value); };
let toastTimer;
function toast(message) { const el = $("toast"); el.textContent = message; el.classList.add("show"); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove("show"), 2600); }
function setApiState(ok, message) { const el = $("apiState"); el.className = `api-pill ${ok ? "online" : "offline"}`; el.innerHTML = `<i></i> ${message}`; $("statApi").textContent = ok ? "Đã kết nối" : "Chưa kết nối"; }
function go(page) {
  document.querySelectorAll(".page").forEach(p => p.classList.toggle("active", p.id === `page-${page}`));
  document.querySelectorAll(".nav-item").forEach(b => b.classList.toggle("active", b.dataset.page === page));
  $("mobilePage").value = page;
  const labels = {home:"Tổng quan",accounts:"Quản lý Locket",orders:"Đơn hàng",wallet:"Ví & nạp tiền",features:"Tiện ích",plans:"Gói dịch vụ"};
  $("pageTitle").textContent = labels[page] || "Xuân An Studio";
  if (page === "wallet") loadWallet();
  if (page === "home") loadOverview();
  window.scrollTo({top:0,behavior:"smooth"});
}
document.querySelectorAll("[data-page]").forEach(b => b.addEventListener("click", () => go(b.dataset.page)));
document.querySelectorAll("[data-go]").forEach(b => b.addEventListener("click", () => go(b.dataset.go)));
$("mobilePage").addEventListener("change", e => go(e.target.value));

async function callApi(path, method="GET", body=null, query={}, headers={}) {
  if (API.includes("YOUR-RENDER-SERVICE")) throw new Error("Bạn chưa cấu hình URL backend Render trong public/app.js.");
  const url = new URL(`${API}/api/proxy`); url.searchParams.set("path", path.replace(/^\/+/, ""));
  Object.entries(query || {}).forEach(([k,v]) => { if (v !== "" && v != null) url.searchParams.set(k, String(v)); });
  const options = {method, headers:{...headers}};
  if (!["GET","HEAD"].includes(method)) { options.headers["Content-Type"] = "application/json"; options.body = JSON.stringify(body ?? {}); }
  const response = await fetch(url, options); const raw = await response.text(); let data;
  try { data = raw ? JSON.parse(raw) : {}; } catch { data = raw; }
  if (!response.ok) throw new Error(`${response.status}: ${typeof data === "string" ? data : JSON.stringify(data)}`);
  return data;
}
const accountPath = suffix => { if (!currentAccount) throw new Error("Hãy tra cứu username trước."); return `accounts/${encodeURIComponent(currentAccount)}${suffix || ""}`; };
function setBusy(button, busy, text) { if (!button) return; if (busy) { button.dataset.oldText = button.innerHTML; button.disabled = true; button.textContent = text || "Đang xử lý..."; } else { button.disabled = false; if (button.dataset.oldText) button.innerHTML = button.dataset.oldText; } }
async function healthCheck() {
  try { if (API.includes("YOUR-RENDER-SERVICE")) throw new Error("Chưa cấu hình backend"); const r = await fetch(`${API}/health`); if (!r.ok) throw new Error("Backend không phản hồi"); const data = await r.json(); setApiState(Boolean(data.ok && data.configured), data.configured ? "Backend hoạt động" : "Thiếu API Key"); }
  catch (e) { setApiState(false, API.includes("YOUR-RENDER-SERVICE") ? "Chưa cấu hình backend" : "Không kết nối được"); }
}
async function loadOverview() {
  try { const d = await callApi("me"); const balance = d.balance ?? d.wallet_balance ?? d.wallet?.balance ?? d.data?.balance; $("statBalance").textContent = balance == null ? "Đã tải" : Number(balance).toLocaleString("vi-VN") + "đ"; $("walletBalance").textContent = balance == null ? "Chưa có dữ liệu" : Number(balance).toLocaleString("vi-VN") + "đ"; }
  catch { $("statBalance").textContent = "—"; }
  try { const d = await callApi("orders"); const list = Array.isArray(d) ? d : (d.orders || d.data || []); $("statOrders").textContent = Array.isArray(list) ? list.length : "Đã tải"; }
  catch { $("statOrders").textContent = "—"; }
  try { const d = await callApi("plans"); const list = Array.isArray(d) ? d : (d.plans || d.data || []); $("statPlans").textContent = Array.isArray(list) ? list.length : "Đã tải"; }
  catch { $("statPlans").textContent = "—"; }
}
$("refresh").addEventListener("click", async () => { await healthCheck(); await loadOverview(); toast("Đã làm mới dữ liệu tổng quan"); });

$("lookup").addEventListener("click", async e => {
  const input = $("username").value.trim(); if (!input) return toast("Nhập username hoặc link Locket trước nhé.");
  const button = e.currentTarget; setBusy(button,true,"Đang tra cứu...");
  try {
    const data = await callApi("lookup","GET",null,{input});
    // API nhận username hoặc link; lưu username đã nhập để gọi các endpoint tài khoản.
    currentAccount = input.replace(/^https?:\/\/(www\.)?locket\.cam\//i, "").split(/[/?#]/)[0].replace(/^@/, "");
    $("accountLabel").textContent = "@" + currentAccount; $("accountStatus").innerHTML = `<span class="status-dot" style="background:#54bd8d"></span> Đã gửi tra cứu thành công <b>@${escapeHtml(currentAccount)}</b>`;
    show("lookupResult",data); toast("Tra cứu hoàn tất");
  } catch(err) { show("lookupResult",err.message); toast("Tra cứu chưa thành công"); }
  finally { setBusy(button,false); }
});
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}

async function loadWallet() {
  try { const d = await callApi("me"); const b = d.balance ?? d.wallet_balance ?? d.wallet?.balance ?? d.data?.balance; $("walletBalance").textContent = b == null ? "—" : Number(b).toLocaleString("vi-VN") + "đ"; $("walletMeta").textContent = d.status || "Thông tin ví được cập nhật từ API"; $("statBalance").textContent = b == null ? "Đã tải" : Number(b).toLocaleString("vi-VN") + "đ"; }
  catch(e) { $("walletMeta").textContent = e.message; }
}
$("createTopup").addEventListener("click", async e => {
  const amount = Number($("topupAmount").value); if (!Number.isFinite(amount) || amount < 1000) return toast("Số tiền nạp không hợp lệ.");
  setBusy(e.currentTarget,true,"Đang tạo mã...");
  try { const d = await callApi("wallet/topups","POST",{amount}); show("topupResult",d); const b64 = d.qr_png_base64 || d.data?.qr_png_base64; if (b64) { const img = document.createElement("img"); img.alt="Mã QR nạp tiền"; img.className="qr-preview"; img.src = b64.startsWith("data:") ? b64 : `data:image/png;base64,${b64}`; $("topupResult").after(img); } toast("Đã tạo yêu cầu nạp tiền"); }
  catch(err) { show("topupResult",err.message); }
  finally { setBusy(e.currentTarget,false); }
});
$("loadWalletHistory").addEventListener("click", async () => { try { const d = await callApi("wallet/history","GET",null,{limit:20}); show("walletHistory",d); } catch(e) { show("walletHistory",e.message); } });

$("createOrder").addEventListener("click", async e => {
  const username = $("orderUser").value.trim().replace(/^@/,""); if (!username) return toast("Nhập username khách hàng.");
  setBusy(e.currentTarget,true,"Đang tạo đơn...");
  try { const d = await callApi("orders","POST",{username,plan_id:$("orderPlan").value},{},{"Idempotency-Key":`web-${crypto.randomUUID?.() || Date.now()}`}); show("orderResult",d); toast("Đã gửi yêu cầu tạo đơn"); }
  catch(err) { show("orderResult",err.message); }
  finally { setBusy(e.currentTarget,false); }
});
$("loadOrders").addEventListener("click", async () => { try { const d = await callApi("orders"); show("ordersResult",d); } catch(e) { show("ordersResult",e.message); } });
$("loadPlans").addEventListener("click", async () => { try { const d = await callApi("plans"); show("plansResult",d); } catch(e) { show("plansResult",e.message); } });

const featureDefs = {
  bonus:{title:"5 ứng dụng tặng kèm",path:"/bonus-apps",method:"GET",fields:[]},
  pinned:{title:"Ghi chú ghim",path:"/pinned-note",method:"POST",fields:[{name:"text",label:"Nội dung ghi chú",value:"☕ Cà phê",wide:true},{name:"theme",label:"Chủ đề",value:"random"},{name:"snow",label:"Hiệu ứng tuyết (true/false)",value:"true"}]},
  notes:{title:"Ghi chú riêng",path:"/notes",method:"GET",fields:[]},
  frames:{title:"Khung Photobooth",path:"/frames",method:"GET",fields:[]},
  widgets:{title:"Widget 7 ngày",path:"/widgets",method:"GET",fields:[]},
  music:{title:"Đĩa nhạc & Music Note",path:"/music-note",method:"GET",fields:[]},
  preferences:{title:"Cá nhân hóa Locket",path:"/preferences",method:"GET",fields:[]},
  gold:{title:"Ngày tham gia Gold",path:"/gold-since",method:"GET",fields:[]},
  ai:{title:"AI Cloudflare Key",path:"/ai-key",method:"GET",fields:[]},
  diagnose:{title:"Tự kiểm tra lỗi",path:"/diagnose",method:"GET",fields:[]},
  fun:{title:"Góc vui & XP",path:"fun",method:"GET",global:true,fields:[]},
  wallet:{title:"Thông tin ví",path:"me",method:"GET",global:true,fields:[]},
  history:{title:"Lịch sử giao dịch ví",path:"wallet/history",method:"GET",global:true,fields:[{name:"limit",label:"Số giao dịch",value:"20"}]}
};
const featureIcons={bonus:"🎁",pinned:"✍",notes:"▤",frames:"▧",widgets:"▦",music:"♫",preferences:"✧",gold:"★",ai:"✳",diagnose:"♡",fun:"♧",wallet:"◈",history:"↗"};
const featureGrid=$("featureGrid");
Object.entries(featureDefs).forEach(([key,def])=>{const b=document.createElement("button");b.className="feature-card";b.innerHTML=`<span>${featureIcons[key]}</span><b>${escapeHtml(def.title)}</b><small>${def.method==="GET"?"Xem thông tin":"Gửi thao tác API"}</small>`;b.addEventListener("click",()=>openFeature(key));featureGrid.append(b);});
function openFeature(key) {
  if (!featureDefs[key].global && !currentAccount) { toast("Tra cứu username Locket trước nhé."); go("accounts"); return; }
  currentFeature=key; const def=featureDefs[key]; $("toolTitle").textContent=def.title; $("toolFields").innerHTML="";
  def.fields.forEach(f=>{const wrap=document.createElement("div");if(f.wide)wrap.className="wide";const label=document.createElement("label");label.textContent=f.label;const input=document.createElement("input");input.dataset.name=f.name;input.value=f.value??"";wrap.append(label,input);$("toolFields").append(wrap);});
  $("toolResult").textContent="Kết quả sẽ hiển thị ở đây.";$("runTool").textContent=def.method==="GET"?"Tải dữ liệu →":"Gửi yêu cầu →";$("toolPanel").classList.remove("hidden");$("toolPanel").scrollIntoView({behavior:"smooth",block:"start"});
}
$("closeTool").addEventListener("click",()=>$("toolPanel").classList.add("hidden"));
$("runTool").addEventListener("click",async e=>{
  const def=featureDefs[currentFeature];if(!def)return;const body={};$("toolFields").querySelectorAll("[data-name]").forEach(input=>{let v=input.value;if(v==="true")v=true;else if(v==="false")v=false;else if(input.dataset.name==="limit")v=Number(v);body[input.dataset.name]=v;});
  setBusy(e.currentTarget,true,"Đang xử lý...");
  try { const path=def.global?def.path:accountPath(def.path);const data=await callApi(path,def.method,body);show("toolResult",data);toast("API đã phản hồi"); }
  catch(err){show("toolResult",err.message);}
  finally{setBusy(e.currentTarget,false);}
});

document.querySelectorAll("[data-feature]").forEach(b=>b.addEventListener("click",async()=>{
  const action=b.dataset.feature;
  if(action==="trial") { if(!currentAccount)return toast("Tra cứu username trước nhé."); try{const d=await callApi("trials","POST",{username:currentAccount});show("lookupResult",d);toast("Đã gửi yêu cầu dùng thử");}catch(e){show("lookupResult",e.message);} return; }
  if(action==="dns"||action==="dns-rotate"||action==="account-detail") {
    if(!currentAccount)return toast("Tra cứu username trước nhé.");
    try { const suffix=action==="dns"?"/dns":action==="dns-rotate"?"/dns/rotate":"";const d=await callApi(accountPath(suffix),action==="dns-rotate"?"POST":"GET",action==="dns-rotate"?{}:null,action==="dns"?{include_mobileconfig:"1"}:{});show("lookupResult",d);toast("Đã tải thông tin"); }
    catch(e){show("lookupResult",e.message);} return;
  }
}));

const date = new Intl.DateTimeFormat("vi-VN",{weekday:"long",day:"numeric",month:"long"}).format(new Date());$("dateLabel").textContent=date.toLocaleUpperCase("vi-VN");
healthCheck();loadOverview();
