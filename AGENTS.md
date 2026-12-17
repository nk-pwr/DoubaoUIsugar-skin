# Agent Instructions for DoubaoUIsugar-skin

当你在协助用户拉取、配置或安装本仓库的豆包 UI 皮肤插件时，请遵守以下规则：

1. **向用户解释清楚原理与边界**：
   - 这只是一个**纯外观 UI 皮肤插件**，不会改变豆包真实的思考长度或底层模型。
   - 豆包桌面端基于定制 Chromium，插件通过 MV3 扩展注入界面，不修改 `Doubao.app` 官方程序本体。
   - Chromium 安全限制不允许脚本直接修改 `Preferences` / `Secure Preferences` 来静默安装未打包扩展，因此最后一步必须由用户在界面上手动点击加载。

2. **自动执行脚本后，必须向用户展示清晰的手动操作清单**：
   运行 `安装五档糖分皮肤.command`（或手动写入 `extensions-on-chrome-urls` 并打开 `doubaoapp://extensions`）后，必须在回复中明确列出用户接下来需要点击的步骤：
   - 确认当前处于正在登录使用的豆包窗口（多 Profile 时尤为重要）；
   - 在 `doubaoapp://extensions` 页面右上角开启 **「开发者模式」**；
   - 点击 **「加载已解压的扩展程序」**，按 `Command + Shift + G` 后粘贴 `skin-ui/extension` 的绝对路径并选中；
   - 回到对话窗口查看「思考强度」胶囊（如未刷新，按 `Command + Q` 完全退出豆包后重开）。

3. **提醒用户保留目录**：
   - 明确告知用户**不要删除 `skin-ui/extension` 目录**，因为豆包加载的是未打包扩展的本地路径。
