#!/usr/bin/env bash
set -euo pipefail

# install.sh — клонирует upstream-проекты, применяет патчи, ставит npm-зависимости.
# Запускать ИЗ КОРНЯ репозитория premiere-ai-montage:
#     bash scripts/install.sh

REPO_DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )/.." && pwd )"
WORK_DIR="$( cd "$REPO_DIR/.." && pwd )"

ADB_MCP_REPO="https://github.com/mikechambers/adb-mcp.git"
PREMIERE_PRO_MCP_REPO="https://github.com/leancoderkavy/premiere-pro-mcp.git"

ADB_MCP_DIR="$WORK_DIR/adb-mcp"
PREMIERE_PRO_MCP_DIR="$WORK_DIR/premiere-pro-mcp"

echo "==> Repo:        $REPO_DIR"
echo "==> Work dir:    $WORK_DIR"

# --- pre-flight ---
command -v git >/dev/null  || { echo "ERROR: git not found. Install Xcode Command Line Tools: xcode-select --install"; exit 1; }
command -v node >/dev/null || { echo "ERROR: node not found. Install Node 20+: https://nodejs.org or 'brew install node'"; exit 1; }
command -v npm >/dev/null  || { echo "ERROR: npm not found (should come with node)"; exit 1; }

NODE_MAJOR=$(node -p "process.versions.node.split('.')[0]")
if [ "$NODE_MAJOR" -lt 20 ]; then
  echo "WARNING: Node.js $NODE_MAJOR detected, recommended 20+. Continuing anyway."
fi

# --- 1. clone adb-mcp ---
if [ -d "$ADB_MCP_DIR/.git" ]; then
  echo "==> adb-mcp already cloned at $ADB_MCP_DIR — pulling"
  git -C "$ADB_MCP_DIR" pull --ff-only || echo "(skip pull — local changes)"
else
  echo "==> Cloning adb-mcp into $ADB_MCP_DIR"
  git clone "$ADB_MCP_REPO" "$ADB_MCP_DIR"
fi

# --- 2. apply patches ---
PATCH="$REPO_DIR/patches/adb-mcp-removeVideoFilter.patch"
if [ -f "$PATCH" ]; then
  echo "==> Applying patch: $(basename "$PATCH")"
  if git -C "$ADB_MCP_DIR" apply --check "$PATCH" 2>/dev/null; then
    git -C "$ADB_MCP_DIR" apply "$PATCH"
    echo "    patch applied"
  else
    echo "    patch already applied or doesn't apply cleanly — skipping"
  fi
fi

# --- 3. clone premiere-pro-mcp (резервный вариант, опционально) ---
if [ -d "$PREMIERE_PRO_MCP_DIR/.git" ]; then
  echo "==> premiere-pro-mcp already cloned"
else
  echo "==> Cloning premiere-pro-mcp into $PREMIERE_PRO_MCP_DIR"
  git clone "$PREMIERE_PRO_MCP_REPO" "$PREMIERE_PRO_MCP_DIR" || echo "(non-critical — премьер-pro-mcp резервный)"
fi

# --- 4. npm install ---
for SUBDIR in mcp adb-proxy-socket; do
  TARGET="$ADB_MCP_DIR/$SUBDIR"
  if [ -f "$TARGET/package.json" ]; then
    echo "==> npm install in $SUBDIR"
    (cd "$TARGET" && npm install --silent)
  fi
done

# --- final hint ---
cat <<EOF

==================================================================
УСТАНОВКА БАЗОВЫХ ЧАСТЕЙ ЗАВЕРШЕНА.

Дальше вручную (см. SETUP.md, Часть 4):
  1. Запусти прокси:
        cd "$ADB_MCP_DIR/adb-proxy-socket"
        node proxy.js
  2. Установи UXP-плагин через Adobe UXP Developer Tools:
        $ADB_MCP_DIR/uxp/pr/manifest.json
  3. Подключи MCP к Claude:
        путь к серверу:  $ADB_MCP_DIR/mcp/index.js
==================================================================

EOF
