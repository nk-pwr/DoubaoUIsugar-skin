#!/bin/bash
set -euo pipefail

DIR="$(cd "$(dirname "$0")" && pwd)"
EXT="$DIR/skin-ui/extension"
LS="$HOME/Library/Application Support/Doubao/Local State"
BK_DIR="$DIR/backup"
STAMP="$(date +%Y%m%d-%H%M%S)"

echo "== 五档糖分进化 · 豆包装备安装 =="
echo "扩展路径：$EXT"
[ -f "$EXT/manifest.json" ] || { echo "找不到扩展文件夹：$EXT"; exit 1; }

mkdir -p "$BK_DIR"

echo "[1/4] 退出豆包…"
osascript -e 'tell application "Doubao" to quit' >/dev/null 2>&1 || true
for i in $(seq 1 30); do
  if ! pgrep -f "/Applications/Doubao.app/Contents/MacOS/Doubao" >/dev/null 2>&1; then break; fi
  sleep 0.5
done
if pgrep -f "/Applications/Doubao.app/Contents/MacOS/Doubao" >/dev/null 2>&1; then
  echo "豆包还没退出，请手动 Cmd+Q 完全退出后重新双击本脚本。"
  exit 1
fi
sleep 1

echo "[2/4] 备份 Local State 并开启扩展页面权限…"
if [ -f "$LS" ]; then
  cp "$LS" "$BK_DIR/Local State.backup-$STAMP"
  python3 - "$LS" <<'PY'
import json, sys
p = sys.argv[1]
with open(p, "r", encoding="utf-8") as f:
    d = json.load(f)
b = d.setdefault("browser", {})
lst = b.get("enabled_labs_experiments")
if not isinstance(lst, list):
    lst = []
flag = "extensions-on-chrome-urls"
if flag not in lst:
    lst.append(flag)
b["enabled_labs_experiments"] = lst
with open(p, "w", encoding="utf-8") as f:
    json.dump(d, f, ensure_ascii=False, separators=(",", ":"))
print("已开启：", flag)
PY
else
  echo "未找到 Local State，跳过实验开关"
fi

echo "[3/4] 重新打开豆包并进入扩展页…"
open -a "/Applications/Doubao.app"
sleep 6
open -a "/Applications/Doubao.app" "doubaoapp://extensions" || true
printf '%s' "$EXT" | pbcopy

cat <<'EOF'

[4/4] 还差两步手动点击（Chromium 安全限制，必须由你点）：
  1. 在打开的「扩展程序」页右上角，打开「开发者模式」；
  2. 点「加载已解压的扩展程序」，在弹出的文件选择框按
     Command + Shift + G，Command + V 粘贴已复制的路径，回车选中 extension 文件夹，点选择。
  完成后回到豆包对话窗口，输入框上方就会出现五档糖分滑块。

恢复官方外观：双击「恢复官方外观.command」。
EOF