# Mesina Desktop v1.6.10 – Upgrade Instructions

This is an in-place application upgrade. It preserves the existing PostgreSQL volume and uploads directory.

## Before upgrading
- Back up the current application folder and PostgreSQL volume.
- Keep your current `.env` file. Do not regenerate `SESSION_SECRET` or database credentials.
- Do not delete the PostgreSQL volume.

## Install
1. Extract the ZIP to a temporary location.
2. Copy the release files into your **existing Mesina Desktop project directory**, overwriting application files but preserving its `.env`, `uploads/`, and existing Compose project directory/name. Do not start Compose from a newly named directory unless you deliberately keep the original Compose project name; otherwise Docker may create a different named database volume.
3. Ensure the existing `.env` contains (the Compose file also supplies this default if omitted):

```dotenv
GATEWAY_ALLOWED_HOSTS=crm.mesina.farm,support.mesina.farm
```

Add other exact HTTPS shortcut hostnames as comma-separated entries. Only approved hostnames can be opened inside internal tabs.

4. From your **existing project directory**, run:

```bash
docker compose build --no-cache
docker compose up -d
```

Do not run `docker compose down -v`. Keep the existing NPM Proxy Hosts and their upstream IP/port settings. Pi-hole/DNS should continue resolving the CRM and Support domains to NPM as it already does.

## Verify
```bash
docker logs --tail 100 mesina_desktop
docker exec mesina_desktop node -e "fetch('http://127.0.0.1:3000/api/health').then(async r=>console.log(r.status,await r.text()))"
```

Then sign in to `https://dash-board.mesina.farm` and open CRM and Support from their shortcuts in Safari and Firefox.

## Known compatibility limits
The gateway is authenticated and restricted to exact HTTPS hostnames. It strips upstream frame-blocking headers and rewrites common root-relative links, assets, and redirects. It does not yet transparently support all WebSocket traffic, OIDC callback patterns, service workers, or every framework's absolute URL strategy. Test both applications before relying on them for operational work. If an app needs a dedicated rewrite, retain the original shortcut URL for separate-window access while the compatibility is addressed.


## Shortcut launch behavior (v1.6.10)

The workspace tabs and iframe embedding have been removed. Clicking a shortcut opens its saved URL in a new browser window/tab. Allow pop-ups for the dashboard domain if the browser blocks the new window. No database migration is required; preserve the existing PostgreSQL volume and uploads directory.
