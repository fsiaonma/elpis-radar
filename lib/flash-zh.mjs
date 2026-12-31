// Translate only the public copy. Classification, links and timestamps use the source.
function english(value) {
  const prose = value.replace(/https?:\/\/\S+|@\w+/g, '');
  return /[a-z]{2}/i.test(prose) && !/\p{Script=Han}/u.test(prose);
}

function headline(item) {
  return item.type === '人物动态' && item.text.startsWith(item.title);
}

function needsTitle(item) {
  return item.source !== 'OpenRouter' && !headline(item) && english(item.title);
}

export function needsTranslation(item) {
  return (!item.zh?.text && english(item.text)) || (!item.zh?.title && needsTitle(item));
}

// Resume long posts at paragraph boundaries if the runner runs out of time.
function paragraphs(text) {
  const parts = [];
  while (text.length > 1600) {
    const start = text.slice(0, 1600);
    const end = Math.max(start.lastIndexOf('. '), start.lastIndexOf('? '), start.lastIndexOf('! '));
    const cut = end > 600 ? end + 1 : start.lastIndexOf(' ') + 1 || 1600;
    parts.push(text.slice(0, cut).trim());
    text = text.slice(cut).trim();
  }
  return [...parts, text];
}

export async function translateItems(items, translate) {
  const cache = new Map();
  for (const item of items) {
    if (item.zh?.text) cache.set(item.text, item.zh.text);
    if (item.zh?.title && needsTitle(item)) cache.set(item.title, item.zh.title);
  }
  async function get(text) {
    if (cache.has(text)) return cache.get(text);
    if (!english(text)) return text;
    const result = (await translate(text))?.trim();
    const zh = result && /\p{Script=Han}/u.test(result) && result.length <= 4 * text.length + 80 ? result : null;
    cache.set(text, zh);
    return zh;
  }
  for (const item of items.filter(needsTranslation)) {
    const zh = item.zh || {};
    if (needsTitle(item) && !zh.title) {
      const title = await get(item.title);
      if (title) zh.title = title;
    }
    if (!zh.text && english(item.text)) {
      const parts = paragraphs(item.text);
      const done = zh.parts || [];
      for (const part of parts.slice(done.length)) {
        const result = await get(part);
        if (!result) break;
        done.push(result);
        if (done.length === parts.length) {
          zh.text = done.join('\n\n');
          delete zh.parts;
          if (headline(item)) zh.title = zh.text.slice(0, 180);
          cache.set(item.text, zh.text);
        } else zh.parts = done;
        item.zh = zh;
      }
    }
    if (zh.title) item.zh = zh;
  }
}

export async function localTranslate(text, signal) {
  const glossary = ['Codex', 'ChatGPT', 'Claude Code', 'Claude Cowork', 'Anthropic', 'OpenAI', 'Dot', 'Astra']
    .filter(name => text.includes(name)).map(name => name + ' 翻译成 ' + name);
  if (/Claude(?! Code| Cowork)/.test(text)) glossary.push('Claude 翻译成 Claude');
  if (/rate limits?/i.test(text)) glossary.push('rate limits 翻译成 使用额度');
  if (/\breset\b/i.test(text)) glossary.push('reset 翻译成 重置');
  if (/\bship(ped|ping)?\b/i.test(text)) glossary.push('ship 翻译成 发布');
  const prompt = (glossary.length ? '参考以下翻译可能涉及的术语表：\n' + glossary.join('\n') + '\n\n' : '') +
    '将以下文本翻译为简体中文，注意只需要输出翻译后的结果，不要额外解释：\n\n' + text;
  const response = await fetch('http://127.0.0.1:18089/v1/chat/completions', {
    method: 'POST', redirect: 'error', signal,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.2, top_k: 20, top_p: 0.6, repeat_penalty: 1.05, max_tokens: 1800,
    }),
  });
  if (!response.ok) throw new Error('翻译服务异常 HTTP ' + response.status);
  const [choice] = (await response.json()).choices;
  return choice.finish_reason === 'stop' ? choice.message.content : null;
}
