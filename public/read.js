'use strict';
// Apply the saved theme before the first paint on both the feed and article pages.
try {
  document.documentElement.classList.toggle('dark', JSON.parse(localStorage.getItem('radar:dark')) !== false);
} catch {
  document.documentElement.classList.add('dark');
}
// Show the forwarding hint only in the app whose menu it describes.
document.addEventListener('DOMContentLoaded', () => {
  const tip = document.querySelector('.read-tip');
  if (tip && /MicroMessenger/i.test(navigator.userAgent)) tip.hidden = false;
});
