#!/bin/bash
set -euo pipefail

DIR="$(cd "$(dirname "$0")" && pwd)"
LS="$HOME/Library/Application Support/Doubao/Local State"

echo "== 恢复豆包官方外观 =="
osascript -e 'tell application "Doubao" to quit' >/dev/null 2>&1 || true
for i in $(seq 1 30); do
  if ! pgrep -f "/Applications/Doubao.app/Contents/MacOS/Doubao" >/dev/null 2>&1; then break; fi
  sleep 0.5
done
sleep 1

if [ -f "$LS" ]; then
  python3 - "$LS" <<'PY'
import json, sys
p = sys.argv[1]
with open(p, "r", encoding="utf-8") as f:
    d = json.load(f)
b = d.get("browser", {})
lst = b.get("enabled_labs_experiments")
if isinstance(lst, list) and "extensions-on-chrome-urls" in lst:
    lst = [x for x in lst if x != "extensions-on-chrome-urls"]
    b["enabled_labs_experiments"] = lst
with open(p, "w", encoding="utf-8") as f:
    json.dump(d, f, ensure_ascii=False, separators=(",", ":"))
print("已移除 extensions-on-chrome-urls 开关")
PY
fi

open -a "/Applications/Doubao.app"
cat <<'EOF'

已移除实验开关。若已加载过扩展，可打开 doubaoapp://extensions 在「五档糖分进化 · 豆包皮肤」卡片上点「移除」，即可恢复官方外观。
EOF