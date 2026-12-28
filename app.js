/* Global Pilgrim Bank dashboard frontend.
   All financial instructions are recorded as requests; no real funds are moved. */
const API = "/api";
const $ = (s, root=document) => root.querySelector(s);
const $$ = (s, root=document) => [...root.querySelectorAll(s)];
let state = {customers:[],accounts:[],transactions:[],businesses:[],employees:[],departments:[],integrations:[],networks:[],audit:[],support:[],trades:[],settings:{}};
let currentUser = null;

async function api(path, options={}) {
  const res = await fetch(API + path, {credentials:"same-origin", headers:{"Content-Type":"application/json", ...(options.headers||{})}, ...options});
  const data = await res.json().catch(()=>({error:"The server returned an unreadable response."}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}
function notice(message, error=false) {
  const el=$("#notice"); el.textContent=message; el.classList.remove("hidden","error-notice");
  if(error) el.classList.add("error-notice");
  clearTimeout(notice.timer); 
notice.timer=setTimeout(()=>el.classList.add("hidden"),5000);
}
{
   # Copy this file to .env and set your own strong private values.
ADMIN_USERNAME=change-this-admin-name
ADMIN_PASSWORD=use-a-unique-password-at-least-14-characters
SESSION_SECRET=replace-with-at-least-32-random-characters
HOST=127.0.0.1
PORT=3000
}
function esc(v=""){return String(v).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function money(v,c="NGN"){try{return new Intl.NumberFormat("en-NG",{style:"currency",currency:c,maximumFractionDigits:2}).format(Number(v)||0)}catch{return `${c} ${Number(v)||0}`}}
function date(v){return v?new Date(v).toLocaleString():"—";}
function badge(s){const cls=String(s||"Pending").toLowerCase();return `<span class="status-pill ${esc(cls)}">${esc(s||"Pending")}</span>`;}
function showScreen(name){$("#coverView").classList.toggle("hidden",name!=="cover");$("#loginView").classList.toggle("hidden",name!=="login");$("#appView").classList.toggle("hidden",name!=="app");}
function showPage(page){
  $$(".page").forEach(p=>p.classList.toggle("active",p.id===`page-${page}`));
  $$(".nav-item[data-page]").forEach(b=>b.classList.toggle("active",b.dataset.page===page));
  const btn=$(`.nav-item[data-page="${page}"]`);
  $("#pageTitle").textContent=btn?btn.textContent.trim().replace(/^[^\w]+/,""):page;
  $("#pageEyebrow").textContent="GLOBAL PILGRIM BANK · ADMIN";
  $("#sidebar").classList.remove("open");
  renderPage(page);
}
function renderPage(page){
  const map={overview:renderOverview,customers:renderCustomers,accounts:renderAccounts,transactions:renderTransactions,business:renderBusinesses,payroll:renderPayroll,security:renderSecurity,terminal:renderTerminal,integrations:renderIntegrations,networks:renderNetworks,support:renderSupport,settings:renderSettings};
  if(map[page]) map[page]();
}
async function refreshState(){
  const data=await api("/state");
  state={...state,...data};
  renderPage(($(".page.active")?.id||"page-overview").replace("page-",""));
}
function renderOverview(){
  $("#statCustomers").textContent=state.customers.length;
  $("#statAccounts").textContent=state.accounts.length;
  $("#statPending").textContent=[...state.accounts,...state.transactions].filter(x=>x.status==="Pending").length;
  $("#statTransactions").textContent=state.transactions.length;
  $("#recentActivity").innerHTML=(state.audit||[]).slice(0,7).map(a=>`<div class="activity-item"><i class="activity-dot"></i><div><b>${esc(a.event)}</b><small>${esc(a.details||"") } · ${date(a.createdAt)}</small></div></div>`).join("")||'<p class="muted">No activity recorded yet.</p>';
}
function renderCustomers(){
 const q=($("#customerSearch").value||"").toLowerCase(), st=$("#customerStatusFilter").value;
 $("#customersTable").innerHTML=state.customers.filter(c=>(!st||c.status===st)&&[c.firstName,c.lastName,c.email,c.phone,c.customerId].join(" ").toLowerCase().includes(q)).map(c=>`<tr><td><strong>${esc(c.firstName)} ${esc(c.lastName)}</strong></td><td>${esc(c.customerId)}</td><td>${esc(c.email||"—")}<br>${esc(c.phone||"")}</td><td>${esc(c.accountType||"Personal")}</td><td>${badge(c.status)}</td><td><button class="table-action" data-edit-customer="${esc(c.id)}">Edit</button><button class="table-action danger" data-delete-customer="${esc(c.id)}">Delete</button></td></tr>`).join("")||'<tr><td colspan="6">No customer records found.</td></tr>';
}
function renderAccounts(){
 const q=($("#accountSearch").value||"").toLowerCase(),st=$("#accountStatusFilter").value;
 $("#accountsTable").innerHTML=state.accounts.filter(a=>(!st||a.status===st)&&[a.accountNumber,a.customerName,a.customerId].join(" ").toLowerCase().includes(q)).map(a=>`<tr><td><strong>${esc(a.accountNumber)}</strong></td><td>${esc(a.customerName)}</td><td>${esc(a.type)}</td><td>${esc(a.currency)}</td><td>${badge(a.status)}</td><td>${date(a.createdAt)}</td><td><button class="table-action" data-account-status="${esc(a.id)}" data-status="${a.status==="Active"?"Suspended":"Active"}">${a.status==="Active"?"Suspend":"Activate"}</button></td></tr>`).join("")||'<tr><td colspan="7">No account records found.</td></tr>';
 $("#accountCustomer").innerHTML=state.customers.map(c=>`<option value="${esc(c.id)}">${esc(c.firstName)} ${esc(c.lastName)} · ${esc(c.customerId)}</option>`).join("");
}
function renderTransactions(){
 const q=($("#transactionSearch").value||"").toLowerCase(),st=$("#transactionStatusFilter").value;
 $("#transactionsTable").innerHTML=state.transactions.filter(t=>(!st||t.status===st)&&[t.reference,t.sender,t.recipient,t.type].join(" ").toLowerCase().includes(q)).map(t=>`<tr><td><strong>${esc(t.reference)}</strong></td><td>${esc(t.type)}</td><td>${esc(t.sender)}<br>→ ${esc(t.recipient)}</td><td>${money(t.amount,t.currency)}</td><td>${date(t.createdAt)}</td><td>${badge(t.status)}</td><td>${t.status==="Pending"?`<button class="table-action" data-review="${esc(t.id)}" data-status="Approved">Approve</button><button class="table-action danger" data-review="${esc(t.id)}" data-status="Rejected">Reject</button>`:"—"}</td></tr>`).join("")||'<tr><td colspan="7">No transaction requests found.</td></tr>';
}
function renderBusinesses(){const q=($("#businessSearch").value||"").toLowerCase();$("#businessTable").innerHTML=state.businesses.filter(b=>[b.name,b.email,b.registrationId].join(" ").toLowerCase().includes(q)).map(b=>`<tr><td><strong>${esc(b.name)}</strong></td><td>${esc(b.registrationId||"—")}</td><td>${esc(b.email||"—")}<br>${esc(b.phone||"")}</td><td>${esc(b.type)}</td><td>${badge(b.status)}</td><td><button class="table-action" data-delete-business="${esc(b.id)}">Delete</button></td></tr>`).join("")||'<tr><td colspan="6">No businesses added.</td></tr>';}
function renderPayroll(){
 const q=($("#employeeSearch").value||"").toLowerCase();
 $("#employeesTable").innerHTML=state.employees.filter(e=>[e.name,e.department,e.phone,e.email].join(" ").toLowerCase().includes(q)).map(e=>`<tr><td><strong>${esc(e.name)}</strong></td><td>${esc(e.department)}</td><td>${esc(e.position||"—")}</td><td>${esc(e.bankName||"—")}<br>${esc(e.accountNumber||"")}</td><td>${money(e.amount,"NGN")}</td><td><button class="table-action" data-payroll="${esc(e.id)}">Prepare payment</button><button class="table-action danger" data-delete-employee="${esc(e.id)}">Delete</button></td></tr>`).join("")||'<tr><td colspan="6">No employee records.</td></tr>';
 $("#departmentList").innerHTML=state.departments.map(d=>`<span class="tag">${esc(d.name)}</span>`).join("");
 $("#departments").innerHTML=state.departments.map(d=>`<option value="${esc(d.name)}">`).join("");
}
function renderSecurity(){
 $("#auditCount").textContent=state.audit.length;
 $("#auditTable").innerHTML=state.audit.map(a=>`<tr><td>${date(a.createdAt)}</td><td>${esc(a.event)}</td><td>${esc(a.actor||"Administrator")}</td><td>${esc(a.details||"")}</td></tr>`).join("")||'<tr><td colspan="4">No audit events.</td></tr>';
}
function renderTerminal(){$("#tradeList").innerHTML=state.trades.map(t=>`<div class="activity-item"><i class="activity-dot"></i><div><b>${esc(t.side)} ${esc(t.instrument)} · ${esc(t.quantity)}</b><small>${esc(t.orderType)} · ${badge(t.status)} · ${date(t.createdAt)}</small></div></div>`).join("")||'<p class="muted">No trade requests recorded.</p>';}
function renderIntegrations(){$("#integrationsTable").innerHTML=state.integrations.map(i=>`<tr><td><strong>${esc(i.name)}</strong></td><td>${esc(i.category)}</td><td>${esc(i.environment)}</td><td>${badge(i.status)}</td><td><button class="table-action" data-integration-status="${esc(i.id)}">Update status</button><button class="table-action danger" data-delete-integration="${esc(i.id)}">Delete</button></td></tr>`).join("")||'<tr><td colspan="5">No integrations registered.</td></tr>';}
function renderNetworks(){const q=($("#networkSearch").value||"").toLowerCase();$("#networksTable").innerHTML=state.networks.filter(n=>[n.name,n.category,n.country].join(" ").toLowerCase().includes(q)).map(n=>`<tr><td><strong>${esc(n.name)}</strong></td><td>${esc(n.category)}</td><td>${esc(n.country)}</td><td>${esc(n.reference||"—")}</td><td><button class="table-action danger" data-delete-network="${esc(n.id)}">Delete</button></td></tr>`).join("")||'<tr><td colspan="5">No directory entries.</td></tr>';}
function renderSupport(){$("#supportTable").innerHTML=state.support.map(s=>`<tr><td>${esc(s.customer||"Customer")}</td><td>${esc(s.message)}</td><td>${date(s.createdAt)}</td><td>${badge(s.status)}</td><td><button class="table-action" data-reply="${esc(s.id)}">Reply / view</button></td></tr>`).join("")||'<tr><td colspan="5">No customer messages.</td></tr>';}
function renderSettings(){const f=$("#settingsForm");Object.entries(state.settings||{}).forEach(([k,v])=>{if(f.elements[k]){if(f.elements[k].type==="checkbox")f.elements[k].checked=!!v;else f.elements[k].value=v;}});}
async function saveRecord(path,body){await api(path,{method:"POST",body:JSON.stringify(body)});await refreshState();notice("Saved successfully.");}
function formData(form){return Object.fromEntries(new FormData(form).entries());}
function openModal(id){const d=$("#"+id);if(id==="accountModal")renderAccounts();d.showModal();}
function closeModals(){$$("dialog[open]").forEach(d=>d.close());}
function csvDownload(name,rows){
 if(!rows?.length){notice("There are no records to export.",true);return;}
 const cols=[...new Set(rows.flatMap(o=>Object.keys(o)))];
 const csv=[cols.join(","),...rows.map(r=>cols.map(c=>`"${String(r[c]??"").replace(/"/g,'""')}"`).join(","))].join("\r\n");
 const url=URL.createObjectURL(new Blob([csv],{type:"text/csv"})),a=document.createElement("a");a.href=url;a.download=`global-pilgrim-${name}-${new Date().toISOString().slice(0,10)}.csv`;a.click();URL.revokeObjectURL(url);
}
async function boot(){
 $("#enterPlatform").addEventListener("click",async()=>{showScreen("login");$("#username").focus();});
 $("#backToCover").addEventListener("click",()=>showScreen("cover"));
 $("#loginForm").addEventListener("submit",async e=>{e.preventDefault();$("#loginError").textContent="";try{const d=await api("/login",{method:"POST",body:JSON.stringify({username:$("#username").value,password:$("#password").value})});currentUser=d.user;$("#adminLabel").textContent=currentUser.username;showScreen("app");await refreshState();showPage("overview");notice("Signed in successfully.");}catch(err){$("#loginError").textContent=err.message;}});
 $("#logoutBtn").addEventListener("click",async()=>{try{await api("/logout",{method:"POST",body:"{}"});}catch{}currentUser=null;showScreen("login");});
 $("#mainNav").addEventListener("click",e=>{const b=e.target.closest("[data-page]");if(b)showPage(b.dataset.page);});
 $("#mobileMenu").addEventListener("click",()=>$("#sidebar").classList.toggle("open"));
 document.body.addEventListener("click",async e=>{
  const p=e.target.closest("[data-page]");if(p&&!p.closest("#mainNav"))showPage(p.dataset.page);
  const m=e.target.closest("[data-modal]");if(m)openModal(m.dataset.modal);
  if(e.target.closest(".close-modal"))closeModals();
  const act=e.target.closest("[data-action]");if(act?.dataset.action==="refresh"){try{await refreshState();notice("Dashboard refreshed.");}catch(err){notice(err.message,true);}}
  const edit=e.target.closest("[data-edit-customer]");if(edit){const c=state.customers.find(x=>x.id===edit.dataset.editCustomer);const f=$("#customerForm");Object.entries(c||{}).forEach(([k,v])=>{if(f.elements[k])f.elements[k].value=v??"";});$("#customerModalTitle").textContent="Edit customer";openModal("customerModal");}
  const del=e.target.closest("[data-delete-customer]");if(del&&confirm("Delete this customer record? Linked account records may remain for audit.")){await api(`/customers/${del.dataset.deleteCustomer}`,{method:"DELETE"});await refreshState();notice("Customer deleted.");}
  const ast=e.target.closest("[data-account-status]");if(ast){await api(`/accounts/${ast.dataset.accountStatus}`,{method:"PATCH",body:JSON.stringify({status:ast.dataset.status})});await refreshState();notice("Account status updated.");}
  const rev=e.target.closest("[data-review]");if(rev){await api(`/transactions/${rev.dataset.review}`,{method:"PATCH",body:JSON.stringify({status:rev.dataset.status})});await refreshState();notice(`Request ${rev.dataset.status.toLowerCase()}. No funds were moved.`);}
  const db=e.target.closest("[data-delete-business]");if(db&&confirm("Delete this business record?")){await api(`/businesses/${db.dataset.deleteBusiness}`,{method:"DELETE"});await refreshState();}
  const de=e.target.closest("[data-delete-employee]");if(de&&confirm("Delete this employee record?")){await api(`/employees/${de.dataset.deleteEmployee}`,{method:"DELETE"});await refreshState();}
  const pr=e.target.closest("[data-payroll]");if(pr){const emp=state.employees.find(x=>x.id===pr.dataset.payroll);await saveRecord("/transactions",{type:"Payroll request",sender:"Global Pilgrim Bank",recipient:`${emp.name} · ${emp.bankName||""} · ${emp.accountNumber||""}`,amount:Number(emp.amount||0),currency:"NGN",notes:`Department: ${emp.department}`,status:"Pending"});showPage("transactions");}
  const di=e.target.closest("[data-delete-integration]");if(di&&confirm("Delete integration record?")){await api(`/integrations/${di.dataset.deleteIntegration}`,{method:"DELETE"});await refreshState();}
  const iu=e.target.closest("[data-integration-status]");if(iu){const i=state.integrations.find(x=>x.id===iu.dataset.integrationStatus);const next=prompt("Enter status (Not connected, Testing, Pending approval):",i?.status||"Not connected");if(next){await api(`/integrations/${i.id}`,{method:"PATCH",body:JSON.stringify({status:next})});await refreshState();}}
  const dn=e.target.closest("[data-delete-network]");if(dn&&confirm("Delete this directory entry?")){await api(`/networks/${dn.dataset.deleteNetwork}`,{method:"DELETE"});await refreshState();}
  const rp=e.target.closest("[data-reply]");if(rp){const s=state.support.find(x=>x.id===rp.dataset.reply);const f=$("#replyForm");f.elements.id.value=s.id;f.elements.reply.value=s.reply||"";openModal("replyModal");}
  const ex=e.target.closest("[data-export]");if(ex){const key=ex.dataset.export;csvDownload(key,state[key]||[]);}
  const audit=e.target.closest("#exportAudit");if(audit)csvDownload("audit",state.audit);
 });
 $("#customerForm").addEventListener("submit",async e=>{e.preventDefault();const d=formData(e.currentTarget);const id=d.id;delete d.id;if(id){await api(`/customers/${id}`,{method:"PATCH",body:JSON.stringify(d)});await refreshState();notice("Customer updated successfully.");}else{await saveRecord("/customers",d);}closeModals();e.currentTarget.reset();$("#customerModalTitle").textContent="Create customer";});
 $("#accountForm").addEventListener("submit",async e=>{e.preventDefault();await saveRecord("/accounts",formData(e.currentTarget));closeModals();e.currentTarget.reset();});
 $("#transactionForm").addEventListener("submit",async e=>{e.preventDefault();await saveRecord("/transactions",formData(e.currentTarget));closeModals();e.currentTarget.reset();});
 $("#businessForm").addEventListener("submit",async e=>{e.preventDefault();await saveRecord("/businesses",formData(e.currentTarget));closeModals();e.currentTarget.reset();});
 $("#employeeForm").addEventListener("submit",async e=>{e.preventDefault();await saveRecord("/employees",formData(e.currentTarget));closeModals();e.currentTarget.reset();});
 $("#integrationForm").addEventListener("submit",async e=>{e.preventDefault();await saveRecord("/integrations",formData(e.currentTarget));closeModals();e.currentTarget.reset();});
 $("#networkForm").addEventListener("submit",async e=>{e.preventDefault();await saveRecord("/networks",formData(e.currentTarget));closeModals();e.currentTarget.reset();});
 $("#departmentForm").addEventListener("submit",async e=>{e.preventDefault();await saveRecord("/departments",{name:e.currentTarget.elements.name.value});e.currentTarget.reset();});
 $("#tradeForm").addEventListener("submit",async e=>{e.preventDefault();await saveRecord("/trades",formData(e.currentTarget));e.currentTarget.reset();});
 $("#replyForm").addEventListener("submit",async e=>{e.preventDefault();const d=formData(e.currentTarget);await api(`/support/${d.id}`,{method:"PATCH",body:JSON.stringify({reply:d.reply,status:"Replied"})});await refreshState();closeModals();});
 $("#settingsForm").addEventListener("submit",async e=>{e.preventDefault();const d=formData(e.currentTarget);d.emailAlerts=e.currentTarget.elements.emailAlerts.checked;d.smsAlerts=e.currentTarget.elements.smsAlerts.checked;await api("/settings",{method:"PUT",body:JSON.stringify(d)});await refreshState();notice("Settings saved.");});
 ["customerSearch","customerStatusFilter","accountSearch","accountStatusFilter","transactionSearch","transactionStatusFilter","businessSearch","employeeSearch","networkSearch"].forEach(id=>$("#"+id)?.addEventListener("input",()=>renderPage(({customerSearch:"customers",customerStatusFilter:"customers",accountSearch:"accounts",accountStatusFilter:"accounts",transactionSearch:"transactions",transactionStatusFilter:"transactions",businessSearch:"business",employeeSearch:"payroll",networkSearch:"networks"})[id])));
 $("#batchPayroll").addEventListener("click",async()=>{if(!state.employees.length)return notice("No employees to include.",true);if(!confirm(`Prepare ${state.employees.length} pending payroll requests?`))return;for(const emp of state.employees){await api("/transactions",{method:"POST",body:JSON.stringify({type:"Payroll request",sender:"Global Pilgrim Bank",recipient:`${emp.name} · ${emp.bankName||""} · ${emp.accountNumber||""}`,amount:Number(emp.amount||0),currency:"NGN",notes:`Batch payroll · ${emp.department}`,status:"Pending"})});}await refreshState();showPage("transactions");notice("Payroll requests prepared for review. No payments sent.");});
 try{const h=await api("/health");$("#serverStatus").textContent="Server online";$(".server-indicator").classList.add("ok");}
 catch{$("#serverStatus").textContent="Server unavailable";}
 // Always show the cover first; no automatic session bypass.
 showScreen("cover");
}
document.addEventListener("DOMContentLoaded",boot);
