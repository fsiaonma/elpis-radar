'use strict';
// Only the career topic has an active research agent. The other labs read the same
// published benchmarks, prices and editions as the rest of the site.
const labs = (() => {
  const entries = [
    ['#career', '程序员就业实验室', 'AI 如何改变招聘要求？', '钟楼研究所'],
    ['#labs/coding', 'AI 编程实验室', '编程助手在真实工程任务中表现如何？', '连廊双塔'],
    ['#labs/cost', '模型成本实验室', '完成一次任务要花多少钱？', '玻璃穹顶实验楼'],
  ];
  const building = (i) =>
    `<canvas data-lab="${i}" width="900" height="675" role="img" aria-label="${entries[i][3]}"></canvas>`;
  const breadcrumb = () => '<a class="lab-back" href="#labs">' + icon('prev', 16) + '研究院</a>';
  const heading = (i) =>
    breadcrumb() +
    `<div class="lab-intro"><div><h1>${entries[i][1]}</h1><p>${entries[i][2]}</p></div>${building(i)}</div>`;
  const dollars = (n) => '$' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 9 });
  const rows = () => (modelBoards.valid(data.models) ? data.models.rows : []);
  const rated = () => modelBoards.ranked(rows(), 'code').found;
  const priced = () =>
    rows()
      .filter((m) => !m.writingOnly && Number.isFinite(m.input) && Number.isFinite(m.output))
      .sort((a, b) => a.name.localeCompare(b.name));
  function index() {
    const topic = window.RADAR_COGNITION?.topics?.find((t) => t.id === cognition.career);
    const status = data.models?.status?.api;
    const coding = rated();
    const costs = priced();
    const updates = [
      [
        topic?.updatedAt,
        topic?.judgments?.find((j) => j.status !== 'retired')?.statement || '查看招聘样本与分岗建议',
      ],
      [
        status?.updated,
        coding.length
          ? '编程指数前列　' +
            coding
              .slice(0, 3)
              .map((m) => m.name)
              .join('、')
          : '浏览模型与工程实践',
      ],
      [status?.updated, costs.length ? '比较 ' + costs.length + ' 款模型的输入和输出成本' : '等待 API 报价更新'],
    ];
    return `<div class="lab-head"><span>AI RADAR　/　RESEARCH</span><h1>研究院</h1></div>
      <div class="campus">${entries
        .map(
          ([href, name, desc], i) => `
        <a class="lab-card" href="${href}"><span class="lab-id">LAB 0${i + 1}</span>${building(i)}
          <div><h2>${name}</h2><p>${desc}</p><strong>进入实验室 ${icon('arrow', 18)}</strong></div>
        </a>`,
        )
        .join('')}</div>
      <h2>${icon('trending')}最新动态</h2>
      ${updates
        .map(
          ([at, desc], i) => `<a class="lab-update" href="${entries[i][0]}"><time>${at ? stamp(at) : '—'}</time>
        <b>${entries[i][1]}</b><span>${esc(desc)}</span>${icon('arrow')}</a>`,
        )
        .join('')}`;
  }
  function coding() {
    const stories = (data.daily || [])
      .flatMap((issue) => issue.stories.filter((s) => s.section === '模型与工程实践').map((s) => [issue.date, s]))
      .slice(0, 10);
    const models = rated();
    return (
      heading(1) +
      `<h2>编程指数　<a href="#models/code">查看完整榜单 ↗</a></h2>
      <p class="lab-note">Artificial Analysis · Coding Agent Index　${stamp(data.models?.status?.api?.updated)}<br>比较代码库理解、功能实现、修复和终端操作。智能体配置也会影响结果。</p>
      ${
        models
          .slice(0, 5)
          .map(
            (m) =>
              `<a class="lab-update" href="#models/code"><b>#${m.rank}</b><span>${esc(m.name)}</span><strong>${m.code}</strong></a>`,
          )
          .join('') || '<p>暂无编程评测数据</p>'
      }
      <h2>近期工程实践</h2>${stories.map(([date, s]) => `<a class="lab-update" href="${s.page ? 'read/' + s.id + '.html' : '#daily/' + date}"><time>${date}</time><b>${esc(s.sourceName)}</b><span>${esc(s.title)}</span>${icon('arrow')}</a>`).join('') || '<p>暂无精选文章</p>'}`
    );
  }
  function cost() {
    const list = priced();
    if (!list.length) return heading(2) + '<p>暂无可用的 API 报价。</p>';
    const opts = list.map((m, i) => `<option value="${i}">${esc(m.name)} · ${esc(m.org)}</option>`).join('');
    return (
      heading(2) +
      `<h2>单次任务费用估算</h2>
      <p class="lab-note">按 OpenRouter 标准文本 API 报价计算，单位为美元。未计缓存、批量和工具费用。* 表示分档或分时定价。<br>最近采集　${stamp(data.models.status.api?.updated)}</p>
      <div class="cost-grid">
        <label>输入 Token<input type="number" min="0" max="1000000000" value="10000" id="input-tokens"></label>
        <label>输出 Token<input type="number" min="0" max="1000000000" value="2000" id="output-tokens"></label>
        ${[0, 1].map((i) => `<label>模型 ${i ? 'B' : 'A'}<select id="price-${i}">${opts}</select><output aria-live="polite"></output><small></small></label>`).join('')}
      </div><a class="lab-back" href="#models">对照模型排行 ${icon('arrow')}</a>`
    );
  }
  function setup(root) {
    const form = root.querySelector('.cost-grid');
    if (!form) return;
    const list = priced(),
      selects = [...form.querySelectorAll('select')],
      inputs = [...form.querySelectorAll('input')];
    const picks = rated()
      .map((m) => list.findIndex((p) => p.name === m.name))
      .filter((i) => i >= 0);
    selects.forEach((select, i) => {
      select.selectedIndex = picks[i] ?? Math.min(i, list.length - 1);
    });
    function update() {
      const valid = inputs.every((field) => field.value !== '' && field.validity.valid);
      selects.forEach((select) => {
        const model = list[select.selectedIndex];
        const price = (model.input * inputs[0].valueAsNumber + model.output * inputs[1].valueAsNumber) / 1e6;
        select.nextElementSibling.textContent = valid
          ? dollars(price) + (model.variable ? '*' : '')
          : '请输入 0 至 10 亿之间的整数';
        select.parentElement.querySelector('small').textContent =
          '每百万 Token　输入 ' + dollars(model.input) + ' / 输出 ' + dollars(model.output);
      });
    }
    form.oninput = update;
    update();
  }
  return {
    render: (page) => (page === 'coding' ? coding() : page === 'cost' ? cost() : index()),
    setup,
    breadcrumb,
  };
})();
