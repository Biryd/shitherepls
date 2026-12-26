#!/bin/bash
# Forced SSH command for the unprivileged game-publisher account.
set -euo pipefail
[[ ${SSH_ORIGINAL_COMMAND:-} == publish ]] || exit 1
cd /var/www/second-game
umask 022
stage=$(mktemp -d release.XXXXXXXX)
trap 'rm -f "$stage/upload.tar" "$stage/link"' EXIT
ulimit -f 16384
cat > "$stage/upload.tar"
for file in index.html style.css game.js; do
  # Read only file contents. Never extract archive paths or permissions.
  tar -xOf "$stage/upload.tar" -- "$file" > "$stage/$file"
  test -s "$stage/$file"
done
rm "$stage/upload.tar"
chmod 755 "$stage"
previous=$(readlink current || true)
ln -s "$stage" "$stage/link"
mv -Tf "$stage/link" current
if [[ $previous =~ ^release\.[a-zA-Z0-9]{8}$ && $previous != "$stage" ]]; then
  rm -f "$previous/index.html" "$previous/style.css" "$previous/game.js"
  rmdir "$previous"
fi
