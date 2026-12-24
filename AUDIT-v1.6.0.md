# Mesina Desktop source audit and stabilization report

## Audited baseline

The uploaded archive contained `package.json` version 1.4.1, an HTML title showing 1.5.0, a health endpoint and admin summary hard-coded to 1.3.0, and a README describing 1.4.1. The archive includes an Express/Node application, PostgreSQL schema, browser UI, Dockerfile and Compose deployment.

## Findings addressed in v1.6.0

| Area | Source finding | v1.6.0 action |
|---|---|---|
| Versioning | Package, UI, API and documentation disagreed | Centralized version reads from package metadata and updated docs/UI |
| Startup security | Fallback session secret and fallback admin password were present | Required configured session secret; first-admin bootstrap is explicit and never resets existing passwords |
| Authentication | Session ID was not regenerated after successful login | Regenerate session on local and OIDC login |
| Session policy | Session lifetime and inactivity behavior were inconsistent with documented five-hour policy | Rolling five-hour cookie/session and browser inactivity logout with heartbeat |
| Login abuse | No login attempt throttling | Added per-IP in-process throttle |
| Browser security | Helmet CSP was disabled | Enabled a policy compatible with the existing inline UI and required external services |
| Request origin | No origin check for state-changing routes | Added same-origin validation when Origin is present |
| File uploads | SVG upload was accepted without sanitization | New SVG uploads disabled; existing uploads preserved |
| Monitoring | No live health integration for Mesina applications | Added server-side CRM and Support health probes |
| Launcher | Floating windows lacked useful controls and movement | Added draggable windows, minimize/maximize/close and open-in-new-tab |
| Shortcut positioning | Icons had `draggable=true` but no drag handlers | Added drag/drop reorder and per-user layout persistence |
| Build | Dockerfile recursively changed ownership of the entire app tree | Uses `COPY --chown` and changes ownership only on uploads directory |
| Deployment | No application healthcheck | Added Docker healthcheck |
| Database | Existing schema had no numbered migration ledger | Added `schema_migrations` and additive migration file |

## Data preservation

The migration uses `ALTER TABLE ... ADD COLUMN IF NOT EXISTS`, indexes, and a migration ledger. It does not issue `DROP`, `TRUNCATE`, table replacement, or destructive updates. Existing user password hashes, OIDC subjects, shortcut rows, layouts, weather city data stored in layouts, and uploads are retained. The Compose PostgreSQL service and named volume key are retained.

## Operational requirements

- Keep the existing `.env` and Compose project directory during upgrade so the existing volume name remains stable.
- Back up PostgreSQL and `uploads` before rebuilding.
- Configure `CRM_HEALTH_URL` and `SUPPORT_HEALTH_URL` with endpoints reachable from the dashboard container.
- Floating windows rely on iframe embedding. External services that send restrictive `X-Frame-Options` or CSP `frame-ancestors` headers must be opened in a new tab.

## Validation performed

- `npm run check`: passed (server and browser JavaScript syntax).
- `npm test`: passed (5 release safety tests).
- Docker Compose YAML parsed successfully with a YAML parser.
- Static review of the additive migration, environment handling, Dockerfile and upgrade instructions.
- Docker Engine/Compose are not available in this build environment, so an actual image build and container startup were not executed.

A live integration test against the user's production PostgreSQL, Zitadel, CRM and Unified Support instances cannot be performed from the uploaded source archive. Run the post-deployment verification commands in README.md before treating the upgrade as production-verified.


## Follow-up v1.6.1 monitoring update
The CRM and Unified Support health checks now default to the confirmed private LAN endpoints (`172.20.78.252:3000` and `172.20.78.254:3000`). Monitoring remains server-side. Timeout is configurable, and failures include a diagnostic detail. No database schema or application data changes were introduced by this update.
