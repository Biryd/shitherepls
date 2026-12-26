#!/bin/bash
# Run once as root on the Linux x86_64 server. Inputs: Caddy release,
# second_game_deploy.pub and receive.sh. No GitHub token is needed here.
set -euo pipefail
trap 'echo "Setup failed at line $LINENO" >&2' ERR
export PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin
account=game-publisher
home=/home/game-publisher
web=/var/www/second-game
service=/etc/systemd/system/second-game.service
binary=/usr/local/bin/second-game-caddy
digest=5b8cb7faf8726a2028ad96a66e54e6e81e8f361bc6175e5d22bbd997cc5177fb
fail() { echo "Stopped: $*" >&2; exit 1; }

[[ $EUID == 0 && $(uname -m) == x86_64 ]] || fail "Requires Linux x86_64 and root"
ssh-keygen -lf second_game_deploy.pub
bash -n receive.sh
if ss -H -lnt 'sport = :80' | grep -q .; then
  fail "Port 80 is already in use"
fi
if [[ -e "$service" || -e "$binary" || -e "$web" || -e "$home" ]] || id "$account" &>/dev/null; then
  fail "A deployment path or account already exists"
fi
# Official Caddy v2.11.9 release. Verify it before installing.
if [[ ! -s caddy-linux.tar.gz ]]; then
  curl --proto '=https' --proto-redir '=https' -fLsS --max-time 90 -o caddy-linux.tar.gz \
    https://github.com/caddyserver/caddy/releases/download/v2.11.9/caddy_2.11.9_linux_amd64.tar.gz
fi
echo "$digest  caddy-linux.tar.gz" | sha256sum -c -
tar -xzf caddy-linux.tar.gz caddy
install -o root -g root -m 755 ./caddy "$binary"
"$binary" version
useradd -r -U -d "$home" -M -s /bin/bash "$account"
install -d -o root -g root -m 755 "$home" "$home/.ssh"
install -o root -g root -m 755 receive.sh "$home/receive.sh"
printf 'restrict,command="/bin/bash %s/receive.sh" %s\n' "$home" "$(cat second_game_deploy.pub)" > "$home/.ssh/authorized_keys"
chmod 644 "$home/.ssh/authorized_keys"
install -d -o "$account" -g "$account" -m 755 "$web" "$web/release.00000000"
ln -s release.00000000 "$web/current"
cat > "$service" <<'UNIT'
[Unit]
Description=Second game static website
After=network.target

[Service]
ExecStart=/usr/local/bin/second-game-caddy file-server --listen :80 --root /var/www/second-game/current
DynamicUser=yes
AmbientCapabilities=CAP_NET_BIND_SERVICE
CapabilityBoundingSet=CAP_NET_BIND_SERVICE
NoNewPrivileges=yes
ProtectSystem=strict
ProtectHome=yes
PrivateTmp=yes
Restart=on-failure

[Install]
WantedBy=multi-user.target
UNIT
if command -v restorecon >/dev/null; then restorecon -RF "$web" "$home" "$service" "$binary"; fi
systemctl daemon-reload
systemctl enable --now second-game.service
if command -v firewall-cmd >/dev/null && firewall-cmd --state >/dev/null 2>&1; then
  firewall-cmd --add-service=http
  firewall-cmd --permanent --add-service=http
fi
sleep 1
systemctl is-active second-game.service || { journalctl -u second-game.service -n 10 --no-pager; exit 1; }
ss -lntp 'sport = :80'
curl -sS -o /dev/null -w 'Local HTTP before publish: %{http_code}\n' http://127.0.0.1/
echo "SECOND_GAME_READY"
