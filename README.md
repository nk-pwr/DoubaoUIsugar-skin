> **注意：这只是一个外观 UI 皮肤插件，仅用于界面装饰与交互体验，不会改变豆包真实的思考长度或底层模型。**

# 五档糖分进化 · 豆包客户端 UI 皮肤

一个为 **豆包桌面端（macOS）** 打造的轻量级 Manifest V3 扩展，在聊天输入框旁添加「思考强度」五档糖分进化胶囊与交互式像素矩阵滑块。

## 档位一览

| 档位 | 名称 | 资源文件 |
| :---: | :---: | :--- |
| 1 | 呆豆 | `assets/01-呆豆.png` |
| 2 | 乖豆 | `assets/02-乖豆.png` |
| 3 | 懂豆 | `assets/03-懂豆.png` |
| 4 | 学豆 | `assets/04-学豆.png` |
| 5 | 豆神 | `assets/05-豆神.png` |

支持鼠标拖拽、点击切换，以及键盘快捷键：`1`–`5`、`←`/`→`/`↑`/`↓`、`Home`/`End`、`Esc` 关闭浮层。

## 目录结构

```text
.
├── skin-ui/
│   ├── extension/                 # 豆包桌面端 MV3 扩展源码（未打包加载目录）
│   └── doubao-skin-extension.zip  # 豆包桌面端扩展压缩包（支持 UTF-8 中文文件名）
├── 安装五档糖分皮肤.command        # macOS 豆包桌面端一键开启扩展权限并引导安装
├── 恢复官方外观.command            # macOS 豆包桌面端移除实验开关
├── tiers.json                     # 档位元数据配置
├── LICENSE
└── README.md
```

## 安装使用（macOS 豆包桌面端）

1. 双击运行根目录下的 **`安装五档糖分皮肤.command`**（脚本会自动退出豆包、备份 `Local State` 并开启 `extensions-on-chrome-urls` 实验开关，同时复制 `skin-ui/extension` 路径到剪贴板）。
2. 在弹出的 `doubaoapp://extensions` 页面右上角开启 **「开发者模式」**。
3. 点击 **「加载已解压的扩展程序」**，按 `Command + Shift + G` 并粘贴路径，选中 `skin-ui/extension` 文件夹即可。
4. 完成后回到豆包对话窗口（若页面未自动刷新，可完全退出豆包后重开）。

> **注意事项**：
> - **请勿删除 `skin-ui/extension` 目录**：豆包加载的是未打包扩展的本地路径，删除会导致扩展失效。
> - **为什么最后一步需要手动点击**：Chromium 安全机制不允许脚本直接向 `Preferences` / `Secure Preferences` 写入未打包扩展，因此必须在扩展管理页手动授权加载一次。
> - **多 Profile 情况**：若豆包存在多个登录账号/Profile，请确保是在当前正在使用的豆包窗口打开扩展页进行加载。

## 恢复官方外观
1. 在 `doubao://extensions`（或 `doubaoapp://extensions`）页面找到「五档糖分进化 · 豆包皮肤」，点击 **「移除」**。
2. 双击根目录下的 **`恢复官方外观.command`** 清理 `Local State` 中的实验开关。

## License
MIT
