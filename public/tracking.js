'use strict';
// Public signals are shared. Selection, reminders and reading history stay in this browser.
function createTracking() {
  const channels = [
    ['quota', 'Codex 额度重置', '额度重置', '公开预告和重置公告。个人额度以账户页面为准。', 'clock'],
    ['price', '模型 API 降价', '降价', '对比 OpenRouter 报价，记录输入和输出单价的下调。', 'trending'],
    ['models', '模型发布', '模型发布', '模型厂商的公开发布与新模型上架。', 'sparkle'],
    ['status', '服务故障', '服务故障', '看服务中断、故障进展和恢复公告。', 'activity'],
    ['offers', '免费活动', '免费活动', '公开的免费试用和限时活动。', 'star'],
    ['releases', '开源版本发布', '新版本', '已收录项目的 GitHub Release，包含补丁版本。', 'github'],
  ].map(([id, name, type, note, glyph]) => ({ id, name, type, note, glyph }));
  const isTopic = id => id.startsWith('topic-');
  const topicKey = t => 'topic-' + t.id;
  const topics = () => cognition.topics().map(t => ({
    id: topicKey(t), name: t.title, glyph: 'institute', topic: t,
  }));
  const rules = () => [
    ...channels,
    ...flash.accounts.map(({ handle, name }) => ({
      id: 'person-' + handle, name, glyph: 'user', handle: '@' + handle,
      note: '@' + handle + ' 的公开动态。X 订阅源可能延迟或遗漏。',
    })),
  ];
  const link = (url, text) => {
    if (/^#topic\/[\w-]+$/.test(url)) return `<a href="${esc(url)}">${esc(text)}</a>`;
    if (!/^https?:\/\//i.test(url)) return esc(text);
    return `<a target="_blank" rel="noopener noreferrer" href="${esc(url)}">${esc(text)} ${icon('external', 13)}</a>`;
  };
  const titleOf = i => i.zh?.title || i.title;
  const timeOf = i => Math.max(time(i.firstSeenAt || i.publishedAt) || 0, time(i.updatedAt) || 0);
  const matches = (rule, i) => rule.handle ? i.source === rule.handle :
    i.type === rule.type && (rule.id !== 'quota' || /\bcodex\b/i.test(i.title + ' ' + i.text));
  function relatedLinks(i) {
    return rules().filter(r => matches(r, i)).map(r =>
      `<a class="wt-link" href="#tracking/${esc(r.id)}">${icon('radar', 14)} 追踪${esc(r.name)}</a>`).join('');
  }
  function events(rule) {
    if (rule.topic) {
      const t = rule.topic;
      // A run with no revised findings, or a failed run, isn't a change.
      const revisions = new Map();
      for (const change of t.evolution) {
        if (!Number.isFinite(time(change.at))) continue;
        const key = rule.id + ':' + (change.runId || change.at);
        revisions.set(key, {
          key, observed: time(change.at), at: change.at, title: t.title, url: '#topic/' + t.id,
          source: '研究院', status: '研究修订',
        });
      }
      return [...revisions.values()];
    }
    const releases = rule.id === 'releases';
    const items = releases ? data.items.filter(release) : flash.items.filter(i => matches(rule, i));
    return items.map(i => ({
      key: (releases ? 'release:' + i.id : 'flash:' + i.id + ':' + (i.updatedAt || '')),
      at: i.updatedAt || i.publishedAt, observed: timeOf(i), url: i.url,
      title: releases ? headline(i) : titleOf(i), source: releases ? i.sourceName : i.source,
      status: releases ? i.version : i.status,
    })).sort((a, b) => time(b.at) - time(a.at));
  }

  let state = read('watch', { subscriptions: {}, alerts: [] });
  let history = read('reading', []);
  const today = day(Date.now());
  const visits = [...new Set([...read('visit-days', []), today])].filter(d => d > day(Date.now() - 30 * DAY)).sort();
  store('visit-days', visits);
  const subscribed = id => Object.hasOwn(state.subscriptions, id);
  const count = () => Object.keys(state.subscriptions).length;
  const unread = () => state.alerts.filter(a => !a.read).length;
  function badge() {
    document.querySelectorAll('header nav a[href="#me"], header nav a[href="#tracking"]').forEach(a => {
      const n = unread();
      a.classList.toggle('has-alert', n > 0);
      a.setAttribute('aria-label', a.textContent + (n ? '，' + n + ' 条未读提醒' : ''));
    });
  }
  function save() {
    badge();
    return store('watch', state);
  }
  function observe() {
    if (!count()) return;
    const inbox = new Map(state.alerts.map(a => [a.key, a]));
    for (const rule of [...rules(), ...topics()].filter(r => subscribed(r.id))) {
      for (const event of events(rule)) {
        if (event.observed <= state.subscriptions[rule.id] || inbox.has(event.key)) continue;
        inbox.set(event.key, { ...event, read: false });
      }
    }
    if (inbox.size === state.alerts.length) return;
    state.alerts = [...inbox.values()].sort((a, b) => b.observed - a.observed).slice(0, 50);
    save();
  }
  function remember(i) {
    if (!i) return;
    const entry = { title: titleOf(i), source: i.sourceName || i.source, url: i.url, at: new Date(Date.now()).toISOString() };
    history = [entry, ...history.filter(h => h.url !== i.url || h.title !== entry.title)].slice(0, 50);
    store('reading', history);
  }
  function toggle(id, name) {
    const on = subscribed(id);
    const verb = isTopic(id) ? '订阅' : '追踪';
    return `<button class="wt-toggle" data-watch="${esc(id)}" aria-pressed="${on}"
      aria-label="${on ? '取消' : ''}${verb} ${esc(name)}">${icon(on ? 'check' : 'plus', 15)}${on ? '已' : ''}${verb}</button>`;
  }
  function action(d) {
    if (d.watch) {
      const id = d.watch;
      const verb = isTopic(id) ? '订阅' : '追踪';
      if (subscribed(id)) delete state.subscriptions[id];
      else state.subscriptions[id] = Date.now();
      toast(!save() ? '本地存储不可用，仅当前页面有效' :
        subscribed(id) ? '已' + verb + '，后续变化会在「我的」中提醒' : '已取消' + verb);
    } else if ('markAlerts' in d) {
      state.alerts.forEach(a => { a.read = true; });
      if (!save()) toast('本地存储不可用，仅当前页面有效');
    } else if ('clearReading' in d) {
      history = [];
      if (!store('reading', history)) toast('本地存储不可用，仅当前页面有效');
    } else return false;
    screen();
    return true;
  }
  function records(entries, empty) {
    if (!entries.length) return `<p class="wt-empty">${empty}</p>`;
    return entries.map(e => `<article class="wt-event${e.read === false ? ' unread' : ''}">
      <div><time>${stamp(e.at)}</time> · ${esc(e.source)}${e.status ? ' · ' + esc(e.status) : ''}${e.read === false ? ' · 未读' : ''}</div>
      <h3>${link(e.url, e.title)}</h3></article>`).join('');
  }
  function inbox() {
    return `<section class="wt-box"><div class="wt-heading"><h2>提醒记录</h2>
      ${unread() ? `<button class="wt-link" data-mark-alerts>全部标为已读 · ${unread()}</button>` : ''}</div>
      ${records(state.alerts, '开始追踪或订阅后，新变化会出现在这里。')}</section>`;
  }
  function missingRules() {
    const known = new Set([...rules(), ...topics()].map(r => r.id));
    return Object.keys(state.subscriptions).filter(id => !known.has(id)).map(id => ({
      id, name: id.replace(/^person-/, '@').replace(/^topic-/, ''), glyph: 'clock', missing: true,
    }));
  }
  function row(r, current) {
    const target = r.topic ? '#topic/' + r.topic.id : '#tracking/' + r.id;
    const last = !r.missing && !r.topic && events(r)[0];
    const info = r.missing ? '暂未读取到数据' : r.topic ? '研究课题' : r.handle ||
      (last ? stamp(last.at) + ' · ' + last.status : '暂无动态');
    const name = `${icon(r.glyph, 19)}<span>${esc(r.name)}<small>${esc(info)}</small></span>`;
    return `<div class="wt-row${r.id === current ? ' chosen' : ''}">
      ${r.missing ? `<span>${name}</span>` : `<a href="${esc(target)}">${name}</a>`}
      ${toggle(r.id, r.name)}</div>`;
  }
  function group(label, list, current) {
    if (!list.length) return '';
    return `<section class="wt-box"><h2>${label}</h2>
      <div class="wt-grid">${list.map(r => row(r, current)).join('')}</div></section>`;
  }
  function scanner(current) {
    const spots = [[50, 20], [23, 37], [76, 37], [23, 63], [76, 63], [50, 80]];
    return `<div class="rd-scope"><div class="rd-wheel">
      <canvas width="1220" height="1220" aria-hidden="true" data-sonar></canvas><div class="rd-beam"></div>
      <button class="rd-core" data-scan aria-label="雷达扫描动画" aria-pressed="true" title="开关雷达动画"><img src="mark.svg" alt=""></button>
      ${channels.map((r, i) => `<a href="#tracking/${r.id}" class="rd-pin" ${current === r.id ? 'aria-current="true"' : ''}
        style="left:${spots[i][0]}%;top:${spots[i][1]}%">${r.type}</a>`).join('')}
    </div></div>`;
  }
  const health = () => !online ? '离线快照' : flash.status() || '快讯源正常';
  function status() {
    return `<div class="wt-health"><span data-health>${esc(health())}</span>
      ${flash.checkedAt ? ' · 最近检查 ' + stamp(flash.checkedAt) : ''}${flash.about()}</div>`;
  }
  function tracking(id) {
    const mine = id === 'mine';
    const list = rules();
    const all = [...list, ...topics(), ...missingRules()].filter(r => subscribed(r.id));
    const tabs = `<div class="wt-heading wt-top"><div class="wt-tabs">
      <a href="#tracking" ${!mine ? 'aria-current="page"' : ''}>发现追踪</a>
      <a href="#tracking/mine" ${mine ? 'aria-current="page"' : ''}>已追踪 ${count()}</a></div>
      ${online ? `<button class="wt-link" data-update>${icon('refresh', 15)} 刷新</button>` : ''}</div>`;
    if (mine) return `<div class="wt">${tabs}
      ${group('我的追踪与订阅', all) || '<p class="wt-empty">还没有追踪项目。<a href="#tracking">浏览公共追踪 →</a></p>'}
      ${inbox()}</div>`;
    const r = list.find(item => item.id === id) || (!id ? list[0] : null);
    if (!r) return `<div class="wt">${tabs}${status()}<p class="wt-empty">暂未读取到该追踪项目。<a href="#tracking">返回列表</a></p></div>`;
    const items = events(r);
    const latest = items[0];
    return `<div class="wt">${tabs}<section class="wt-focus">
      <div class="wt-intro"><div class="wt-kicker">${icon('radar', 16)} PUBLIC RADAR</div>
        <h1>${esc(r.name)}</h1><p>${esc(r.note)}</p>
        ${latest ? `<div class="wt-latest">${esc(latest.source)} · ${stamp(latest.at)} · ${esc(latest.status)}</div>
          <h3>${link(latest.url, latest.title)}</h3>` : '<div class="wt-latest">当前快照暂无相关记录</div>'}
        <div class="wt-buttons">${toggle(r.id, r.name)}
          ${items.length ? '<a href="#tracking/' + r.id + '/events">历史动态 ' + icon('down', 14) + '</a>' : ''}
        </div>
      </div>${scanner(r.id)}</section>
      ${status()}
      ${group('公共追踪', channels, r.id)}${group('人物动态', list.filter(t => t.handle), r.id)}
      <section class="wt-box" id="events"><h2>${esc(r.name)} · 历史动态</h2>${records(items, '当前快照没有相关记录。')}</section>
    </div>`;
  }

  function me() {
    return `<div class="wt"><section class="wt-box wt-profile">
      <div class="wt-heading"><h1>${icon('user', 24)} 我的</h1><span>最近 30 天访问 ${visits.length} 天</span></div>
      <p>仅保存在当前浏览器。打开页面时检查更新，不会向设备推送。</p>
      <div class="wt-stats">
        <a href="#tracking/mine"><b>${count()}</b>追踪与订阅 ${icon('next', 14)}</a>
        <a href="#saved"><b>${Object.keys(saved).length}</b>我的收藏 ${icon('next', 14)}</a>
        <a href="#sources"><b>${follows.size}</b>关注的来源 ${icon('next', 14)}</a>
      </div>
    </section>${inbox()}
    <section class="wt-box"><div class="wt-heading"><h2>最近阅读</h2>
      ${history.length ? '<button class="wt-link" data-clear-reading>清空记录</button>' : ''}</div>
      ${records(history, '打开情报详情或展开快讯后，可以在这里找回原文。')}</section>
    </div>`;
  }
  function directory() {
    const list = topics().sort((a, b) => Number(b.topic.id === cognition.career) - Number(a.topic.id === cognition.career));
    if (!list.length) return reports.institute();
    return `<section class="wt"><div class="wt-heading wt-top"><h1>${icon('institute', 24)}研究院</h1><span>${list.length} 个公开课题</span></div>
      <div class="wt-labs">${list.map(({ topic: t, id }) => {
        const lead = cognition.lead(t);
        return `<article class="wt-box wt-project"><a href="#topic/${esc(t.id)}">
          <img width="160" height="110" src="logos/career-team.svg" alt="">
          <div class="wt-kicker">${t.id === cognition.career ? '程序员就业研究小组' : '智探研究院'}${t.runs?.lastSuccessAt ? ' · ' + stamp(t.runs.lastSuccessAt) : ''}</div>
          <h2>${esc(t.title)}</h2><p>${esc(t.definition)}</p>
          <div class="wt-facts">${esc(t.runs?.count || 0)} 轮研究　${Object.keys(t.evidence).length} 条证据　${t.evolution.length} 条变化</div>
          ${lead ? `<div class="wt-judgment"><b>当前判断</b><p>${esc(lead.statement)}</p></div>` : ''}
        </a><div class="wt-heading"><a class="wt-link" href="#topic/${esc(t.id)}">查看课题 ${icon('arrow', 16)}</a>
          ${toggle(id, t.title)}</div></article>`;
      }).join('')}</div></section>`;
  }
  function topic(id, edition) {
    const t = cognition.topics().find(t => t.id === id);
    const back = id === cognition.career ? '' : '<a href="#labs" class="team-back">返回研究院</a>';
    const controls = t ? `<div class="wt-buttons wt-topic">${back}
      <button data-copy-link="#topic/${esc(id)}">复制课题链接</button>${toggle(topicKey(t), t.title)}</div>` : back;
    return controls + cognition.topic(id, edition);
  }
  function boards() {
    return `<div class="wt-tabs wt-boards">${[['#models', '模型排行'], ['#models/cost', 'API 价格'], ['#trending', 'GitHub 热榜']].map(([href, label]) =>
      `<a href="${href}" ${href === (route === 'trending' ? '#trending' : detailId === 'cost' ? '#models/cost' : '#models') ? 'aria-current="page"' : ''}>${label}</a>`).join('')}</div>`;
  }
  window.addEventListener('storage', event => {
    if (event.key !== 'radar:watch') return;
    state = read('watch', { subscriptions: {}, alerts: [] });
    badge();
    if (['tracking', 'me', 'labs', 'topic'].includes(route)) screen();
  });
  return { action, badge, count, directory, health, me, observe, relatedLinks, remember, topic, tracking, boards };
}
