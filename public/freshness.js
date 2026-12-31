'use strict';
// The last good page must also warn readers when no new build reaches Pages.
function showFreshness(box, lastSuccess, now = Date.now()) {
  const at = Date.parse(lastSuccess);
  const valid = Number.isFinite(at) && at <= now;
  const stale = !valid || now - at >= 2 * 30 * 60000;
  const text = !stale
    ? ''
    : valid
      ? '常规资讯可能已过期，最近成功采集于北京时间 ' +
        new Date(at + 8 * 3600000).toISOString().slice(5, 16).replace('-', '/').replace('T', ' ') + '。'
      : '暂时无法确认最近成功采集时间。';
  if (box.textContent !== text) box.textContent = text;
  box.hidden = !stale;
}
