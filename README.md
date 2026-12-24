# Mesina Desktop v1.6.4

Mesina Desktop is a self-hosted hybrid workspace: a desktop-style application launcher with floating windows, personal layouts, multi-city weather, Zitadel/OIDC sign-in, administrator-managed global shortcuts, personal shortcuts, and service-health cards for Mesina CRM and Mesina Unified Support.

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

Health monitoring is automatic. Mesina Desktop discovers visible global shortcuts and the signed-in user's personal shortcuts from PostgreSQL, then probes each shortcut's `/api/health` endpoint on the same origin. No per-service health URL or token variables are required in `.env`. Shortcuts with a nonstandard endpoint can use the existing per-shortcut `health_url` property, provided it stays on the same origin; otherwise the conventional endpoint is used. Health checks run from the Mesina Desktop container with an 8-second timeout by default; `HEALTH_CHECK_TIMEOUT_MS` can change the timeout.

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

Expected response includes `"status":"ok"`, `"database":"connected"`, and version `1.6.3`. Sign in using the existing local account or Zitadel. Verify global and personal shortcuts, layouts, weather cities, uploaded icons, and the online/offline indicators on global and personal shortcuts.

If a shortcut says **Degraded**, verify that the target application exposes `/api/health`. If it uses another path, enter that endpoint in the shortcut's optional Health URL field. If it says **Offline**, test connectivity from inside the dashboard container.

## 5. Rollback

The migration is additive and does not remove existing data. To roll back the application image, restore the previous source release and rebuild it while retaining the same `.env`, PostgreSQL volume, and `uploads` directory. Do not delete the volume. If a database restore is required, stop application writes and restore the verified SQL backup according to your PostgreSQL recovery procedure.

## Features in v1.6.0

- Hybrid desktop launcher with automatic per-shortcut health indicators.
- Floating app windows with drag, minimize, maximize, close, and open-in-tab controls. Some external applications may block iframe embedding; use the window's open-in-new-tab control for those services.
- Personal floating-window/tab preference and icon appearance preference.
- Persistent drag-and-drop ordering for shortcuts.
- Server-side health checks for all visible global and personal shortcuts.
- Zitadel OIDC and existing local authentication.
- Admin-managed global shortcuts and user-managed personal shortcuts.
- PostgreSQL-backed sessions and per-user layouts.
- Docker healthcheck and production container running as the unprivileged `node` user.

## Security notes

- Keep `.env` private and restrict access to it.
- Never expose Docker socket access to the browser.
- Health probes run server-side; no service health URLs or tokens are exposed to browsers.
- SVG uploads are disabled in v1.6.0; previously uploaded files are left in place.
- The application should be exposed through HTTPS, preferably behind your existing trusted reverse proxy or tunnel.


## Automatic shortcut health indicators (v1.6.4)

Every visible global shortcut and every personal shortcut belonging to the signed-in user is monitored automatically. The server derives `https://shortcut-host/api/health` from the shortcut URL. An optional shortcut-specific Health URL overrides this convention for applications that use a different health path.

- No `CRM_HEALTH_URL`, `SUPPORT_HEALTH_URL`, or other per-service environment variables are needed.
- Each shortcut receives its own status indicator, even when its name is customized.
- Newly added and edited shortcuts are picked up automatically on the next 60-second refresh.
- Removed shortcuts disappear from monitoring automatically.
- Health URLs are checked server-side and are never exposed in browser responses.
- If `/api/health` is missing, the monitor falls back to the shortcut URL itself. A responding service (including an authentication-protected page) is online; server errors or unhealthy JSON health payloads are degraded; connection failures and timeouts are offline.
- A non-success HTTP response is shown as degraded with its HTTP status.
- The optional `HEALTH_CHECK_TIMEOUT_MS` setting controls the probe timeout.
