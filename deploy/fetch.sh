#!/bin/bash
# Runs as game-sync. The read-only deploy key stays outside the build account.
set -euo pipefail
cd /var/lib/second-game-source
umask 027
export GIT_TERMINAL_PROMPT=0
export GIT_SSH_COMMAND="ssh -F /dev/null -i $PWD/private/key -o IdentitiesOnly=yes -o BatchMode=yes -o HostKeyAlias=github.com -o StrictHostKeyChecking=yes -o UserKnownHostsFile=$PWD/private/known_hosts -o ConnectTimeout=12 -o ServerAliveInterval=10 -o ServerAliveCountMax=2"
if [[ ! -d private/repo.git ]]; then git init --bare -q private/repo.git; fi
fetch() {
  git --git-dir=private/repo.git fetch -q --depth=1 --no-tags \
    "ssh://git@$1/Biryd/shitherepls.git" refs/heads/main
}
fetch github.com:22 || fetch ssh.github.com:443
sha=$(git --git-dir=private/repo.git rev-parse --verify 'FETCH_HEAD^{commit}')
if [[ -f source.tar && -f revision && $(cat revision) == "$sha" ]]; then exit 0; fi
git --git-dir=private/repo.git archive "$sha" > source.tmp
mv -f source.tmp source.tar
echo "$sha" > revision
echo "Fetched main $sha"
