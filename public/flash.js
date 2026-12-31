'use strict';
// Separate from the edition renderer so a news refresh never closes an open post.
const flash = (() => {
  const box = document.getElementById('flash');
  const filters = ['最新', '人物动态', '额度重置', '模型发布', '免费活动', '降价', '服务故障'];
  const interval = 300000;
  const page = location.hostname.match(/^([\w-]+)\.github\.io$/i);
  const repo = location.pathname.split('/')[1];
  const remote = page && /^[\w.-]+$/.test(repo) &&
    'https://raw.githubusercontent.com/' + page[1] + '/' + repo + '/radar-flash/flash.json';
  let snapshot, busy = false, failed = false, last = 0;
  let tab = 0, limit = 3, person = '', info = false;
  const tibo = '@thsottiaux';
  const displayName = handle => snapshot.displayNames?.[handle] || ('@' + handle === tibo ? 'Tibo' : '');
  const link = (url, label) => '<a target="_blank" rel="noopener noreferrer" href="' + esc(url) + '">' +
    esc(label) + icon('external', 14) + '</a>';
  const safe = url => {
    try {
      const u = new URL(url);
      return u.protocol === 'https:' && !u.username && !u.password;
    } catch { return false; }
  };
  const validDate = value => typeof value === 'string' && Number.isFinite(Date.parse(value));
  function valid(v) {
    return v?.version === 1 && validDate(v.checkedAt) && Date.parse(v.checkedAt) <= Date.now() + 300000 &&
      Array.isArray(v.sources) && v.sources.length && v.sources.every(s => safe(s.url)) &&
      v.people && Array.isArray(v.items) && v.items.length > 0 && v.items.length <= 250 &&
      v.items.every(i => i?.id && typeof i.source === 'string' && i.source && i.title && i.text && i.status && filters.includes(i.type) &&
        safe(i.url) && validDate(i.firstSeenAt) && validDate(i.publishedAt) && (!i.updatedAt || validDate(i.updatedAt)));
  }
  function row(i, index, open) {
    const name = i.source.startsWith('@') && displayName(i.source.slice(1));
    const author = name ? esc(name) + ' <span>' + esc(i.source) + '</span>' : esc(i.source);
    const alert = i.type === '服务故障' && !['已恢复', '已复盘'].includes(i.status);
    const pending = ['已预告', '待核实'].includes(i.status);
    const label = i.updatedAt ? '更新' : i.observed ? '观测' : '发布';
    const stampAt = stamp(i.updatedAt || i.publishedAt);
    const hint = i.type === '额度重置' ? '<p>公告时间和个人额度到账时间可能不同，请以账户用量为准。</p>' : '';
    return '<div class="fl-row">' +
      '<button class="fl-toggle" data-fl-row="' + index + '" aria-expanded="' + open + '" aria-controls="fl-' + index + '">' +
      '<time title="' + label + '时间（北京）">' + stampAt + '</time>' +
      '<span class="fl-type">' + esc(i.type) + '</span>' +
      '<strong>' + esc(i.title) + '</strong><span class="fl-author">' + author + '</span>' +
      '<span class="fl-discovered">发现于 ' + stamp(i.firstSeenAt) + '</span>' +
      '<span class="fl-status' + (alert ? ' alert' : pending ? ' pending' : '') + '">' + esc(i.status) + '</span>' +
      icon('down', 15) + '</button>' + link(i.url, '原文') +
      '<div class="fl-text" id="fl-' + index + '"' + (open ? '' : ' hidden') + '>' +
      '<div>' + (name ? esc(i.source) + '　' : '') + (i.observed ? '价格观测' : '原文发布') + ' ' + stamp(i.publishedAt) +
      (i.updatedAt ? '　状态更新 ' + stamp(i.updatedAt) : '') +
      '　首次发现 ' + stamp(i.firstSeenAt) + '（北京时间）</div>' +
      '<p dir="auto">' + esc(i.text) + '</p>' + hint + '</div></div>';
  }
  function peoplePicker() {
    const options = Object.entries(snapshot.people).map(([handle, org]) =>
      ['@' + handle, (displayName(handle) + ' @' + handle).trim() + ' · ' + org]);
    const count = snapshot.items.filter(i => i.source === tibo).length;
    return '<div class="fl-people"><label for="flash-account">关注账号</label>' +
      reports.picker('flash-account', '按账号查看快讯', [['', '全部账号'], ...options], person) +
      '<button data-fl-tibo aria-pressed="' + (person === tibo) + '">只看 Tibo <span>' + count + '</span></button></div>';
  }
  function render() {
    const stale = snapshot && Date.now() - Date.parse(snapshot.checkedAt) > interval * 3;
    const broken = snapshot?.sources.filter(s => !s.ok).length;
    const sync = busy ? '检查中…' : failed ? '读取失败' : stale ? '更新延迟' : broken ? broken + ' 个源异常' : '检查于';
    const head = '<div class="fl-head"><h2>' + icon('activity', 20) + '实时快讯</h2>' +
      '<div class="fl-tabs" role="group" aria-label="筛选快讯">' +
      filters.map((name, n) => '<button data-fl-tab="' + n + '" aria-pressed="' + (tab === n) + '">' + name + '</button>').join('') +
      '</div><div class="fl-actions"><button data-fl-refresh title="重新读取快讯" class="' +
      (failed || stale || broken ? 'fl-warning' : '') + '"' + (busy ? ' disabled' : '') + '>' +
      sync + (snapshot ? ' ' + stamp(snapshot.checkedAt) : '') + icon('refresh', 14) + '</button>' +
      '<button data-fl-info aria-expanded="' + info + '">来源</button></div></div>';
    const about = info ? '<div class="fl-info">计划每 5 分钟检查，GitHub 调度与上游收录可能延迟。X 动态经公开订阅获取，可能不完整。' +
      '时间均为北京时间，点击快讯可查看原文内容和发现时间。<div>' +
      (snapshot?.sources || []).map(s => link(s.url, s.name + (s.ok ? '' : ' · 未响应'))).join('') + '</div></div>' : '';
    const rows = (snapshot?.items || []).filter(i => !tab || (tab === 1 ?
      String(i.source).startsWith('@') && (!person || i.source === person) : i.type === filters[tab]));
    const people = tab === 1 && snapshot ? peoplePicker() : '';
    const more = rows.length > 3 ? '<div class="fl-more">' +
      (limit < rows.length ? '<button data-fl-more>查看更多快讯 · ' + rows.length + ' 条' + icon('down', 14) + '</button>' : '') +
      (limit > 3 ? '<button data-fl-less>收起快讯</button>' : '') + '</div>' : '';
    const empty = snapshot ? '近 30 天暂未收录匹配的快讯' : busy ? '正在同步快讯…' : '暂时无法读取快讯，稍后将自动重试。';
    const expanded = new Set([...box.querySelectorAll('.fl-toggle[aria-expanded=true]')].map(el => el.dataset.key));
    const scroll = box.querySelector('.fl-tabs')?.scrollLeft || 0;
    box.innerHTML = head + about + people + (rows.length ?
      rows.slice(0, limit).map((i, n) => row(i, n, expanded.has(i.id))).join('') : '<p class="fl-empty">' + empty + '</p>') + more;
    box.querySelectorAll('.fl-toggle').forEach((el, n) => { el.dataset.key = rows[n].id; });
    box.querySelector('.fl-tabs').scrollLeft = scroll;
  }
  async function refresh() {
    if (busy || box.hidden) return;
    busy = true;
    last = Date.now();
    render();
    let ok = false;
    const urls = remote ? [remote + '?window=' + Math.floor(last / interval), 'flash.json'] : ['flash.json'];
    await Promise.allSettled(urls.map(async url => {
      const response = await fetch(url, { cache: 'no-store', credentials: 'omit', signal: AbortSignal.timeout(10000) });
      if (!response.ok) return;
      const data = await response.json();
      if (!valid(data) || (snapshot && Date.parse(data.checkedAt) < Date.parse(snapshot.checkedAt))) return;
      ok = true;
      snapshot = data;
      render();
    }));
    failed = !ok;
    busy = false;
    render();
  }
  box.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;
    const d = button.dataset;
    if ('flRow' in d) {
      const detail = document.getElementById(button.getAttribute('aria-controls'));
      detail.hidden = !detail.hidden;
      button.setAttribute('aria-expanded', String(!detail.hidden));
      return;
    }
    if ('flRefresh' in d) return void refresh();
    if ('flTab' in d) { tab = Number(d.flTab); limit = 3; person = ''; }
    if ('flTibo' in d) { person = person === tibo ? '' : tibo; limit = 3; }
    if ('flInfo' in d) info = !info;
    if ('flMore' in d) limit += 12;
    if ('flLess' in d) { limit = 3; box.scrollIntoView({ block: 'start' }); }
    render();
    if ('flTab' in d) box.querySelector('[aria-pressed=true]').focus({ preventScroll: true });
    if ('flTibo' in d) box.querySelector('[data-fl-tibo]').focus({ preventScroll: true });
  });
  box.addEventListener('change', event => {
    if (event.target.tagName !== 'SELECT') return;
    person = event.target.value;
    limit = 3;
    render();
    box.querySelector('select').focus({ preventScroll: true });
  });
  const check = () => {
    if (!document.hidden && Date.now() - last >= interval) void refresh();
  };
  setInterval(check, 30000);
  document.addEventListener('visibilitychange', check);
  return { show(visible) {
    box.hidden = !visible || location.protocol === 'file:';
    if (!box.hidden) check();
  } };
})();
