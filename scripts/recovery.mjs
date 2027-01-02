// Only the sibling's scheduled runs make this read-only check.
import { appendFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const targets = {
  flash: { ref: 'radar-flash', prefix: 'Flash ', workflow: 'flash.yml', stale: 10, retry: 5 },
  news: { ref: 'radar-data', prefix: 'Update radar archive ', workflow: 'update-news.yml', stale: 45, retry: 30 },
};

export async function needsRecovery(target, get, now = Date.now()) {
  const { ref, prefix, workflow, stale, retry } = targets[target];
  // Translation commits retain the original collection time in their subject.
  const [latest] = await get('commits?sha=' + ref + '&per_page=1');
  const message = latest?.commit?.message || '';
  const checked = Date.parse(message.slice(prefix.length));
  if (!message.startsWith(prefix) || !Number.isFinite(checked) || checked > now)
    throw new Error('无法核实 ' + ref + ' 上次成功时间');
  const minutes = Math.floor((now - checked) / 60000);
  console.log(ref + ' 距上次成功采集 ' + minutes + ' 分钟');
  if (minutes < stale) return false;
  const { workflow_runs: runs } = await get('actions/workflows/' + workflow + '/runs?branch=main&per_page=10');
  return !runs.some(run => run.status !== 'completed' ||
    now - Date.parse(run.created_at) < retry * 60000);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { GITHUB_API_URL, GITHUB_REPOSITORY, GITHUB_OUTPUT, GH_TOKEN } = process.env;
  const get = async path => {
    const response = await fetch(GITHUB_API_URL + '/repos/' + GITHUB_REPOSITORY + '/' + path, {
      headers: { authorization: 'Bearer ' + GH_TOKEN },
      redirect: 'error', signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw new Error('GitHub HTTP ' + response.status);
    return response.json();
  };
  if (await needsRecovery(process.argv[2], get)) appendFileSync(GITHUB_OUTPUT, 'due=true\n');
}
