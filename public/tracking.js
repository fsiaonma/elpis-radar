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
  const titleOf = i => (i.discussion ? 'HN 收录 · ' : '') + (i.zh?.title || i.title);
  const timeOf = i => i.discussion ? time(i.publishedAt) :
    Math.max(time(i.firstSeenAt || i.publishedAt) || 0, time(i.updatedAt) || 0);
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
          source: '研究院', status: '研究修订', summary: change.after?.statement || change.reason,
        });
      }
      return [...revisions.values()].sort((a, b) => time(b.at) - time(a.at));
    }
    const releases = rule.id === 'releases';
    const items = releases ? data.items.filter(release) : flash.items.filter(i => matches(rule, i));
    return items.map(i => ({
      key: (releases ? 'release:' + i.id : 'flash:' + i.id + ':' + (i.updatedAt || '')),
      at: i.updatedAt || i.publishedAt, observed: timeOf(i), url: i.url,
      title: releases ? headline(i) : titleOf(i), source: releases ? i.sourceName : i.source,
      status: releases ? i.version : i.status,
      summary: releases ? digest(i) : i.zh?.text || i.text,
    })).sort((a, b) => time(b.at) - time(a.at));
  }

  let state = read('watch', { subscriptions: {}, alerts: [] });
  const subscribed = id => Object.hasOwn(state.subscriptions, id);
  const count = () => Object.keys(state.subscriptions).length;
  const unread = () => count() ? state.alerts.filter(a => !a.read).length : 0;
  function badge() {
    document.querySelectorAll('header nav a[href="#tracking"]').forEach(a => {
      const n = unread();
      a.classList.toggle('has-alert', n > 0);
      a.title = n ? '有 ' + n + ' 条未读追踪动态' : '';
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
        // Excerpts belong to the public timeline, not the persisted reminder.
        const { summary, ...alert } = event;
        inbox.set(event.key, { ...alert, read: false });
      }
    }
    if (inbox.size === state.alerts.length) return;
    state.alerts = [...inbox.values()].sort((a, b) => b.observed - a.observed).slice(0, 50);
    save();
  }
  function toggle(id, name) {
    const on = subscribed(id);
    const verb = isTopic(id) ? '订阅' : '追踪';
    return `<button id="toggle-${esc(id)}" class="wt-toggle" data-watch="${esc(id)}" aria-pressed="${on}"
      aria-label="${on ? '取消' : ''}${verb} ${esc(name)}">${icon(on ? 'check' : 'plus', 15)}${on ? '已' : ''}${verb}</button>`;
  }
  function redraw(button) {
    const top = button?.getBoundingClientRect().top;
    screen();
    if (!button) return;
    const next = $(button.id);
    if (!next) return;
    next.focus({ preventScroll: true });
    // Closing a different panel above this button can change its position.
    const shift = next.getBoundingClientRect().top - top;
    if (Math.abs(shift) >= 1) window.scrollBy(0, shift);
  }
  function action(d, trigger) {
    const rowButton = trigger?.closest('.wt-row') ? trigger : null;
    if (d.activity) {
      const opening = detailId !== d.activity;
      detailId = opening ? d.activity : '';
      limit = TRACKING_PAGE;
      // Selecting an item must not turn it into the landing page on reload.
      if (location.hash !== '#tracking' && location.protocol !== 'file:') history.replaceState(null, '', '#tracking');
      redraw(rowButton);
      if (rowButton) return true;
      // Shortcuts on the radar still need to reveal records further down the page.
      const target = opening ? $('events') : $('watch-' + d.activity);
      target?.focus({ preventScroll: true });
      target?.scrollIntoView({ block: opening ? 'start' : 'nearest' });
      return true;
    }
    if (d.watch) {
      const id = d.watch;
      const verb = isTopic(id) ? '订阅' : '追踪';
      if (subscribed(id)) delete state.subscriptions[id];
      else state.subscriptions[id] = Date.now();
      if (!count() && route === 'tracking' && detailId === 'mine') detailId = '';
      toast(!save() ? '本地存储不可用，仅当前页面有效' :
        subscribed(id) ? '已' + verb + '，可在「追踪」查看相关动态' : '已取消' + verb);
    } else if ('markAlerts' in d) {
      state.alerts.forEach(a => { a.read = true; });
      if (!save()) toast('本地存储不可用，仅当前页面有效');
    } else return false;
    redraw(rowButton);
    return true;
  }
  function records(entries, empty) {
    if (!entries.length) return `<p class="wt-empty">${empty}</p>`;
    return entries.map(e => `<article class="wt-event${e.read === false ? ' unread' : ''}">
      <div>${e.labels?.length ? `<b>${esc(e.labels.join(' / '))}</b> · ` : ''}<time>${stamp(e.at)}</time> · ${esc(e.source)}${e.status ? ' · ' + esc(e.status) : ''}${e.read === false ? ' · 未读' : ''}</div>
      <h3>${link(e.url, e.title)}</h3>
      ${e.summary && e.summary !== e.title ? `<p>${esc(e.summary)}</p>` : ''}</article>`).join('');
  }
  function missingRules() {
    const known = new Set([...rules(), ...topics()].map(r => r.id));
    return Object.keys(state.subscriptions).filter(id => !known.has(id)).map(id => ({
      id, name: id.replace(/^person-/, '@').replace(/^topic-/, ''), glyph: 'clock', missing: true,
    }));
  }
  function control(id, selected) {
    return `data-activity="${esc(id)}" aria-expanded="${id === selected}"`;
  }
  function row(r, selected) {
    const items = events(r);
    const info = items[0]?.title || r.note;
    const open = selected === r.id;
    const attrs = control(r.id, selected);
    return `<div class="wt-row">
      <button id="watch-${esc(r.id)}" ${attrs}>${icon(r.glyph, 20)}<span>${esc(r.name)}<small>${esc(info)}</small></span></button>
      ${open || items.length ? `<button id="count-${esc(r.id)}" class="wt-count" ${attrs}>${open ? '收起' : '查看 ' + items.length + ' 条'} ${icon('next', 13)}</button>` : ''}
      ${toggle(r.id, r.name)}</div>
      ${open ? activity(r.id, r.name, [r], r.note) : ''}`;
  }
  function group(label, list, selected) {
    if (!list.length) return '';
    return `<section class="wt-box"><h2>${label}</h2>
      <div class="wt-grid">${list.map(r => row(r, selected)).join('')}</div></section>`;
  }
  function scanner(selected) {
    const spots = [[50, 20], [23, 37], [76, 37], [23, 63], [76, 63], [50, 80]];
    return `<div class="rd-scope"><div class="rd-wheel">
      <canvas width="1220" height="1220" aria-hidden="true" data-sonar></canvas><div class="rd-beam"></div>
      <button class="rd-core" data-scan aria-label="雷达扫描动画" aria-pressed="true" title="开关雷达动画"><img src="mark.svg?v=3" alt=""></button>
      ${channels.map((r, i) => `<button ${control(r.id, selected)} class="rd-pin" ${subscribed(r.id) ? 'data-subscribed' : ''}
        style="left:${spots[i][0]}%;top:${spots[i][1]}%">${r.type}</button>`).join('')}
    </div></div>`;
  }
  // The timeline includes older matches. Only the inbox is gated by subscription time.
  function matchesFor(list) {
    const combined = new Map();
    const pending = new Set(state.alerts.filter(a => !a.read).map(a => a.key));
    for (const rule of list) {
      if (rule.missing) continue;
      for (const item of events(rule)) {
        if (!combined.has(item.key)) combined.set(item.key, { ...item, labels: [], read: !pending.has(item.key) });
        if (list.length > 1) combined.get(item.key).labels.push(rule.name);
      }
    }
    return [...combined.values()].sort((a, b) => time(b.at) - time(a.at) || b.observed - a.observed);
  }
  function activity(id, label, list, note = '') {
    const items = matchesFor(list);
    const missing = list.filter(r => r.missing);
    return `<section class="wt-feed" id="events" tabindex="-1" aria-label="${esc(label)}">
      ${id === 'mine' ? `<div class="wt-heading"><h2>${esc(label)}</h2>
        ${unread() ? `<button class="wt-link" data-mark-alerts>全部标为已读 · ${unread()}</button>` : ''}
        <button class="wt-link" data-activity="mine">收起 ${icon('close', 15)}</button>
      </div>` : `<p class="wt-caption">${esc(note)}</p>`}
      ${missing.map(r => `<div class="wt-heading"><span>${esc(r.name)} · 暂未读取到数据</span>${toggle(r.id, r.name)}</div>`).join('')}
      ${records(items.slice(0, limit), '当前收录范围内暂无相关动态。')}
      ${items.length > limit ? `<button class="more" id="more">更早的动态 ${icon('down', 16)}</button>` : ''}
    </section>`;
  }
  function tracking(selected = '') {
    const list = rules();
    const mine = selected === 'mine' && count() > 0;
    const all = mine ? [...list, ...topics(), ...missingRules()].filter(r => subscribed(r.id)) : [];
    // One recent event per channel, so a batch of releases cannot fill the overview.
    const recent = channels.map(r => ({ r, item: events(r)[0] })).filter(row => row.item)
      .sort((a, b) => time(b.item.at) - time(a.item.at)).slice(0, 3);
    return `<div class="wt"><section class="wt-focus">
      <div class="wt-intro"><div class="wt-heading"><h1>${icon('radar', 26)} 最近动态</h1>
        ${count() ? `<button id="watch-mine" class="wt-link" ${control('mine', selected)}>${mine ? '收起追踪动态' : '查看追踪动态'} ${icon('arrow', 15)}</button>` : ''}</div>
        ${recent.map(({ r, item }) => `<button class="wt-recent" ${control(r.id, selected)}>
          <span>${r.type} <time>${stamp(item.at)}</time></span>
          <strong>${esc(item.title)}</strong></button>`).join('') || '<p>暂未读取到动态。</p>'}
      </div>${scanner(selected)}
      ${mine ? activity('mine', '追踪动态', all) : ''}
    </section>
    ${group('公共追踪', channels, selected)}${group('人物动态', list.filter(r => r.handle), selected)}</div>`;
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
    if (['tracking', 'labs', 'topic'].includes(route)) screen();
  });
  return { action, badge, count, directory, observe, relatedLinks, topic, tracking, boards };
}
