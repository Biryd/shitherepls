#!/bin/bash
# Runs as game-publisher. Only the three static game files are made public.
set -euo pipefail
source_dir=/var/lib/second-game-source
web=/var/www/second-game
sha=$(cat "$source_dir/revision")
[[ "$sha" =~ ^[a-f0-9]{40}$ ]]
previous=$(readlink "$web/current" || true)
[[ "$previous" != "release.$sha" ]] || exit 0

export PATH=/opt/second-game-node/bin:/usr/bin:/bin
export HOME=/var/lib/second-game-build
export npm_config_cache="$HOME/cache"
build=$(mktemp -d "$HOME/build.XXXXXXXX")
stage=$(mktemp -d "$web/staging.XXXXXXXX")
trap 'rm -rf -- "$build" "$stage"' EXIT
cd "$build"
tar -xf "$source_dir/source.tar"
npm ci --prefer-offline --no-audit --no-fund --ignore-scripts
npm run build
for file in index.html style.css game.js; do
  [[ -s "$file" && -f "$file" && ! -L "$file" ]]
  install -m 644 "$file" "$stage/$file"
done
sed -i "s|\./game.js\"|./game.js?v=${sha:0:12}\"|g; s|\./style.css\"|./style.css?v=${sha:0:12}\"|g" "$stage/index.html"
chmod 755 "$stage"
mv -T "$stage" "$web/release.$sha"
ln -s "release.$sha" "$web/.next-$sha"
mv -Tf "$web/.next-$sha" "$web/current"
echo "Published main $sha"
if [[ "$previous" =~ ^release\.([0-9a-f]{40}|00000000)$ ]]; then
  rm -f "$web/$previous/index.html" "$web/$previous/style.css" "$web/$previous/game.js"
  rmdir "$web/$previous"
fi
