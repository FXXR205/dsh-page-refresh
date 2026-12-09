# SNAPSHOT

- 快照时间：2026-12-09 13:46（Asia/Shanghai）
- tag：v1.0.0
- 项目：dsh-page-refresh —— DSH Web GUI「刷新页面」插件（正式版 1.0.0，功能冻结）
- 包含：README.md、LICENSE、CHANGELOG.md、CONTRIBUTING.md、package.json、cordis.patch.yml、lib/（client.js、index.js）、tests/（7 组 + fixtures）、docs/（DESIGN.md、screenshots/）、.github/ISSUE_TEMPLATE/
- 不含：交接包-*.zip、.tmp/（本地 token）、tmpkeys/ 与 .ssh/（本机密钥）、fix-hosts-steampp.ps1、node_modules
- 安装：dsh plugin --profile desktop add link:<本目录>  → 重启 DSH
- 测试：node tests/all.mjs（7 组）
- 回档：git clone git@ssh.github.com:FXXR205/dsh-page-refresh.git && git checkout v1.0.0
- 策略【内部】：公开仓库只做兼容性更新；功能增强不同步到此库。

