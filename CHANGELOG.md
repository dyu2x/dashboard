# Changelog

## v1.6.10
- Fixed application startup crash caused by the workspace route referencing the authentication middleware before its initialization.
- Preserved direct new-window shortcut launching and existing data/deployment behavior.


## v1.6.10 – Direct New-Window Shortcut Launching
- Removes the integrated application tab bar and embedded workspace/iframe layer.
- Clicking any global or personal shortcut opens its configured destination URL in a separate browser window/tab.
- Search results and the shortcut context-menu Open action use the same direct-launch behavior.
- Retains shortcut records, PostgreSQL data, user accounts, layouts, uploaded icons, authentication, shortcut management, and automatic health monitoring.
- No database migration is required.

# Changelog

## v1.6.8 – Authenticated Same-Origin Application Gateway
- Replaces direct third-party iframe URLs with `/workspace/:shortcutId/` same-origin gateway URLs.
- Adds exact-host allowlisting through `GATEWAY_ALLOWED_HOSTS` (defaults to CRM and Support domains).
- Removes upstream frame-blocking headers on proxied responses and rewrites common root-relative HTML/CSS/JS references and same-origin redirects.
- Keeps the dashboard database, shortcut records, authentication, and existing tab behavior.
- Gateway is an initial compatibility layer: apps using complex OIDC callbacks, WebSockets, service workers, hard-coded absolute URLs, or advanced CSP may need application-specific proxy configuration.

## v1.6.7 – Cross-origin workspace embedding configuration

- Retains v1.6.6 DNS-aware shortcut health behavior and the existing single-tab-per-shortcut iframe workspace.
- Adds exact Nginx Proxy Manager Advanced configuration snippets for CRM and Unified Support, based on the response headers supplied by the operator.
- CRM policy changes `frame-ancestors 'none'` to allow the dashboard origin; Support policy changes `frame-ancestors 'self'` to allow the dashboard origin.
- Hides incompatible upstream `X-Frame-Options` headers while preserving the observed CSP directives.
- Includes verification, browser testing, authentication-cookie caveats, and rollback instructions.
- No database migration and no application authentication changes.

# Changelog

## v1.6.5 – Shortcut Management & Browser Compatibility Fix
- Fixed icon selection by keeping the shortcut form open and adding an explicit OK confirmation.
- Added more categorized icons.
- Restored Search and Ctrl/Cmd+K shortcut search.
- Added administrator-only Add Global Shortcut; personal shortcut creation remains available to users.
- Added green Online, grey Checking/Unknown, and red Offline status dots; retained the diagonal OFFLINE stamp.
- Health monitoring now probes `/api/health` first, follows redirects, and falls back to the shortcut URL.
- Added an iframe compatibility notice and optional separate-open fallback for sites that block embedding.
- No database migration required.

## v1.6.4 – Smart Shortcut Health & Logout Fix

- Replaced shortcut health dots with a diagonal red stamped `OFFLINE` label across unhealthy shortcut icons.
- Added automatic per-shortcut health monitoring for all visible global and personal shortcuts. The destination URL is probed by default; the existing optional `health_url` database field supports a custom health endpoint.
- Removed the need to configure `CRM_HEALTH_URL`, `EMAIL_HEALTH_URL`, `OFFICE_HEALTH_URL`, `SUPPORT_HEALTH_URL`, or `ROCKETCHAT_HEALTH_URL` in `.env`.
- Fixed reverse-proxy origin validation to compare state-changing requests with the public request origin instead of the potentially internal `APP_URL` value.
- Made browser API requests explicitly use same-origin session credentials and improved logout navigation after session destruction.
- No destructive database migration; existing PostgreSQL data and uploads are preserved.

# Changelog

## v1.6.3 – Integrated Tabbed Workspace
- Removed the floating bottom shortcut dock.
- Added a persistent Dashboard tab and integrated application tabs.
- Shortcut clicks open application URLs inside the Mesina Desktop workspace iframe, without navigating the parent dashboard URL.
- Reopening an already-open shortcut activates its existing tab; duplicate URLs are also deduplicated.
- Added close controls; closing the active app tab returns to the previous tab or Dashboard.
- Kept inactive app tabs mounted so their page state/session can remain available while switching tabs.
- Existing shortcut management, weather, SSO, and service-health indicators retained.

# Changelog

## 1.6.2 — Integrated application health indicators
- Removed the standalone Mesina Services health-monitoring section from the desktop.
- Added compact online, offline, degraded, and not-configured indicators directly to matching application icons.
- Expanded server-side health monitoring to CRM, Unified Support, Email, Office Docs, and Rocket.Chat.
- Added private server-side environment configuration for Email, Office Docs, and Rocket.Chat health endpoints and optional bearer tokens.
- Kept monitoring URLs and credentials on the server; browser clients receive only status, response timing, safe diagnostic detail, and service origin for shortcut matching.
- Preserved the existing 60-second polling interval and last known status during transient dashboard/API failures.
- No database migration or data reset is required.


## 1.6.1 — Private-network service monitoring
- Set CRM and Unified Support health-check defaults to their confirmed private LAN addresses and port 3000.
- Added configurable health-check timeout (8 seconds by default).
- Added actionable DNS, connection, timeout, and HTTP failure details to service status responses.
- Validate JSON health payloads when supplied, including `status: ok` and `database: connected`.
- Kept monitoring server-side; no CRM or Support public exposure is required.

## 1.6.0 — Hybrid desktop and stabilization
- Reconciled the release version across package metadata, UI title, health endpoint, admin summary and documentation.
- Added additive, tracked SQL migration `001_v1.6.0_stabilization.sql`; existing users, shortcut rows, layouts and icon files are retained.
- Removed fallback session secret and default administrator password behavior. First install now requires explicit credentials; existing administrator passwords are not overwritten.
- Added session ID regeneration at password and OIDC login, rolling five-hour server session lifetime, inactivity logout, login throttling, same-origin checks for state-changing requests and hardened security headers.
- Disabled SVG uploads to reduce script-injection risk; existing uploaded files are not deleted.
- Added authenticated, server-side health checks for Mesina CRM and Mesina Unified Support. Monitoring URLs and optional bearer tokens remain server-side.
- Added service health cards with manual refresh and 60-second polling.
- Added draggable floating application windows with minimize, maximize, close and open-in-new-tab controls.
- Added a per-user preference for floating windows or browser tabs and icon appearance.
- Implemented persistent drag-and-drop shortcut ordering.
- Added Docker healthcheck and reduced image build-time ownership work by avoiding recursive `chown` of the full application tree.
- Preserved the existing PostgreSQL volume, tables, Zitadel configuration, global/personal shortcuts, user layouts, and uploaded icon directory.

## 1.5.0 (source baseline)
- Added account menu and logout action.
- Added per-city timezone detection and live local clocks; city list persists per user.
- Wired bottom dock Home, Search, Shortcuts, and Settings actions.
- Added administrator user management to create accounts and promote/demote users.

## 1.4.1 (source package metadata)
- Added major city presets to the Add Weather City modal.


## v1.6.5 – Shortcut Management & Browser Compatibility Fix
- Fixed icon selection by keeping the shortcut form open while selecting an icon and adding an explicit OK confirmation.
- Added a larger categorized icon library.
- Restored Search button and Ctrl/Cmd+K shortcut search.
- Added administrator-only Add Global Shortcut control; personal shortcut creation remains available to all users.
- Added green Online, grey Checking/Unknown, and red Offline status dots; the diagonal OFFLINE stamp remains for confirmed failures.
- Health monitoring now probes `/api/health` first and falls back to the shortcut URL, follows redirects, and reports the checked URL.
- Added an in-tab notice for websites that block iframe embedding, with an optional separate-open fallback.
- No database schema migration is required.

## v1.6.6 – DNS-aware health monitoring and tab diagnostics
- Desktop container now uses the configured AdGuard DNS resolver (`ADGUARD_DNS_IP`, default `192.168.1.2`) so application hostnames resolve through the same LAN DNS service as the rest of the environment.
- DNS lookup failures (`ENOTFOUND`, `EAI_AGAIN`, etc.) are reported as Unknown (grey), not Offline (red). Red Offline is reserved for a resolved destination that is unreachable or times out.
- Existing application URLs, PostgreSQL data, uploads, user accounts, and shortcut records are retained; no database migration is required.
- Browser iframe restrictions remain enforced by Firefox/Safari. A destination that sends `X-Frame-Options: DENY/SAMEORIGIN` or a restrictive CSP `frame-ancestors` policy must explicitly permit `https://dash-board.mesina.farm` at its own reverse proxy/application. This release does not disable browser security or rewrite third-party application content.
