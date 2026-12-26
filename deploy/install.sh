#!/bin/bash
# Run once as the server administrator from the reviewed deploy/ directory.
set -euo pipefail
[[ $EUID -eq 0 ]]
web=second-game.service
rooms=second-game-rooms.service
node=/opt/second-game-node/bin/node
caddy=/usr/local/bin/second-game-caddy
base=/var/www/second-game
receiver=/home/game-publisher/receive.sh
lib=/usr/local/lib/second-game-rooms
drop=/etc/systemd/system/second-game.service.d/30-rooms.conf
systemctl is-active --quiet "$web"
systemctl show "$web" -p ExecStart --value | grep -Fq "$caddy"
[[ -f $receiver && ! -L $receiver && -L $base/current && -s $base/current/index.html ]]
[[ ! -e $drop && ! -e /etc/systemd/system/$rooms && ! -e $lib ]]
bash -n receive.sh
"$node" --check gateway.cjs
"$caddy" validate --adapter caddyfile --config Caddyfile
exec 9>"$base/.publish.lock"
flock -w 45 9
curl -fsS --max-time 5 http://127.0.0.1/ | cmp "$base/current/index.html" -
if [[ ! -d /var/backups ]]; then install -d -m 755 /var/backups; fi
backup=$(mktemp -d /var/backups/second-game.XXXXXXXX)
echo "Backup $backup"
cp -p "$receiver" "$backup/receive.sh"
systemctl cat "$web" > "$backup/web.service"
restore(){
  echo "Installation failed, restoring previous web service" >&2
  systemctl status "$rooms" "$web" --no-pager -n 4 || :
  rm -f "$drop"
  systemctl daemon-reload
  systemctl restart "$web" || :
  systemctl disable --now "$rooms" || :
  rm -f "/etc/systemd/system/$rooms" "$lib/gateway.cjs" "$lib/Caddyfile"
  rmdir "$lib" || :
  systemctl daemon-reload
}
trap restore ERR
install -d -m 755 "$lib" "$(dirname "$drop")"
install -m 644 gateway.cjs Caddyfile "$lib"
install -m 644 "$rooms" "/etc/systemd/system/$rooms"
printf '[Service]\nExecStart=\nExecStart=%s run --config %s/Caddyfile --adapter caddyfile\n' "$caddy" "$lib" > "$drop"
systemctl daemon-reload
systemctl enable --now "$rooms"
systemctl restart "$web"
sleep 2
systemctl is-active --quiet "$rooms"
curl -fsS --retry 5 --retry-connrefused --max-time 6 http://127.0.0.1/ | cmp "$base/current/index.html" -
curl -sS --max-time 5 http://127.0.0.1/healthz | grep -F '"release"'
test "$(curl -sS --max-time 5 -o /dev/null -w '%{http_code}' http://127.0.0.1/server.cjs)" = 404
# Replace the forced command last, without writing through a symlink.
install -m 755 -o root -g root receive.sh "$backup/next"
mv -Tf "$backup/next" "$receiver"
trap - ERR
echo "Campus rooms installed. Homepage unchanged."
