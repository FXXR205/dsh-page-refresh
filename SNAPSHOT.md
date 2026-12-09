# SNAPSHOT

- 快照时间：2026-12-08 23:40（Asia/Shanghai）
- tag：v0.2.0-page-refresh-20261208
- 项目：dsh-page-refresh —— DSH Web GUI「刷新页面」插件（当前 0.2.0）
- 包含：README.md、package.json、cordis.patch.yml、lib/（client.js、index.js）、tests/（7 组测试 + fixtures）、交接文档.md
- 不含：交接包-*.zip（打包件）、.tmp/（含本地 token，已排除）、fix-hosts-steampp.ps1（本机临时脚本）、node_modules
- 安装：`dsh plugin --profile desktop add link:<本目录>`
- 测试：`node tests/all.mjs`（7 组）
- 回档：`git clone git@github.com:FXXR205/dsh-page-refresh.git && git checkout v0.2.0-page-refresh-20261208`
- 现状：v0.2.0 已生效；尚有两个待修问题（正文右键「空白」判定选 A/B、右键菜单项缺图标），详见 交接文档.md 第 8 节
