'use strict';
const express = require('express');
const session = require('express-session');
const PgSession = require('connect-pg-simple')(session);
const { Pool } = require('pg');
const bcrypt = require('bcryptjs');
const helmet = require('helmet');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { Issuer, generators } = require('openid-client');

const VERSION = require('../package.json').version;
const app = express();
const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: Number(process.env.DB_POOL_MAX || 10), connectionTimeoutMillis: 10000, idleTimeoutMillis: 30000 });
const PORT = Number(process.env.PORT || 3000);
const appUrl = process.env.APP_URL || `http://localhost:${PORT}`;
const sessionSecret = process.env.SESSION_SECRET;
let oidcClient = null;
if (!sessionSecret || sessionSecret.length < 32 || sessionSecret.startsWith('CHANGE_ME')) {
  console.error('SESSION_SECRET must be configured with at least 32 characters.');
  process.exit(1);
}
if (process.env.TRUST_PROXY === 'true') app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(helmet({
  contentSecurityPolicy: { directives: {
    defaultSrc: ["'self'"], scriptSrc: ["'self'", "'unsafe-inline'"], styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'], fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'], imgSrc: ["'self'", 'data:', 'https:'], connectSrc: ["'self'", 'https://api.open-meteo.com', 'https://api.bigdatacloud.net'], frameSrc: ["'self'", 'https:', 'http:'], objectSrc: ["'none'"], baseUri: ["'self'"], frameAncestors: ["'self'"]
  } }, crossOriginEmbedderPolicy: false
}));
app.use(express.json({ limit: '2mb' }));
// Same-origin CSRF guard. Compare against the origin actually used by the
// browser, not APP_URL (which may be an internal Docker URL behind a proxy).
// With TRUST_PROXY enabled, Express resolves protocol from X-Forwarded-Proto.
app.use((req, res, next) => {
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) || !req.headers.origin) return next();
  try {
    const origin = new URL(req.headers.origin);
    const requestHost = String(req.get('host') || '').toLowerCase();
    const requestProtocol = String(req.protocol || 'http').toLowerCase();
    if (!requestHost || origin.host.toLowerCase() !== requestHost || origin.protocol !== `${requestProtocol}:`) {
      return res.status(403).json({ error: 'Cross-origin request rejected' });
    }
  } catch {
    return res.status(403).json({ error: 'Invalid request origin' });
  }
  next();
});
app.use(session({
  name: 'mesina.desktop.sid',
  store: new PgSession({ pool, tableName: 'user_sessions', createTableIfMissing: true }),
  secret: sessionSecret, resave: false, saveUninitialized: false, rolling: true,
  cookie: { httpOnly: true, sameSite: 'lax', secure: 'auto', maxAge: 5 * 60 * 60 * 1000 }
}));
app.use('/uploads', express.static(path.join(__dirname, '..', 'uploads'), { fallthrough: false, maxAge: '1d' }));
app.use(express.static(path.join(__dirname, '..', 'public')));

const icons = [
 ['Proxmox','🖥️','Infrastructure','#f97316'],['Docker','🐳','Infrastructure','#2496ed'],['Portainer','🐳','Infrastructure','#13b5ea'],['TrueNAS','🗄️','Storage','#0095d5'],['Synology','💾','Storage','#4b9b42'],['Nextcloud','☁️','Cloud','#0082c9'],['MinIO','🪣','Storage','#c72c48'],['Zitadel','🔐','Security','#5465ff'],['Authentik','🛡️','Security','#fd4b2d'],['Vaultwarden','🔑','Security','#175ddc'],['Grafana','📊','Monitoring','#f46800'],['Uptime Kuma','💓','Monitoring','#5cdd8b'],['Prometheus','🔥','Monitoring','#e6522c'],['Jellyfin','🎬','Media','#aa5cc3'],['Plex','📺','Media','#e5a00d'],['Immich','📸','Media','#4250af'],['Home Assistant','🏠','Smart Home','#18bcf2'],['Nginx Proxy Manager','🌐','Networking','#009639'],['AdGuard Home','🚫','Networking','#68bc71'],['WireGuard','🔗','Networking','#88171a'],['Jitsi','🎥','Communication','#17a6a1'],['Mesina CRM','📇','Productivity','#6878e8'],['Mesina Support','💬','Productivity','#18a999'],['GitLab','🦊','Development','#fc6d26'],['Gitea','🍵','Development','#609926'],['VS Code','💻','Development','#007acc'],['Terminal','⌨️','System','#64748b'],['Calendar','📅','Productivity','#2563eb'],['Mail','✉️','Productivity','#ef4444'],['Files','📁','System','#eab308'],['Settings','⚙️','System','#94a3b8'],['CRM Workspace','🗂️','Mesina Apps','#2878f0'],['CRM Contacts','👥','Mesina Apps','#16a6a0'],['CRM Analytics','📈','Mesina Apps','#7958d8'],['Email Inbox','📧','Email','#2786e8'],['Email Secure','✉️','Email','#e34d78'],['Email Calendar','🗓️','Email','#8b62df'],['Support Desk','🎧','Support','#18a9b5'],['Support Chat','💬','Support','#26a269'],['Support Tickets','🎟️','Support','#f08a32'],['Movies Cinema','🎞️','Movies','#8d4edb'],['Movies Reel','🍿','Movies','#e9a02e'],['Movies Library','🎬','Movies','#d64d72'],['Rocket.Chat','🚀','Communication','#e44d4d'],['Rocket.Chat Team','🧑‍🚀','Communication','#7658df'],['Messaging','🗨️','Communication','#16a6a0'],['Video Meeting','📹','Communication','#3388e8'],['Document (Word)','📄','Documents','#2b579a'],['Document (PDF)','📕','Documents','#d9381e'],['Document (Text)','📝','Documents','#4b5563'],['Document (Rich)','📑','Documents','#8b5cf6'],['Document (Contract)','📜','Documents','#d97706'],['Spreadsheet (Excel)','📊','Spreadsheets','#107c41'],['Spreadsheet (Grid)','📉','Spreadsheets','#059669'],['Spreadsheet (Calc)','🧮','Spreadsheets','#2563eb'],['Spreadsheet (Pivot)','📈','Spreadsheets','#d97706'],['Presentation (Slides)','📙','Documents','#d97706'],['Design Canvas','🎨','Design','#ec4899'],['Code IDE','💻','Development','#0284c7']
].map(([name,emoji,category,color])=>({name,emoji,category,color}));

const loginAttempts = new Map();
function loginThrottle(req, res, next) {
  const key = req.ip || req.socket.remoteAddress || 'unknown';
  const now = Date.now(); let item = loginAttempts.get(key);
  if (!item || now - item.started > 10 * 60 * 1000) item = { started: now, count: 0 };
  if (item.count >= 20) return res.status(429).json({ error: 'Too many login attempts. Try again in 10 minutes.' });
  item.count++; loginAttempts.set(key, item); next();
}
const auth = (req,res,next) => req.session.user ? next() : res.status(401).json({error:'Authentication required'});
const admin = (req,res,next) => req.session.user?.role === 'admin' ? next() : res.status(403).json({error:'Administrator access required'});
const audit = (userId, action, details={}) => pool.query('INSERT INTO audit_logs(user_id,action,details) VALUES($1,$2,$3)',[userId,action,details]);
const validHttpUrl = value => { try { const u = new URL(value); return ['http:','https:'].includes(u.protocol); } catch { return false; } };
const safeColor = value => /^#[0-9a-f]{6}$/i.test(String(value||'')) ? String(value) : '#6c8cff';
const safeIconStyle = value => ['clay','glass','flat'].includes(value) ? value : 'clay';

async function migrate() {
  const schema = fs.readFileSync(path.join(__dirname,'..','db','schema.sql'),'utf8');
  await pool.query(schema);
  await pool.query(`CREATE TABLE IF NOT EXISTS schema_migrations (version TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`);
  const dir=path.join(__dirname,'..','db','migrations');
  for(const file of fs.readdirSync(dir).filter(name=>name.endsWith('.sql')).sort()){
    const applied=await pool.query('SELECT 1 FROM schema_migrations WHERE version=$1',[file]);
    if(applied.rowCount) continue;
    const sql=fs.readFileSync(path.join(dir,file),'utf8');
    const client=await pool.connect();
    try { await client.query('BEGIN'); await client.query(sql); await client.query('INSERT INTO schema_migrations(version) VALUES($1)',[file]); await client.query('COMMIT'); }
    catch(err){ await client.query('ROLLBACK'); throw err; }
    finally { client.release(); }
  }
}
async function initializeAdmin() {
  const existing = await pool.query('SELECT id FROM users WHERE lower(email)=lower($1)',[process.env.ADMIN_EMAIL || 'admin@localhost']);
  if (existing.rowCount) return;
  if (!process.env.ADMIN_PASSWORD || process.env.ADMIN_PASSWORD.length < 12 || process.env.ADMIN_PASSWORD.startsWith('CHANGE_ME')) {
    const count = await pool.query('SELECT COUNT(*)::int AS n FROM users');
    if (!count.rows[0].n) throw new Error('No users exist. Set ADMIN_EMAIL and a strong ADMIN_PASSWORD (12+ characters) for the first administrator.');
    return;
  }
  const hash = await bcrypt.hash(process.env.ADMIN_PASSWORD, 12);
  const q = await pool.query(`INSERT INTO users(email,display_name,password_hash,role) VALUES($1,'Administrator',$2,'admin') ON CONFLICT(email) DO NOTHING RETURNING id`,[process.env.ADMIN_EMAIL || 'admin@localhost',hash]);
  if (q.rows[0]) await pool.query('INSERT INTO user_layouts(user_id) VALUES($1) ON CONFLICT DO NOTHING',[q.rows[0].id]);
}

async function initializeOidc() {
  if (!(process.env.OIDC_ISSUER && process.env.OIDC_CLIENT_ID && process.env.OIDC_CLIENT_SECRET)) return;
  try {
    const issuer = await Issuer.discover(process.env.OIDC_ISSUER);
    oidcClient = new issuer.Client({ client_id:process.env.OIDC_CLIENT_ID, client_secret:process.env.OIDC_CLIENT_SECRET, redirect_uris:[process.env.OIDC_REDIRECT_URI || `${appUrl}/api/auth/oidc/callback`], response_types:['code'] });
    console.log('Zitadel/OIDC discovery completed.');
  } catch (err) { console.error('OIDC discovery failed:',err.message); }
}

app.get('/api/health', async (req,res) => {
  try { await pool.query('SELECT 1'); res.json({status:'ok',database:'connected',version:VERSION,oidcConfigured:!!oidcClient}); }
  catch { res.status(503).json({status:'error',database:'unavailable',version:VERSION}); }
});
app.post('/api/login', loginThrottle, async (req,res) => {
  try {
    const {email,password} = req.body || {};
    const q = await pool.query('SELECT id,email,display_name,role,password_hash,active,avatar_url FROM users WHERE lower(email)=lower($1)',[String(email||'').trim()]);
    const u=q.rows[0];
    if(!u || !u.active || !u.password_hash || !await bcrypt.compare(String(password||''),u.password_hash)) return res.status(401).json({error:'Invalid email or password'});
    await new Promise((resolve,reject)=>req.session.regenerate(err=>err?reject(err):resolve()));
    req.session.user={id:u.id,email:u.email,name:u.display_name,role:u.role,avatarUrl:u.avatar_url||null};
    await pool.query('INSERT INTO user_layouts(user_id) VALUES($1) ON CONFLICT DO NOTHING',[u.id]);
    await new Promise((resolve,reject)=>req.session.save(err=>err?reject(err):resolve()));
    res.json({user:req.session.user});
  } catch(e) { console.error('Login error:',e.message); res.status(500).json({error:'Login failed'}); }
});
app.get('/api/auth/oidc',(req,res)=>{
  if(!oidcClient) return res.status(503).send('Zitadel/OIDC is not configured.');
  const state=generators.state(), nonce=generators.nonce(); req.session.oidc={state,nonce};
  req.session.save(err=>{ if(err) return res.status(500).send('Unable to start sign-in.'); res.redirect(oidcClient.authorizationUrl({scope:process.env.OIDC_SCOPES||'openid profile email',state,nonce})); });
});
app.get('/api/auth/oidc/callback',async(req,res)=>{
  try {
    if(!oidcClient) throw new Error('OIDC unavailable');
    const params=oidcClient.callbackParams(req);
    const token=await oidcClient.callback(process.env.OIDC_REDIRECT_URI||`${appUrl}/api/auth/oidc/callback`,params,{state:req.session.oidc?.state,nonce:req.session.oidc?.nonce});
    const info=await oidcClient.userinfo(token.access_token); const email=info.email;
    if(!email || info.email_verified===false) throw new Error('A verified email address is required from the identity provider.');
    let q=await pool.query('SELECT * FROM users WHERE oidc_sub=$1 OR lower(email)=lower($2) LIMIT 1',[info.sub,email]); let u=q.rows[0];
    if(!u){ q=await pool.query("INSERT INTO users(email,display_name,oidc_sub,avatar_url,role) VALUES($1,$2,$3,$4,'user') RETURNING *",[email,info.name||info.preferred_username||email,info.sub,info.picture||token.claims()?.picture||null]); u=q.rows[0]; }
    else { q=await pool.query('UPDATE users SET oidc_sub=COALESCE(oidc_sub,$1),avatar_url=COALESCE($2,avatar_url),display_name=COALESCE(NULLIF($3,\'\'),display_name) WHERE id=$4 RETURNING *',[info.sub,info.picture||token.claims()?.picture||null,info.name||info.preferred_username||'',u.id]); u=q.rows[0]; }
    if(!u.active) throw new Error('Account disabled');
    await new Promise((resolve,reject)=>req.session.regenerate(err=>err?reject(err):resolve()));
    req.session.user={id:u.id,email:u.email,name:u.display_name,role:u.role,avatarUrl:u.avatar_url||null};
    await pool.query('INSERT INTO user_layouts(user_id) VALUES($1) ON CONFLICT DO NOTHING',[u.id]);
    await new Promise((resolve,reject)=>req.session.save(err=>err?reject(err):resolve())); res.redirect('/');
  } catch(e) { res.redirect('/?auth_error='+encodeURIComponent(e.message)); }
});
app.get('/api/me',async(req,res)=>{
  const oidcEnabled=!!oidcClient || Boolean(process.env.OIDC_ISSUER&&process.env.OIDC_CLIENT_ID);
  if(!req.session.user) return res.json({user:null,oidcEnabled});
  const q=await pool.query('SELECT avatar_url,active FROM users WHERE id=$1',[req.session.user.id]);
  if(!q.rows[0] || !q.rows[0].active){ req.session.destroy(()=>{}); return res.json({user:null,oidcEnabled}); }
  req.session.user.avatarUrl=q.rows[0].avatar_url||null; res.json({user:req.session.user,oidcEnabled});
});
app.post('/api/session/heartbeat',auth,(req,res)=>{req.session.touch();res.json({ok:true,expiresInSeconds:18000});});
app.post('/api/logout',(req,res)=>req.session.destroy(err=>{res.clearCookie('mesina.desktop.sid'); if(err)return res.status(500).json({error:'Logout failed'}); res.json({ok:true});}));
app.get('/api/apps',auth,async(req,res)=>{const q=await pool.query('SELECT id,name,url,description,category,icon,icon_style,color,open_mode,health_url,sort_order,user_id,(user_id IS NULL) AS is_global FROM applications WHERE is_visible=true AND (user_id IS NULL OR user_id=$1) ORDER BY sort_order,name',[req.session.user.id]);res.json(q.rows);});
app.post('/api/apps',auth,async(req,res)=>{
  const a=req.body||{}, makeGlobal=a.scope==='global';
  if(makeGlobal&&req.session.user.role!=='admin')return res.status(403).json({error:'Only administrators can add global shortcuts'});
  if(!a.name||!validHttpUrl(a.url))return res.status(400).json({error:'Application name and a valid HTTP(S) URL are required'});
  const ownerId=makeGlobal?null:req.session.user.id;
  const q=await pool.query('INSERT INTO applications(name,url,description,category,icon,icon_style,color,open_mode,health_url,user_id,created_by) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *, (user_id IS NULL) AS is_global',[String(a.name).slice(0,100),a.url,String(a.description||'').slice(0,500),String(a.category||(makeGlobal?'Global Shortcuts':'Personal Shortcuts')).slice(0,80),String(a.icon||'🖥️').slice(0,120),safeIconStyle(a.icon_style),safeColor(a.color),['tab','window'].includes(a.open_mode)?a.open_mode:'window',a.health_url||'',ownerId,req.session.user.id]);
  await audit(req.session.user.id,makeGlobal?'application.global_create':'application.personal_create',{name:a.name});res.status(201).json(q.rows[0]);
});
app.put('/api/apps/:id',auth,async(req,res)=>{
  const a=req.body||{}; if(!a.name||!validHttpUrl(a.url))return res.status(400).json({error:'Application name and a valid HTTP(S) URL are required'});
  const q=await pool.query('UPDATE applications SET name=$1,url=$2,description=$3,category=$4,icon=$5,icon_style=$6,color=$7,open_mode=$8,health_url=$9 WHERE id=$10 AND (user_id=$11 OR (user_id IS NULL AND $12=true)) RETURNING *, (user_id IS NULL) AS is_global',[String(a.name).slice(0,100),a.url,String(a.description||'').slice(0,500),String(a.category||'Personal Shortcuts').slice(0,80),String(a.icon||'🖥️').slice(0,120),safeIconStyle(a.icon_style),safeColor(a.color),['tab','window'].includes(a.open_mode)?a.open_mode:'window',a.health_url||'',req.params.id,req.session.user.id,req.session.user.role==='admin']);
  if(!q.rowCount)return res.status(404).json({error:'Shortcut not found or not editable'});await audit(req.session.user.id,q.rows[0].is_global?'application.global_update':'application.personal_update',{id:Number(req.params.id),name:a.name});res.json(q.rows[0]);
});
app.delete('/api/apps/:id',auth,async(req,res)=>{const q=await pool.query('DELETE FROM applications WHERE id=$1 AND (user_id=$2 OR (user_id IS NULL AND $3=true)) RETURNING id,user_id',[req.params.id,req.session.user.id,req.session.user.role==='admin']);if(!q.rowCount)return res.status(404).json({error:'Shortcut not found or not removable'});await audit(req.session.user.id,q.rows[0].user_id===null?'application.global_delete':'application.personal_delete',{id:Number(req.params.id)});res.json({ok:true});});
app.get('/api/layout',auth,async(req,res)=>{const q=await pool.query('SELECT layout FROM user_layouts WHERE user_id=$1',[req.session.user.id]);res.json(q.rows[0]?.layout||{});});
app.put('/api/layout',auth,async(req,res)=>{if(!req.body||typeof req.body!=='object'||Array.isArray(req.body))return res.status(400).json({error:'Layout must be an object'});await pool.query('INSERT INTO user_layouts(user_id,layout,updated_at) VALUES($1,$2,NOW()) ON CONFLICT(user_id) DO UPDATE SET layout=EXCLUDED.layout,updated_at=NOW()',[req.session.user.id,JSON.stringify(req.body)]);res.json({ok:true});});
app.get('/api/icons',auth,(req,res)=>res.json(icons));
app.get('/api/users',auth,admin,async(req,res)=>{const q=await pool.query('SELECT id,email,display_name,role,active,created_at,avatar_url FROM users ORDER BY id');res.json(q.rows);});
app.put('/api/users/:id',auth,admin,async(req,res)=>{const id=Number(req.params.id),{role,active}=req.body||{};if(!Number.isFinite(id)||!['admin','user'].includes(role)||typeof active!=='boolean')return res.status(400).json({error:'A valid role and active status are required'});if(id===Number(req.session.user.id)&&(!active||role!=='admin'))return res.status(400).json({error:'You cannot disable or demote your own administrator account'});const current=await pool.query('SELECT id,role,active FROM users WHERE id=$1',[id]);if(!current.rowCount)return res.status(404).json({error:'User not found'});if(current.rows[0].role==='admin'&&current.rows[0].active&&(!active||role!=='admin')){const count=await pool.query("SELECT COUNT(*)::int AS n FROM users WHERE role='admin' AND active=true");if(count.rows[0].n<=1)return res.status(400).json({error:'At least one active administrator must remain'});}const q=await pool.query('UPDATE users SET role=$1,active=$2 WHERE id=$3 RETURNING id,email,display_name,role,active,avatar_url',[role,active,id]);await audit(req.session.user.id,'user.update',{targetUserId:id,role,active});res.json(q.rows[0]);});
app.post('/api/users',auth,admin,async(req,res)=>{const {email,name,role,password}=req.body||{};if(!email||!name||!password||String(password).length<12)return res.status(400).json({error:'Email, name and a password of at least 12 characters are required'});const hash=await bcrypt.hash(password,12);try{const q=await pool.query('INSERT INTO users(email,display_name,password_hash,role) VALUES($1,$2,$3,$4) RETURNING id,email,display_name,role',[String(email).trim(),String(name).slice(0,100),hash,role==='admin'?'admin':'user']);await pool.query('INSERT INTO user_layouts(user_id) VALUES($1)',[q.rows[0].id]);await audit(req.session.user.id,'user.create',{targetUserId:q.rows[0].id});res.status(201).json(q.rows[0]);}catch(e){if(e.code==='23505')return res.status(409).json({error:'Email already exists'});throw e;}});
app.get('/api/admin/summary',auth,admin,async(req,res)=>{const [u,a]=await Promise.all([pool.query('SELECT COUNT(*)::int n FROM users'),pool.query('SELECT COUNT(*)::int n FROM applications')]);res.json({users:u.rows[0].n,applications:a.rows[0].n,version:VERSION});});

// Shortcut-driven health monitoring. Every visible global or personal shortcut
// is monitored automatically; no per-service *_HEALTH_URL environment variables.
app.get('/api/monitor/services',auth,async(req,res)=>{
  const timeoutMs=Math.min(20000,Math.max(1000,Number(process.env.HEALTH_CHECK_TIMEOUT_MS||8000)));
  const q=await pool.query(
    `SELECT id,name,url,health_url FROM applications
     WHERE is_visible=true AND (user_id IS NULL OR user_id=$1)
     ORDER BY id`,
    [req.session.user.id]
  );
  const targets=q.rows.map(a=>{
    let healthUrl='';
    try {
      // An explicit per-shortcut endpoint takes precedence, but it must remain
      // on the shortcut's origin. Otherwise probe the conventional /api/health.
      const shortcutUrl=new URL(a.url);
      const candidate=a.health_url ? new URL(a.health_url,shortcutUrl) : new URL('/api/health',shortcutUrl);
      const host=candidate.hostname.toLowerCase();
      const blockedHost=host==='localhost' || host.endsWith('.localhost') ||
        host==='169.254.169.254' || host==='metadata.google.internal' ||
        host==='127.0.0.1' || host==='0.0.0.0' || host==='::1';
      if(!blockedHost && ['http:','https:'].includes(candidate.protocol) &&
         candidate.origin===shortcutUrl.origin) healthUrl=candidate.toString();
    } catch {}
    return {id:`app:${a.id}`,appId:a.id,name:a.name,url:healthUrl,appUrl:a.url};
  });
  const results=await Promise.all(targets.map(async s=>{
    if(!s.url || !validHttpUrl(s.url))
      return {id:s.id,appId:s.appId,name:s.name,status:'unconfigured',detail:'Invalid health URL',origin:null,responseTimeMs:null,lastChecked:new Date().toISOString()};
    const start=Date.now();
    const controller=new AbortController();
    const timeout=setTimeout(()=>controller.abort(),timeoutMs);
    try {
      const headers={Accept:'application/json'};
      let response=await fetch(s.url,{method:'GET',headers,signal:controller.signal,redirect:'manual'});
      // Some applications are ordinary websites and do not implement /api/health.
      // If the conventional endpoint is missing, check the shortcut itself so
      // the icon still reflects whether the site is reachable.
      let checkedUrl=s.url;
      if((response.status===404 || response.status===405) && s.appUrl){
        response=await fetch(s.appUrl,{method:'GET',headers,signal:controller.signal,redirect:'manual'});
        checkedUrl=s.appUrl;
      }
      let payload=null;
      try { payload=await response.clone().json(); } catch {}
      const hasHealthFields=payload && typeof payload==='object' && ('status' in payload || 'database' in payload);
      const appHealthy=!hasHealthFields || (payload.status==='ok' && (!('database' in payload) || payload.database==='connected'));
      // A responding application, including one that requires authentication,
      // is reachable. Server errors and unhealthy JSON health payloads are degraded.
      const status=response.status<500 && appHealthy?'online':'degraded';
      const detail=response.status>=500?`HTTP ${response.status}`:(payload && !appHealthy?'Health response reports an application/database issue':undefined);
      return {id:s.id,appId:s.appId,name:s.name,status,httpStatus:response.status,detail,origin:new URL(checkedUrl).origin,responseTimeMs:Date.now()-start,lastChecked:new Date().toISOString()};
    } catch(error) {
      const detail=error?.name==='AbortError'?`Timed out after ${timeoutMs} ms`:String(error?.cause?.code||error?.code||error?.cause?.message||error?.message||'Connection failed').slice(0,160);
      return {id:s.id,appId:s.appId,name:s.name,status:'offline',detail,origin:new URL(s.url).origin,responseTimeMs:Date.now()-start,lastChecked:new Date().toISOString()};
    } finally { clearTimeout(timeout); }
  }));
  res.set('Cache-Control','no-store');
  res.json({services:results,checkedAt:new Date().toISOString()});
});

const uploadDir=path.join(__dirname,'..','uploads');fs.mkdirSync(uploadDir,{recursive:true});
const upload=multer({storage:multer.diskStorage({destination:(r,f,cb)=>cb(null,uploadDir),filename:(r,f,cb)=>cb(null,`${Date.now()}-${path.basename(f.originalname).replace(/[^a-zA-Z0-9._-]/g,'_')}`)}),limits:{fileSize:2*1024*1024},fileFilter:(r,f,cb)=>cb(null,/\.(png|jpe?g|webp)$/i.test(f.originalname))});
app.post('/api/icons/upload',auth,admin,upload.single('icon'),(req,res)=>{if(!req.file)return res.status(400).json({error:'Choose a PNG, JPG or WebP file (SVG uploads are disabled for safety)'});res.json({url:'/uploads/'+req.file.filename});});
app.get('*',(req,res)=>res.sendFile(path.join(__dirname,'..','public','index.html')));
app.use((err,req,res,next)=>{console.error('Request failed:',err.message);if(res.headersSent)return next(err);res.status(500).json({error:'Unexpected server error'});});

async function start(){
  await migrate(); await initializeAdmin(); await initializeOidc();
  const count=await pool.query('SELECT COUNT(*)::int AS n FROM applications');
  if(!count.rows[0].n){
    const seed=[['Proxmox','https://proxmox.local','Virtualization and cluster management','Infrastructure','🖥️','#f97316'],['Portainer','https://portainer.local','Docker container management','Infrastructure','🐳','#2496ed'],['Grafana','https://grafana.local','Metrics and observability','Monitoring','📊','#f46800'],['Uptime Kuma','https://uptime.local','Service availability monitoring','Monitoring','💓','#5cdd8b'],['Zitadel','https://zitadel.local','Identity and access management','Security','🔐','#5465ff'],['Nextcloud','https://nextcloud.local','Personal cloud and files','Cloud','☁️','#0082c9'],['Jellyfin','https://jellyfin.local','Media server','Media','🎬','#aa5cc3'],['Home Assistant','https://homeassistant.local','Smart home control','Smart Home','🏠','#18bcf2']];
    for(const item of seed)await pool.query('INSERT INTO applications(name,url,description,category,icon,color) VALUES($1,$2,$3,$4,$5,$6)',item);
  }
  app.listen(PORT,'0.0.0.0',()=>console.log(`Mesina Desktop v${VERSION} listening on ${PORT}`));
}
start().catch(e=>{console.error('Startup failed:',e);process.exit(1);});
process.on('SIGTERM',async()=>{await pool.end();process.exit(0);});
process.on('SIGINT',async()=>{await pool.end();process.exit(0);});
