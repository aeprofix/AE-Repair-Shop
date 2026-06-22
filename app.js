(function(){
"use strict";

const $ = (id) => document.getElementById(id);
const root = $("root");
const printRoot = $("printRoot");
const nowIso = () => new Date().toISOString();
const today = () => new Date().toISOString().slice(0,10);
const money = (v) => "RM " + (Number(v || 0)).toLocaleString("en-MY", {minimumFractionDigits:2, maximumFractionDigits:2});
const num = (v) => Number(v || 0);
const safe = (v) => String(v ?? "").replace(/[&<>'"]/g, m => ({"&":"&amp;","<":"&lt;",">":"&gt;","'":"&#39;","\"":"&quot;"}[m]));
const uid = (p="ID") => p + "-" + new Date().toISOString().slice(2,10).replace(/-/g,"") + "-" + Math.random().toString(36).slice(2,7).toUpperCase();
const debounce = (fn, wait=180) => { let t; return (...a) => { clearTimeout(t); t=setTimeout(() => fn(...a), wait); }; };

const CONFIG = window.AE_FIREBASE_CONFIG || {};
const SHOP_ID = window.AE_SHOP_ID || "ae_pro_fix_main";
const FIREBASE_READY = CONFIG.apiKey && !String(CONFIG.apiKey).includes("PASTE_") && window.firebase;

const collections = ["jobs","customers","inventory","pricebook","partUsage","payments","warranty","expenses","invoices","quotes","suppliers","audit"];
const defaultSettings = {
  businessName:"AE PRO FIX",
  tagline:"Professional Phone Repair Management System",
  phone:"",
  whatsapp:"",
  address:"Tandop, Alor Setar",
  logoPath:"assets/ae_pro_fix_logo.svg",
  qrPath:"assets/payment_qr.svg",
  invoiceFooter:"Thank you for choosing AE PRO FIX.",
  currency:"RM",
  theme:"dark",
  warrantyDefaultDays:30,
  lowStockLimit:3,
  shopId:SHOP_ID
};

const state = {
  online:FIREBASE_READY,
  db:null,
  auth:null,
  user:null,
  data:{jobs:[],customers:[],inventory:[],pricebook:[],partUsage:[],payments:[],warranty:[],expenses:[],invoices:[],quotes:[],suppliers:[],audit:[]},
  settings:{...defaultSettings},
  page:"dashboard",
  globalSearch:"",
  selectedInvoiceJobId:null,
  listeners:[],
  ready:false,
  localKey:"AE_PRO_FIX_REPAIR_OS_ONLINE_V1"
};

const nav = [
  ["dashboard","Dashboard"],["jobs","Repair Jobs"],["customers","Customers"],["inventory","Inventory"],["pricebook","PriceBook"],
  ["partUsage","Part Usage"],["payments","Payments"],["warranty","Warranty"],["invoices","Invoice"],["reports","Reports"],
  ["expenses","Expenses"],["suppliers","Suppliers"],["settings","Settings"]
];

const schemas = {
  customers:[
    ["name","Customer Name","text"],["phone","Phone","text"],["email","Email","text"],["address","Address","textarea"],["notes","Notes","textarea"]
  ],
  inventory:[
    ["sku","SKU","text"],["itemName","Item Name","text"],["category","Category","text"],["stock","Stock","number"],["minStock","Min Stock","number"],["cost","Cost","number"],["price","Sell Price","number"],["supplier","Supplier","text"],["location","Location","text"]
  ],
  pricebook:[
    ["serviceName","Service Name","text"],["description","Description","textarea"],["cost","Cost","number"],["price","Price","number"],["warrantyDays","Warranty Days","number"]
  ],
  partUsage:[
    ["jobNo","Job No","text"],["sku","SKU","text"],["itemName","Item Name","text"],["qty","Qty","number"],["cost","Cost","number"],["notes","Notes","textarea"]
  ],
  payments:[
    ["jobNo","Job No","text"],["customerName","Customer","text"],["amount","Amount","number"],["method","Method","text"],["reference","Reference","text"],["date","Date","date"],["notes","Notes","textarea"]
  ],
  warranty:[
    ["jobNo","Job No","text"],["customerName","Customer","text"],["device","Device","text"],["item","Item","text"],["startDate","Start Date","date"],["endDate","End Date","date"],["status","Status","text"],["notes","Notes","textarea"]
  ],
  expenses:[
    ["date","Date","date"],["category","Category","text"],["item","Item","text"],["amount","Amount","number"],["notes","Notes","textarea"]
  ],
  suppliers:[
    ["name","Supplier Name","text"],["phone","Phone","text"],["email","Email","text"],["address","Address","textarea"],["notes","Notes","textarea"]
  ],
  quotes:[
    ["quoteNo","Quote No","text"],["customerName","Customer","text"],["phone","Phone","text"],["item","Item","text"],["description","Description","textarea"],["amount","Amount","number"],["status","Status","text"],["date","Date","date"]
  ]
};

const jobSchema = [
  ["receivedDate","Received Date","date"],["customerName","Customer Name","text"],["phone","Phone","text"],["brand","Brand","text"],
  ["model","Model","text"],["imei","IMEI / Serial","text"],["lockPassword","Lock Password","text"],["item","Item","text"],
  ["description","Description","textarea"],["issue","Issue / Fault","textarea"],["technician","Technician","text"],["priority","Priority","text"],
  ["status","Status","text"],["cost","Modal / Cost","number"],["price","Repair Price","number"],["discount","Discount","number"],
  ["deposit","Deposit","number"],["warrantyDays","Warranty Days","number"],["dueDate","Due Date","date"],["notes","Internal Notes","textarea"]
];

function boot(){
  if(localStorage.getItem("ae_theme")) document.documentElement.setAttribute("data-theme", localStorage.getItem("ae_theme"));
  if("serviceWorker" in navigator) navigator.serviceWorker.register("service-worker.js").catch(()=>{});
  if(FIREBASE_READY){
    try{
      firebase.initializeApp(CONFIG);
      state.auth = firebase.auth();
      state.db = firebase.firestore();
      state.db.enablePersistence && state.db.enablePersistence({synchronizeTabs:true}).catch(()=>{});
    }catch(e){ state.online=false; console.warn(e); }
  }
  renderLogin();
}

function renderLogin(msg=""){
  root.innerHTML = `<div class="login-wrap">
    <div class="login-card">
      <div class="login-hero">
        <div class="brand"><img src="${safe(defaultSettings.logoPath)}"><div><h1>AE PRO FIX</h1><span>REPAIR OS ONLINE</span></div></div>
        <div class="hero-title">Premium repair shop system.</div>
        <div class="hero-sub">Cloud database, invoice, stock control, warranty, payment, customer management and reports in one clean system.</div>
      </div>
      <div class="login-panel">
        <h2>Login</h2>
        <p>${state.online ? "Online cloud mode" : "Local preview mode"}</p>
        <form id="loginForm">
          <div class="field"><label>Username</label><input id="username" autocomplete="username" value="admin"></div>
          <div class="field"><label>Password</label><input id="password" type="password" autocomplete="current-password" value="1234"></div>
          <div class="login-actions">
            <button class="btn btn-primary" type="submit">Login</button>
            <button class="btn btn-ghost" type="button" id="themeLogin">Switch Theme</button>
            ${state.online ? `<button class="btn btn-ghost" type="button" id="setupAdmin">Create First Admin</button>` : ``}
          </div>
          <div id="loginMsg" class="${msg ? "msg" : "hidden"}">${safe(msg)}</div>
        </form>
      </div>
    </div>
  </div>`;
  $("loginForm").onsubmit = async (e) => { e.preventDefault(); await login($("username").value.trim(), $("password").value); };
  $("themeLogin").onclick = toggleTheme;
  if($("setupAdmin")) $("setupAdmin").onclick = async () => setupFirstAdmin($("username").value.trim(), $("password").value);
}

function emailFromUsername(username){ return username.includes("@") ? username : `${username}@aeprofix.local`; }
async function login(username,password){
  setLoginMsg("Signing in...");
  try{
    if(state.online && state.auth){
      await state.auth.signInWithEmailAndPassword(emailFromUsername(username), password);
      state.user = {username, email:emailFromUsername(username)};
    }else{
      const ok = (username === "admin" && password === "1234") || JSON.parse(localStorage.getItem("ae_local_users") || "[]").some(u => u.username===username && u.password===password);
      if(!ok) throw new Error("Invalid username or password");
      state.user = {username,email:"local"};
    }
    await loadAppData();
    await audit("LOGIN", `User ${username} logged in`);
    renderApp();
  }catch(e){ setLoginMsg(e.message || String(e), true); }
}
function setLoginMsg(msg,err=false){ const el=$("loginMsg"); if(el){ el.className="msg"+(err?" error":""); el.textContent=msg; } }
async function setupFirstAdmin(username,password){
  try{
    if(!state.online) return setLoginMsg("Online Firebase config is not ready", true);
    setLoginMsg("Creating admin...");
    await state.auth.createUserWithEmailAndPassword(emailFromUsername(username||"admin"), password||"1234");
    await state.db.collection("shops").doc(SHOP_ID).collection("settings").doc("main").set({...defaultSettings, createdAt:nowIso()}, {merge:true});
    setLoginMsg("Admin created. Login now.");
    await state.auth.signOut();
  }catch(e){ setLoginMsg(e.message || String(e), true); }
}

async function loadAppData(){
  state.ready=false;
  state.data = {jobs:[],customers:[],inventory:[],pricebook:[],partUsage:[],payments:[],warranty:[],expenses:[],invoices:[],quotes:[],suppliers:[],audit:[]};
  if(state.online && state.db){
    await loadFirestoreData();
    startRealtimeListeners();
  }else{
    const saved = JSON.parse(localStorage.getItem(state.localKey) || "null");
    if(saved){ state.data = {...state.data, ...(saved.data||{})}; state.settings = {...defaultSettings, ...(saved.settings||{})}; }
    else seedStarterData();
  }
  state.ready=true;
  localStorage.setItem("ae_theme", state.settings.theme || document.documentElement.getAttribute("data-theme") || "dark");
  document.documentElement.setAttribute("data-theme", localStorage.getItem("ae_theme"));
}
async function loadFirestoreData(){
  const shop = state.db.collection("shops").doc(SHOP_ID);
  const settingsDoc = await shop.collection("settings").doc("main").get();
  if(settingsDoc.exists) state.settings = {...defaultSettings, ...settingsDoc.data()};
  else await shop.collection("settings").doc("main").set(defaultSettings, {merge:true});
  for(const c of collections){
    const snap = await shop.collection(c).orderBy("updatedAt","desc").limit(1000).get().catch(async()=> await shop.collection(c).limit(1000).get());
    state.data[c] = snap.docs.map(d => ({id:d.id, ...d.data()}));
  }
}
function startRealtimeListeners(){
  state.listeners.forEach(fn => { try{fn()}catch(e){} }); state.listeners=[];
  const shop = state.db.collection("shops").doc(SHOP_ID);
  collections.forEach(c => {
    const unsub = shop.collection(c).limit(1000).onSnapshot(snap => {
      state.data[c] = snap.docs.map(d => ({id:d.id, ...d.data()}));
      if(state.ready) renderCurrent();
    }, () => {});
    state.listeners.push(unsub);
  });
  state.listeners.push(shop.collection("settings").doc("main").onSnapshot(doc => {
    if(doc.exists){ state.settings={...defaultSettings,...doc.data()}; if(state.ready) renderCurrent(); }
  }));
}
function seedStarterData(){
  state.settings={...defaultSettings};
  state.data.pricebook = [
    {id:uid("PB"),serviceName:"LCD Replacement",description:"Screen replacement reference",cost:0,price:0,warrantyDays:30,createdAt:nowIso(),updatedAt:nowIso()},
    {id:uid("PB"),serviceName:"Battery Replacement",description:"Battery service reference",cost:0,price:0,warrantyDays:30,createdAt:nowIso(),updatedAt:nowIso()}
  ];
  saveLocal();
}
function saveLocal(){ localStorage.setItem(state.localKey, JSON.stringify({data:state.data,settings:state.settings,updatedAt:nowIso()})); }
async function persist(collection, record){
  record.updatedAt = nowIso(); if(!record.createdAt) record.createdAt = nowIso();
  if(state.online && state.db){
    const shop = state.db.collection("shops").doc(SHOP_ID);
    const id = record.id || uid(collection.slice(0,3).toUpperCase()); record.id=id;
    await shop.collection(collection).doc(id).set(record, {merge:true});
    return record;
  }else{
    if(!record.id) record.id=uid(collection.slice(0,3).toUpperCase());
    const arr=state.data[collection]; const i=arr.findIndex(x=>x.id===record.id); if(i>=0) arr[i]=record; else arr.unshift(record);
    saveLocal(); return record;
  }
}
async function removeRecord(collection, id){
  if(!confirm("Delete this record?")) return;
  const old = state.data[collection].find(x=>x.id===id);
  if(collection === "partUsage" && old) await restoreInventoryFromPartUsage(old);
  if(collection === "payments" && old) await reversePayment(old);
  if(state.online && state.db) await state.db.collection("shops").doc(SHOP_ID).collection(collection).doc(id).delete();
  else { state.data[collection]=state.data[collection].filter(x=>x.id!==id); saveLocal(); }
  await audit("DELETE", `${collection} ${id}`); renderCurrent();
}
async function saveSettings(){
  if(state.online && state.db) await state.db.collection("shops").doc(SHOP_ID).collection("settings").doc("main").set(state.settings,{merge:true});
  else saveLocal();
}
async function audit(action, detail){ await persist("audit", {action, detail, user:state.user?.username || "system", date:nowIso()}).catch(()=>{}); }

function renderApp(){
  root.innerHTML = `<div class="app">
    <aside class="sidebar" id="sidebar">
      <div class="side-logo"><img src="${safe(state.settings.logoPath)}"><div><h2>${safe(state.settings.businessName)}</h2><p>REPAIR OS ONLINE</p></div></div>
      <div class="nav">${nav.map(([id,label])=>`<button data-nav="${id}" class="${state.page===id?"active":""}"><span class="dot"></span>${label}</button>`).join("")}</div>
      <div class="side-bottom"><div class="sync-badge">${state.online?"ONLINE CLOUD SYNC":"LOCAL PREVIEW MODE"}</div><button class="btn btn-ghost" id="logoutBtn">Logout</button></div>
    </aside>
    <main class="main">
      <div class="topbar">
        <button class="btn btn-ghost mobile-menu" id="mobileMenu">Menu</button>
        <div class="page-title"><h1 id="pageTitle">Dashboard</h1><p id="pageSub">Premium repair management</p></div>
        <div class="searchbox"><input id="globalSearch" value="${safe(state.globalSearch)}" /></div>
        <div class="userbar"><button class="btn btn-ghost" id="themeBtn">${themeLabel()}</button><div class="avatar">${safe((state.user?.username||"A").slice(0,1).toUpperCase())}</div></div>
      </div>
      <div class="content" id="content"></div>
    </main>
  </div>
  <div id="modalRoot"></div>`;
  document.querySelectorAll("[data-nav]").forEach(b=>b.onclick=()=>{state.page=b.dataset.nav;state.globalSearch="";renderApp();});
  $("logoutBtn").onclick = logout;
  $("themeBtn").onclick = async()=>{toggleTheme(); state.settings.theme=document.documentElement.getAttribute("data-theme"); await saveSettings();};
  $("mobileMenu").onclick = ()=>$("sidebar").classList.toggle("open");
  $("globalSearch").oninput = debounce(e=>{state.globalSearch=e.target.value; renderCurrent();},120);
  renderCurrent();
}
function logout(){ state.listeners.forEach(fn=>{try{fn()}catch(e){}}); state.listeners=[]; if(state.auth) state.auth.signOut().catch(()=>{}); state.user=null; renderLogin(); }
function toggleTheme(){ const next=document.documentElement.getAttribute("data-theme")==="dark"?"light":"dark"; document.documentElement.setAttribute("data-theme",next); localStorage.setItem("ae_theme",next); }
function themeLabel(){ return document.documentElement.getAttribute("data-theme")==="dark"?"Light":"Dark"; }
function renderCurrent(){ if(!$("content")) return; const page = state.page; const title = nav.find(n=>n[0]===page)?.[1] || "Dashboard"; $("pageTitle").textContent=title; $("pageSub").textContent=state.online?"Realtime online database":"Local preview database"; const f = {dashboard, jobsPage, customersPage, inventoryPage, pricebookPage, partUsagePage, paymentsPage, warrantyPage, invoicesPage, reportsPage, expensesPage, suppliersPage, settingsPage}[page] || dashboard; f(); }

function dashboard(){
  const jobs=state.data.jobs, payments=state.data.payments, inv=state.data.inventory, exp=state.data.expenses;
  const revenue = payments.reduce((a,b)=>a+num(b.amount),0);
  const cost = jobs.reduce((a,b)=>a+num(b.cost),0) + exp.reduce((a,b)=>a+num(b.amount),0);
  const profit = revenue - cost;
  const open = jobs.filter(j=>!["Completed","Cancelled"].includes(j.status)).length;
  const unpaid = jobs.reduce((a,j)=>a+num(j.balance),0);
  const low = inv.filter(i=>num(i.stock)<=num(i.minStock||state.settings.lowStockLimit)).length;
  $("content").innerHTML = `<div class="grid grid-4">
    ${kpi("Total Sales", money(revenue), "Paid amount received")}${kpi("Net Profit", money(profit), "Sales minus cost/expenses")}${kpi("Open Jobs", open, "Jobs not completed")}${kpi("Low Stock", low, "Items need restock")}
  </div>
  <div class="quick" style="margin-top:18px">
    <button onclick="AE.go('jobs');setTimeout(()=>AE.openJobForm(),50)">New Repair Job<span>Create customer repair ticket</span></button>
    <button onclick="AE.go('invoices')">Invoice<span>Generate premium invoice</span></button>
    <button onclick="AE.go('inventory')">Inventory<span>Manage spare parts</span></button>
    <button onclick="AE.exportExcel()">Export Excel<span>Download full workbook</span></button>
  </div>
  <div class="grid grid-2" style="margin-top:18px">
    <div class="card"><div class="card-head"><div><h3>Recent Repair Jobs</h3><div class="card-sub">Latest active work orders</div></div><button class="btn btn-primary btn-small" onclick="AE.go('jobs')">View All</button></div>${table(recent(jobs,8), ["jobNo","customerName","phone","model","item","status","balance"], "jobs")}</div>
    <div class="card"><div class="card-head"><div><h3>System Health</h3><div class="card-sub">Business operation overview</div></div></div>${health(open,unpaid,low,profit)}</div>
  </div>`;
}
function kpi(label,value,mini){ return `<div class="card kpi"><div class="label">${safe(label)}</div><div class="value">${safe(value)}</div><div class="mini">${safe(mini)}</div></div>`; }
function health(open,unpaid,low,profit){
  const score = Math.max(10, Math.min(100, 100 - open*4 - low*8 - (unpaid>0?8:0) + (profit>0?8:0)));
  return `<div class="mini-list"><div><div class="split"><b>Operation Score</b><span class="badge Active">${score}%</span></div><div class="progress" style="margin-top:10px"><span style="width:${score}%"></span></div></div>
    <div class="mini-item"><span>Open jobs</span><b>${open}</b></div><div class="mini-item"><span>Unpaid balance</span><b>${money(unpaid)}</b></div><div class="mini-item"><span>Low stock alert</span><b>${low}</b></div></div>`;
}
function recent(arr,n){ return [...arr].sort((a,b)=>String(b.updatedAt||"").localeCompare(String(a.updatedAt||""))).slice(0,n); }

function jobsPage(){
  const rows = filterRows(state.data.jobs, state.globalSearch);
  $("content").innerHTML = `<div class="card"><div class="card-head"><div><h3>Repair Jobs</h3><div class="card-sub">Manual item and description entry</div></div><div class="panel-actions"><button class="btn btn-primary" onclick="AE.openJobForm()">Add Repair Job</button><button class="btn btn-ghost" onclick="AE.exportExcel()">Export Excel</button></div></div>${table(rows,["jobNo","customerName","phone","brand","model","item","description","status","price","paid","balance"],"jobs", true)}</div>`;
}
window.AE = {go:(p)=>{state.page=p;renderApp();},openJobForm,openGenericForm,deleteRecord:removeRecord,markPaid,completeJob,invoiceFor,printInvoice,downloadInvoicePdf,whatsappJob,exportExcel,backupJson,importExcelPrompt,openSettingsFilePick};

function openJobForm(id=null){
  const item = id ? state.data.jobs.find(x=>x.id===id) : {receivedDate:today(),status:"Open",priority:"Normal",warrantyDays:state.settings.warrantyDefaultDays,discount:0,deposit:0,cost:0,price:0};
  openForm("Repair Job", jobSchema, item, async (record)=>{
    record.jobNo = record.jobNo || nextJobNo();
    record.total = Math.max(0, num(record.price)-num(record.discount));
    record.paid = num(record.paid || record.deposit);
    record.balance = Math.max(0, record.total-record.paid);
    record.paymentStatus = record.balance<=0 ? "Paid" : "Unpaid";
    await persist("jobs", record);
    await upsertCustomerFromJob(record);
    await audit(id?"UPDATE_JOB":"ADD_JOB", record.jobNo);
    renderCurrent();
  });
}
function nextJobNo(){ const d=today().replace(/-/g,""); const count=state.data.jobs.filter(j=>String(j.jobNo||"").includes(d)).length+1; return `JOB-${d}-${String(count).padStart(3,"0")}`; }
async function upsertCustomerFromJob(job){
  if(!job.customerName && !job.phone) return;
  const found = state.data.customers.find(c=>c.phone && c.phone===job.phone) || state.data.customers.find(c=>c.name===job.customerName);
  const record = found ? {...found} : {id:uid("CUS"), createdAt:nowIso()};
  record.name=job.customerName; record.phone=job.phone; record.lastVisit=today(); record.deviceCount=state.data.jobs.filter(j=>j.phone===job.phone).length; record.totalSpend=state.data.jobs.filter(j=>j.phone===job.phone).reduce((a,b)=>a+num(b.paid),0);
  await persist("customers", record);
}
async function markPaid(id){ const j=state.data.jobs.find(x=>x.id===id); if(!j) return; const amount=Math.max(0,num(j.balance)); if(amount<=0) return alert("Already paid"); await addPaymentForJob(j, amount, "Cash", "Mark Paid"); j.paid=num(j.paid)+amount; j.balance=0; j.paymentStatus="Paid"; j.status = j.status === "Open" ? "In Progress" : j.status; await persist("jobs", j); await audit("MARK_PAID", j.jobNo); renderCurrent(); }
async function addPaymentForJob(j, amount, method, notes){ await persist("payments", {jobNo:j.jobNo,customerName:j.customerName,amount,method,date:today(),reference:"",notes,createdAt:nowIso()}); }
async function reversePayment(p){ const j=state.data.jobs.find(x=>x.jobNo===p.jobNo); if(j){ j.paid=Math.max(0,num(j.paid)-num(p.amount)); j.balance=Math.max(0,num(j.total)-num(j.paid)); j.paymentStatus=j.balance<=0?"Paid":"Unpaid"; await persist("jobs", j); } }
async function completeJob(id){ const j=state.data.jobs.find(x=>x.id===id); if(!j) return; j.status="Completed"; j.completedDate=today(); await persist("jobs", j); await createWarrantyFromJob(j); await audit("COMPLETE_JOB", j.jobNo); renderCurrent(); }
async function createWarrantyFromJob(j){ const days=num(j.warrantyDays||state.settings.warrantyDefaultDays); if(days<=0) return; const end=new Date(); end.setDate(end.getDate()+days); await persist("warranty", {jobNo:j.jobNo,customerName:j.customerName,device:[j.brand,j.model].filter(Boolean).join(" "),item:j.item,startDate:today(),endDate:end.toISOString().slice(0,10),status:"Active",notes:"",createdAt:nowIso()}); }

function customersPage(){ genericPage("customers","Customers",schemas.customers,["name","phone","email","lastVisit","deviceCount","totalSpend"],"Add Customer"); }
function inventoryPage(){ genericPage("inventory","Inventory",schemas.inventory,["sku","itemName","category","stock","minStock","cost","price","supplier","location"],"Add Stock Item"); }
function pricebookPage(){ genericPage("pricebook","PriceBook",schemas.pricebook,["serviceName","description","cost","price","warrantyDays"],"Add Reference Price"); }
function partUsagePage(){ genericPage("partUsage","Part Usage",schemas.partUsage,["jobNo","sku","itemName","qty","cost","notes"],"Add Part Usage", addPartUsage); }
function paymentsPage(){ genericPage("payments","Payments",schemas.payments,["jobNo","customerName","amount","method","date","reference"],"Add Payment", addPaymentManual); }
function warrantyPage(){ genericPage("warranty","Warranty",schemas.warranty,["jobNo","customerName","device","item","startDate","endDate","status"],"Add Warranty"); }
function expensesPage(){ genericPage("expenses","Expenses",schemas.expenses,["date","category","item","amount","notes"],"Add Expense"); }
function suppliersPage(){ genericPage("suppliers","Suppliers",schemas.suppliers,["name","phone","email","address","notes"],"Add Supplier"); }
function genericPage(collection,title,schema,cols,addLabel,onSave){
  const rows=filterRows(state.data[collection], state.globalSearch);
  $("content").innerHTML = `<div class="card"><div class="card-head"><div><h3>${safe(title)}</h3><div class="card-sub">${rows.length} records</div></div><div class="panel-actions"><button class="btn btn-primary" onclick="AE.openGenericForm('${collection}')">${safe(addLabel)}</button><button class="btn btn-ghost" onclick="AE.exportExcel()">Export Excel</button></div></div>${table(rows,cols,collection,true)}</div>`;
  window[`save_${collection}`]=onSave;
}
function openGenericForm(collection,id=null){
  const item = id ? state.data[collection].find(x=>x.id===id) : defaultForCollection(collection);
  const schema = schemas[collection];
  openForm(collection.replace(/([A-Z])/g," $1"), schema, item, async (record)=>{
    if(collection==="partUsage") await addPartUsage(record);
    else if(collection==="payments") await addPaymentManual(record);
    else { await persist(collection, record); await audit(record.id?"SAVE":"ADD", collection); }
    renderCurrent();
  });
}
function defaultForCollection(collection){ const d={}; (schemas[collection]||[]).forEach(([k,,t])=>{ if(t==="date") d[k]=today(); else if(t==="number") d[k]=0; else d[k]=""; }); return d; }
async function addPartUsage(record){
  record.qty = num(record.qty||1); await deductInventory(record); await persist("partUsage", record); await audit("PART_USAGE", `${record.itemName} x${record.qty}`);
}
async function deductInventory(p){ const inv = state.data.inventory.find(i=>i.sku && p.sku && i.sku===p.sku) || state.data.inventory.find(i=>i.itemName===p.itemName); if(inv){ inv.stock = Math.max(0, num(inv.stock)-num(p.qty)); await persist("inventory", inv); } }
async function restoreInventoryFromPartUsage(p){ const inv = state.data.inventory.find(i=>i.sku && p.sku && i.sku===p.sku) || state.data.inventory.find(i=>i.itemName===p.itemName); if(inv){ inv.stock = num(inv.stock)+num(p.qty); await persist("inventory", inv); } }
async function addPaymentManual(p){
  if(!p.date) p.date=today(); await persist("payments", p);
  const j=state.data.jobs.find(x=>x.jobNo===p.jobNo); if(j){ j.paid=num(j.paid)+num(p.amount); j.balance=Math.max(0,num(j.total)-num(j.paid)); j.paymentStatus=j.balance<=0?"Paid":"Unpaid"; await persist("jobs", j); }
  await audit("PAYMENT", `${p.jobNo} ${money(p.amount)}`);
}

function invoicesPage(){
  const rows=filterRows(state.data.jobs, state.globalSearch);
  const selected = state.selectedInvoiceJobId ? state.data.jobs.find(j=>j.id===state.selectedInvoiceJobId) : rows[0];
  state.selectedInvoiceJobId = selected?.id || null;
  $("content").innerHTML = `<div class="grid grid-2"><div class="card"><div class="card-head"><div><h3>Select Job</h3><div class="card-sub">Choose repair job for invoice</div></div></div>${table(rows,["jobNo","customerName","phone","item","total","paid","balance","status"],"invoiceSelect", false)}</div><div class="card"><div class="card-head"><div><h3>Premium Invoice</h3><div class="card-sub">Logo and payment QR included</div></div><div class="panel-actions"><button class="btn btn-primary" onclick="AE.printInvoice()">Print</button><button class="btn btn-success" onclick="AE.downloadInvoicePdf()">PDF</button></div></div><div id="invoiceBox">${selected?invoiceHtml(selected):`<div class="empty">No job selected</div>`}</div></div></div>`;
}
function invoiceFor(id){ state.selectedInvoiceJobId=id; state.page="invoices"; renderApp(); }
function invoiceHtml(j){ const invoiceNo = j.invoiceNo || `INV-${String(j.jobNo||j.id).replace("JOB-","")}`; const device=[j.brand,j.model].filter(Boolean).join(" "); return `<div class="invoice" id="invoiceDocument"><div class="invoice-top"><div><img class="invoice-logo" src="${safe(state.settings.logoPath)}"><h2>${safe(state.settings.businessName)}</h2><div>${safe(state.settings.address)}</div><div>${safe(state.settings.phone)}</div></div><div style="text-align:right"><div class="invoice-title">INVOICE</div><b>${safe(invoiceNo)}</b><div>${safe(today())}</div></div></div><div style="display:grid;grid-template-columns:1fr 1fr;gap:24px;margin:24px 0"><div><b>Bill To</b><div>${safe(j.customerName)}</div><div>${safe(j.phone)}</div><div>${safe(device)}</div></div><div style="text-align:right"><b>Status</b><div><span class="badge ${safe(j.paymentStatus||"Unpaid")}">${safe(j.paymentStatus||"Unpaid")}</span></div><div>Job: ${safe(j.jobNo)}</div></div></div><table><thead><tr><th>Item</th><th>Description</th><th>Issue</th><th style="text-align:right">Amount</th></tr></thead><tbody><tr><td>${safe(j.item)}</td><td>${safe(j.description)}</td><td>${safe(j.issue)}</td><td style="text-align:right">${money(j.price)}</td></tr><tr><td colspan="3" style="text-align:right">Discount</td><td style="text-align:right">-${money(j.discount)}</td></tr><tr><td colspan="3" style="text-align:right">Paid</td><td style="text-align:right">${money(j.paid)}</td></tr></tbody></table><div class="invoice-total"><div><div class="mini-item"><span>Total</span><b>${money(j.total)}</b></div><div class="mini-item"><span>Balance</span><b>${money(j.balance)}</b></div></div></div><div style="display:flex;justify-content:space-between;align-items:end;margin-top:28px"><div><b>Warranty</b><div>${safe(j.warrantyDays||0)} days</div><div>${safe(state.settings.invoiceFooter)}</div></div><div><img class="qr" src="${safe(state.settings.qrPath)}"><div style="font-size:11px;text-align:center">Payment QR</div></div></div></div>`; }
function printInvoice(){ const j=state.data.jobs.find(x=>x.id===state.selectedInvoiceJobId)||state.data.jobs[0]; if(!j) return; printRoot.innerHTML=invoiceHtml(j); setTimeout(()=>window.print(),100); }
function downloadInvoicePdf(){ const el=$("invoiceDocument"); if(!el || !window.html2pdf) return printInvoice(); const j=state.data.jobs.find(x=>x.id===state.selectedInvoiceJobId)||state.data.jobs[0]; html2pdf().set({margin:8,filename:`${j.jobNo||"invoice"}.pdf`,image:{type:"jpeg",quality:.98},html2canvas:{scale:2},jsPDF:{unit:"mm",format:"a4",orientation:"portrait"}}).from(el).save(); }
function whatsappJob(id){ const j=state.data.jobs.find(x=>x.id===id); if(!j) return; const phone = String(j.phone||"").replace(/\D/g,"").replace(/^0/,"60"); const msg=`AE PRO FIX%0AJob: ${encodeURIComponent(j.jobNo)}%0ADevice: ${encodeURIComponent([j.brand,j.model].filter(Boolean).join(" "))}%0AItem: ${encodeURIComponent(j.item||"")}%0AStatus: ${encodeURIComponent(j.status||"")}%0ABalance: ${encodeURIComponent(money(j.balance))}`; window.open(`https://wa.me/${phone}?text=${msg}`,"_blank"); }

function reportsPage(){
  const month = today().slice(0,7); const jobs=state.data.jobs.filter(j=>String(j.receivedDate||j.createdAt||"").startsWith(month)); const payments=state.data.payments.filter(p=>String(p.date||p.createdAt||"").startsWith(month)); const expenses=state.data.expenses.filter(e=>String(e.date||e.createdAt||"").startsWith(month));
  const sales=payments.reduce((a,b)=>a+num(b.amount),0); const cost=jobs.reduce((a,b)=>a+num(b.cost),0); const exp=expenses.reduce((a,b)=>a+num(b.amount),0); const profit=sales-cost-exp;
  $("content").innerHTML = `<div class="grid grid-4">${kpi("Month Sales",money(sales),month)}${kpi("Month Cost",money(cost),"Repair cost")}${kpi("Expenses",money(exp),"Operating expenses")}${kpi("Profit",money(profit),"Net month profit")}</div><div class="grid grid-2" style="margin-top:18px"><div class="card"><div class="card-head"><h3>Status Summary</h3></div>${statusSummary()}</div><div class="card"><div class="card-head"><h3>Monthly Records</h3></div>${table(jobs,["jobNo","customerName","item","status","total","paid","balance"],"jobs")}</div></div>`;
}
function statusSummary(){ const counts={}; state.data.jobs.forEach(j=>counts[j.status||"Open"]=(counts[j.status||"Open"]||0)+1); const max=Math.max(1,...Object.values(counts)); return `<div class="mini-list">${Object.entries(counts).map(([k,v])=>`<div><div class="split"><b>${safe(k)}</b><span>${v}</span></div><div class="progress"><span style="width:${v/max*100}%"></span></div></div>`).join("")}</div>`; }

function settingsPage(){
  const s=state.settings;
  $("content").innerHTML = `<div class="grid grid-2"><div class="card"><div class="card-head"><h3>Business Settings</h3></div><div class="form-row">${settingField("businessName","Business Name",s.businessName)}${settingField("phone","Phone",s.phone)}${settingField("whatsapp","WhatsApp",s.whatsapp)}${settingField("address","Address",s.address)}${settingField("logoPath","Logo Path",s.logoPath)}${settingField("qrPath","Payment QR Path",s.qrPath)}${settingField("invoiceFooter","Invoice Footer",s.invoiceFooter)}${settingField("warrantyDefaultDays","Warranty Days",s.warrantyDefaultDays,"number")}</div><div class="panel-actions"><button class="btn btn-primary" onclick="AE.saveSettingsUI()">Save Settings</button><button class="btn btn-ghost" onclick="AE.exportExcel()">Export Excel</button><button class="btn btn-ghost" onclick="AE.backupJson()">Backup JSON</button></div></div><div class="card"><div class="card-head"><h3>System Tools</h3></div><div class="mini-list"><button class="btn btn-primary" onclick="AE.importExcelPrompt()">Import Excel</button><button class="btn btn-success" onclick="AE.exportExcel()">Download Excel Workbook</button><button class="btn btn-warning" onclick="AE.backupJson()">Download Backup</button><button class="btn btn-ghost" onclick="location.reload()">Reload System</button><button class="btn btn-danger" onclick="AE.logoutNow()">Logout</button></div></div></div><input type="file" id="excelImport" class="hidden" accept=".xlsx,.xls,.json">`;
  window.AE.saveSettingsUI = async()=>{ document.querySelectorAll("[data-setting]").forEach(i=>state.settings[i.dataset.setting]=i.type==="number"?num(i.value):i.value); state.settings.theme=document.documentElement.getAttribute("data-theme"); await saveSettings(); await audit("SETTINGS","Updated settings"); renderCurrent(); };
  window.AE.logoutNow = logout;
}
function settingField(k,label,v,type="text"){ return `<div class="field"><label>${safe(label)}</label><input data-setting="${safe(k)}" type="${type}" value="${safe(v)}"></div>`; }
function openSettingsFilePick(){ const input=$("excelImport"); if(input) input.click(); }
function importExcelPrompt(){ const input=$("excelImport"); if(!input) return; input.onchange = async(e)=>{ const file=e.target.files[0]; if(!file) return; const buf=await file.arrayBuffer(); if(file.name.endsWith(".json")){ const data=JSON.parse(new TextDecoder().decode(buf)); state.data={...state.data,...data.data}; state.settings={...state.settings,...data.settings}; for(const c of collections) for(const r of state.data[c]||[]) await persist(c,r); await saveSettings(); }
    else { const wb=XLSX.read(buf,{type:"array"}); for(const c of collections){ const ws=wb.Sheets[c]||wb.Sheets[c.toUpperCase()]; if(ws){ const arr=XLSX.utils.sheet_to_json(ws,{defval:""}); for(const r of arr) await persist(c,r); } } }
    await audit("IMPORT","Imported file"); alert("Import completed"); renderCurrent(); };
  input.click();
}

function openForm(title,schema,item,onSave){
  const id="modalRoot"; const fields=schema.map(([k,l,t])=>`<div class="field"><label>${safe(l)}</label>${t==="textarea"?`<textarea data-key="${k}">${safe(item?.[k]??"")}</textarea>`:`<input data-key="${k}" type="${t}" value="${safe(item?.[k]??"")}">`}</div>`).join("");
  $(id).innerHTML = `<div class="modal"><div class="modal-card"><div class="modal-head"><h3>${safe(title)}</h3><button class="btn btn-ghost btn-small" onclick="document.getElementById('modalRoot').innerHTML=''">Close</button></div><div class="modal-body"><div class="form-row">${fields}</div></div><div class="modal-actions"><button class="btn btn-ghost" onclick="document.getElementById('modalRoot').innerHTML=''">Cancel</button><button class="btn btn-primary" id="saveFormBtn">Save</button></div></div></div>`;
  $("saveFormBtn").onclick = async()=>{ const r={...(item||{})}; document.querySelectorAll("[data-key]").forEach(i=>{ r[i.dataset.key] = i.type==="number" ? num(i.value) : i.value; }); await onSave(r); $(id).innerHTML=""; };
}

function table(rows, cols, collection, actions=false){
  rows = rows || [];
  if(!rows.length) return `<div class="empty">No record</div>`;
  return `<div class="table-wrap"><table><thead><tr>${cols.map(c=>`<th>${safe(label(c))}</th>`).join("")}${actions||collection==="jobs"||collection==="invoiceSelect"?"<th>Action</th>":""}</tr></thead><tbody>${rows.map(r=>`<tr>${cols.map(c=>`<td>${cell(r,c)}</td>`).join("")}${actionCell(collection,r,actions)}</tr>`).join("")}</tbody></table></div>`;
}
function actionCell(collection,r,actions){
  if(collection==="invoiceSelect") return `<td><button class="btn btn-primary btn-small" onclick="AE.invoiceFor('${r.id}')">Select</button></td>`;
  if(collection==="jobs") return `<td><div class="split"><button class="btn btn-small" onclick="AE.openJobForm('${r.id}')">Edit</button><button class="btn btn-success btn-small" onclick="AE.markPaid('${r.id}')">Paid</button><button class="btn btn-warning btn-small" onclick="AE.completeJob('${r.id}')">Done</button><button class="btn btn-primary btn-small" onclick="AE.invoiceFor('${r.id}')">Invoice</button><button class="btn btn-ghost btn-small" onclick="AE.whatsappJob('${r.id}')">WA</button><button class="btn btn-danger btn-small" onclick="AE.deleteRecord('jobs','${r.id}')">Delete</button></div></td>`;
  if(actions) return `<td><div class="split"><button class="btn btn-small" onclick="AE.openGenericForm('${collection}','${r.id}')">Edit</button><button class="btn btn-danger btn-small" onclick="AE.deleteRecord('${collection}','${r.id}')">Delete</button></div></td>`;
  return "";
}
function cell(r,c){ const v=r[c]; if(["status","paymentStatus"].includes(c)) return `<span class="badge ${safe(v)}">${safe(v||"")}</span>`; if(["price","cost","paid","balance","total","amount","discount","deposit","totalSpend"].includes(c)) return money(v); if(c==="stock" && num(v)<=num(r.minStock||state.settings.lowStockLimit)) return `<span class="badge Low">${safe(v)}</span>`; return safe(v); }
function label(c){ return c.replace(/([A-Z])/g," $1").replace(/^./,m=>m.toUpperCase()); }
function filterRows(rows,q){ q=String(q||"").toLowerCase().trim(); if(!q) return rows; return rows.filter(r=>Object.values(r).some(v=>String(v??"").toLowerCase().includes(q))); }

function exportExcel(){
  const wb = XLSX.utils.book_new();
  collections.forEach(c=>{ XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(state.data[c]||[]), c); });
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet([state.settings]), "settings");
  XLSX.writeFile(wb, `AE_PRO_FIX_ONLINE_EXPORT_${today()}.xlsx`);
}
function backupJson(){ const blob=new Blob([JSON.stringify({settings:state.settings,data:state.data,backupAt:nowIso()},null,2)],{type:"application/json"}); const a=document.createElement("a"); a.href=URL.createObjectURL(blob); a.download=`AE_PRO_FIX_BACKUP_${today()}.json`; a.click(); URL.revokeObjectURL(a.href); }

boot();
})();
