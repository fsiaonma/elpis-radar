'use strict';

const modelBoards = (() => {
  const epoch = 'https://epoch.ai/eci';
  const router = 'https://openrouter.ai/models';
  const boards = {
    overall: ['综合能力', '综合 ECI', 'Epoch AI · ECI', epoch, '汇总多项基准的综合能力指数，分数越高越好。'],
    ui: ['UI 美感', 'UI Elo', 'Design Arena · Website', 'https://intelligence.ai/leaderboard/code/website',
      '用单轮网页设计盲评的偏好分衡量美感，交互和功能也会影响投票。'],
    code: ['写代码', '编程指数', 'Artificial Analysis · Coding Agent Index',
      'https://artificialanalysis.ai/methodology/coding-agents-benchmarking',
      '考察代码库理解、功能实现、修复和终端操作，成绩也受智能体配置影响。'],
    writing: ['写文章', '写作分', 'Arena · Creative Writing', 'https://arena.ai/leaderboard/chat/text/creative-writing',
      '根据创意写作匿名盲评排名，采用风格校正分。评测不限中文，未单独核验文章事实。'],
    long: ['长任务', '长任务', 'Epoch AI × METR · MirrorCode', 'https://epoch.ai/benchmarks/mirrorcode',
      '用独立复现完整软件的成功率衡量长任务能力，限软件工程场景。'],
    newest: ['新模型', '发布日期', 'Epoch AI · OpenRouter', router, '按 Epoch AI 记录的发布日期倒序，缺失时用 OpenRouter 上架日期并注明。'],
  };
  const metrics = ['overall', 'ui', 'code', 'writing', 'long'];
  const families = ['GPT', 'Claude', 'Gemini', 'DeepSeek', 'GLM', 'Qwen', '豆包', 'Grok', 'Kimi', 'MiniMax'];
  const logos = { GPT: 'openai', Claude: 'claude-color', Gemini: 'gemini-color', DeepSeek: 'deepseek-color',
    Qwen: 'qwen-color', Kimi: 'kimi-color' };
  const names = { Qwen: '通义千问 阿里', GLM: '智谱', 豆包: 'Doubao 字节跳动', Kimi: '月之暗面', Gemini: '谷歌' };
  const price = (n) => Number.isFinite(n) ? '$' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 9 }) : '—';
  const link = (url, text) => `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(text)}&nbsp;↗</a>`;
  const normalize = (s) => s.toLowerCase().replace(/[\s_-]/g, '');
  function familyOf(row) {
    if (/^bytedance-seed\//.test(row.id) || /^(doubao|dola seed)/i.test(row.name)) return '豆包';
    return families.find((f) => row.name.toLowerCase().startsWith(f.toLowerCase())) || '';
  }
  function valid(board) {
    return Array.isArray(board?.rows) && ['overall', 'long', 'api'].every((key) => {
      const source = board.status?.[key];
      return source && (source.updated === null || Number.isFinite(Date.parse(source.updated)));
    }) && (!board.status.writing || board.status.writing.updated === null ||
      Number.isFinite(Date.parse(board.status.writing.updated))) && board.rows.every((r) => r && typeof r.name === 'string' && typeof r.org === 'string' &&
      (r.writing == null || (Number.isSafeInteger(r.writingRank) && r.writingRank > 0)) &&
      (!r.writingName || typeof r.writingName === 'string') &&
      (!r.released || /^\d{4}-\d\d-\d\d$/.test(r.released)) &&
      (r.listed == null || (r.listed > 0 && r.listed < 1e10)) &&
      (!r.id || /^[\w.-]+\/[\w.-]+$/.test(r.id)) &&
      [...metrics, 'input', 'output', 'listed'].every((k) => r[k] == null || Number.isFinite(r[k])));
  }

  const limit = 30;
  function ranked(rows, key, query = '') {
    const needle = normalize(query);
    const matches = (r) => [r.name, r.org, r.id, r.family, names[r.family]].some((v) => v && normalize(v).includes(needle));
    const candidates = rows.filter((r) => key === 'writing' || !r.writingOnly).map((r) => ({
      ...r,
      name: key === 'writing' && r.writingName ? r.writingName : r.name,
      family: familyOf(r),
      value: key === 'newest' ? (r.released ? Date.parse(r.released) : r.listed * 1000) : r[key],
    }));
    const ordered = candidates.filter((r) => Number.isFinite(r.value))
      .sort((a, b) => key === 'writing' ? a.writingRank - b.writingRank :
        b.value - a.value || a.name.localeCompare(b.name));
    let rank = 0;
    ordered.forEach((r, i) => {
      if (r.value !== ordered[i - 1]?.value) rank = i + 1;
      r.rank = key === 'writing' ? r.writingRank : rank;
    });
    ordered.forEach((row, i) => {
      row.tied = row.rank === ordered[i - 1]?.rank || row.rank === ordered[i + 1]?.rank;
    });
    // Preserve global ranks when a family or model is selected.
    const found = (needle ? ordered.filter(matches) : ordered).slice(0, limit);
    const pending = needle ? candidates.filter((r) => !r.rank && matches(r)) : [];
    return { found, pending, max: ordered[0]?.value, second: ordered[1]?.value };
  }

  function mark(r) {
    const logo = logos[r.family] || (/openai/i.test(r.org) ? 'openai' : /anthropic/i.test(r.org) ? 'claude-color' : '');
    return logo ? `<img alt="" src="logos/${logo}.svg" width="23" height="23">` :
      `<b aria-hidden="true">${esc((r.family || r.org || r.name).slice(0, 2).toUpperCase())}</b>`;
  }
  function identity(r) {
    const model = r.family === '豆包' ? '豆包 · ' + r.name : r.name;
    return `<div class="mb-name">${mark(r)}<div>${r.id ? link('https://openrouter.ai/' + r.id, model) : esc(model)}
      <small>${esc(r.org || '—')}${r.tied ? ' · 并列第 ' + r.rank + ' 名' : ''}</small></div></div>`;
  }

  const score = (n, key) => !Number.isFinite(n) ? '—' :
    key === 'long' ? n.toFixed(1) + '%' : ['overall', 'writing'].includes(key) ? n.toFixed(2) : String(n);
  // Always compare against the full board, even when a search hides its leaders.
  function distance(r, key, max, second) {
    if (key === 'newest') {
      const days = (Date.parse(day(max)) - Date.parse(day(r.value))) / DAY;
      return days ? days + ' 天' : r.rank === 1 ? '最新' : '同日';
    }
    if (r.rank === 1 && second == null) return '—';
    if (r.rank === 1 && r.tied) return '并列第一';
    const delta = r.rank === 1 ? max - second : max - r.value;
    const places = key === 'long' ? 1 : 2;
    const amount = delta > 0 && delta < 10 ** -places
      ? '&lt;' + (10 ** -places).toFixed(places)
      : Number(delta.toFixed(places)).toString();
    return (r.rank === 1 ? '领先 ' : '差 ') + amount + (key === 'long' ? ' 个百分点' : ' 分');
  }

  function row(r, key, max, second, index) {
    const main = key === 'newest'
      ? day(r.value) + (r.released ? '' : '<small>上架</small>') : score(r.value, key);
    const prices = r.input == null ? '—' : price(r.input) + ' / ' + price(r.output) + (r.variable ? '*' : '');
    const gap = distance(r, key, max, second);
    const writing = r.writingRank && key !== 'writing'
      ? `<a href="#models/writing" title="${esc(r.writingName || r.name)}">第 ${r.writingRank} 名<small>${score(r.writing, 'writing')} 分</small></a>`
      : '';
    return `<tr><td><span class="mb-rank${r.rank <= 3 ? ' podium' : ''}" data-rank="${r.rank}">${String(r.rank).padStart(2, '0')}</span></td>
      <th scope="row">${identity(r)}</th>
      <td class="mb-value">${main}<small class="mb-mobile-gap">${gap}</small></td>
      <td class="mb-gap">${gap}</td>
      <td class="mb-price">${prices}</td>
      <td class="mb-toggle"><button data-model-row aria-label="${esc(r.name)} 的详细指标" aria-expanded="false" aria-controls="metric-${index}">⌄</button></td>
    </tr><tr class="mb-extra" id="metric-${index}" hidden><td colspan="6">
      <div>${metrics.map(k=>`<span>${boards[k][0]}<b>${k==='writing' && writing ? writing : score(r[k],k)}</b></span>`).join('')}
      <span>发布日期<b>${esc(r.released || (r.listed ? day(r.listed*1000)+' 上架' : '—'))}</b></span>
      <span>输入价格<b>${price(r.input)}</b></span><span>输出价格<b>${price(r.output)}${r.variable?'*':''}</b></span></div>
    </td></tr>`;
  }

  function render(board, page, query, news = []) {
    const key = Object.hasOwn(boards, page) ? page : 'overall';
    const [label, , source, url, description] = boards[key];
    const ok = valid(board);
    const current = ok && board.status[['overall', 'writing', 'long'].includes(key) ? key : 'api'];
    const stale = !current?.updated || current.failed || Date.now() - Date.parse(current.updated) > DAY;
    const status = !current?.updated ? '等待采集' : (stale ? '上次成功 ' : '采集于 ') + stamp(current.updated);

    const tabs = Object.entries(boards).map(([k, [name]]) =>
      `<a href="#models/${k}"${k === key ? ' aria-current="page"' : ''}>${name}</a>`).join('');
    const timeInfo = ok ? [['overall', '综合'], ['long', '长任务'], ['writing', '写文章'], ['api', 'UI、编程与报价']].map(([k, name]) =>
      name + ' ' + stamp(board.status[k]?.updated) + (board.status[k]?.failed ? '（更新失败）' : '')).join(' · ') : '';
    const warning = ok && Object.values(board.status).some((s) => s.failed || !s.updated || Date.now() - Date.parse(s.updated) > DAY);
    return `<section class="mb">
      <div class="mb-head"><h1>模型排行</h1>
        <span class="mb-stamp${stale ? ' stale' : ''}">${status}</span>
        <a href="#models/cost">费用估算 ↗</a></div>
      <div class="mb-card">
        <div class="mb-tabs" role="group" aria-label="切换榜单">${tabs}</div>
        <div class="mb-info"><span>${link(url, source)}${key === 'writing' && current?.published ? ' · ' + esc(current.published) : ''} · 前 ${limit} 款　${description}</span>
          <details><summary>数据说明${warning ? ' · 部分未更新' : ''}</summary>
            <p>计划每半小时同步。北京时间采集，评测机构各自更新。 ${timeInfo}</p>
            <p>综合分与长任务取自 ${link(epoch, 'Epoch AI')}（${link('https://creativecommons.org/licenses/by/4.0/', 'CC BY 4.0')}），UI 与编程取自 ${link(router, 'OpenRouter')} 收录的 Design Arena 网页盲评和 Artificial Analysis 编程智能体指数。各列独立计分，不能直接相加。</p>
            <p>写文章采用 ${link('https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset', 'Arena 官方数据集')}（CC BY 4.0）的创意写作榜。按原榜名次展示各推理设置，分数保留两位小数。其他榜单列出同型号匹配到的最高写作名次。</p>
            <p>仅匹配同厂商同名版本。每榜展示前 ${limit} 款。搜索和筛选从全部模型中取前 ${limit} 款，保留总名次。写作榜沿用原名次，其余榜单同分并列。缺测用 — 表示。模型名可链接到对应 API。</p>
            <p>报价为 OpenRouter 标准文本接口的美元标价，每百万 Token 计费。* 表示分档或分时定价，未计缓存、批量、工具等费用。实际账单以服务商为准。</p>
          </details></div>
        <div class="mb-toolbar"><h2>${label}榜</h2>
          <input type="search" id="model-query" aria-label="搜索模型或厂商" autocomplete="off" placeholder="搜索模型或厂商" value="${esc(query)}">
          <select aria-label="筛选模型系列" id="model-family">${['', ...families].map(f=>`<option value="${f}" ${query===f?'selected':''}>${f||'全部系列'}</option>`).join('')}</select>
        </div>
        <div class="mb-results">${results(board,key,query,news)}</div>
      </div>
      <p class="mb-foot">— 暂无可比数据　 * 分档或分时定价　 ·　价格来自 OpenRouter，点开任意一行查看全部指标</p>
    </section>`;
  }
  // Publisher announcements are separate from measured models. An announcement
  // cannot create a score, price, release date in the ranking, or an extra rank.
  function announcement(news, rows, key, query) {
    if (!query && key !== 'newest') return '';
    const needle = normalize(query);
    const recent = news.filter(i => typeof i.announcedModel === 'string' && i.kind === '官方' &&
      /^https:\/\//.test(i.url) && normalize(i.announcedModel).includes(needle) &&
      (needle || Date.parse(i.publishedAt) >= Date.now() - 7 * DAY));
    const name = s => normalize(s).replace(/(?:beta|preview|alpha)$/, '');
    const note = recent.sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt))
      .find(i => !rows.some(r => name(r.name) === name(i.announcedModel)));
    if (!note) return '';
    return `<p class="mb-notice">${link(note.url, note.title)}<span>${esc(note.publishedAt.slice(0, 10))} · 官方公告，榜单数据源暂未收录</span></p>`;
  }
  function results(board, page, query, news = []) {
    const key = Object.hasOwn(boards, page) ? page : 'overall';
    const [label,title] = boards[key];
    const ok=valid(board);
    const { found, pending, max, second } = ranked(ok ? board.rows : [], key, query);
    const notice = ok ? announcement(news, board.rows, key, query) : '';
    const count = notice && !found.length ? '找到官方公告' : '显示 ' + found.length + ' 款';
    const missing = pending.length === 1 ? esc(pending[0].name) : pending.length + ' 款模型';
    const reason = key === 'newest' ? '暂无发布日期或上架时间' : '暂无该项成绩';
    return `
        ${query ? `<div class="mb-result">“${esc(query)}” · ${count}${pending.length ? ' · ' + missing + reason : ''} <button data-model-filter="">清除筛选 ×</button></div>` : ''}
        ${notice}
        ${found.length ? `<div class="mb-scroll" tabindex="0" role="region" aria-label="${label}排行，展开行可查看详细指标">
          <table aria-label="${label}排行榜"><thead><tr><th>排名</th><th>模型 / 厂商</th>
          <th class="mb-active">${title} ↓</th>
          <th class="mb-gap">${key === 'newest' ? '距最新日期' : '与榜首比较'}</th>
          <th class="mb-price">API 输入 / 输出<small>美元 / 百万 Token</small></th><th class="mb-toggle" aria-label="详情"></th></tr></thead>
          <tbody>${found.map((r,i) => row(r, key, max, second, i)).join('')}</tbody></table></div>`
          : notice ? '' : pending.length ? `<p class="mb-empty">来源公布数据后，模型会自动参与排名。</p>`
          : `<p class="mb-empty">${query ? '没有匹配的模型，请试试其他名称。' : '暂未取得榜单，下轮采集将自动重试。'}</p>`}`;
  }
  return { render, results, valid, ranked };
})();
