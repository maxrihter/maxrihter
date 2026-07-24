#!/usr/bin/env node
/**
 * Refreshes the "Code" column of the Now-shipping table in README.md, between
 * <!-- shipping:start --> and <!-- shipping:end -->, with recent pull requests.
 * Low-signal housekeeping PRs to my own repos are filtered out.
 */
const fs = require('fs');

const USER = process.env.GH_USER || 'maxrihter';
const TOKEN = process.env.GITHUB_TOKEN || '';
const README = 'README.md';
const BASE = `https://raw.githubusercontent.com/${USER}/${USER}/main/assets/icons`;

async function gh(path) {
  const res = await fetch(`https://api.github.com${path}`, {
    headers: {
      Accept: 'application/vnd.github+json',
      ...(TOKEN ? { Authorization: `Bearer ${TOKEN}` } : {})
    }
  });
  if (!res.ok) throw new Error(`GitHub ${path} -> ${res.status}`);
  return res.json();
}

async function shipping() {
  const data = await gh(
    `/search/issues?q=author:${USER}+type:pr&sort=updated&order=desc&per_page=20`
  );
  const items = (data.items || []).filter(pr => {
    const ownRepo = pr.repository_url.includes(`/repos/${USER}/`);
    const chore = /^(docs?|chore)[:(]/i.test(pr.title) || /(CHANGELOG|CONTRIBUTING|SECURITY|README)/i.test(pr.title);
    return !(ownRepo && chore);
  });
  return items.slice(0, 5).map(pr => {
    const repo = pr.repository_url.split('/').slice(-2).join('/');
    const dot = pr.state === 'open' ? 'dot-open' : 'dot-merged';
    const title = pr.title.length > 44 ? pr.title.slice(0, 43) + '…' : pr.title;
    return `- <img src="${BASE}/${dot}.svg" width="9"/> [\`${repo}#${pr.number}\`](${pr.html_url})<br/><sub>${title}</sub>`;
  });
}

(async () => {
  let md = fs.readFileSync(README, 'utf8');
  const lines = await shipping().catch(e => [`- _shipping unavailable_`]);
  const body = lines.length ? lines.join('\n') : '- _nothing yet_';
  md = md.replace(
    /<!-- shipping:start -->[\s\S]*?<!-- shipping:end -->/,
    `<!-- shipping:start -->\n\n${body}\n\n<!-- shipping:end -->`
  );
  fs.writeFileSync(README, md);
  console.log('changelog updated:', lines.length, 'PRs');
})();
