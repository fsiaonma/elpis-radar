'use strict';
// Both comparison choices use the same published prices as the model boards.
const pricing = (() => {
  const dollars = (n) => '$' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 9 });
  const rows = () => (modelBoards.valid(data.models) ? data.models.rows : []);
  const priced = () =>
    rows()
      .filter((m) => !m.writingOnly && Number.isFinite(m.input) && Number.isFinite(m.output))
      .sort((a, b) => a.name.localeCompare(b.name));
  function cost() {
    const heading =
      '<a class="price-back" href="#models">' + icon('prev', 16) + '模型排行</a><h1>模型费用估算</h1>';
    const list = priced();
    if (!list.length) return heading + '<p>暂无可用的 API 报价。</p>';
    const opts = list.map((m, i) => `<option value="${i}">${esc(m.name)} · ${esc(m.org)}</option>`).join('');
    return (
      heading +
      `<p class="price-note">按 OpenRouter 标准文本 API 报价计算，单位为美元。未计缓存、批量和工具费用。* 表示分档或分时定价。<br>最近采集　${stamp(data.models.status.api?.updated)}</p>
      <div class="cost-grid">
        <label>输入 Token<input type="number" min="0" max="1000000000" value="10000" id="input-tokens"></label>
        <label>输出 Token<input type="number" min="0" max="1000000000" value="2000" id="output-tokens"></label>
        ${[0, 1].map((i) => `<label>模型 ${i ? 'B' : 'A'}<select id="price-${i}">${opts}</select><output aria-live="polite"></output><small></small></label>`).join('')}
      </div><a class="price-back" href="#models">对照模型排行 ${icon('arrow')}</a>`
    );
  }
  function setup(root) {
    const form = root.querySelector('.cost-grid');
    if (!form) return;
    const list = priced(),
      selects = [...form.querySelectorAll('select')],
      inputs = [...form.querySelectorAll('input')];
    const picks = modelBoards
      .ranked(list, 'code')
      .found.map((m) => list.findIndex((p) => p.name === m.name))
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
  return { render: cost, setup };
})();
