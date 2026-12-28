/* Global Pilgrim Bank administrative API.
   JSON-file persistence is suitable for local development only.
   Do not use for live banking, real customer KYC or production funds. */
const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const ROOT = path.resolve(__dirname, "..");
const FRONT = path.join(ROOT, "frontend");
const DATA_DIR = path.join(__dirname, "data");
const DB_FILE = path.join(DATA_DIR, "gpb-data.json");
const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || "127.0.0.1";
const ADMIN_USERNAME = process.env.ADMIN_USERNAME;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;
const SESSION_SECRET = process.env.SESSION_SECRET;

if (!ADMIN_USERNAME || !ADMIN_PASSWORD || !SESSION_SECRET) {
  console.error("Missing ADMIN_USERNAME, ADMIN_PASSWORD or SESSION_SECRET. Configure them in backend/.env before starting.");
  process.exit(1);
}
if (ADMIN_PASSWORD.length < 14 || SESSION_SECRET.length < 32) {
  console.error("Use an admin password of at least 14 characters and a SESSION_SECRET of at least 32 characters.");
  process.exit(1);
}
fs.mkdirSync(DATA_DIR, {recursive:true});
const empty = {customers:[],accounts:[],transactions:[],businesses:[],employees:[],departments:[],integrations:[],networks:[],audit:[],support:[],trades:[],settings:{bankName:"Global Pilgrim Bank",currency:"NGN"}};
function loadDB(){try{return {...empty,...JSON.parse(fs.readFileSync(DB_FILE,"utf8"))};}catch{return structuredClone(empty);}}
let db=loadDB();
function saveDB(){const tmp=DB_FILE+".tmp";fs.writeFileSync(tmp,JSON.stringify(db,null,2),{mode:0o600});fs.renameSync(tmp,DB_FILE);}
const sessions=new Map(), attempts=new Map();
const mime={".html":"text/html; charset=utf-8",".css":"text/css; charset=utf-8",".js":"text/javascript; charset=utf-8",".json":"application/json; charset=utf-8",".svg":"image/svg+xml"};
function send(res,status,data,headers={}){res.writeHead(status,{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store","X-Content-Type-Options":"nosniff","Referrer-Policy":"same-origin","Content-Security-Policy":"default-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self'; img-src 'self' data:; connect-src 'self'; base-uri 'self'; frame-ancestors 'none'",...headers});res.end(JSON.stringify(data));}
function cookie(req,name){const s=req.headers.cookie||"";const m=s.match(new RegExp("(?:^|; )"+name+"=([^;]*)"));return m?decodeURIComponent(m[1]):"";}
function parseBody(req){return new Promise((resolve,reject)=>{let raw="";req.on("data",c=>{raw+=c;if(raw.length>1e6){reject(new Error("Request too large"));req.destroy();}});req.on("end",()=>{try{resolve(raw?JSON.parse(raw):{});}catch{reject(new Error("Invalid JSON body"));}});});}
function auth(req){const token=cookie(req,"gpb_session");const s=sessions.get(token);if(!s||s.expires<Date.now()){if(token)sessions.delete(token);return null;}return s;}
function id(){return crypto.randomUUID();}
function ref(prefix){return prefix+"-"+Date.now().toString(36).toUpperCase()+"-"+crypto.randomBytes(3).toString("hex").toUpperCase();}
function audit(event,details){db.audit.unshift({id:id(),event,details,actor:ADMIN_USERNAME,createdAt:new Date().toISOString()});db.audit=db.audit.slice(0,1000);saveDB();}
function clean(v,max=300){return String(v??"").trim().slice(0,max);}
function safePath(url){const pathname=decodeURIComponent(new URL(url,"http://localhost").pathname);const p=path.resolve(FRONT,"."+pathname);return p.startsWith(FRONT)?p:null;}
function json(res,status,obj,headers={}){send(res,status,obj,headers);}
async function handle(req,res){
 const url=new URL(req.url,"http://localhost"), p=url.pathname, method=req.method;
 if(method==="GET"&&p==="/api/health")return json(res,200,{ok:true,service:"Global Pilgrim Bank admin API",mode:"development-records-only"});
 if(method==="POST"&&p==="/api/login"){
   const ip=req.socket.remoteAddress||"unknown", now=Date.now(), a=attempts.get(ip)||{count:0,until:0};
   if(a.until>now)return json(res,429,{error:"Too many attempts. Try again later."});
   const body=await parseBody(req);
   const user=clean(body.username,100), pass=String(body.password||"");
   const ok=crypto.timingSafeEqual(Buffer.from(user.padEnd(100,"\0").slice(0,100)),Buffer.from(ADMIN_USERNAME.padEnd(100,"\0").slice(0,100))) && crypto.timingSafeEqual(crypto.createHash("sha256").update(pass).digest(),crypto.createHash("sha256").update(ADMIN_PASSWORD).digest());
   if(!ok){a.count++;if(a.count>=5){a.until=now+10*60*1000;a.count=0;}attempts.set(ip,a);return json(res,401,{error:"Invalid username or password."});}
   attempts.delete(ip);const token=crypto.randomBytes(32).toString("hex");sessions.set(token,{username:user,expires:now+8*60*60*1000});audit("Administrator sign-in","Successful server-side login");
   return json(res,200,{success:true,user:{username:user}},{ "Set-Cookie":`gpb_session=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800` });
 }
 if(method==="POST"&&p==="/api/logout"){const token=cookie(req,"gpb_session");sessions.delete(token);return json(res,200,{success:true},{ "Set-Cookie":"gpb_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0" });}
 if(!p.startsWith("/api/")){const file=safePath(p==="/"?"/index.html":p);if(!file||!fs.existsSync(file)||fs.statSync(file).isDirectory())return send(res,404,"Not found",{"Content-Type":"text/plain"});res.writeHead(200,{"Content-Type":mime[path.extname(file)]||"application/octet-stream","X-Content-Type-Options":"nosniff","Cache-Control":"no-cache","Content-Security-Policy":"default-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; img-src 'self' data:; base-uri 'self'; frame-ancestors 'none'"});return fs.createReadStream(file).pipe(res);}
 const session=auth(req);if(!session&&p!=="/api/login")return json(res,401,{error:"Please sign in again."});
 if(method==="GET"&&p==="/api/state")return json(res,200,db);
 if(method==="GET"&&p==="/api/me")return json(res,200,{user:{username:session.username}});
 if(method==="POST"&&p==="/api/customers"){
   const b=await parseBody(req);if(!clean(b.firstName)||!clean(b.lastName))return json(res,400,{error:"First and last name are required."});
   const c={id:id(),customerId:ref("GP-CUS"),firstName:clean(b.firstName),lastName:clean(b.lastName),email:clean(b.email,160),phone:clean(b.phone,40),nationality:clean(b.nationality,80),city:clean(b.city,80),address:clean(b.address,250),accountType:clean(b.accountType,40)||"Personal",status:clean(b.status,30)||"Pending",createdAt:new Date().toISOString()};
   db.customers.unshift(c);audit("Customer created",`${c.customerId} · ${c.firstName} ${c.lastName}`);return json(res,201,c);
 }
 let m=p.match(/^\/api\/customers\/([a-f0-9-]+)$/);
 if(m&&method==="PATCH"){const b=await parseBody(req),c=db.customers.find(x=>x.id===m[1]);if(!c)return json(res,404,{error:"Customer not found"});for(const k of ["firstName","lastName","email","phone","nationality","city","address","accountType","status"])if(b[k]!==undefined)c[k]=clean(b[k],300);audit("Customer updated",c.customerId);return json(res,200,c);}
 if(m&&method==="DELETE"){db.customers=db.customers.filter(x=>x.id!==m[1]);audit("Customer record deleted",m[1]);return json(res,200,{success:true});}
 if(method==="POST"&&p==="/api/accounts"){
   const b=await parseBody(req),c=db.customers.find(x=>x.id===b.customerId);if(!c)return json(res,400,{error:"Select a valid customer."});
   let number;do{number=String(1000000000+crypto.randomInt(0,8999999999));}while(db.accounts.some(a=>a.accountNumber===number));
   const a={id:id(),accountNumber:number,customerId:c.id,customerName:`${c.firstName} ${c.lastName}`,type:clean(b.type,40)||"Personal",currency:clean(b.currency,5)||"NGN",status:clean(b.status,30)||"Pending",createdAt:new Date().toISOString()};
   db.accounts.unshift(a);audit("Account record opened",`${a.accountNumber} · ${a.customerName}`);return json(res,201,a);
 }
 m=p.match(/^\/api\/accounts\/([a-f0-9-]+)$/);
 if(m&&method==="PATCH"){const b=await parseBody(req),a=db.accounts.find(x=>x.id===m[1]);if(!a)return json(res,404,{error:"Account not found"});if(!["Active","Pending","Suspended","Closed"].includes(b.status))return json(res,400,{error:"Invalid account status."});a.status=b.status;a.updatedAt=new Date().toISOString();audit("Account status changed",`${a.accountNumber} → ${a.status}`);return json(res,200,a);}
 if(method==="POST"&&p==="/api/transactions"){
   const b=await parseBody(req),amount=Number(b.amount);if(!clean(b.sender)||!clean(b.recipient)||!Number.isFinite(amount)||amount<=0)return json(res,400,{error:"Enter a sender, recipient and positive amount."});
   const t={id:id(),reference:ref("GP-TXN"),type:clean(b.type,50)||"Transfer",sender:clean(b.sender),recipient:clean(b.recipient),amount,currency:clean(b.currency,5)||"NGN",notes:clean(b.notes,500),status:"Pending",createdAt:new Date().toISOString()};
   db.transactions.unshift(t);audit("Transaction request recorded",`${t.reference} · ${t.currency} ${t.amount}`);return json(res,201,t);
 }
 m=p.match(/^\/api\/transactions\/([a-f0-9-]+)$/);
 if(m&&method==="PATCH"){const b=await parseBody(req),t=db.transactions.find(x=>x.id===m[1]);if(!t)return json(res,404,{error:"Request not found"});if(!["Approved","Rejected"].includes(b.status))return json(res,400,{error:"Invalid review status."});t.status=b.status;t.reviewedAt=new Date().toISOString();audit("Transaction request reviewed",`${t.reference} → ${t.status}. No external funds moved.`);return json(res,200,t);}
 const collections={businesses:"businesses",employees:"employees",integrations:"integrations",networks:"networks",departments:"departments",trades:"trades"};
 for(const [route,key] of Object.entries(collections)){
   if(method==="POST"&&p===`/api/${route}`){const b=await parseBody(req);const required=key==="departments"?b.name:(key==="trades"?b.instrument:b.name||b.name);if(!clean(required))return json(res,400,{error:"A name or instrument is required."});const item={id:id(),...Object.fromEntries(Object.entries(b).map(([k,v])=>[k,typeof v==="string"?clean(v,500):v])),createdAt:new Date().toISOString()};if(key==="trades")item.status="Request recorded";db[key].unshift(item);audit(`${key.slice(0,-1)} created`,clean(required));return json(res,201,item);}
   const rx=new RegExp(`^/api/${route}/([a-f0-9-]+)$`),mm=p.match(rx);
   if(mm&&method==="DELETE"){db[key]=db[key].filter(x=>x.id!==mm[1]);audit(`${key.slice(0,-1)} deleted`,mm[1]);return json(res,200,{success:true});}
   if(mm&&method==="PATCH"&&key==="integrations"){const b=await parseBody(req),it=db[key].find(x=>x.id===mm[1]);if(!it)return json(res,404,{error:"Integration not found"});it.status=clean(b.status,80);audit("Integration status updated",`${it.name}: ${it.status}`);return json(res,200,it);}
 }
 if(method==="PATCH"&&(m=p.match(/^\/api\/support\/([a-f0-9-]+)$/))){const b=await parseBody(req),s=db.support.find(x=>x.id===m[1]);if(!s)return json(res,404,{error:"Message not found"});s.reply=clean(b.reply,3000);s.status="Replied";audit("Customer support reply saved",s.id);return json(res,200,s);}
 if(method==="PUT"&&p==="/api/settings"){db.settings=await parseBody(req);audit("Platform settings updated","Organization preferences saved");return json(res,200,db.settings);}
 return json(res,404,{error:"API route not found."});
}
const server=http.createServer((req,res)=>{handle(req,res).catch(err=>{console.error(err);if(!res.headersSent)json(res,500,{error:"Server error. Check the backend log."});});});
server.listen(PORT,HOST,()=>console.log(`Global Pilgrim Bank admin server: http://${HOST}:${PORT}`));
