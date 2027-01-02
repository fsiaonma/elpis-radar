<div align="center">

<img src="public/mark.svg" width="72" height="72" alt="AI Radar icon">

# AI Radar

**Read AI news, track public announcements and subscribe to ongoing research. Review the evidence behind each revision and compare models, API prices and open source projects.**

[![Workflow](https://github.com/fsiaonma/elpis-radar/actions/workflows/update-news.yml/badge.svg)](https://github.com/fsiaonma/elpis-radar/actions/workflows/update-news.yml)
![Node.js 22.12 or later](https://img.shields.io/badge/node-%E2%89%A5%2022.12-09ae78)
[![Built on Elpis 3.0.0](https://img.shields.io/badge/built%20on-Elpis%203.0.0-09ae78)](https://github.com/fsiaonma/elpis)
![60 sources](https://img.shields.io/badge/sources-60-09ae78)
![No server, no database](https://img.shields.io/badge/runs%20on-GitHub%20Actions%20%2B%20Pages-09ae78)

[Live Site](https://fsiaonma.github.io/elpis-radar/) · [Quick Start](#quick-start) · [How It Works](#how-it-works) · [Configuration](#configuration) · [Deployment](#deployment)

**English** · [简体中文](./README.zh-CN.md)

<a href="https://fsiaonma.github.io/elpis-radar/#career"><img src="docs/screenshots/topic.jpg" alt="AI Radar topic page with its current conclusions, confidence and evidence" width="900"></a>

</div>

## Elpis 3.0.0 · Merge duplicate news links

News ingestion → URL normalization → ranking

Two links to a story, one with tracking parameters. Tracking parameters and fragments do not split a story. Keep the first observation time.

[`radar.rank`](https://fsiaonma.github.io/elpis-radar/business.html) · [Rules](sdd/elpis-3/business.md) · [Implementation](lib/rank.mjs) · [Replay](scripts/business/replay.cjs)

From the repository root with Node.js 22.12+ and `@fsiaonma/elpis@3.0.0`, run the following checks. The replay uses synthetic data and a fixed model. It covers denial and answer correction. Production access and model quality need separate verification.

```sh
npm ci --ignore-scripts
npm run build:modules
npm run verify:impact
npm run verify:business
```

## Overview

AI Radar is built on [Elpis](https://github.com/fsiaonma/elpis) for developers, and especially for programmers moving into AI application work.

It checks 60 news sources every half hour. An AI editor judges each item for its use to a programmer moving into AI. The picks filter combines high-scoring stories with news selected for the daily digest. The same news is raw material for research. A long-running topic is owned by a Topic Agent that reads what is new, checks the original text, compares it with the judgments it already holds, and updates them only when the evidence is sufficient. Every change is recorded together with the evidence behind it.

The whole system runs on GitHub alone. Actions runs it on a schedule, the cognition state lives on the `radar-cognition` branch, Pages publishes the static site, and Secrets holds the model key. There is no server and no database.

> The site interface and the generated content are in Chinese. The header brand reads "AI 智探".

## Why AI Radar

An AI news feed tells you what happened today and forgets it tomorrow. AI Radar keeps a position and shows how it moved.

| | |
|---|---|
| **Judgments that persist** | Each topic has a structured dossier of core judgments, known facts, open hypotheses, conflicts and blind spots. Every run starts from the last one. |
| **Evidence is a verbatim quote** | A quote is registered only after the program finds it word for word in the source text. Its source, date and independent-source identity are stored with it. |
| **The model proposes, code decides** | Whether a change is written is decided by deterministic gates, and the gates can only make a conclusion more conservative. |
| **"Not enough evidence" is a valid result** | The agent may answer that nothing justifies an update. The run is recorded as unchanged. |
| **A full history** | Every change stores the old judgment, the new one, the reason, the evidence ids, the uncertainty and the reviewer's opinion. `git log` on the cognition branch is the version history. |

## Features

- **News feed.** The home page combines flash updates and regular news, newest first. Incident updates use the time of the latest change. The reader checks both channels automatically. The flash filter also shows original announcements that have since been merged into longer reports. Background checks show how many updates are waiting and keep your place until you choose to view them. The category bar stays at the top as you scroll. Choose all news, picks, flash updates, people, models, tools, open source or industry. Search within any filter. Use Tracking for individual events such as price drops or outages. Paper listings, per-commit builds and patch releases remain available in search and on source pages.
- **Tracking.** The radar, recent updates, public events and people share one overview. Expand an item in place or view updates from all subscriptions together. Only changes detected after subscribing trigger reminders. The reader groups overlapping alerts, distinguishes incident updates from translations and checks for research revisions. Codex announcements do not indicate individual account balances.
- **Daily archive.** Published every day at 08:00 Beijing time in three parts of 5 items each: industry hot list (heat on Zhihu, Baidu, Toutiao, Juejin, V2EX and Hacker News plus outlet count over the last 24 hours, refreshed hourly), GitHub hot list (the day's Trending chart, AI projects first), and models and engineering practice (ranked by the editor). The engineering list looks back 48 hours. Both news lists skip what earlier issues told, and take at most 2 items per source in a part. 30 issues are kept and each can be downloaded as Markdown.
- **Job trends.** The current conclusions of the long-running topic "programmer careers in the AI era", with confidence, supporting and opposing evidence, and the full record of how the judgment changed.
- **Programmer job trends.** Open roles at 8 overseas and 6 Chinese companies sorted into seven directions, the Indeed Hiring Lab software development index, and per-role advice.
- **[Model rankings](https://fsiaonma.github.io/elpis-radar/#models).** Compare the [Epoch AI Capabilities Index](https://epoch.ai/eci), Design Arena website preferences, Artificial Analysis coding agent scores, [Arena creative writing](https://arena.ai/leaderboard/chat/text/creative-writing) preferences, and [MirrorCode](https://epoch.ai/benchmarks/mirrorcode) long-running software tasks. The [OpenRouter catalog](https://openrouter.ai/api/v1/models) supplies design and coding scores and standard text API prices in USD per million tokens. The writing board keeps each reasoning setting and its official rank. Other boards show the best matched writing rank. Missing results remain unranked. Each board shows the top 30 with input and output prices alongside. Searches cover the full catalog and return up to 30 results with their original ranks. New models appear as the sources list them.
- **Open source trending.** The GitHub Trending daily list recorded every hour, 24 records kept, with the star change since the previous record.
- **Digest rankings.** Each edition also stores two lists in `latest.json` that the site does not show: what is hot (Zhihu heat, Hacker News points, star velocity of new repositories, number of outlets) and the best model and engineering items. Both look back 48 hours.
- **Articles.** A pick whose original page cannot be read or written up gives its place to the next best story of the same part. After the morning issue is made, `qwen4-max` (change it with `RADAR_ARTICLE_MODEL`) reads the original page of each pick and writes a short Chinese article from it, published as a static page under `read/`. Sentences with figures the page does not contain are cut, copied passages are dropped, and a pick whose page cannot be read gets a page with its summary and a link to the original.
- **Sharing.** Readers can generate a poster for an issue or article in their browser. Its QR code links back to the original page. No model call is needed.
- **Reader.** Search with `/`, bookmarks, followed sources, tracking alerts and dark mode. All of it is stored in the browser only.

| Today's picks | Open source trending |
|:---:|:---:|
| [![Today's picks](docs/screenshots/daily.jpg)](https://fsiaonma.github.io/elpis-radar/#daily) | [![Open source trending](docs/screenshots/trending.jpg)](https://fsiaonma.github.io/elpis-radar/#trending) |
| [News feed](https://fsiaonma.github.io/elpis-radar/#home) | Flash updates and regular news with automatic update checks |

## Live Site

**[fsiaonma.github.io/elpis-radar](https://fsiaonma.github.io/elpis-radar/)** is rebuilt by GitHub Actions and needs no install, account or key. Reading it makes no model calls.

| Page | What it shows |
|---|---|
| [Feed](https://fsiaonma.github.io/elpis-radar/#home) | News, picks and [past issues](https://fsiaonma.github.io/elpis-radar/#daily) |
| [Tracking](https://fsiaonma.github.io/elpis-radar/#tracking) | Public events and people |
| [Research](https://fsiaonma.github.io/elpis-radar/#labs) | Published topics, evidence and revisions |
| [Rankings](https://fsiaonma.github.io/elpis-radar/#models) | Models, API prices and open source projects |
| [Open source trending](https://fsiaonma.github.io/elpis-radar/#trending) | The hourly GitHub Trending record |
| [Job trends](https://fsiaonma.github.io/elpis-radar/#career) | The career topic's conclusions and evidence, with hiring data and per-role advice |
| [Cognition snapshot](https://fsiaonma.github.io/elpis-radar/cognition.json) · [Markdown index](https://fsiaonma.github.io/elpis-radar/news/index.md) | The same results as JSON and Markdown |

## Quick Start

Requires **Node.js 22.12** or later. No key is needed to collect news and browse.

```bash
git clone https://github.com/fsiaonma/elpis-radar.git
cd elpis-radar
npm ci
npm start
# open http://127.0.0.1:4187
```

The local server collects every 30 minutes while it runs and listens on the local machine only. On macOS you can also double-click `启动 AI Radar.command`.

Model calls are off by default. To run one round of research with any service compatible with Chat Completions:

```bash
npm run collect
RADAR_RESEARCH_API_KEY="your key" npm run research
RADAR_RESEARCH_API_KEY="your key" npm run research -- --topic programmer-career --force
```

Research sends the titles, excerpts and fetched page fragments of public news to that service and costs money. One round for one topic uses roughly 30,000 to 50,000 tokens.

### Commands

| Command | What it does |
|---|---|
| `npm start` | Start the local site. Flash collection runs about every 5 minutes and regular collection about every 30 minutes. `PORT=4190 npm start` changes the port |
| `npm run collect` | Collect once over the network and refresh the snapshot |
| `npm run daily` | Generate or complete the latest digest from the local cache |
| `npm run research` | Let the Topic Agents that are due run one round. Accepts `-- --topic <id>` and `--force` |
| `npm run brief` | Regenerate today's research brief only |
| `npm run trending` | Update the trending board for the current hour |
| `npm run build` | Rebuild the static snapshot from the existing cache |
| `npm run pages:offline` | Build `site/` from the local archive |
| `npm test` | Run the tests. They do not touch the network |

While the server is running, use the update button on the page instead of starting a second collection process.

## How It Works

The model proposes changes. The program decides whether they are written.

```mermaid
flowchart LR
    N[60 sources] --> P[Perceive<br/>score by topic scope]
    P --> A[Topic Agent<br/>reads, searches, reasons]
    M[(Cognition state<br/>radar-cognition branch)] --> A
    A --> E[Evidence<br/>verbatim quote check]
    E --> R[Reviewer agent<br/>does the quote support the change?]
    R --> G{Gates<br/>deterministic}
    G -- accepted --> M
    G -- blocked, recorded --> M
    M --> S[Static site<br/>GitHub Pages]
```

| Stage | What it does | Code |
|---|---|---|
| Perceive | Scores news against the topic's keyword scope, skips items already read, takes at most 3 per source, and quarantines suspected prompt injection | [perceive.mjs](lib/cognition/perceive.mjs) |
| Remember | Hands the agent last round's judgments, hypotheses, conflicts, blind spots and open questions. Details are read on demand with `recall_cognition` | [state.mjs](lib/cognition/state.mjs), [session.mjs](lib/cognition/session.mjs) |
| Research | The agent decides which originals to read and whether to search the archive, Hacker News or arXiv | [tools.mjs](lib/cognition/tools.mjs) |
| Verify | Evidence must be a verbatim quote. The program checks it against the source text before registering it | [evidence.mjs](lib/cognition/evidence.mjs) |
| Reason | For each existing judgment the agent answers keep, corroborate, extend, question, overturn or retract, with a reason | [topic-agent.ts](app/cognition/topic-agent.ts) |
| Evolve | A separate reviewer agent checks each quote against the change, then deterministic gates decide | [evolve.mjs](lib/cognition/evolve.mjs) |
| Reflect | The agent lists blind spots and questions for the next round. They become the next research tasks | [cycle.mjs](lib/cognition/cycle.mjs) |

**The gates.**

- No judgment changes without a quote registered in the current round.
- Confidence is capped by the number of independent sources: one source allows *low*, two allow *medium*, three or more allow *high*. The same domain, the same GitHub organisation or the same paper counts as one source.
- Overturning or retracting a judgment needs opposing evidence from at least 2 independent sources and the reviewer's agreement. Otherwise it is downgraded to *challenged* and the disagreement is recorded as a conflict. If the reviewer is unavailable, nothing can be overturned.
- A number in a statement must appear in the quotes it cites. A fact can only be supported by a quote marked as fact.

**The dossier.** Each topic keeps `state.json`, `evidence.json` and `runs.json` under `topics/<id>/`. The state holds the topic definition and goal, the core judgments with confidence and evidence on both sides, known facts, unverified hypotheses (inference, prediction or opinion), conflicting evidence, blind spots, the change history and the last run with its token use and blocked proposals.

**The research brief.** Its only material is the changes and facts registered in the period. A brief editor agent writes it, and every sentence must cite a material id. A sentence whose citation is missing, of the wrong type or inconsistent in its numbers is dropped, and a section with nothing valid stays empty. Without a model the brief is compiled directly from the material.

### Topics

One topic is researched at present: programmer careers in the AI era. [config/topics](config/topics) also holds five paused topics (AI coding, AI agents, the model landscape, AI-native applications and AI infrastructure). They carry `"enabled": false`, so they are neither researched nor shown on the site. Removing that line turns a topic back on. The site's job trends page shows the career topic only.

Adding a topic is one JSON file and no code change. At build time [topic-agents.mjs](scripts/topic-agents.mjs) generates one Elpis agent per file.

```json
{
  "id": "edge-ai",
  "title": "On-device AI",
  "definition": "Models running locally on phones and personal computers.",
  "goal": "Judge when on-device inference becomes the default choice.",
  "coreQuestions": ["Which tasks are already suited to the device?"],
  "scope": {
    "description": "On-device models, inference frameworks and chips.",
    "include": [{ "term": "on-device", "weight": 2 }, "edge"],
    "exclude": [],
    "excludeSources": ["arxiv-cv"]
  },
  "cadenceHours": 24,
  "priors": ["Optional: a starting view that enters the dossier as a hypothesis to verify"]
}
```

`cadenceHours` is the research interval, `scope.include` decides which news is relevant, and `enabled: false` turns a topic off.

**Your own questions and views.** Append entries to [config/research-input.json](config/research-input.json) with `type` set to `question`, `judgment` or `feedback` and `topic` set to a topic id or `*`. A human judgment is never treated as fact. It enters the dossier as an opinion and changes state only after the agent finds a quote. The two entries in the file are examples.

### Built on Elpis

The engine has no agent framework of its own. It runs on what Elpis provides.

| Elpis capability | Use |
|---|---|
| Job | [topic-research](app/jobs/topic-research.job.ts), [research-brief](app/jobs/research-brief.job.ts), [collect-news](app/jobs/collect-news.job.ts), [daily-report](app/jobs/daily-report.job.ts) and [github-trending](app/jobs/github-trending.job.ts), all started through `jobStart` |
| Module | [CognitionService](app/modules/cognition/cognition.service.ts) loads state, schedules agents and publishes. [RadarService](app/modules/radar/radar.service.ts) serves the timer, the command line and the Pages build |
| Agent | One `topic-<id>` per topic, plus [cognition-reviewer](app/agents/cognition-reviewer.agent.ts), [brief-editor](app/agents/brief-editor.agent.ts), [industry-analyst](app/agents/industry-analyst.agent.ts) and the [news-editor](app/agents/news-editor.agent.ts) that rates the news |
| Skill | [recall_cognition](app/skills/recall-cognition.skill.ts), [search_signals](app/skills/search-signals.skill.ts), [search_external](app/skills/search-external.skill.ts), [read_source](app/skills/read-source.skill.ts), [record_evidence](app/skills/record-evidence.skill.ts), [read_history](app/skills/read-history.skill.ts) |
| Orchestration | The Elpis plan, act, observe loop drives the research. The step limit comes from `ai.runtime.maxIterations` |
| Trace and evaluation | Each round's `runId`, step outline and `runAssertions` result are written to `runs.json` and can be compared with the local `.elpis/trace` |

## Configuration

Every model feature is off until its key is set. Keys belong in environment variables or GitHub Secrets, never in project files.

| Variable | Default | Purpose |
|---|---|---|
| `RADAR_RESEARCH_API_KEY` | – | Enables topic research and the research brief |
| `RADAR_RESEARCH_BASE_URL` / `RADAR_RESEARCH_MODEL` | Bailian Beijing region / `qwen-plus` | Any service compatible with Chat Completions |
| `RADAR_DAILY_API_KEY` | – | Enables the editor's verdict on news (worth reading, kind, Chinese title and reason) and the job trend reading with per-role advice |
| `RADAR_API_KEY` / `RADAR_MODEL` | – | Enables Chinese summaries for single news items, stored in `data/summaries.json` |
| `RADAR_BASE_URL` | `https://api.openai.com/v1` | Endpoint for the summaries. HTTPS or local HTTP only |
| `RADAR_AI_LIMIT` | `5` | Summaries per round, 0 to 30 |
| `RADAR_DEBUG` | – | Set to `1` to print raw errors in the terminal |
| `PORT` | `4187` | Local server port |

Research limits are set in [config/research.json](config/research.json).

| Setting | Default | Meaning |
|---|---|---|
| `maxTopicsPerRun` | 1 | Topics researched per run. The rest wait for the next one |
| `dailyTokenBudget` | 80000 | Token limit per Beijing calendar day. Research stops for the day once it is used |
| `minRunTokens` | 60000 | No new round starts when less than this is left for the day. It waits for the next day |
| `maxSteps` | 10 | Planning steps per agent |
| `maxToolCalls` / `maxReads` / `maxExternalSearches` | 14 / 3 / 2 | Tool calls, full-text reads and external searches per round |
| `runTimeoutMs` | 300000 | Time limit for one topic |
| `maxFailuresPerDay` | 2 | A topic pauses for the day after this many failures |
| `minIndependentForRevision` | 2 | Independent sources needed to overturn a judgment |

**Budget on Pages.** The meter applies a global limit of 520,000 tokens per Beijing calendar day. It also enforces separate limits of 45,000 for job analysis, 60,000 for news editing, 300,000 for feature articles, 80,000 for topic research, 20,000 for the briefing and 10,000 for trending projects.

Both limits apply before each request. A module cannot spend another module's unused allowance. The meter reserves estimated input plus the maximum output and settles against reported usage. A budget skip leaves the failure count unchanged. Check the Actions summary for usage and outstanding reservations. An interrupted run can lose its accounting, so reconcile charges with the provider and set a provider spending limit.

## Deployment

[Deployment guide (Chinese)](DEPLOY.md) · [Workflow](.github/workflows/update-news.yml)

[Radar Flash](.github/workflows/flash.yml) checks public X syndication, reset announcements, model listings, offers, price drops and incidents on its own five-minute schedule. The homepage reads the public `radar-flash` branch independently of the Pages build. Scheduled jobs check each other for stale archives and can trigger one recovery run. Public RSS, daily digests and labeled Hacker News links can still miss posts. GitHub schedules may run late. English updates are displayed in Chinese when available. Select 原文 to read the original text and 原帖 to open the X post. Run `npm run flash` locally for a single check of the source feeds.

The regular news schedule checks at minutes 7, 22, 37 and 52 of each hour. The second check in each UTC half-hour can pick up a missed collection. If the archive already shows a success for the current window, the run skips installation, collection, research and publication. When due, the workflow collects and deduplicates news and saves changes to the `radar-data` branch. Research is then triggered by relevant new items, human input or the Monday review, and its result is saved to the `radar-cognition` branch. The static site is published only after every check passes. Scheduled runs can be delayed.

To run your own copy:

1. Push the source to a repository of your own with `main` as the default branch.
2. In **Settings → Pages → Build and deployment → Source**, choose **GitHub Actions**.
3. Optional: add the repository secret `DASHSCOPE_API_KEY` (Bailian, Beijing region) to enable the editor's verdicts, the job reading and topic research. To use another provider for research, set the secret `RADAR_RESEARCH_API_KEY` and the variables `RADAR_RESEARCH_BASE_URL` and `RADAR_RESEARCH_MODEL`.
4. Open **Actions → AI Radar** and check the first run. The site address is usually `https://OWNER.github.io/REPO/`.

Without a key the site still collects and publishes the hiring charts and a basic digest ordered by score, and shows the cognition that ships in `data/cognition-seed`. A public repository makes the site, the source, the news archive and the cognition state public.

## Reliability and Safety

- **Idempotent.** A topic that is not yet due does not run. Read items are tracked by id, and evidence is deduplicated by a hash of URL and quote.
- **Failure recovery.** A failed round leaves the cognition untouched and the news unread, and the next round retries. Run records store a fixed failure category, never a raw model or API response.
- **Concurrency.** The workflow runs serially in one concurrency group. The cognition branch accepts fast-forward pushes only, so a run based on old state cannot overwrite a newer one.
- **Prompt injection.** External text is data. Collected items and fetched pages are filtered for sentences that look like instructions. The model cannot supply a URL: `read_source` accepts only listed source ids and rejects non-HTTPS addresses, IP literals and private networks.
- **Secrets.** Before state is written, a snapshot is published or a branch is pushed, the content is scanned for key formats and for the values of credential-like environment variables. A match stops the run.

## Data and Limits

- **Sources.** [lib/feeds.mjs](lib/feeds.mjs) configures 60 sources read through RSS, Atom, GitHub releases, official changelogs or public list endpoints. General outlets contribute only items whose title or summary mentions AI. Each source keeps at most 18 items per run.
- **Archive.** `data/cache.json` keeps about 30 days plus the latest record of each source, at most 5,000 records. A failing source keeps its history.
- **Tiers.** arXiv listings, llama.cpp per-commit builds and patch releases are background material. They can be searched and research reads them, but they stay out of the news list and the daily picks.
- **The editor's verdict.** [lib/editor.mjs](lib/editor.mjs) sends the new items of the last three days to the model in batches and judges each one once: a reading value from 0 to 3, a kind, a Chinese title, one sentence of fact and the reason to read it. From 2 upward an item counts as worth reading. This is a model's judgment and it can be wrong. The original title and excerpt can be opened in the detail view.
- **Deduplication and merging.** [lib/rank.mjs](lib/rank.mjs) merges items by normalised URL, explicit product version, and same-day identical title. Rewrites of one event by different outlets are recognised by the editor model and folded into one entry, which can miss some or merge wrongly.
- **Hiring data.** Overseas roles come from the [Ashby public job posting API](https://developers.ashbyhq.com/docs/public-job-posting-api), Chinese roles from company career sites, and the market index from [Indeed Hiring Lab](https://github.com/hiring-lab/job_postings_tracker) ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)). These are samples. They do not show hiring volume, and they do not represent the whole market of any country.
- **Generated text.** Citation and structure checks cannot guarantee that the model understood a source correctly. Release details and research claims should be read at the original link.

## Project Structure

```text
app/
  agents/            cognition-reviewer, brief-editor, industry-analyst, news-editor
  cognition/         topic agent definition and session
  jobs/              collect-news, daily-report, github-trending, topic-research, research-brief
  modules/           radar and cognition NestJS modules
  skills/            tools the agents call: recall, search, read, record evidence
config/
  topics/            one JSON file per topic
  research.json      research limits and budget
  research-input.json  human questions, judgments and feedback
lib/
  cognition/         perceive, state, evidence, evolve, cycle, brief, publish
  feeds.mjs          the 60 sources
  rank.mjs           deduplication, tiers and scoring
  editor.mjs         the editor's verdicts and merging of one event
  daily.mjs, trending.mjs, hiring*.mjs, market.mjs
public/              the static reader: index.html, app.js, styles, logos
scripts/             Pages build, research runner, archive, topic agent generation
data/                hand-curated items (empty by default) and the cognition seed from real research rounds
test/                parsers, deduplication, snapshots and the cognition gates
```

## Acknowledgements

AI Radar is an application repository. Jobs, agents, skills, orchestration and traces come from [Elpis](https://github.com/fsiaonma/elpis), the NestJS + Vue framework underneath.

The site mark and background art were made for this project. Product icons come from [Lobe Icons](https://github.com/lobehub/lobe-icons) under the [MIT licence](public/logos/LICENSE). Trademarks belong to their owners. Every news item links to its original.
