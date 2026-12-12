# Source this to put the workspace REA launcher and its Node runtime on PATH:
#   source env.sh
_REA_ROOT="$(cd "$(dirname "$(readlink -f "${BASH_SOURCE[0]}")")" && pwd)"
if [ -x /opt/node24/bin/node ]; then
  export PATH="$_REA_ROOT/bin:/opt/node24/bin:$PATH"
else
  export PATH="$_REA_ROOT/bin:$PATH"
fi
unset _REA_ROOT
