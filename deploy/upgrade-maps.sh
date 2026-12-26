#!/bin/bash
# One-time upgrade from the original four-file receiver. Run from a reviewed deploy/ copy.
set -euo pipefail
[[ $EUID -eq 0 ]]
umask 077
base=/var/www/second-game
config=/usr/local/lib/second-game-rooms/Caddyfile
receiver=/home/game-publisher/receive.sh
web=second-game.service
rooms=second-game-rooms.service
caddy=/usr/local/bin/second-game-caddy

[[ -f $receiver && ! -L $receiver && -f $config && ! -L $config ]]
[[ -L $base/current && -s $base/current/index.html ]]
systemctl is-active --quiet "$rooms"
systemctl is-active --quiet "$web"
systemctl show "$web" -p ExecStart --value | grep -Fq "$config"
bash -n receive.sh
"$caddy" validate --adapter caddyfile --config "$PWD/Caddyfile"
exec 9>"$base/.publish.lock"
flock -w 45 9
if cmp -s Caddyfile "$config" && cmp -s receive.sh "$receiver"; then
  echo 'Map support already installed'
  exit 0
fi
# Stop on unreviewed configuration drift.
sha256sum --check <<EOF
1463c29afb1225df54b89e6d05ba376e0c33e48613b9dba9e7c490b348537cd8  $config
d726d0534dcadf14930b40cf53f51f9fd02675813d5c1ed8efc5233ee9da34ca  $receiver
EOF
health=$(curl -fsS --max-time 5 http://127.0.0.1/healthz)
curl -fsS --max-time 5 http://127.0.0.1/ | cmp "$base/current/index.html" -
backup=$(mktemp -d /var/backups/second-game-maps.XXXXXXXX)
echo "Backup $backup"
cp -p "$receiver" "$config" "$backup/"
restore() {
  trap - ERR
  echo 'Restoring the previous web configuration and receiver' >&2
  cp -p "$backup/Caddyfile" "$config"
  cp -p "$backup/receive.sh" "$receiver"
  systemctl restart "$web"
  exit 1
}
trap restore ERR
install -o root -g root -m 644 Caddyfile "$config"
systemctl restart "$web"
curl -fsS --max-time 5 --retry 4 --retry-connrefused http://127.0.0.1/ | cmp "$base/current/index.html" -
test "$(curl -fsS --max-time 5 http://127.0.0.1/healthz)" = "$health"
test "$(curl -sS --max-time 5 -o /dev/null -w '%{http_code}' http://127.0.0.1/server.cjs)" = 404
install -o root -g root -m 755 receive.sh "$backup/next"
mv -Tf "$backup/next" "$receiver"
trap - ERR
echo 'Map support installed, game version unchanged'
