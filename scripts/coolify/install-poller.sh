#!/usr/bin/env bash
# Installs the Mat deploy poller on the Coolify host. Run as root:
#   curl -fsSL https://raw.githubusercontent.com/Shtian/mat/main/scripts/coolify/install-poller.sh | bash
# Reuses the Coolify token from the inflation-station poller when there is one.
set -euo pipefail

APP_UUID="${APP_UUID:-f7en4gjr85bcofcrpczaedcx}"
RAW="https://raw.githubusercontent.com/Shtian/mat/main/scripts/coolify"
ENV_FILE=/etc/mat/deploy-poller.env
COOLIFY_URL="${COOLIFY_URL:-http://localhost:8000}"

[ "$(id -u)" = 0 ] || { echo "Run as root." >&2; exit 1; }

tmp="$(mktemp -d)"; trap 'rm -rf "$tmp"' EXIT
for f in deploy-poller.sh mat-deploy-poller.service mat-deploy-poller.timer; do
  curl -fsSL "$RAW/$f" -o "$tmp/$f"
done
install -m 755 "$tmp/deploy-poller.sh" /usr/local/bin/mat-deploy-poller
install -m 644 "$tmp/mat-deploy-poller.service" "$tmp/mat-deploy-poller.timer" /etc/systemd/system/
install -d -m 700 /etc/mat

token=""
[ -f "$ENV_FILE" ] && token="$(sed -n 's/^COOLIFY_TOKEN=//p' "$ENV_FILE")"
if [ -z "$token" ] && [ -f /etc/inflation-station/deploy-poller.env ]; then
  token="$(sed -n 's/^COOLIFY_TOKEN=//p' /etc/inflation-station/deploy-poller.env)"
  [ -n "$token" ] && echo "Using the Coolify token from the inflation-station poller."
fi
if [ -z "$token" ]; then
  read -rsp "Coolify API token (deploy permission): " token </dev/tty; echo
fi
token="${token%\"}"; token="${token#\"}"

code="$(curl -s -o /dev/null -w '%{http_code}' -H "Authorization: Bearer $token" "$COOLIFY_URL/api/v1/applications/$APP_UUID")"
case "$code" in
  200|403) ;;  # 403: valid token without read access, which deploys still work with
  *) echo "Coolify rejected the token for app $APP_UUID (HTTP $code)." >&2; exit 1 ;;
esac

umask 077
printf 'COOLIFY_TOKEN=%s\nCOOLIFY_APP_UUIDS=%s\nCOOLIFY_URL=%s\n' "$token" "$APP_UUID" "$COOLIFY_URL" > "$ENV_FILE"

systemctl daemon-reload
systemctl enable --now mat-deploy-poller.timer
systemctl start mat-deploy-poller.service
journalctl -u mat-deploy-poller -n 5 --no-pager
systemctl list-timers mat-deploy-poller.timer --no-pager
echo "Done. The first run records the current digest; the next new image deploys automatically."
