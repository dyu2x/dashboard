const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const read = p => fs.readFileSync(path.join(root,p),'utf8');

test('release version is consistent', () => {
  const pkg = JSON.parse(read('package.json'));
  assert.equal(pkg.version, '1.6.4');
  assert.match(read('public/index.html'), /Mesina Desktop v1\.6\.4/);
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

test('health probes are discovered from all visible global and personal shortcuts', () => {
  const server = read('server/index.js');
  const compose = read('docker-compose.yml');
  assert.match(server, /SELECT id,name,url,health_url FROM applications/);
  assert.ok(server.includes('user_id IS NULL OR user_id=$1'));
  assert.ok(server.includes("new URL('/api/health',shortcutUrl)"));
  assert.ok(server.includes('`app:${a.id}`'));
  assert.match(server, /HEALTH_CHECK_TIMEOUT_MS/);
  assert.doesNotMatch(server, /CRM_HEALTH_URL|SUPPORT_HEALTH_URL|EMAIL_HEALTH_URL|OFFICE_HEALTH_URL|ROCKETCHAT_HEALTH_URL/);
  assert.doesNotMatch(compose, /(?:CRM|SUPPORT|EMAIL|OFFICE|ROCKETCHAT)_HEALTH_(?:URL|TOKEN)/);
});

test('PostgreSQL named volume and uploads bind mount are retained', () => {
  const compose = read('docker-compose.yml');
  assert.match(compose, /mesina_desktop_pgdata:/);
  assert.match(compose, /\.\/uploads:\/app\/uploads/);
});

test('service health is rendered as per-icon indicators, not a separate dashboard section', () => {
  const html = read('public/index.html');
  const app = read('public/app.js');
  const css = read('public/styles.css');
  assert.doesNotMatch(html, /serviceHealthGrid|Mesina Services/);
  assert.match(app, /app-health-dot/);
  assert.match(app, /setInterval\(loadServiceHealth, 60000\)/);
  assert.match(app, /serviceIdForApp/);
  assert.match(css, /app-health-dot\.online/);
  assert.match(css, /app-health-dot\.offline/);
  assert.match(css, /app-health-dot\.degraded/);
});


test('v1.6.4 fixes proxy-aware origin checks and session cookies', () => {
  const server = read('server/index.js');
  assert.match(server, /requestHost = String\(req\.get\('host'\)/);
  assert.match(server, /requestProtocol = String\(req\.protocol/);
  assert.match(server, /secure: 'auto'/);
  assert.doesNotMatch(server, /new URL\(appUrl\)\.origin/);
});

test('v1.6.4 exposes admin global shortcut creation and working search controls', () => {
  const html = read('public/index.html');
  const app = read('public/app.js');
  assert.match(html, /id="addGlobalAppBtn"/);
  assert.doesNotMatch(html, /<footer class="dock-wrap">/);
  assert.match(app, /addGlobalAppBtn.*appModal\(null,'global'\)/);
  assert.match(app, /searchBtn.*searchModal\(\)/);
  assert.match(app, /e\.key\.toLowerCase\(\)==='k'/);
});
