'use strict';
// The fast channel has its own publication clock. The reader owns the combined list.
const flash = (() => {
  const kinds = ['人物动态', '额度重置', '模型发布', '免费活动', '降价', '服务故障'];
  const page = location.hostname.match(/^([\w-]+)\.github\.io$/i);
  const repo = location.pathname.split('/')[1];
  const remote = page && /^[\w.-]+$/.test(repo) &&
    'https://raw.githubusercontent.com/' + page[1] + '/' + repo + '/radar-flash/flash.json';
  let snapshot, failed = false;
  const tibo = '@thsottiaux';
  const displayName = handle => snapshot?.displayNames?.[handle] || ('@' + handle === tibo ? 'Tibo' : '');
  const link = (url, label) => '<a target="_blank" rel="noopener noreferrer" href="' + esc(url) + '">' +
    esc(label) + icon('external', 14) + '</a>';
  const safe = url => {
    try {
      const u = new URL(url);
      return u.protocol === 'https:' && !u.username && !u.password;
    } catch { return false; }
  };
  const validDate = value => typeof value === 'string' && Number.isFinite(Date.parse(value));
  const text = value => typeof value === 'string' && value.length > 0;
  function valid(v) {
    return v?.version === 1 && validDate(v.checkedAt) && Date.parse(v.checkedAt) <= Date.now() + 300000 &&
      Array.isArray(v.sources) && v.sources.length && v.sources.every(s => safe(s?.url)) &&
      v.people && Array.isArray(v.items) && v.items.length > 0 && v.items.length <= 250 &&
      v.items.every(i => text(i?.id) && text(i.source) && text(i.title) && text(i.text) && text(i.status) &&
        kinds.includes(i.type) && safe(i.url) && validDate(i.firstSeenAt) && validDate(i.publishedAt) &&
        (!i.updatedAt || validDate(i.updatedAt)));
  }
  function newer(a, b) {
    return !b || Date.parse(a.checkedAt) > Date.parse(b.checkedAt) ||
      (a.checkedAt === b.checkedAt && (Date.parse(a.translatedAt) || 0) > (Date.parse(b.translatedAt) || 0));
  }
  async function refresh(manual) {
    const key = manual ? Date.now() : Math.floor(Date.now() / 60000);
    const urls = remote ? [remote + '?window=' + key, 'flash.json'] : ['flash.json'];
    const results = await Promise.allSettled(urls.map(async url => {
      const response = await fetch(url, { cache: 'no-store', credentials: 'omit', signal: AbortSignal.timeout(10000) });
      if (response.ok) return response.json();
    }));
    let latest;
    for (const { value } of results) {
      if (valid(value) && newer(value, latest)) latest = value;
    }
    failed = !latest || (!!snapshot && Date.parse(latest.checkedAt) < Date.parse(snapshot.checkedAt));
    if (failed || !newer(latest, snapshot)) return false;
    snapshot = latest;
    return true;
  }
  function row(i, index, open, original) {
    const name = i.source.startsWith('@') && displayName(i.source.slice(1));
    const author = name ? esc(name) + ' <span>' + esc(i.source) + '</span>' : esc(i.source);
    const alert = i.type === '服务故障' && !['已恢复', '已复盘'].includes(i.status);
    const published = i.dateOnly ? stamp(i.publishedAt).slice(0, 5) : stamp(i.publishedAt);
    const translated = text(i.zh?.text);
    const title = text(i.zh?.title) && i.zh.title;
    const bilingual = translated || title;
    const showOriginal = original && bilingual;
    const toggle = bilingual ? '<button class="fl-language" data-fl-language aria-controls="fl-' + index +
      '" title="' + (showOriginal ? '查看中文译文' : '查看英文原文') + '">' + (showOriginal ? '译文' : '原文') + '</button>' : '';
    const discussion = /^https:\/\/news\.ycombinator\.com\/item\?id=\d+$/.test(i.discussion);
    const hint = discussion ? '<p>标题来自 ' + link(i.discussion, 'Hacker News 讨论') + '，内容以 X 原帖为准。</p>' :
      i.type === '额度重置' ? '<p>公告时间和个人额度到账时间可能不同，请以账户用量为准。</p>' : '';
    const repeats = Array.isArray(i.repeats) ? i.repeats.filter(validDate) : [];
    const heading = !showOriginal && title ? title : i.title;
    const body = translated && !showOriginal ? i.zh.text : i.text;
    return '<h2><button class="story fl-toggle" data-fl-row="' + index + '" aria-expanded="' + open +
      '" aria-controls="fl-' + index + '"><span class="fl-type">' + esc(i.type) + '</span>' +
      esc(heading) + icon('down', 16) + '</button></h2>' +
      '<div class="fl-text" id="fl-' + index + '"' + (open ? '' : ' hidden') + '>' +
      (body === heading ? '' : '<p dir="auto">' + esc(body) + '</p>') + hint +
      '<div>' + (translated && !showOriginal ? '机器翻译　' : '') +
      (discussion ? 'HN 收录' : i.observed ? '价格观测' : '原文发布') + ' ' + published +
      (repeats.length ? '　再次观察到相同降价 ' + repeats.map(t => stamp(t)).join('、') : '') +
      (i.updatedAt ? '　状态更新 ' + stamp(i.updatedAt) : '') +
      '　首次发现 ' + stamp(i.firstSeenAt) + '（北京时间）</div>' +
      (open ? watch.relatedLinks(i) : '') + '</div>' +
      '<div class="stream-meta"><span class="fl-author">' + author + '</span>' +
      '<span class="fl-status' + (alert ? ' alert' : '') + '">' + esc(i.status) + '</span>' +
      '<div class="stream-links">' + toggle + link(i.url, i.id.startsWith('x-') ? '原帖' : '来源') + '</div></div>';
  }
  function peoplePicker(person) {
    if (!snapshot) return '';
    const options = Object.entries(snapshot.people).map(([handle, org]) =>
      ['@' + handle, (displayName(handle) + ' @' + handle).trim() + ' · ' + org]);
    const count = snapshot.items.filter(i => i.source === tibo).length;
    return '<div class="fl-people">' +
      reports.picker('flash-account', '按账号查看快讯', [['', '全部账号'], ...options], person) +
      '<button data-fl-tibo aria-pressed="' + (person === tibo) + '">只看 Tibo ' + count + '</button></div>';
  }
  function status() {
    if (failed) return '快讯读取失败';
    if (!snapshot) return '快讯加载中';
    const broken = snapshot.sources.filter(s => !s.ok).length;
    return [Date.now() - Date.parse(snapshot.checkedAt) > 15 * 60000 ? '快讯更新延迟' : '',
      broken ? broken + ' 个快讯源异常' : ''].filter(Boolean).join(' · ');
  }
  function about() {
    return '<details class="fl-info"><summary>快讯来源与状态</summary><p>' +
      (status() ? status() + '。' : '') + (snapshot ? '最近检查于 ' + stamp(snapshot.checkedAt) + '。' : '') +
      '快讯计划每 5 分钟采集，GitHub 调度与上游收录可能延迟。X 动态由公开 RSS、每日摘要和 HN 收录链接互补，可能遗漏。机器翻译仅供参考。</p><div>' +
      (snapshot?.sources || []).map(s => link(s.url, s.name + (s.ok ? '' : ' · ' + (s.reason || '未响应')) +
        (validDate(s.retryAt) ? ' · ' + stamp(s.retryAt) + ' 后重试' : ''))).join('') + '</div></details>';
  }
  return { kinds, refresh, row, peoplePicker, about, status, tibo,
    get checkedAt() { return snapshot?.checkedAt; },
    get accounts() {
      return Object.keys(snapshot?.people || {}).filter(handle => /^[a-zA-Z0-9_]+$/.test(handle))
        .map(handle => ({ handle, name: displayName(handle) || '@' + handle }));
    },
    get items() { return snapshot?.items || []; },
    get failed() { return failed; },
  };
})();
