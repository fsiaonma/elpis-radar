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
    long: ['长任务', '长任务', 'Epoch AI × METR · MirrorCode', 'https://epoch.ai/benchmarks/mirrorcode',
      '用独立复现完整软件的成功率衡量长任务能力，限软件工程场景。'],
    price: ['API 价格', '混合单价', 'OpenRouter', router, '按输入与输出 4∶1 估算每百万 Token 的费用，价格从低到高。'],
    newest: ['新模型', '发布日期', 'Epoch AI · OpenRouter', router, '按 Epoch AI 记录的发布日期倒序，缺失时用 OpenRouter 上架日期并注明。'],
  };
  const metrics = ['overall', 'ui', 'code', 'long'];
  const families = ['GPT', 'Claude', 'Gemini', 'DeepSeek', 'GLM', 'Qwen', '豆包', 'Grok', 'Kimi', 'MiniMax'];
  const logos = { GPT: 'openai', Claude: 'claude-color', Gemini: 'gemini-color', DeepSeek: 'deepseek-color',
    Qwen: 'qwen-color', Kimi: 'kimi-color' };
  const names = { Qwen: '通义千问 阿里', GLM: '智谱', 豆包: 'Doubao 字节跳动', Kimi: '月之暗面', Gemini: '谷歌' };
  const price = (n) => Number.isFinite(n) ? '$' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 9 }) : '—';
  const link = (url, text) => `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(text)}&nbsp;↗</a>`;
  const normalize = (s) => s.toLowerCase().replace(/[\s_-]/g, '');
  function familyOf(row) {
    if (/^bytedance-seed\//.test(row.id) || /^doubao/i.test(row.name)) return '豆包';
    return families.find((f) => row.name.toLowerCase().startsWith(f.toLowerCase())) || '';
  }
  function valid(board) {
    return Array.isArray(board?.rows) && ['overall', 'long', 'api'].every((key) => {
      const source = board.status?.[key];
      return source && (source.updated === null || Number.isFinite(Date.parse(source.updated)));
    }) && board.rows.every((r) => r && typeof r.name === 'string' && typeof r.org === 'string' &&
      (!r.released || /^\d{4}-\d\d-\d\d$/.test(r.released)) &&
      (r.listed == null || (r.listed > 0 && r.listed < 1e10)) &&
      (!r.id || /^[\w.-]+\/[\w.-]+$/.test(r.id)) &&
      [...metrics, 'input', 'output', 'listed'].every((k) => r[k] == null || Number.isFinite(r[k])));
  }

  function ranked(rows, key, sort, query) {
    const value = (r) => {
      if (key === 'newest') return r.released ? Date.parse(r.released) : r.listed * 1000;
      if (key !== 'price') return r[key];
      if (sort === 'input' || sort === 'output') return r[sort];
      return Number(((4 * r.input + r.output) / 5).toFixed(9));
    };
    const ordered = rows.map((r) => ({ ...r, value: value(r), family: familyOf(r) }))
      .filter((r) => Number.isFinite(r.value))
      .sort((a, b) => (key === 'price' ? a.value - b.value : b.value - a.value) || a.name.localeCompare(b.name));
    let rank = 0;
    ordered.forEach((r, i) => {
      if (r.value !== ordered[i - 1]?.value) rank = i + 1;
      r.rank = rank;
    });
    const needle = normalize(query);
    const matches = (r) => [r.name, r.org, r.id, r.family, names[r.family]].some((v) => v && normalize(v).includes(needle));
    const found = ordered.filter(matches);
    // A newly listed model is still discoverable when a benchmark has not tested it.
    if (needle) for (const r of rows) {
      if (Number.isFinite(value(r))) continue;
      const pending = { ...r, family: familyOf(r) };
      if (matches(pending)) found.push(pending);
    }
    return { found, count: ordered.length, max: ordered[0]?.value };
  }

  function identity(r) {
    const logo = logos[r.family];
    const mark = logo ? `<img alt="" src="logos/${logo}.svg" width="23" height="23">` :
      `<b aria-hidden="true">${esc((r.family || r.org || r.name).slice(0, 2).toUpperCase())}</b>`;
    const model = r.family === '豆包' ? '豆包 · ' + r.name : r.name;
    return `<div class="mb-name">${mark}<div>${r.id ? link('https://openrouter.ai/' + r.id, model) : esc(model)}
      <small>${esc(r.org || '—')}</small></div></div>`;
  }

  const score = (n, key) => !Number.isFinite(n) ? '—' :
    key === 'long' ? n.toFixed(1) + '%' : key === 'overall' ? n.toFixed(2) : String(n);
  function row(r, key, max, others) {
    const main = !r.rank ? '—' : key === 'price' ? price(r.value) :
      key === 'newest' ? day(r.value) + (r.released ? '' : '<small>上架</small>') : score(r.value, key);
    const prices = r.input == null ? '—' : price(r.input) + ' / ' + price(r.output) + (r.variable ? '*' : '');
    const meter = r.rank && max > 0 && metrics.includes(key)
      ? `<span class="mb-meter"><i style="width:${100 * r.value / max}%"></i></span>` : '';
    return `<tr><td><span class="mb-rank${r.rank <= 3 ? ' podium' : ''}">${r.rank || '—'}</span></td>
      <th scope="row">${identity(r)}${r.input != null ? '<small class="mb-mobile-price">' + prices + '</small>' : ''}</th>
      <td class="mb-value">${main}${meter}</td>
      ${others.map((k) => `<td>${score(r[k], k)}</td>`).join('')}
      <td>${prices}</td>
    </tr>`;
  }

  let last = '', limit = 30;
  function render(board, page, query) {
    const sort = ['input', 'output'].includes(page) ? page : 'mixed';
    const key = sort !== 'mixed' ? 'price' : Object.hasOwn(boards, page) ? page : 'overall';
    if (last !== page + ':' + query) limit = 30;
    last = page + ':' + query;
    const [label, title, source, url, description] = boards[key];
    const ok = valid(board);
    const { found, count, max } = ranked(ok ? board.rows : [], key, sort, query);
    const current = ok && board.status[['overall', 'long'].includes(key) ? key : 'api'];
    const stale = !current?.updated || current.failed || Date.now() - Date.parse(current.updated) > DAY;
    const status = !current?.updated ? '等待采集' : (stale ? '上次成功 ' : '采集于 ') + stamp(current.updated);
    const others = metrics.filter((k) => k !== key);
    const tabs = Object.entries(boards).map(([k, [name]]) =>
      `<a href="#models/${k}"${k === key ? ' aria-current="page"' : ''}>${name}</a>`).join('');
    const filters = ['', ...families].map((s) => `<button data-model-filter="${s}" aria-pressed="${query === s}">${s || '全部'}</button>`).join('');
    const prices = { mixed: '混合单价', input: '输入单价', output: '输出单价' };
    const options = key !== 'price' ? '' : `<div class="mb-options">${Object.entries(prices).map(([s, name]) =>
      `<a href="#models/${s === 'mixed' ? 'price' : s}"${s === sort ? ' aria-current="page"' : ''}>${name} ↑</a>`).join('')}</div>`;
    const timeInfo = ok ? [['overall', '综合'], ['long', '长任务'], ['api', 'UI、编程与报价']].map(([k, name]) =>
      name + ' ' + stamp(board.status[k].updated) + (board.status[k].failed ? '（更新失败）' : '')).join(' · ') : '';
    const warning = ok && Object.values(board.status).some((s) => s.failed || !s.updated || Date.now() - Date.parse(s.updated) > DAY);
    return `<section class="mb">
      <div class="mb-head"><h1>模型排行榜</h1>
        <span class="mb-stamp${stale ? ' stale' : ''}">${status}</span></div>
      <div class="mb-card">
        <div class="mb-tabs" role="group" aria-label="切换榜单">${tabs}</div>
        <div class="mb-filters" role="group" aria-label="筛选模型系列">${filters}</div>
        <div class="mb-info"><span>${link(url, source)} · ${count} 款　${sort === 'mixed' ? description : '按' + prices[sort] + '从低到高排列。'}</span>
          <details><summary>数据说明${warning ? ' · 部分未更新' : ''}</summary>
            <p>计划每半小时同步。北京时间采集，评测机构各自更新。 ${timeInfo}</p>
            <p>综合分与长任务取自 ${link(epoch, 'Epoch AI')}（${link('https://creativecommons.org/licenses/by/4.0/', 'CC BY 4.0')}），UI 与编程取自 ${link(router, 'OpenRouter')} 收录的 Design Arena 网页盲评和 Artificial Analysis 编程智能体指数。各列独立计分，不能直接相加。</p>
            <p>仅匹配同厂商同名版本。筛选保留总名次，同分并列，缺测用 — 表示。模型名可链接到对应 API。</p>
            <p>报价为 OpenRouter 标准文本接口的美元标价，每百万 Token 计费。* 表示分档或分时定价，未计缓存、批量、工具等费用。实际账单以服务商为准。</p>
          </details></div>
        <div class="mb-unit">API 输入 / 输出 · 美元 / 百万 Token</div>
        ${options}
        ${query ? `<div class="mb-result">“${esc(query)}” · ${found.filter((r) => r.rank).length} 款上榜，缺测项列在末尾 <button data-model-filter="">清除筛选 ×</button></div>` : ''}
        ${found.length ? `<div class="mb-scroll" tabindex="0" role="region" aria-label="${label}排行，可横向滚动">
          <table aria-label="${label}排行榜"><thead><tr><th>排名</th><th>模型 / 厂商</th>
          <th class="mb-active">${key === 'price' ? prices[sort] + ' ↑' : title + ' ↓'}</th>
          ${others.map((k) => `<th><a href="#models/${k}">${boards[k][1]}</a></th>`).join('')}
          <th><a href="#models/price">API 输入 / 输出<small>美元 / 百万 Token</small></a></th></tr></thead>
          <tbody>${found.slice(0, limit).map((r) => row(r, key, max, others)).join('')}</tbody></table></div>
          ${found.length > limit ? `<button class="mb-more" data-more-models>查看更多 · 已显示 ${limit} / ${found.length} ${icon('down', 16)}</button>` : ''}`
          : `<p class="mb-empty">${query ? '没有匹配的模型，请试试其他名称。' : '暂未取得榜单，下轮采集将自动重试。'}</p>`}
      </div>
      <p class="mb-foot">— 暂无可比数据　 * 分档或分时定价　 ·　价格来自 OpenRouter，点击模型查看详情</p>
    </section>`;
  }
  return { render, valid, ranked, more() { limit += 50; } };
})();
