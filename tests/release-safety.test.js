const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const read = p => fs.readFileSync(path.join(root,p),'utf8');

test('release version is consistent', () => {
  const pkg = JSON.parse(read('package.json'));
  assert.equal(pkg.version, '1.6.10');
  assert.match(read('public/index.html'), /Mesina Desktop v1\.6\.10/);
});

test('no insecure session/admin secret fallbacks remain', () => {
  const server = read('server/index.js');
  assert.doesNotMatch(server, /mesina-secret|admin123456/);
  assert.match(server, /SESSION_SECRET must be configured/);
  assert.match(server, /first administrator/);
});

test('migration is additive and contains no destructive data operations', () => {
  const migration = read('db/migrations/001_v1.6.0_stabilization.sql');
  assert.match(migration, /ADD COLUMN IF NOT EXISTS/);
  assert.doesNotMatch(migration, /\b(DROP|TRUNCATE|DELETE FROM)\b/i);
});

test('all shortcuts receive automatic database-driven health checks without per-app env URLs', () => {
  const server = read('server/index.js');
  const compose = read('docker-compose.yml');
  assert.match(server, /app\.get\('\/api\/monitor\/apps'/);
  assert.match(server, /SELECT id,name,url,health_url FROM applications/);
  assert.match(server, /const explicit=a\.health_url&&validHttpUrl\(a\.health_url\)\?a\.health_url:null/);
  assert.match(server, /u\.pathname='\/api\/health'/);
  assert.match(server, /HEALTH_CHECK_TIMEOUT_MS/);
  assert.doesNotMatch(compose, /EMAIL_HEALTH_URL|CRM_HEALTH_URL|SUPPORT_HEALTH_URL/);
});

test('logout origin validation uses the proxied request origin rather than internal APP_URL', () => {
  const server = read('server/index.js');
  const client = read('public/app.js');
  assert.match(server, /const requestOrigin = `\$\{req\.protocol\}:\/\/\$\{req\.get\('host'\)\}`/);
  assert.match(client, /credentials:'same-origin'/);
  assert.match(client, /api\('\/logout'/);
});

test('offline health is shown as a diagonal stamp with online and unknown dots', () => {
  const app = read('public/app.js');
  const css = read('public/styles.css');
  assert.match(app, /app-offline-stamp/);
  assert.match(app, /OFFLINE/);
  assert.match(css, /rotate\(-35deg\)/);
  assert.match(css, /app-health-dot/);
});

test('PostgreSQL named volume and uploads bind mount are retained', () => {
  const compose = read('docker-compose.yml');
  assert.match(compose, /mesina_desktop_pgdata:/);
  assert.match(compose, /\.\/uploads:\/app\/uploads/);
});

test('service health is rendered as a diagonal offline stamp on each shortcut', () => {
  const html = read('public/index.html');
  const app = read('public/app.js');
  const css = read('public/styles.css');
  assert.doesNotMatch(html, /serviceHealthGrid|Mesina Services/);
  assert.match(app, /app-offline-stamp/);
  assert.match(app, /setInterval\(loadServiceHealth, 60000\)/);
  assert.match(app, /state\.serviceHealth\[String\(a\.id\)\]/);
  assert.match(css, /app-offline-stamp/);
  assert.match(css, /rotate\(-35deg\)/);
  assert.match(css, /app-health-dot/);
});


test('shortcuts open their configured URL in a separate browser window without embedded tabs', () => {
  const html = read('public/index.html');
  const app = read('public/app.js');
  const css = read('public/styles.css');
  assert.doesNotMatch(html, /workspaceTabs|appTabLayer/);
  assert.doesNotMatch(app, /function closeWorkspaceTab|\.workspace-tab|<iframe/);
  assert.match(app, /window\.open\(a\.url,'_blank','noopener,noreferrer'\)/);
  assert.match(app, /function openApp\(a\)/);
  assert.doesNotMatch(css, /\.app-tab-panel iframe|\.workspace-tabs/);
});


test('v1.6.5 restores search, global shortcut creation, and icon picker confirmation', () => {
  const html = read('public/index.html'); const client = read('public/app.js');
  assert.match(html, /id="addGlobalAppBtn"/);
  assert.match(client, /\$\('#searchBtn'\)\.onclick=searchModal/);
  assert.match(client, /\$\('#addGlobalAppBtn'\)\.onclick/);
  assert.match(client, /id="iconPickerDone"/);
  assert.match(client, /renderIconLibraryInline/);
});

test('shortcut status includes green online and grey unknown indicators', () => {
  const client = read('public/app.js'); const css = read('public/styles.css');
  assert.match(client, /is-online/); assert.match(client, /is-unknown/);
  assert.match(css, /\.app-health-dot\.is-online/); assert.match(css, /\.app-health-dot\.is-unknown/);
});

test('health monitor checks conventional API health endpoint before falling back to app URL', () => {
  const server = read('server/index.js');
  assert.match(server, /u\.pathname='\/api\/health'/);
  assert.match(server, /redirect:'follow'/);
  assert.match(server, /checkedUrl/);
});

test('container DNS uses the configured AdGuard resolver and DNS failures are not mislabeled as application outages', () => {
  const compose=read('docker-compose.yml'); const server=read('server/index.js'); const client=read('public/app.js');
  assert.match(compose,/ADGUARD_DNS_IP:-192\.168\.1\.2/);
  assert.match(server,/ENOTFOUND\|EAI_AGAIN\|DNS\|ENODATA/);
  assert.match(server,/status:dnsFailure\?'unknown':'offline'/);
  assert.match(client,/unknown:'DNS\/status unavailable'/);
});


test('legacy NPM iframe snippets are marked as historical and unnecessary for v1.6.10', () => {
  const crm = read('deployment/npm/CRM-Proxy-Host-Advanced.conf');
  const support = read('deployment/npm/Support-Proxy-Host-Advanced.conf');
  for (const config of [crm, support]) assert.match(config, /Not required by Mesina Desktop v1\.6\.10/);
});

test('legacy same-origin gateway is retained server-side but no longer used by shortcut launching', () => {
  const server = read('server/index.js'); const client = read('public/app.js'); const compose = read('docker-compose.yml');
  assert.match(server, /GATEWAY_ALLOWED_HOSTS/);
  assert.match(server, /app\.use\('\/workspace\/:appId', auth/);
  assert.match(server, /function gateway\(/);
  assert.match(server, /transport\.request/);
  assert.match(server, /delete outHeaders\['x-frame-options'\]/);
  assert.match(server, /https:/);
  assert.doesNotMatch(client, /\/workspace\//);
  assert.match(compose, /GATEWAY_ALLOWED_HOSTS/);
});

test('authentication middleware is initialized before protected workspace routes', () => {
  const server = read('server/index.js');
  assert.ok(server.indexOf('const auth =') < server.indexOf("app.use('/workspace/:appId', auth"));
});
