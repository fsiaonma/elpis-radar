# 部署 AI Radar

工作流为独立的 GitHub 项目站点设计。新建公开仓库意味着网站、源码、资讯归档和认知状态均可公开访问。勿放入令牌、私有订阅地址、个人资料或内部文档。原来的日报项目无需任何改动。

## 首次启用

1. 在有仓库管理权限的个人或组织账号下创建一个名为 `elpis-radar` 的空仓库，默认分支为 `main`。不勾选 README 等初始化文件。
2. 将完整源码推到新仓库。保留隐藏目录 `.github`，工作流位于 [update-news.yml](.github/workflows/update-news.yml)。如果从 ZIP 开始，可在解压后含有 `package.json` 的目录使用下方命令。把 `OWNER` 替换为仓库所有者。
3. 在仓库设置中的 **Pages → Build and deployment → Source** 选择 **GitHub Actions**。检查组织策略允许使用 GitHub 官方 Actions、写入数据分支和部署 Pages。不要选用从分支直接发布 HTML 的模式。
4. 在 **Actions → AI Radar** 查看首次运行。如果首次推送时尚未启用 Pages，启用后再使用 **Run workflow** 选择 `main`。成功后打开部署任务提供的地址，通常为 `https://OWNER.github.io/elpis-radar/`。
5. 在「信息源」页确认最近成功时间和来源计数。网页的「检查更新」读取云端已经发布的数据。仓库管理员可在 Actions 手动发起新的一轮采集。

```sh
git init -b main
git add .github .gitignore README.md README.zh-CN.md DEPLOY.md docs package.json package-lock.json app config/config.default.js config/research.json config/research-input.json config/topics tsconfig.json data/curated.json data/cognition-seed lib public scripts server.mjs update.mjs test '启动 AI Radar.command'
git commit -m "Set up AI Radar and scheduled Pages deployment"
git remote add origin git@github.com:OWNER/elpis-radar.git
git push -u origin main
```

如果打开的是已经初始化并包含首次提交的工作目录，只需从添加远程仓库开始。不要把原有日报仓库设置为发布目标。

## Elpis 与模型配置

工作流检出 AI Radar，在仓库根目录执行 `npm ci`，从 npm 安装锁定的 [Elpis 3.0.0](https://www.npmjs.com/package/@fsiaonma/elpis/v/3.0.0)，然后编译并测试本站。升级框架时，先确认新版本已发布，再执行 `npm install --save-exact @fsiaonma/elpis@版本号`，通过测试后一起提交 `package.json` 和 `package-lock.json`。只有 `main` 上的工作流允许写入数据分支和发布 Pages。

要生成就业解读和程序员指南，在 AI Radar 仓库的 **Settings → Secrets and variables → Actions** 新建仓库密钥 `DASHSCOPE_API_KEY`。使用可访问 [北京地域千问接口](https://help.aliyun.com/zh/model-studio/base-url) 的密钥。只有采集步骤将它映射为 `RADAR_DAILY_API_KEY`。没有密钥也能采集并发布基础日报及就业图表。

- 每期成功一次后复用。失败次数随 `cache.json` 保存，定时任务最多尝试两次。单次分析最多两轮模型规划，包括可选的历史查询，分析超时为 180 秒。
- 解读中若只有部分建议或可选的观望说明不合格，系统保留能独立通过校验的建议，并重新校验整期解读。总结、就业报告、原文引用或所有建议未通过校验时，保留基础日报、可用的图表和上次有效解读。Actions 的警告会标明错误类型或接口状态码，不包含模型原始回复。
- `dist/` 存放编译后的 Job、模块、Agent 与 Skill，其中 `dist/agents/topics/` 由议题配置生成。上传目录为 `site/`，仅含允许公开的资源和数据。模型配置、Trace、运行日志和本机缓存均不在其中。
- `npm run collect` 和 `npm run daily` 共享 `data/cache.json`。Pages 命令独立使用 `.radar/cache.json`。两处缓存分别计算是否已解读，线上与本机不会自动相互覆盖。
- 就业样本与市场指数在当前期首次采集时抓取，成功后随日报归档。单项缺失时下轮补试一次。升级时仅对当前期缺少就业分析的旧指南尝试补充，不批量改写历史。部署后查看工作流摘要、`latest.json` 的 `daily[0].analysis.career`、`hiring` 和 `market`，并对照网页与下载文件。

## 议题研究

Topic Agent 的研究与采集在同一条工作流中运行，步骤顺序是：恢复 `radar-data`，恢复 `radar-cognition`，采集并研究，保存两个分支，发布 Pages。

- **密钥** 研究步骤读取 `RADAR_RESEARCH_API_KEY`，取自仓库密钥 `RADAR_RESEARCH_API_KEY`，只有未指定自定义服务地址时才回退到 `DASHSCOPE_API_KEY`。两者都没有时不调用模型，网站继续展示上次保存的认知。
- **模型** 默认是百炼北京地域的 `qwen-plus`。要换服务，在 **Settings → Secrets and variables → Actions → Variables** 新建 `RADAR_RESEARCH_BASE_URL` 和 `RADAR_RESEARCH_MODEL`，服务需兼容 Chat Completions 和工具调用。密钥只放在 Secrets 里。
- **首次运行** `radar-cognition` 分支不存在时，从仓库里的 `data/cognition-seed/` 开始，之后每次运行都从分支恢复。想从空白开始可以删除该目录。
- **节奏与费用** 每次运行最多研究 1 个到期议题。按重要新资讯、人工输入或周一复查触发。研究预算每天 8 万 Token，当日剩余不足 6 万时不再开始新一轮；额度用完记为跳过，不算失败。Pages 全局上限为 520,000 Token，同时按 [计量器](lib/meter.cjs) 的各模块额度限制。查看当日用量时使用最后一次成功保存的当日账本，不累加多次工作流中的日累计数。
- **失败时** 单个议题研究失败只影响该议题当轮，认知保持不变，Actions 中出现一条只含失败类别的警告。整个研究任务异常时，网站用已保存的认知照常发布资讯。保存认知分支失败时工作流失败，上一版网站继续可用，下一轮从分支上的状态重做。
- **查看结果** 每次运行的 Summary 列出各议题的结果和当日 Token 用量。`radar-cognition` 分支的提交历史是认知的版本记录，可以用 `git show radar-cognition~1:topics/programmer-career/state.json` 查看任一旧版本。
- **回滚** 认知分支只接受快进推送。需要回到旧版本时，由仓库管理员把分支重置到目标提交后再强制推送，工作流自身不会这样做。

## 实时快讯

[独立工作流](.github/workflows/flash.yml) 从每小时第 3 分钟起每 5 分钟计划检查一次，首次上线和采集代码改动时也会运行。可在 Actions → Radar Flash 手动补跑。先用 Node.js 22 内置模块采集并发布原文，再按需离线翻译。只在 main 运行，通过 GitHub 自带令牌快进写入 `radar-flash` 分支。快讯采集只写快讯分支。

两条定时任务会互相检查。快讯归档超过 10 分钟或常规资讯归档超过 45 分钟未更新时，另一条定时任务可以通过 GitHub 自带令牌触发一次补采。已有任务在运行、排队或近期尝试过时会跳过。快讯补采启动后再核对一次归档，常规补采沿用半小时窗口并设置 `without_models=true`，不传入模型密钥。仅独立的派发任务拥有 `actions: write`，不检出代码。手动任务、补采和代码推送不互相触发。两条定时任务同时延迟仍会出现空档。

- [Teapawt](https://teapawt.org/) 提供 X 公开 RSS。单个账号遇到 HTTP 403 后暂停 12 小时，再由下一轮采集重试。暂停期间保留错误和上次检查时间。快讯会核对作者、帖号和链接，去掉引用帖正文。[Follow Builders](https://github.com/zarazhangrui/follow-builders) 的每日 X 数据补充部分账号，超过 48 小时的快照不作为新数据。每个账号还会每小时最多查询一次 Hacker News 公开收录的原帖链接，核对域名、账号和帖号。社区标题只做人物动态，标明 HN 来源和收录时间，不识别为公告。按帖号去重，原帖内容优先。账号清单在 [lib/flash.mjs](lib/flash.mjs)，覆盖 OpenAI 的 @thsottiaux 和 @sama，以及 Anthropic 的 @DarioAmodei、@bcherny 和 @trq212。覆盖范围取决于第三方收录，可能缺帖或截断。按帖号与 [WhenReset](https://whenreset.app/api/) 合并，区分预告、公告和上游明确标记已到账的事件。实际可用额度以个人账户为准。
- OpenAI 和 Anthropic 公告以及 X 文本按规则识别专项事件。两家状态页按事件 ID 更新故障进展。[OpenRouter](https://openrouter.ai/models) 的平台上架时间与厂商发布时间分开标注。首次记录输入输出报价基线，随后按同一型号比较每百万 Token 的美元报价。价格变化时间为观测时间。同型号相同输入、输出报价变化相隔不足 24 小时，合并到首次提醒，展开可查看再次观测时间。回涨会更新报价基线，新的降价幅度仍单独提醒。免费上架记录只描述当时的报价。
- 英文快讯默认显示中文，点击「原文」在本页阅读原始内容，点击「译文」切回中文。点击「原帖」直达 X，其他消息点击「来源」访问原站。模型名称保留原名。机器翻译仅供参考，分类、状态和时间均取自原始数据。
- 翻译在 GitHub Actions 运行器本地完成，不使用付费接口或仓库密钥。只有缺少译文时才加载 [HY-MT1.5-1.8B](https://huggingface.co/tencent/HY-MT1.5-1.8B-GGUF) 和 [llama.cpp](https://github.com/ggml-org/llama.cpp/releases/tag/b13866)。首次下载约 1.2 GB，后续复用 Actions 缓存，每次核对 SHA-256。标题和正文不变时复用已有译文，更新后重译。每轮推理最多 100 秒，超时保留进度，未完成的正文先显示原文。翻译写入 `zh`，用 `translatedAt` 标记补译时间，不修改 `checkedAt`。本机 `npm run flash` 只做采集。
- 页面可见且位于情报、追踪、信息源或已有订阅时，浏览器约每分钟检查 GitHub Raw 上的 `flash.json`，每 5 分钟检查 Pages 上的 `latest.json`。在「信息源」页点「检查更新」可手动重新读取两份快照。实际新增取决于上游采集与发布。每次 Pages 部署另带一份可用的同源快照，浏览器采用较新版本。报价基线 `prices.json` 只留在公开数据分支。保留最近 30 天的事件和未恢复的故障，最多 250 条。Git 历史会保留更早的数据。
- 计划可能延迟或未触发。超过 15 分钟未检查时会显示延迟。部分来源失败时保留已有记录，全部失败时不发布。在「信息源」里展开「快讯来源与状态」检查各源状态，或对照 Actions 日志和数据分支的 `checkedAt`。本机 `npm start` 会独立采集快讯，每轮结束约 5 分钟后再采集。服务只提供公开的 `flash.json`。服务停止时可用 `npm run flash` 单次采集。

## Pages 追踪与研究订阅

- 页面直接读取发布快照。保留 `latest.json`、`flash.json`、`cognition.json`、每日 Markdown 和文章路径，Publisher 可继续读取相同字段。订阅与提醒不会写入发布文件。
- 公开规则匹配快讯分类、账号及 GitHub Release。以首次发现时间和状态更新时间中较晚的一项判断是否晚于订阅时间。按事件 ID 和状态版本去重，补译不触发新提醒。研究院按公开课题的修订轮次提醒，空跑和失败不触发。
- `radar:watch` 保存订阅时间和最近 50 条提醒。使用当前浏览器的 localStorage，清除站点数据会移除这些记录。没有登录、跨设备同步、后台通知或全站访客统计。
- 关闭网站时没有本机检查。下次打开只能补读仍在快照中的事件。公开 X 来源可能遗漏，订阅 Codex 公告不需要也无法读取个人额度。

## 自动运行

信息源页提示过期时，先核对 `latest.json` 的 `lastSuccess`、最近的 Actions 触发记录与两个归档分支。若已有运行，先查终态。若错过两轮且没有待执行任务，可在原工作流选择 `main`，勾选 `without_models` 后手动运行一次。此模式不向采集步骤提供模型密钥，保留同一并发组、半小时去重、归档校验及发布路径。未勾选时沿用原流程。`[static-only]` 仅重建静态页，不会刷新采集时间。完成后核对成功时间、版本、来源和条目，保留失败记录。未触发的具体原因需要平台侧证据。

- 同一工作流使用一条 `7,22,37,52 * * * *` 计划。每个 UTC 半小时有两次检查机会，避开整点。按实际运行时所在窗口判断，延迟到下一窗口时不追补历史批次。推送到 `main` 或手动触发沿用相同并发组。定时任务在突发高负载时可能延迟或未执行。公开仓库若 60 天没有活动，GitHub 可能停用定时工作流，需要在 Actions 中重新启用。
- 工作流使用 Node.js 22 和 GitHub 自动提供的仓库令牌。模型解读按上述配置启用。中文精选保存在 `data/curated.json`，普通来源持续更新原始标题与摘录。
- 先从独立的 `radar-data` 分支恢复唯一文件 `cache.json`，检查上次成功时间。当前窗口已成功时，普通检查跳过依赖安装、测试、认知归档恢复及后续工作。需要更新或静态重建时先安装依赖、运行测试。首次采集从空资料库开始，只读取各来源当前提供的内容。窗口首次成功会写入归档，即使文章没有变化。此分支不触发主分支部署工作流。旧版归档自动兼容。
- 工作流在每小时的首轮读取 GitHub Trending，失败后在下一轮重试。北京时间每天 08:00 后首次成功采集会生成过去 24 小时的今日精选（截止 08:00，不含截止时刻），并在 `site/news/` 发布 Markdown。若任务延迟，下一次正常运行可从已有文章补齐漏发的日报。完成采集的运行在 Summary 里列出本期日报和热榜更新时间。可在 Actions 搜索框输入 `event:schedule` 核对定时触发记录。
- 部分来源失败时保留旧记录。若全部失败、没有任何有效输入、归档无法恢复或成品校验失败，则工作流失败，上一版站点继续可用。可先查看 Actions 运行摘要与失败步骤。数据分支只允许正常向前提交，不覆盖已有其他文件的分支。
- 线上只发布 `site/` 中的静态文件，不对外开放采集 API。浏览器在打开时和页面可见期间约每五分钟读取同一目录的 `latest.json`。读取失败会保留现有快照。关注和收藏由每个浏览器单独保存。
- 资料库以近 30 天、每源最近记录和总量 5000 条为保留策略。Git 历史仍包含之前发布过的采集记录。

## 模型排行

每个半小时的首轮资讯采集并行读取 [Epoch AI ECI](https://epoch.ai/eci) 的两份 CSV、[Arena 官方公开数据集](https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset) 和 [OpenRouter Models API](https://openrouter.ai/api/v1/models)，无需模型密钥。上游自行决定发布评测的时间。CI 摘要列出六项覆盖量，网页「数据说明」列出各来源上次成功时间。来源故障、重复 ID 或某项数据量骤降至上次的一半以下时，保留该来源上一份数据，下一时段重试。

`radar-data` 归档保存 `cache.json` 的 `models` 字段。旧归档或首次离线构建从 [models-seed.json](data/models-seed.json) 启动。此文件由 [updateModels](lib/models.mjs) 提取公开字段、换算单价并四舍五入，时间为实际采集时间。Epoch AI 的 ECI 和 MirrorCode 数据按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 署名使用。写文章取自 Arena（CC BY 4.0）的 text_style_control/latest，仅提取 creative_writing 分类，保留原榜名次和发布日期，按厂商和型号关联。Design Arena 和 Artificial Analysis 的分数来自 OpenRouter 目录。离线发布不发起新请求。

## 本地验证

在项目根目录执行 `npm ci` 安装依赖。

```sh
npm test
npm run pages:offline
npm run pages
```

`pages:offline` 用已有归档生成静态站。后者真实访问公开来源，写入本地 `.radar/` 和 `site/`，不会推送 Git。使用本机 Node 服务时运行 `npm start`。Git 克隆后第一次直接打开 HTML 前先运行 `npm run build` 生成本机快照。

参考 [GitHub Pages 发布方式](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)、[自定义工作流](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages) 和 [定时任务限制](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule)。

## 半小时窗口和恢复

常规资讯由 `update-news.yml` 调度。快讯单独运行。常规定时任务每天计划检查 96 次，另有过期补采，最多 48 个采集成功窗口。跳过、采集成功、发布成功分别统计。定时和补采都未送达仍可能过期。按 UTC 整点与半点划分窗口，读取 radar-data 中最后成功时间，同一窗口的普通重试跳过采集、两次存档和 Pages 发布。新窗口采集成功即登记成功时间，即使没有新条目。信息源页可对照检出版本与采集时间。连续 60 分钟未成功时，信息源页提示过期，读到新数据后自动解除。

归档成功和发布成功分别核对。如果在写入归档后发布失败，先查原 Actions 运行与部署记录。核实两份归档后可重试失败的发布作业，或用带 `[static-only]` 的新提交显式重建。离线重建缺资讯归档时拒绝发布。不要为补发再启动采集进程。用 `npm run build:modules` 与 `node --test test/pages.test.mjs` 在本地裸库和临时目录验证。
