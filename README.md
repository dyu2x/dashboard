# Mesina Desktop v1.6.5

Mesina Desktop is a self-hosted hybrid workspace: a desktop-style application launcher with integrated workspace tabs, personal layouts, multi-city weather, Zitadel/OIDC sign-in, administrator-managed global shortcuts, personal shortcuts, and service-health indicators.

## Important upgrade safety

This release is designed as an in-place, additive upgrade. It does not drop tables, truncate data, reset users, overwrite existing passwords, delete uploaded icons, or recreate the PostgreSQL volume. Keep the existing project directory and `.env` file so Docker Compose continues to use the same named volume and settings.

**Never run `docker compose down -v` during an upgrade.** That command can delete the database volume.

## 1. Prepare the upgrade

From the existing Mesina Desktop project directory:

```bash
# Check that the current deployment is healthy
docker compose ps

# Back up PostgreSQL to a timestamped SQL file
docker compose exec -T mesina-desktop-db sh -c 'pg_dump -U "$POSTGRES_USER" "$POSTGRES_DB"' > "mesina-desktop-db-$(date +%Y%m%d-%H%M%S).sql"

# Back up uploaded icons and other user uploads
tar -czf "mesina-desktop-uploads-$(date +%Y%m%d-%H%M%S).tar.gz" uploads
```

Keep these backups outside the project directory and verify that the files are non-empty.

Before starting, ensure the persistent uploads bind mount is writable by the container's unprivileged `node` user (UID 1000). This changes ownership only; it does not remove or replace any uploaded files:

```bash
mkdir -p uploads
sudo chown -R 1000:1000 uploads
```

## 2. Configure the environment

Preserve your existing `.env` values, especially `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `APP_URL`, `SESSION_SECRET`, and all existing `OIDC_*` values. Do not replace your existing session secret during an ordinary upgrade because doing so invalidates current sessions. If the current value is still a `CHANGE_ME...` placeholder, replace it with a generated random secret; this will invalidate sessions but will not delete user or application data.

**Per-shortcut health URL environment variables are no longer required.** Do not add `EMAIL_HEALTH_URL`, `CRM_HEALTH_URL`, `SUPPORT_HEALTH_URL`, or similar variables. The monitor reads visible shortcuts from PostgreSQL, probes each shortcut's conventional `/api/health` endpoint first, and falls back to the shortcut URL. An administrator can optionally set a custom health endpoint for a shortcut in a future management extension; existing database `health_url` values are still honored.

For a **new installation only**, set a strong `ADMIN_PASSWORD` of at least 12 characters and a valid `ADMIN_EMAIL`. On an existing installation, the configured bootstrap password is not used to reset an existing account password.

If creating a new `.env`, generate secrets with:

```bash
openssl rand -hex 32   # PostgreSQL password
openssl rand -hex 48   # Session secret
```

Set `APP_URL` to the externally accessed dashboard URL. Set `TRUST_PROXY=true` when using a trusted reverse proxy or Cloudflare Tunnel that terminates HTTPS. Configure the Zitadel redirect URI as:

`https://YOUR_DASHBOARD_DOMAIN/api/auth/oidc/callback`

## 3. Build and start

```bash
docker compose config
docker compose up -d --build
docker compose ps
docker compose logs --tail=100 mesina-desktop
```

The application applies pending numbered migrations during startup. The v1.6.0 migration is additive and recorded in `schema_migrations`.

## 4. Verify

```bash
curl -fsS http://127.0.0.1:3000/api/health
```

Expected response includes `"status":"ok"`, `"database":"connected"`, and version `1.6.5`. Sign in using the existing local account or Zitadel. Verify global and personal shortcuts, layouts, weather cities, uploaded icons, and both service-health cards.

If a health card says **Not configured**, add its `*_HEALTH_URL` to `.env` and run `docker compose up -d` to apply the environment. If it says **Offline** or **Degraded**, check the URL from inside the dashboard container and inspect the target application's health endpoint.

## 5. Rollback

The migration is additive and does not remove existing data. To roll back the application image, restore the previous source release and rebuild it while retaining the same `.env`, PostgreSQL volume, and `uploads` directory. Do not delete the volume. If a database restore is required, stop application writes and restore the verified SQL backup according to your PostgreSQL recovery procedure.

## Features in v1.6.5

- Hybrid desktop launcher and Mesina service-health indicators.
- Direct new-window launching for Dashboard shortcuts; no embedded application tabs or iframes.
- Clicking a shortcut opens its URL in an embedded workspace tab; the parent dashboard URL remains unchanged.
- Reopening an already-open shortcut activates its existing tab. Duplicate destination URLs are also deduplicated.
- Close individual application tabs; closing the active tab returns to the previous tab or Dashboard.
- The bottom floating shortcut dock and floating application windows have been removed.
- Icon appearance preference.
- Expanded icon library with explicit OK confirmation; selecting an icon no longer closes or destroys the shortcut form.
- Search button and Ctrl/Cmd+K shortcut search.
- Administrator-only Add Global Shortcut action and user-facing Add Personal Shortcut action.
- Green online dot, grey checking/unknown dot, and red offline dot with the diagonal OFFLINE stamp for unhealthy services.
- Persistent drag-and-drop ordering for shortcuts.
- CRM and Unified Support health checks, performed by the server.
- Zitadel OIDC and existing local authentication.
- Admin-managed global shortcuts and user-managed personal shortcuts.
- PostgreSQL-backed sessions and per-user layouts.
- Docker healthcheck and production container running as the unprivileged `node` user.

## Security notes

- Keep `.env` private and restrict access to it.
- Never expose Docker socket access to the browser.
- Monitoring credentials are server-side only.
- SVG uploads are disabled in v1.6.0; previously uploaded files are left in place.
- The application should be exposed through HTTPS, preferably behind your existing trusted reverse proxy or tunnel.


## Automatic shortcut health monitoring (v1.6.5)

Every visible global or personal shortcut is monitored automatically. The server probes the shortcut URL and associates the result with that shortcut's database ID. No `EMAIL_HEALTH_URL`, `CRM_HEALTH_URL`, or other per-application environment variables are required. A shortcut may optionally store a custom `health_url` in the database when its health endpoint differs from its main URL. Checks run every 60 seconds with the `HEALTH_CHECK_TIMEOUT_MS` timeout (default 8000 ms). HTTP success or redirect responses are considered reachable; JSON health payloads containing `status` or `database` are also validated (`status: "ok"`, and `database: "connected"` when present). Unreachable destinations and unhealthy JSON responses display a diagonal red **OFFLINE** stamp across the shortcut icon.

## Logout and reverse-proxy origin validation

State-changing requests are validated against the public origin of the incoming request rather than the internal `APP_URL`. This supports a dashboard served through Nginx Proxy Manager while retaining same-origin protection. When using a reverse proxy that forwards the original host and protocol, set `TRUST_PROXY=true` and ensure the proxy forwards `Host` and `X-Forwarded-Proto`. The browser API client explicitly uses same-origin credentials for session requests and logout.


## Browser embedding compatibility

Mesina Desktop uses an iframe inside each workspace tab so the dashboard URL remains unchanged. Firefox and Safari enforce the same embedding security rules as other browsers. If a destination sends `X-Frame-Options: DENY` / `SAMEORIGIN` or a restrictive Content-Security-Policy `frame-ancestors` directive, the browser will refuse to display it inside the workspace. Mesina Desktop cannot override a destination site's framing policy from client-side code. To embed a site, configure that destination to allow the exact Mesina Desktop origin in `frame-ancestors` and remove incompatible `X-Frame-Options` headers. The tab displays an explanatory notice and an optional separate-open fallback when the destination cannot be embedded.

Example destination response policy (replace with the real desktop origin):

```http
Content-Security-Policy: frame-ancestors 'self' https://desktop.example.com
```

Do not broadly allow arbitrary origins. Review each application's authentication and cookie policy before enabling embedding.

## v1.6.6 upgrade notes

This release configures the Desktop application container to use AdGuard Home for DNS. The default is `192.168.1.2`, matching the Mesina Farms LAN DNS address. You can override it with `ADGUARD_DNS_IP` in `.env` if the resolver address changes. Existing `.env` files do not need a new mandatory variable; Docker Compose supplies the default.

Upgrade by backing up PostgreSQL and `uploads`, extracting the release over the application source (do not replace `.env` or persistent volumes), then running:

```bash
docker compose up -d --build
```

The Compose change recreates the Desktop container with AdGuard DNS. Verify from inside the container:

```bash
docker exec mesina_desktop node -e "require('node:dns').lookup('crm.mesina.farm',(e,a)=>console.log(e||a))"
docker exec mesina_desktop node -e "require('node:dns').lookup('support.mesina.farm',(e,a)=>console.log(e||a))"
```

DNS failures are shown as Unknown/grey rather than falsely labeling a reachable service Offline. A green Online indicator means the server-side check received a successful HTTP response. It does not guarantee that the remote site permits iframe embedding.

### Browser launch behavior

Earlier releases used direct cross-origin iframes and were blocked by the CRM and Support response policies. v1.6.8 replaces that path with an authenticated same-origin gateway; the legacy NPM frame-header snippets are no longer required for the dashboard's internal tabs. NPM must continue routing the CRM and Support hostnames to their existing upstreams.

## v1.6.10 direct shortcut launch

The workspace tab bar and embedded iframe layer have been removed. Clicking a global shortcut, personal shortcut, search result, or context-menu Open action launches the shortcut's configured URL in a new browser window/tab. Browser pop-up protection may require allowing pop-ups for the dashboard domain.

No database migration is required. Existing `.env`, PostgreSQL volume, users, shortcut records, layouts, and uploaded icons are retained. The authenticated same-origin gateway code and `GATEWAY_ALLOWED_HOSTS` setting are no longer used by the browser shortcut-launch flow; they may be left in an existing `.env` without affecting operation.
