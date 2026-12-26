#!/bin/bash
# Installed by the server administrator as a forced SSH command for game-publisher.
set -euo pipefail
[[ ${SSH_ORIGINAL_COMMAND:-} =~ ^publish\ ([a-f0-9]{40})\ ([a-f0-9]{64})$ ]] || exit 1
sha=${BASH_REMATCH[1]}
digest=${BASH_REMATCH[2]}
cd /var/www/second-game
umask 022
exec 9>.publish.lock
flock -w 45 9
stage=$(mktemp -d "actions.$sha.XXXXXXXX")
cleanup() {
  if [[ $(readlink current || true) != "$stage" ]]; then
    rm -rf -- "$stage"
  fi
}
trap cleanup EXIT

# Accept only the expected file contents, never archive paths, links or modes.
# Four full camera views add about 30 MiB. Keep the per-file limit for extraction.
(ulimit -f 40960; cat > "$stage/upload.tar")
ulimit -f 16384
echo "$digest  $stage/upload.tar" | sha256sum --check --status
for file in index.html game.js style.css server.cjs; do
  tar -xOf "$stage/upload.tar" -- "$file" > "$stage/$file"
  test -s "$stage/$file"
done
maps="$stage/assets/meihua"
tar -tf "$stage/upload.tar" > "$stage/files"
mkdir -p "$maps"
while IFS= read -r file; do
  [[ $file =~ ^assets/meihua/[esw]?([0-5][0-9]|overview|heights)\.webp$ ]] || continue
  [[ ! -e $stage/$file ]]
  tar -xOf "$stage/upload.tar" -- "$file" > "$stage/$file"
  test -s "$stage/$file"
done < "$stage/files"
# Older single-view packages contain no map directory and can still be rolled back to.
if grep -q '^assets/meihua/' "$stage/files"; then
  for direction in '' e s w; do
    test -s "$maps/${direction}overview.webp"
    test -s "$maps/${direction}heights.webp"
    compgen -G "$maps/${direction}[0-5][0-9].webp" >/dev/null
  done
fi
rm "$stage/upload.tar" "$stage/files"
grep -Fq "./game.js?v=${sha:0:12}" "$stage/index.html"
grep -Fq "./style.css?v=${sha:0:12}" "$stage/index.html"
chmod 755 "$stage"
/opt/second-game-node/bin/node --check "$stage/server.cjs"

# One rename publishes the complete release. Restore the previous link on failure.
previous=$(readlink current)
[[ $previous =~ ^release\.[a-f0-9]{40}$ || $previous =~ ^actions\.[a-f0-9]{40}\.[A-Za-z0-9]{8}$ ]]
ln -s "$stage" "$stage/next"
mv -Tf "$stage/next" current
check_site() {
  local file
  for file in index.html game.js style.css; do
    curl -fsS --max-time 5 "http://127.0.0.1/${file/index.html/}" | cmp "$stage/$file" - || return 1
  done
  for file in "$stage"/assets/meihua/*overview.webp; do
    [[ -f $file ]] || continue
    curl -fsS --max-time 5 "http://127.0.0.1/assets/meihua/${file##*/}" | cmp "$file" - || return 1
  done
  for attempt in {1..15}; do
    if curl -fs --max-time 2 http://127.0.0.1/healthz | grep -Fq "${sha:0:12}"; then
      return 0
    fi
    sleep 1
  done
  return 1
}
if ! check_site; then
  ln -s "$previous" "$stage/rollback"
  mv -Tf "$stage/rollback" current
  echo 'Local HTTP check failed; restored the previous release.' >&2
  exit 1
fi
echo "Published $sha"
if [[ "$previous" == actions.* ]]; then
  rm -f "$previous/index.html" "$previous/style.css" "$previous/game.js" "$previous/server.cjs"
  if [[ -d $previous/assets/meihua ]]; then
    rm -f "$previous"/assets/meihua/*.webp
    rmdir "$previous/assets/meihua" "$previous/assets"
  fi
  rmdir "$previous"
fi
