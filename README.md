> **注意：这只是一个外观 UI 皮肤插件，仅用于界面装饰与交互体验，不会改变豆包真实的思考长度或底层模型。**

# 五档糖分进化 · 豆包客户端 UI 皮肤

一个为 **豆包桌面端（macOS）** 打造的轻量级 Manifest V3 扩展，在聊天输入框旁添加「思考强度」五档糖分进化胶囊与交互式像素矩阵滑块。

---

## 实现原理（为什么要在豆包里装扩展？）

1. **豆包桌面端本质是定制版 Chromium 浏览器**：它的对话界面运行在内置浏览器的本地页面中（如 `chrome://doubao-chat/`、`chrome://doubao-agent-task/` 等）。
2. **外挂扩展，不改官方本体**：本插件不会修改 `Doubao.app` 安装包内的任何文件（避免破坏 macOS 应用签名或随更新失效），而是利用 Chromium 原生扩展机制，在页面加载时通过 `content.js` 和 `content.css` 动态挂载胶囊按钮、五档立绘与交互滑条。
3. **为什么需要手动点一次「加载已解压的扩展程序」**：
   - `安装五档糖分皮肤.command` 会先向 `~/Library/Application Support/Doubao/Local State` 写入 `extensions-on-chrome-urls` 实验开关，允许扩展注入豆包内部页面。
   - 但 Chromium 安全机制**禁止外部脚本直接修改 `Preferences` / `Secure Preferences` 来静默安装未打包扩展**，因此最后一步必须由用户在扩展管理页手动授权加载一次。一旦加载成功，后续打开豆包会自动生效；随时点「移除」即可 100% 恢复官方外观。

---

## 档位一览

| 档位 | 名称 | 资源文件 |
| :---: | :---: | :--- |
| 1 | 呆豆 | `assets/01-呆豆.png` |
| 2 | 乖豆 | `assets/02-乖豆.png` |
| 3 | 懂豆 | `assets/03-懂豆.png` |
| 4 | 学豆 | `assets/04-学豆.png` |
| 5 | 豆神 | `assets/05-豆神.png` |

支持鼠标拖拽、点击切换，以及键盘快捷键：`1`–`5`、`←`/`→`/`↑`/`↓`、`Home`/`End`、`Esc` 关闭浮层。

---

## 目录结构

```text
.
├── skin-ui/
│   ├── extension/                 # 豆包桌面端 MV3 扩展源码（未打包加载目录）
│   └── doubao-skin-extension.zip  # 豆包桌面端扩展压缩包（支持 UTF-8 中文文件名）
├── 安装五档糖分皮肤.command        # macOS 豆包桌面端一键开启扩展权限并引导安装
├── 恢复官方外观.command            # macOS 豆包桌面端移除实验开关
├── tiers.json                     # 档位元数据配置
├── AGENTS.md                      # 给 AI Agent 的执行与提示规范
├── LICENSE
└── README.md
```

---

## 操作说明（macOS 豆包桌面端）

1. **运行安装脚本**：双击仓库根目录下的 **`安装五档糖分皮肤.command`**（脚本会自动退出豆包、备份 `Local State`、开启 `extensions-on-chrome-urls` 开关，重启豆包打开 `doubaoapp://extensions`，并将 `skin-ui/extension` 路径复制到剪贴板）。
2. **开启开发者模式**：在打开的「扩展程序」页面右上角，打开 **「开发者模式」** 开关。
3. **加载扩展文件夹**：点击左上角 **「加载已解压的扩展程序」**，在弹出的文件选择框中按 `Command + Shift + G`，然后按 `Command + V` 粘贴路径并回车，选中 `extension` 文件夹后点击「选择」。
4. **验证生效**：回到豆包对话窗口，输入框上方/右侧会出现「思考强度」胶囊。如果旧标签页没立即显示，请完全退出豆包（`Command + Q`）后重新打开。

> **重要注意事项**：
> - **不要删除 `skin-ui/extension` 目录**：豆包加载的是未打包扩展的原始磁盘路径，删除或移动该文件夹会导致皮肤失效。
> - **多 Profile 账号注意**：如果豆包有多个 Profile（如 `Default`、`Profile 1`、`Profile 2`），请务必在**当前正在登录使用的那个豆包窗口**打开扩展页进行加载。

---

## 恢复官方外观

1. 在豆包中打开 `doubao://extensions`（或 `doubaoapp://extensions`），找到 **「五档糖分进化 · 豆包皮肤」**，点击 **「移除」**。
2. 双击运行根目录下的 **`恢复官方外观.command`**，清理 `Local State` 中的 `extensions-on-chrome-urls` 实验开关。

---

## 给 AI Agent / 自动化工具的执行说明

如果你是协助用户拉取或安装本仓库的 AI Agent，**不要一上来就默默跑脚本或只在跑完后敷衍一句“已完成”**；当用户提出要拉取/安装本仓库时，**在动手执行前（以及执行脚本后）**，都必须向用户清晰展示以下 4 项内容：

1. **原理与实现方式**：说明豆包桌面端本质是定制 Chromium，本插件通过 MV3 扩展动态注入 UI（不改 `Doubao.app` 本体，且仅修改外观，不改变真实思考长度），并解释为什么 Chromium 安全限制导致脚本无法自动落库未打包扩展。
2. **脚本会做什么 / 已经做了什么**：说明会（或已）修改 `Local State` 开启 `extensions-on-chrome-urls` 并打开 `doubaoapp://extensions`（同时把 `skin-ui/extension` 路径复制到剪贴板）。
3. **用户需要手动点击的步骤**（让用户明确知道去点哪里）：
   - 在当前正在使用的豆包窗口打开的扩展页右上角，打开 **「开发者模式」**；
   - 点击 **「加载已解压的扩展程序」**，按 `Command + Shift + G` → `Command + V` 粘贴 `skin-ui/extension` 路径 → 回车并点「选择」；
   - 完成后回到对话窗口（如未立即出现，按 `Command + Q` 完全退出豆包后重开）。
4. **保留目录提醒**：明确告知用户**不要删除克隆下来的 `skin-ui/extension` 目录**。

## License
MIT
