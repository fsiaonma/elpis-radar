// Node 22+, no credentials. "url" is the reader-facing page; "feed" is polled by the server.
const official = '官方',
  code = '编程工具',
  models = '模型与 API',
  research = '研究',
  industry = '行业动态';
const source = (id, name, url, feed, category, kind = official, format = 'xml') => ({
  id,
  name,
  url,
  feed: feed || url,
  category,
  kind,
  format,
});
const releases = (id, name, repo, category = '开源项目', kind = '开源') => {
  const url = 'https://github.com/' + repo + '/releases';
  return { ...source(id, name, url, url + '.atom', category, kind, 'release'), repo };
};
const arxiv = (id, tag, name) =>
  source(
    'arxiv-' + id,
    'arXiv · ' + name,
    'https://arxiv.org/list/' + tag + '/recent',
    'https://rss.arxiv.org/rss/' + tag,
    research,
    research,
  );

export const SOURCES = [
  source(
    'deepseek',
    'DeepSeek',
    'https://api-docs.deepseek.com/zh-cn/updates/',
    null,
    models,
    official,
    'deepseek',
  ),
  source('openai', 'OpenAI', 'https://openai.com/news/', 'https://openai.com/news/rss.xml', models),
  source('anthropic', 'Anthropic', 'https://www.anthropic.com/news', null, models, official, 'anthropic'),
  source('spacexsi', 'SpaceX Super Intelligence', 'https://spacexsi.com/news', null, models, official, 'spacexsi'),
  source('cursor', 'Cursor', 'https://cursor.com/changelog', null, code, official, 'cursor'),
  source(
    'github-copilot',
    'GitHub Copilot',
    'https://blog.github.com/changelog/?label=copilot',
    'https://blog.github.com/changelog/feed/',
    code,
  ),
  source(
    'google-ai',
    'Google AI',
    'https://blog.google/innovation-and-ai/technology/ai/',
    'https://blog.google/innovation-and-ai/technology/ai/rss/',
    models,
  ),
  source(
    'deepmind',
    'Google DeepMind',
    'https://deepmind.google/blog/',
    'https://deepmind.google/blog/rss.xml',
    research,
  ),
  source(
    'huggingface',
    'Hugging Face',
    'https://huggingface.co/blog',
    'https://huggingface.co/blog/feed.xml',
    models,
  ),
  source(
    'ms-research',
    'Microsoft Research',
    'https://www.microsoft.com/en-us/research/blog/',
    'https://www.microsoft.com/en-us/research/feed/',
    research,
    research,
  ),
  source(
    'aws-ml',
    'AWS 机器学习',
    'https://aws.amazon.com/blogs/machine-learning/',
    'https://aws.amazon.com/blogs/machine-learning/feed/',
    models,
  ),
  source(
    'nvidia',
    'NVIDIA AI',
    'https://blogs.nvidia.com/blog/category/generative-ai/',
    'https://blogs.nvidia.com/blog/category/generative-ai/feed/',
    models,
  ),
  source(
    'techcrunch',
    'TechCrunch AI',
    'https://techcrunch.com/category/artificial-intelligence/',
    'https://techcrunch.com/category/artificial-intelligence/feed/',
    industry,
    '媒体',
  ),
  source(
    'theverge',
    'The Verge AI',
    'https://www.theverge.com/ai-artificial-intelligence',
    'https://www.theverge.com/rss/ai-artificial-intelligence/index.xml',
    industry,
    '媒体',
  ),
  source(
    'mit',
    'MIT News · AI',
    'https://news.mit.edu/topic/artificial-intelligence2',
    'https://news.mit.edu/rss/topic/artificial-intelligence2',
    research,
    research,
  ),
  source('qbitai', '量子位', 'https://www.qbitai.com/', 'https://www.qbitai.com/feed', industry, '媒体'),
  source('infoq', 'InfoQ 中文', 'https://www.infoq.cn/', 'https://www.infoq.cn/feed', industry, '媒体'),
  source(
    'jiqizhixin',
    '机器之心',
    'https://www.jiqizhixin.com/',
    'https://www.jiqizhixin.com/api/article_library/articles.json?sort=time&page=1&per=18',
    industry,
    '媒体',
    'jiqizhixin',
  ),
  source('36kr', '36氪', 'https://36kr.com/', 'https://www.36kr.com/feed', industry, '媒体'),
  source(
    'geekpark',
    '极客公园',
    'https://www.geekpark.net/',
    'https://mainssl.geekpark.net/api/v1/posts',
    industry,
    '媒体',
    'geekpark',
  ),
  source(
    'zhihu',
    '知乎热榜',
    'https://www.zhihu.com/hot',
    'https://api.zhihu.com/topstory/hot-lists/total?limit=50',
    industry,
    '媒体',
    'zhihu',
  ),
  // Community lists say what people are talking about, which publisher feeds cannot.
  source(
    'hackernews',
    'Hacker News',
    'https://news.ycombinator.com/',
    'https://hn.algolia.com/api/v1/search?tags=front_page&hitsPerPage=50',
    industry,
    '媒体',
    'hackernews',
  ),
  source('baidu', '百度热搜', 'https://top.baidu.com/board?tab=realtime', 'https://top.baidu.com/api/board?platform=wise&tab=realtime', industry, '媒体', 'baidu'),
  source('toutiao', '今日头条热榜', 'https://www.toutiao.com/', 'https://www.toutiao.com/hot-event/hot-board/?origin=toutiao_pc', industry, '媒体', 'toutiao'),
  source('juejin', '掘金热榜', 'https://juejin.cn/hot/articles', 'https://api.juejin.cn/content_api/v1/content/article_rank?category_id=6809637773935378440&type=hot', industry, '媒体', 'juejin'),
  source('v2ex', 'V2EX 热议', 'https://www.v2ex.com/?tab=hot', 'https://www.v2ex.com/api/topics/hot.json', industry, '媒体', 'v2ex'),
  source(
    'github-new',
    'GitHub 新项目',
    'https://github.com/trending?since=monthly',
    'https://api.github.com/search/repositories?sort=stars&per_page=50',
    '开源项目',
    '开源',
    'github-new',
  ),
  arxiv('ai', 'cs.AI', '人工智能'),
  arxiv('cl', 'cs.CL', '自然语言处理'),
  arxiv('cv', 'cs.CV', '计算机视觉'),
  releases('codex', 'Codex CLI', 'openai/codex', code, official),
  releases('claude-code', 'Claude Code', 'anthropics/claude-code', code, official),
  releases('gemini-cli', 'Gemini CLI', 'google-gemini/gemini-cli', code, official),
  releases('qwen', 'Qwen Code', 'QwenLM/qwen-code', code, official),
  releases('kimi', 'Kimi CLI', 'MoonshotAI/kimi-cli', code, official),
  releases('opencode', 'OpenCode', 'anomalyco/opencode', code),
  releases('cline', 'Cline', 'cline/cline', code),
  releases('goose', 'Goose', 'block/goose', code),
  releases('aider', 'Aider', 'Aider-AI/aider', code),
  releases('ollama', 'Ollama', 'ollama/ollama'),
  releases('langchain', 'LangChain', 'langchain-ai/langchain'),
  releases('langgraph', 'LangGraph', 'langchain-ai/langgraph'),
  releases('llamaindex', 'LlamaIndex', 'run-llama/llama_index'),
  releases('dify', 'Dify', 'langgenius/dify'),
  releases('n8n', 'n8n', 'n8n-io/n8n'),
  releases('open-webui', 'Open WebUI', 'open-webui/open-webui'),
  releases('vercel-ai', 'Vercel AI SDK', 'vercel/ai'),
  releases('vllm', 'vLLM', 'vllm-project/vllm'),
  releases('transformers', 'Transformers', 'huggingface/transformers'),
  releases('pytorch', 'PyTorch', 'pytorch/pytorch'),
  releases('mcp', 'MCP TypeScript SDK', 'modelcontextprotocol/typescript-sdk'),
  releases('openai-agents', 'OpenAI Agents SDK', 'openai/openai-agents-python'),
  releases('openai-python', 'OpenAI Python SDK', 'openai/openai-python'),
  releases('anthropic-sdk', 'Anthropic Python SDK', 'anthropics/anthropic-sdk-python'),
  releases('sglang', 'SGLang', 'sgl-project/sglang'),
  releases('mistral', 'Mistral Python SDK', 'mistralai/client-python'),
  releases('llamacpp', 'llama.cpp', 'ggml-org/llama.cpp'),
  releases('litellm', 'LiteLLM', 'BerriAI/litellm'),
  releases('pydantic-ai', 'Pydantic AI', 'pydantic/pydantic-ai'),
  releases('crewai', 'CrewAI', 'crewAIInc/crewAI'),
  releases('browser-use', 'Browser Use', 'browser-use/browser-use'),
];

const entities = {
  amp: '&',
  lt: '<',
  gt: '>',
  apos: "'",
  quot: '"',
  nbsp: ' ',
  rsquo: '’',
  lsquo: '‘',
  ldquo: '“',
  rdquo: '”',
  ndash: '–',
  mdash: '—',
  hellip: '…',
};
function decode(s) {
  return s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&(#(?:x[0-9a-f]+|\d+)|\w+);/gi, (raw, key) => {
      if (key[0] !== '#') return Object.hasOwn(entities, key) ? entities[key] : raw;
      const n = /^#x/i.test(key) ? parseInt(key.slice(2), 16) : Number(key.slice(1));
      return n > 0 && n <= 0x10ffff && !(n >= 0xd800 && n <= 0xdfff) ? String.fromCodePoint(n) : '';
    });
}
const removeScripts = (s) =>
  s.replace(/<(script|style|svg|noscript)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ').replace(/<!--[\s\S]*?-->/g, '');
const text = (s = '') =>
  decode(removeScripts(decode(s)).replace(/<[^>]{0,2000}>/g, ' '))
    .replace(/[\u200b\u200e\ufeff]/g, '')
    .replace(/\s+/g, ' ')
    .replace(/\s+([.!?,，。！：；])/g, '$1')
    .trim();

function field(s, tag) {
  return s.match(new RegExp('<' + tag + '(?:\\s[^>]*)?>([\\s\\S]*?)</' + tag + '>', 'i'))?.[1] || '';
}
function attr(tag, key) {
  const m = tag.match(new RegExp('(?:^|\\s)' + key + '\\s*=\\s*(?:"([^"]*)"|\'([^\']*)\')', 'i'));
  return m ? decode(m[1] ?? m[2]) : '';
}
function cleanUrl(href, base) {
  if (!href) return;
  try {
    const url = new URL(href.trim(), base);
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) return;
    for (const k of [...url.searchParams.keys()])
      if (/^(utm_.*|fbclid|gclid|mc_eid|mc_cid)$/i.test(k)) url.searchParams.delete(k);
    return url.href;
  } catch {
    return;
  }
}
function publishedTime(date) {
  if (!date) return;
  // Never substitute the fetch time for a missing publisher timestamp.
  const iso = date.match(/^\d{4}-\d{2}-\d{2}/)?.[0];
  if (iso && (Number.isNaN(Date.parse(iso)) || new Date(iso).toISOString().slice(0, 10) !== iso)) return;
  const ms = Date.parse(date);
  if (!Number.isNaN(ms) && ms >= Date.UTC(2000, 0)) return new Date(ms).toISOString();
}

// General technology outlets and the Zhihu hot list cover far more than AI.
const general = new Set(['infoq', '36kr', 'geekpark', 'zhihu', 'hackernews', 'github-new', 'baidu', 'toutiao', 'v2ex']);
// On these lists the news is that something is being talked about, whenever it was first written.
const listed = new Set(['zhihu', 'hackernews', 'github-new', 'baidu', 'toutiao', 'juejin', 'v2ex']);
const aiTopic =
  /(?:大模型|人工智能|智能体|生成式|英伟达|深度求索|千问|豆包|智谱|机器学习|多模态|推理框架|自然语言|模型训练|深度学习|具身智能|(?:^|[^a-z])(?:ai|aigc|llms?|mcp|agents?|gpt|agentic|rag)(?:$|[^a-z])|算力|芯片|马斯克|(?:^|[^a-z])(?:grok|gpus?|mitnc|llama|mistral|inference)(?:$|[^a-z])|codex|copilot|openai|chatgpt|deepseek|kimi|anthropic|claude|gemini|qwen|minimax)/i;
// 36氪 is a business wire: an AI mention in the body is usually a stock or funding note.
const onTopic = (src, row) =>
  !general.has(src.id) ||
  aiTopic.test(src.id === '36kr' ? row.title : row.title + ' ' + (row.summary || '').slice(0, 150));

const unstable =
  /(?:^|[.\s_/-]|\d)(?:alpha|beta|preview|pre-release|rc|canary|nightly|dev|next|snapshot|experimental|insiders?|pre|bleeding|unstable)(?:$|[.\s_/-]|\d)/i;

// Ignore moving tags and package-level releases repeated by monorepo publishing bots.
const auxiliary = {
  pytorch: /^(?!v?\d+\.\d+\.\d+$)/,
  n8n: /^(?:stable|latest|v\d+)$/,
  mcp: /^@modelcontextprotocol\//,
  qwen: /^sdk-typescript-/,
  kimi: /^kosong-/,
  cline: /^sdk\//,
  opencode: /^process-daemon-/,
  langgraph: /^checkpoint\w+==/,
};
function releaseEntry(src, title, tag, body, url, date) {
  if (!tag || unstable.test(tag) || unstable.test(title) || auxiliary[src.id]?.test(tag)) return;
  // Monorepo tags name one package. The product release is the unscoped tag.
  if (src.id === 'vercel-ai' && /^@/.test(tag)) return;
  if (
    src.id === 'vercel-ai' &&
    /^Patch Changes\b/i.test(body.replace(/^(?:##?\s*)?(?:what.s changed|release notes)[:\s]*/i, ''))
  )
    return;
  const version = tag.replace(/^rust-v/, '');
  const name =
    title && title !== tag && src.id !== 'mistral' ? title.replace(/^browser-use /i, '') : version;
  const summary = body
    .replace(/^Verify this release .*?(?=What.s new in )/i, '')
    .replace(/^Generated by Speakeasy CLI .*?Generated surface details /i, '')
    .replace(/^Package Version @modelcontextprotocol\/.*?Upgrade notes /i, '')
    .replace(/^pip install ['"]?browser-use==\S+\s*/i, '')
    .replace(/^(?:##?\s*)?(?:what.s changed|release notes|new features|changelog|changes)[:\s]+/i, '')
    .replace(
      /^(?:for v[\d.]+ by @gemini-cli-robot in #\d+ )?(?:chore\(release\): bump version to \S+ by @gemini-cli-robot in #\d+ )+/i,
      '',
    )
    .replace(/(?:Full Changelog\s*:|New Contributors|Checksums|SHA256|Compare changes)[\s\S]*$/i, '')
    .replace(/\s+by @[\w-]+ in (?:https?:\/\/github.com\/\S+|#\d+)/g, '')
    .replace(/https?:\/\/github.com\/\S+\/pull\/(\d+)/g, '#$1')
    .replace(/\s*\(\s*(?:#\d+|[a-f0-9]{7,10})\s*\)/g, '')
    .replace(/^[#*\s-]+/, '')
    .trim();
  return {
    title: name.toLowerCase().startsWith(src.name.toLowerCase()) ? name : src.name + ' ' + name,
    version,
    summary,
    url,
    date,
  };
}
export function parseXml(src, raw) {
  if (!/<(?:feed|rss|rdf:RDF)\b/i.test(raw)) throw new Error('未识别到 RSS / Atom');
  const result = [];
  for (const [, , entry] of raw.matchAll(/<(entry|item)\b[^>]*>([\s\S]*?)<\/\1>/gi)) {
    const alternate = [...entry.matchAll(/<link\b[^>]*>/gi)]
      .map((m) => m[0])
      .find((el) => attr(el, 'href') && ['', 'alternate'].includes(attr(el, 'rel')));
    const url = alternate
      ? attr(alternate, 'href')
      : text(field(entry, 'link')) || text(field(entry, 'guid'));
    const title = text(field(entry, 'title'));
    let date = text(
      field(entry, 'published') ||
        field(entry, 'pubDate') ||
        field(entry, 'dc:date') ||
        field(entry, 'updated'),
    );
    // InfoQ writes Beijing time and labels it GMT.
    if (src.id === 'infoq') date = date.replace(/\bGMT\b/, '+0800');
    let summary = text(
      field(entry, 'summary') ||
        field(entry, 'description') ||
        field(entry, 'content:encoded') ||
        field(entry, 'content'),
    );
    if (src.format === 'release') {
      const tag = url.split('/releases/tag/')[1]?.split(/[?#]/)[0];
      if (!tag) continue;
      let decoded;
      try {
        decoded = decodeURIComponent(tag);
      } catch {
        continue;
      }
      const release = releaseEntry(src, title, decoded, summary, url, date);
      if (release) result.push(release);
    } else {
      if (
        src.id === 'github-copilot' &&
        !/\b(?:copilot|ai agents?|agent mode|agent merge|mcp)\b/i.test(title + ' ' + url)
      )
        continue;
      if (!onTopic(src, { title, summary })) continue;
      if (src.id === 'theverge')
        summary = summary.replace(/\s*Read the full story (?:at|on) The Verge[.\s]*$/i, '');
      summary = summary.replace(/\s+The post .*? appeared first on [^.]+\.?$/i, '');
      if (src.id.startsWith('arxiv-')) {
        if (/Announce Type:\s*(?:replace|replace-cross|cross|withdraw)/i.test(summary)) continue;
        summary = summary.replace(/^arXiv:\S+\s+Announce Type:.*?Abstract:\s*/i, '');
      }
      // 36氪 tags every feed link with its own referral parameter.
      result.push({ title, summary, url: src.id === '36kr' ? url.replace(/\?f=rss$/, '') : url, date });
    }
    if (result.length >= 64) break;
  }
  return result;
}

// The changelog has one h2 per date, with a separate release headline below it.
function parseDeepseek(src, page) {
  const result = [];
  const html = removeScripts(page);
  const announcements = [...html.matchAll(/<a\b[^>]*>/gi)].map((m) => attr(m[0], 'href'));
  for (const block of html.split(/(?=<h2\b)/i)) {
    const date = text(field(block, 'h2')).match(/\d{4}-\d\d-\d\d/)?.[0];
    if (!date) continue;
    const hash = attr(block.match(/<h2\b[^>]*>/i)?.[0] || '', 'id');
    const title = text(field(block, 'h3') || field(block, 'strong') || field(block, 'p'));
    const summary = [...block.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)]
      .map((m) => text(m[1]))
      .filter((t) => t && t !== title && !/[：:]$/.test(t))
      .slice(0, 1)
      .join(' ');
    const slug = '/zh-cn/news/news' + date.slice(2).replaceAll('-', '');
    const article = announcements.find((href) => href.replace(/\/$/, '') === slug);
    result.push({ title, summary, date, url: article || src.url + '#' + (hash || '时间-' + date) });
  }
  if (!result.length) throw new Error('未识别到 DeepSeek 更新日志');
  return result;
}
// These sites retired their RSS feeds. The same public lists still back their own pages.
function parseJson(src, raw) {
  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    throw new Error('未识别到 JSON 列表');
  }
  const str = (v) => (typeof v === 'string' ? v : '');
  let rows;
  if (src.format === 'jiqizhixin') {
    rows = data?.articles?.map?.((a) => {
      // Listed in Beijing time, without a zone.
      const at = str(a?.publishedAt).match(/^(\d{4})\/(\d\d)\/(\d\d) (\d\d:\d\d)$/);
      return {
        title: text(str(a?.title)),
        summary: text(str(a?.content)).replace(/\.{3}$/, '…'),
        url: /^[\w-]+$/.test(str(a?.slug)) ? src.url + 'articles/' + a.slug : '',
        date: at ? `${at[1]}-${at[2]}-${at[3]}T${at[4]}:00+08:00` : '',
      };
    });
  } else if (src.format === 'geekpark') {
    rows = data?.posts?.map?.((p) => ({
      title: text(str(p?.title)),
      summary: text(str(p?.abstract)),
      url: Number.isSafeInteger(p?.id) ? src.url + 'news/' + p.id : '',
      date: str(p?.published_at),
    }));
  } else if (src.format === 'hackernews') {
    rows = data?.hits?.map?.((h) => ({
      title: text(str(h?.title)),
      summary: text(str(h?.story_text)),
      url: str(h?.url) || (/^\d+$/.test(str(h?.objectID)) ? src.url + 'item?id=' + h.objectID : ''),
      date: str(h?.created_at),
      heat: h?.points,
      comments: h?.num_comments,
    }));
  } else if (src.format === 'baidu') {
    // The mobile board nests its list and gives a place rather than a figure.
    const flat = (list) => (Array.isArray(list) ? list.flatMap((x) => (x?.word ? [x] : flat(x?.content))) : []);
    rows = flat(data?.data?.cards)
      .filter((x) => Number.isInteger(x.index))
      .map((x) => ({
        title: text(str(x.word)),
        summary: text(str(x.desc)),
        url: 'https://www.baidu.com/s?wd=' + encodeURIComponent(str(x.word)),
        heat: Math.max(1, 51 - x.index),
      }));
  } else if (src.format === 'toutiao') {
    rows = data?.data?.map?.((x) => ({
      title: text(str(x?.Title)),
      summary: '',
      url: /^\d+$/.test(str(x?.ClusterIdStr)) ? src.url + 'trending/' + x.ClusterIdStr + '/' : '',
      heat: Number(x?.HotValue),
    }));
  } else if (src.format === 'juejin') {
    rows = data?.data?.map?.((x) => ({
      title: text(str(x?.content?.title)),
      summary: text(str(x?.content?.brief)),
      url: /^\d+$/.test(str(x?.content?.content_id)) ? 'https://juejin.cn/post/' + x.content.content_id : '',
      heat: x?.content_counter?.hot_rank,
    }));
  } else if (src.format === 'v2ex') {
    rows = data?.map?.((x) => ({
      title: text(str(x?.title)),
      summary: text(str(x?.content)),
      url: str(x?.url),
      heat: x?.replies,
    }));
  } else if (src.format === 'github-new') {
    rows = data?.items?.map?.((r) => ({
      title: str(r?.full_name),
      summary: text(str(r?.description)),
      url: str(r?.html_url),
      date: str(r?.created_at),
      heat: r?.stargazers_count,
      // Stars a day since the repository appeared, so an old giant does not outrank a fast riser.
      velocity: Math.round(r?.stargazers_count / Math.max(1, (Date.now() - Date.parse(r?.created_at)) / 86_400_000)),
    }));
  } else {
    rows = data?.data?.map?.(({ target, detail_text } = {}) => {
      // Question IDs exceed the safe integer range, so read them from the API link.
      const id = target?.type === 'question' && str(target.url).match(/\/questions\/(\d+)$/)?.[1];
      return {
        title: text(str(target?.title)),
        summary: text(str(target?.excerpt)),
        url: id ? 'https://www.zhihu.com/question/' + id : '',
        date: Number.isSafeInteger(target?.created) ? new Date(target.created * 1000).toISOString() : '',
        // "384 万热度", in units of ten thousand.
        heat: Number(/([\d.]+)\s*万/.exec(str(detail_text))?.[1]) || undefined,
      };
    });
  }
  if (!Array.isArray(rows) || !rows.length) throw new Error('未识别到 ' + src.name + ' 列表');
  // When it reached the list. The archive keeps the first time it was seen there.
  if (listed.has(src.id)) rows = rows.map((row) => ({ ...row, date: new Date().toISOString(), listed: true }));
  return rows.filter((row) => onTopic(src, row));
}
const humanDate = /\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+\d{1,2},\s+20\d{2}\b/i;
function dateFrom(block) {
  const tag = block.match(/<time\b[^>]*>/i)?.[0] || '';
  const iso = attr(tag, 'datetime');
  if (iso) return iso;
  const label = text(block);
  const date = label.match(humanDate)?.[0];
  return date ? date + ' GMT' : label.match(/\b20\d\d-\d\d-\d\d\b/)?.[0];
}
function parseCursor(src, page) {
  const html = removeScripts(page);
  const result = [];
  const headings = [...html.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)];
  for (const [i, m] of headings.entries()) {
    const before = html.slice(Math.max(0, m.index - 1800), m.index);
    const anchors = [...(before + m[1]).matchAll(/<a\b[^>]*>/gi)].map((x) => attr(x[0], 'href'));
    const url = anchors.reverse().find((h) => /\/changelog\/.+/.test(h));
    if (!url) continue;
    const date = dateFrom(before.slice(Math.max(0, before.lastIndexOf('<time')))) || dateFrom(before);
    const section = html.slice(m.index + m[0].length, headings[i + 1]?.index);
    result.push({ title: text(m[1]), url, date, summary: text(field(section, 'p')) });
  }
  if (!result.length) throw new Error('未识别到 Cursor 更新日志');
  return result;
}
export function parseAnthropic(src, page) {
  const result = [];
  for (const [, row] of removeScripts(page).matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/gi)) {
    const date = dateFrom(row);
    if (!date) continue;
    const links = [...row.matchAll(/(<a\b[^>]*>)([\s\S]*?)<\/a>/gi)]
      .map((m) => ({ url: attr(m[1], 'href'), label: text(m[2]) }))
      .filter((l) => /\/(?:news|research)\/[^?#]+/.test(l.url) && l.label);
    const article = links[0];
    if (!article) continue;
    const summary = links.find((l) => l.url === article.url && l.label !== article.label)?.label || '';
    result.push({ title: article.label.replace(humanDate, '').trim(), date, url: article.url, summary });
  }
  if (!result.length) throw new Error('未识别到 Anthropic 新闻列表');
  return result;
}

// The news cards only list titles. The page's serialized posts include the release
// stage (e.g. Beta) and description. Read JSON only, never execute page scripts.
export function parseSpaceX(src, page) {
  const rows = new Map();
  const add = (slug, title, date, summary = '', badge = '') => {
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || typeof title !== 'string' || !text(title) ||
        typeof date !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(date) || !publishedTime(date) || rows.has(slug)) return;
    const stage = /^(?:beta|alpha|preview)$/i.test(badge) ? ' ' + badge : '';
    rows.set(slug, {
      title: text(title) + stage, summary: typeof summary === 'string' ? text(summary) : '',
      date, url: new URL('/news/' + slug, src.url).href,
    });
  };
  for (const [, payload] of page.matchAll(/<script\b[^>]*>\s*self\.__next_f\.push\((.*?)\)\s*;?\s*<\/script>/gis)) {
    if (!payload.includes('publishDate')) continue;
    let chunk;
    try { chunk = JSON.parse(payload)?.[1]; } catch { continue; }
    if (typeof chunk !== 'string') continue;
    for (const line of chunk.split('\n')) {
      if (!line.includes('"posts":')) continue;
      let posts;
      try { posts = JSON.parse(line.slice(line.indexOf(':') + 1))?.[3]?.posts; } catch { continue; }
      if (!Array.isArray(posts)) continue;
      for (const p of posts) if (p?.slug) add(p.slug, p.title, p.publishDate, p.description, p.titleBadge);
    }
  }
  for (const [, , card] of removeScripts(page).matchAll(/<(article|li)\b[^>]*>([\s\S]*?)<\/\1>/gi)) {
    const slug = attr(card.match(/<a\b[^>]*>/i)?.[0] || '', 'href').match(/^\/news\/([\w-]+)\/?$/)?.[1];
    if (slug) add(slug, field(card, 'h2'), attr(card.match(/<time\b[^>]*>/i)?.[0] || '', 'datetime'));
  }
  if (!rows.size) throw new Error('未识别到 SpaceX 官方新闻列表');
  return [...rows.values()];
}

// A versioned product announcement, not a partnership, review or third-party mention.
export function grokLaunch(title) {
  return /^Introducing (Grok[ -]?\d+(?:\.\d+)*(?: (?:Beta|Alpha|Preview))?)$/i.exec(title)?.[1];
}

function clip(s, max) {
  return s.length <= max
    ? s
    : s
        .slice(0, max - 1)
        .replace(/[\ud800-\udbff]$/, '')
        .trimEnd() + '…';
}
function normalize(src, rows) {
  const result = [],
    seen = new Set();
  for (const row of rows) {
    const url = cleanUrl(row.url, src.url),
      publishedAt = publishedTime(row.date);
    if (!url || !publishedAt || !row.title || seen.has(url)) continue;
    seen.add(url);
    result.push({
      sourceId: src.id,
      title: clip(row.title, 210),
      summary: clip(row.summary || '', 450),
      url,
      publishedAt,
      ...(row.version ? { version: row.version } : {}),
      ...(row.listed ? { listed: true } : {}),
      ...Object.fromEntries(
        ['heat', 'comments', 'velocity'].filter((k) => Number.isFinite(row[k]) && row[k] > 0).map((k) => [k, row[k]]),
      ),
    });
  }
  if (rows.length && !result.length) throw new Error('未找到带标题、原文链接与发布日期的记录');
  return result.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)).slice(0, listed.has(src.id) ? 50 : 18);
}

async function read(url, signal, limited) {
  const origin = new URL(url).origin;
  if (limited.has(origin)) throw new Error('该站点已限流，本轮暂停请求');
  // Repository search is tightly limited without a token. Actions provides one.
  const token = origin === 'https://api.github.com' && process.env.GITHUB_TOKEN;
  const res = await fetch(url, {
    signal,
    headers: {
      ...(token ? { authorization: 'Bearer ' + token } : {}),
      'user-agent': 'AI-Radar/1.0 (+RSS reader)',
      accept: 'application/rss+xml, application/atom+xml, text/html, application/json, */*',
    },
  });
  if (!res.ok) {
    if (res.status === 429 || (res.status === 403 && res.headers.get('x-ratelimit-remaining') === '0')) {
      limited.add(origin);
    }
    await res.body?.cancel();
    throw new Error('HTTP ' + res.status);
  }
  const chunks = [];
  let bytes = 0;
  for await (const chunk of res.body) {
    bytes += chunk.byteLength;
    if (bytes > 10_000_000) throw new Error('单次响应超过 10 MB');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}

async function collectOne(src, signal, limited) {
  let feed = src.feed || src.url;
  if (src.format === 'github-new') {
    const since = new Date(Date.now() - 30 * 86_400_000).toISOString().slice(0, 10);
    feed += '&q=' + encodeURIComponent(`created:>${since} stars:>1000`);
  }
  let rows;
  try {
    const raw = await read(feed, signal, limited);
    if (src.format === 'deepseek') rows = parseDeepseek(src, raw);
    else if (src.format === 'cursor') rows = parseCursor(src, raw);
    else if (src.format === 'anthropic') rows = parseAnthropic(src, raw);
    else if (src.format === 'spacexsi') rows = parseSpaceX(src, raw);
    else if (['jiqizhixin', 'geekpark', 'zhihu', 'hackernews', 'github-new', 'baidu', 'toutiao', 'juejin', 'v2ex'].includes(src.format)) rows = parseJson(src, raw);
    else rows = parseXml(src, raw);
  } catch (err) {
    if (
      src.format !== 'release' ||
      signal.aborted ||
      limited.has(new URL(feed).origin) ||
      err.cause?.code === 'ENOTFOUND'
    )
      throw err;
  }
  // A fast-moving repository's Atom feed may contain only prereleases.
  if (src.format === 'release' && !rows?.length) {
    const latest = JSON.parse(
      await read('https://api.github.com/repos/' + src.repo + '/releases/latest', signal, limited),
    );
    if (latest.draft || latest.prerelease) return [];
    const item = releaseEntry(
      src,
      text(latest.name || ''),
      latest.tag_name,
      text(latest.body),
      latest.html_url,
      latest.published_at,
    );
    rows = item ? [item] : [];
  }
  return normalize(src, rows);
}

export async function collect({ sources = SOURCES, timeout = 10000, concurrency = 6, signal } = {}) {
  const batches = [],
    status = [];
  // The majority of our sources share github.com. Don't send all workers to
  // that host at once, or retry a limited origin until the next scheduled poll.
  const limited = new Set();
  const queue = sources.map((src, i) => ({ src, i }));
  let activeReleases = 0;
  const count = Math.min(sources.length, Math.max(1, Math.floor(concurrency) || 1), 16);
  async function worker() {
    while (queue.length) {
      signal?.throwIfAborted();
      const index = queue.findIndex(({ src }) => src.format !== 'release' || activeReleases < 2);
      if (index < 0) return;
      const [{ src, i }] = queue.splice(index, 1);
      if (src.format === 'release') activeReleases++;
      try {
        const deadline = AbortSignal.timeout(timeout);
        batches[i] = await collectOne(src, signal ? AbortSignal.any([signal, deadline]) : deadline, limited);
        status[i] = { id: src.id, ok: true, count: batches[i].length };
      } catch (err) {
        batches[i] = [];
        status[i] = {
          id: src.id,
          ok: false,
          count: 0,
          error: err.name === 'TimeoutError' ? '请求超时' : (err.cause?.code || err.message).slice(0, 120),
        };
      } finally {
        if (src.format === 'release') activeReleases--;
      }
    }
  }
  await Promise.all(Array.from({ length: count }, worker));
  return { items: batches.flat(), status };
}
