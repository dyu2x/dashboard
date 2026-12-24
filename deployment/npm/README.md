# Nginx Proxy Manager notes — Mesina Desktop v1.6.8

The v1.6.8 internal workspace uses a same-origin application gateway at `https://dash-board.mesina.farm/workspace/:shortcutId/`. Keep the existing NPM Proxy Hosts and upstream mappings for `crm.mesina.farm` and `support.mesina.farm`; the Desktop container reaches those hostnames through your existing DNS and NPM routing.

The older `CRM-Proxy-Host-Advanced.conf` and `Support-Proxy-Host-Advanced.conf` files are retained only as historical v1.6.7 examples. They are not required by the v1.6.8 gateway. Do not replace your current NPM Advanced configuration just to install v1.6.8.
