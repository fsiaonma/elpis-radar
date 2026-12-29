# radar.rank · 合并同一新闻的跟踪链接

跟踪参数和锚点不产生新条目。保留最早发现时间，改变业务参数则保留两条。

Tracking parameters and fragments do not split a story. Keep the first observation time.

## Decision

以 [store.mjs](../../lib/store.mjs) 调用的 [rank](../../lib/rank.mjs) 为依据。
[合成样例](../../scripts/business/sample.cjs) 只选择 feed-01，实际调用本项目业务函数，限定输出字段。
[独立断言](../../scripts/business/check.cjs) 按上述规则固定预期，修改前需复核业务含义。

在仓库根用 Node.js 22.12+ 执行 `npm ci --ignore-scripts`、`npm run build:modules` 和 `npm run verify:business`。
`node_modules/.bin/elpis capability show radar.rank` 查看声明。check-radar 为验收用 Skill 名称。声明不注册线上接口，离线校验不能证明生产授权或模型质量。
