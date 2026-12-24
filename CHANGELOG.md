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


## 1.6.3
- Replaced fixed environment-based service monitoring with automatic per-shortcut health discovery.
- Global and personal shortcuts now receive independent indicators.
- Derives `/api/health` from each shortcut origin; optional per-shortcut health URL override remains supported.
- Removed per-service health URL/token variables from the Compose environment.

## 1.6.4
- Fixed same-origin request validation behind reverse proxies by validating the browser Origin against the incoming host/protocol rather than a potentially internal APP_URL.
- Set session cookie security to automatic so HTTPS-terminated reverse-proxy deployments retain OIDC session cookies.
- Removed the bottom-center desktop dock shortcuts.
- Wired the header Search button and Ctrl/Cmd+K shortcut to shortcut search.
- Added an administrator-only Add Global Shortcut button.
