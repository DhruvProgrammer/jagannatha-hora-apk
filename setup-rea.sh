#!/usr/bin/env bash
# Reproducible REA install for this workspace.
#
#   bash setup-rea.sh
#
# Installs (idempotently):
#   1. Node.js 24.22.3 at /opt/node24        (REA needs ^22.23.4 || ^24.22.1 || >=26.12.1)
#   2. procps (`ps`)                        (Linux owned-process prerequisite)
#   3. rea-agents@6.9.0 into ./node_modules (official npm build of morluto/rea)
#   4. ./bin/rea launcher + /usr/local/bin/rea symlink
#   5. ./rea source clone                   (docs, bridges, examples; optional)
#
# System-level steps 1/2/4 live outside the workspace, so re-run this script
# after a workspace restore. Set REA_SKIP_SOURCE=1 to skip the source clone.
set -euo pipefail

ROOT="$(cd "$(dirname "$(readlink -f "${BASH_SOURCE[0]}")")" && pwd)"
cd "$ROOT"

NODE_VERSION="v24.22.3"
NODE_PREFIX="/opt/node24"
REA_VERSION="6.9.0"

log() { printf '\n==> %s\n' "$1"; }

node_supported() {
  local bin="$1"
  [[ -x "$bin" ]] || return 1
  "$bin" -e '
    const [a,b,c] = process.versions.node.split(".").map(Number);
    const ge = (x,y,z) => a>x || (a===x && (b>y || (b===y && c>=z)));
    const ok = (a===22 && ge(22,23,4)) || (a===24 && ge(24,22,1)) || a>26 || (a===26 && ge(26,12,1));
    process.exit(ok ? 0 : 1);
  ' >/dev/null 2>&1
}

download() { # url dest — no curl/wget in this image, use node or python3
  local url="$1" dest="$2"
  if command -v curl >/dev/null 2>&1; then curl -fsSL "$url" -o "$dest"; return; fi
  if command -v wget >/dev/null 2>&1; then wget -qO "$dest" "$url"; return; fi
  if command -v node >/dev/null 2>&1; then
    node -e '
      const fs=require("fs");
      fetch(process.argv[1]).then(async r=>{
        if(!r.ok) throw new Error("HTTP "+r.status);
        fs.writeFileSync(process.argv[2], Buffer.from(await r.arrayBuffer()));
      }).catch(e=>{console.error(e.message);process.exit(1)});
    ' "$url" "$dest"
    return
  fi
  python3 - "$url" "$dest" <<'PY'
import sys, urllib.request
with urllib.request.urlopen(sys.argv[1]) as r, open(sys.argv[2], "wb") as f:
    f.write(r.read())
PY
}

log "1/5 Node.js runtime"
if node_supported "$NODE_PREFIX/bin/node"; then
  echo "already installed: $("$NODE_PREFIX/bin/node" --version)"
elif node_supported "$(command -v node || echo /nonexistent)"; then
  NODE_PREFIX="$(dirname "$(dirname "$(command -v node)")")"
  echo "system node is supported: $(node --version) ($NODE_PREFIX)"
else
  echo "installing Node.js $NODE_VERSION into $NODE_PREFIX"
  tmp="$(mktemp -d)"
  download "https://nodejs.org/dist/$NODE_VERSION/node-$NODE_VERSION-linux-x64.tar.gz" "$tmp/node.tar.gz"
  mkdir -p "$NODE_PREFIX"
  tar -xzf "$tmp/node.tar.gz" -C "$NODE_PREFIX" --strip-components=1
  rm -rf "$tmp"
  node_supported "$NODE_PREFIX/bin/node" || { echo "Node install failed" >&2; exit 1; }
  echo "installed: $("$NODE_PREFIX/bin/node" --version)"
fi
export PATH="$NODE_PREFIX/bin:$PATH"

log "2/5 procps (\`ps\`)"
if command -v ps >/dev/null 2>&1; then
  echo "already installed: $(ps --version 2>&1 | head -1)"
elif command -v apt-get >/dev/null 2>&1; then
  DEBIAN_FRONTEND=noninteractive apt-get update -qq
  DEBIAN_FRONTEND=noninteractive apt-get install -y -qq procps
else
  echo "warning: install procps manually; REA needs a procps-compatible ps on Linux" >&2
fi

log "3/5 rea-agents@$REA_VERSION (npm)"
npm install --no-audit --no-fund --loglevel=warn

log "4/5 launcher"
chmod +x "$ROOT/bin/rea"
if [[ -w /usr/local/bin ]]; then
  ln -sf "$ROOT/bin/rea" /usr/local/bin/rea
  echo "/usr/local/bin/rea -> $ROOT/bin/rea"
fi

log "5/5 source clone (docs, bridges, examples)"
if [[ "${REA_SKIP_SOURCE:-0}" == "1" ]]; then
  echo "skipped (REA_SKIP_SOURCE=1)"
elif [[ -d "$ROOT/rea" ]]; then
  echo "already present: $ROOT/rea ($(git -C "$ROOT/rea" rev-parse --short HEAD 2>/dev/null || echo 'snapshot copy, no .git'))"
else
  git clone --depth 1 https://github.com/morluto/rea.git "$ROOT/rea"
fi

log "Verify"
"$ROOT/bin/rea" --version
"$ROOT/bin/rea" mcp doctor | head -20 || true
echo
echo "Done. Try: rea --help | rea doctor | rea inspect-binary-hardening /bin/ls"
