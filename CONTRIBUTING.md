# 贡献指南

感谢关注 dsh-page-refresh！

## 开发

- 纯手写、无构建链；全部实现在 lib/client.js，宿主半侧在 lib/index.js。
- 改完代码需要**重启 DSH** 才会加载（client 半区改动即使 HMR 生效，样式/图标类也要刷新）。

## 测试

改动后请跑全部检查：

    node tests/all.mjs

（Node 环境。若在个别受限终端里 all.mjs 自 spawn 报错，也可逐个 node tests/<file>.mjs 运行。）

## 提交 PR

- 保持改动聚焦，一个 PR 一件事。
- 说明动机、改动点，并附上测试结果。
- 本项目以「兼容性」优先：跟随 DSH 官方更新保证可用；请尽量不要引入破坏性的用法改动。

## 反馈

用 Issue 提交 bug 或建议，尽量带上 DSH 版本、系统平台、复现步骤与截图。
