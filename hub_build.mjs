#!/usr/bin/env node
// 主站导航自动生成器：读取 hub.data.json（人工维护的文案、排序、置顶）
// 和 GitHub 仓库 / Pages 状态，重写 index.html 里的 AUTO 区块。
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.argv[2] ? path.resolve(process.argv[2]) : process.cwd();
const TOKEN = process.env.GITHUB_TOKEN || process.env.GH_TOKEN || '';
const CFG = JSON.parse(fs.readFileSync(path.join(ROOT, 'hub.data.json'), 'utf8'));
const OWNER = CFG.owner;
const SELF = CFG.selfRepo || (OWNER + '.github.io');
const API = 'https://api.github.com';
const log = [];

function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

async function api(p) {
  const headers = { Accept: 'application/vnd.github+json', 'User-Agent': 'dsh-hub-builder' };
  if (TOKEN) headers.Authorization = 'Bearer ' + TOKEN;
  for (let i = 0; i < 4; i += 1) {
    const res = await fetch(API + p, { headers });
    if (res.status === 403 || res.status === 429) {
      await new Promise((r) => setTimeout(r, 3000 * (i + 1)));
      continue;
    }
    if (!res.ok) throw new Error(p + ' -> ' + res.status + ' ' + (await res.text()).slice(0, 200));
    return res.json();
  }
  throw new Error('rate limited: ' + p);
}

async function listRepos() {
  // 仅用于本地/CI 测试：用固定数据代替真实 API，验证新增仓库与站点会被自动收录
  if (process.env.HUB_FIXTURE_REPOS) {
    const fixture = JSON.parse(fs.readFileSync(process.env.HUB_FIXTURE_REPOS, 'utf8'));
    const visible = fixture.filter((r) => !r.private && !r.archived);
    log.push('FIXTURE 模式: ' + fixture.length + ' 个仓库，可见 ' + visible.length);
    return visible;
  }
  const all = [];
  for (let page = 1; page <= 10; page += 1) {
    const batch = await api('/users/' + OWNER + '/repos?per_page=100&type=owner&page=' + page);
    all.push(...batch);
    if (batch.length < 100) break;
  }
  return all.filter((r) => !r.private && !r.archived);
}

function siteUrlFor(repoName) {
  const base = CFG.siteBase.replace(/\/+$/, '/');
  return repoName === SELF ? base : base + repoName + '/';
}

function cardHtml(name, repo, override) {
  const o = override || {};
  const title = o.title || repo.name;
  const badge = o.badge || '网页版';
  const desc = o.desc || repo.description || '（无描述）';
  const tags = (o.tags && o.tags.length ? o.tags : [repo.language || '网页', ...(repo.topics || []).slice(0, 2)]).filter(Boolean);
  const url = siteUrlFor(name);
  const short = url.replace(/^https?:\/\//, '');
  return [
    '      <article class="card">',
    '        <div class="card-head"><strong>' + esc(title) + '</strong><span class="badge">' + esc(badge) + '</span></div>',
    '        <p>' + esc(desc) + '</p>',
    '        <ul class="tags">' + tags.map((t) => '<li>' + esc(t) + '</li>').join('') + '</ul>',
    '        <span class="site-url">' + esc(short) + '</span>',
    '        <div class="card-links">',
    '          <a class="btn btn-primary" href="' + esc(url) + '">打开站点 ↗</a>',
    '          <a class="btn btn-ghost" href="' + esc(repo.html_url) + '">' + esc(o.repoLabel || '源码仓库') + '</a>',
    '        </div>',
    '      </article>'
  ].join('\n');
}

function rowHtml(repo, override) {
  const o = override || {};
  const title = o.title || repo.name;
  const desc = o.desc || repo.description || '（无描述）';
  const lang = o.lang || repo.language || 'Repo';
  return '      <li><div><b><a href="' + esc(repo.html_url) + '">' + esc(title) + '</a></b><small>' + esc(desc) + '</small></div><span class="lang">' + esc(lang) + '</span></li>';
}

function ordered(names, curatedOrder, rank) {
  const seen = new Set();
  const out = [];
  for (const n of CFG.pin || []) {
    if (names.includes(n) && !seen.has(n)) { seen.add(n); out.push(n); }
  }
  for (const n of curatedOrder) {
    if (names.includes(n) && !seen.has(n)) { seen.add(n); out.push(n); }
  }
  const rest = names.filter((n) => !seen.has(n));
  rest.sort((a, b) => (rank.get(b) || 0) - (rank.get(a) || 0));
  return out.concat(rest);
}

function replaceBlock(html, key, body) {
  const re = new RegExp('(<!-- AUTO:' + key + ':BEGIN -->)([\\s\\S]*?)(<!-- AUTO:' + key + ':END -->)');
  if (!re.test(html)) {
    log.push('WARN 缺少标记 AUTO:' + key);
    return html;
  }
  return html.replace(re, (m, a, _mid, c) => a + '\n' + body + '\n      ' + c);
}

const repos = await listRepos();
log.push('repos: ' + repos.length);
const byName = new Map(repos.map((r) => [r.name, r]));
const rank = new Map(repos.map((r) => [r.name, Date.parse(r.pushed_at || 0) || 0]));

const extras = (CFG.extras || []).map((e) => ({
  name: e.full,
  html_url: 'https://github.com/' + e.full,
  description: e.desc || '',
  language: e.lang || '',
  fork: e.section === 'forks'
}));
for (const e of extras) {
  if (!byName.has(e.name)) { byName.set(e.name, e); rank.set(e.name, Date.parse(e.pushed_at || 0) || 0); }
}
// 允许在 hub.data.json 里显式指定 section，覆盖按 fork / has_pages 的自动判断
const forced = new Map();
for (const [sec, bucket] of Object.entries({ repos: CFG.repos, forks: CFG.forks })) {
  for (const [n, o] of Object.entries(bucket || {})) if (o && o.section) forced.set(n, o.section);
}
const siteNames = repos.filter((r) => r.has_pages && r.name !== SELF).map((r) => r.name);
const pool = [...repos.filter((r) => !r.has_pages && r.name !== SELF).map((r) => r.name),
  ...extras.map((e) => e.name)];
const forkNames = pool.filter((n) => { const f = forced.get(n); if (f) return f === 'forks'; const r = byName.get(n); return !!(r && r.fork); });
const ownNames = pool.filter((n) => !forkNames.includes(n));
log.push('sites: ' + siteNames.join(',') + ' | own: ' + ownNames.length + ' | forks: ' + forkNames.length);

if (siteNames.length + ownNames.length + forkNames.length === 0) {
  console.error('FATAL: 未取到任何仓库，疑似 API 失败，拒绝写入空页面');
  process.exit(1);
}
const siteCards = ordered(siteNames, Object.keys(CFG.sites || {}), rank)
  .map((n) => cardHtml(n, byName.get(n), (CFG.sites || {})[n]))
  .join('\n');
const ownRows = ordered(ownNames, Object.keys(CFG.repos || {}), rank)
  .map((n) => rowHtml(byName.get(n), (CFG.repos || {})[n]))
  .join('\n');
const forkRows = ordered(forkNames, Object.keys(CFG.forks || {}), rank)
  .map((n) => rowHtml(byName.get(n), (CFG.forks || {})[n]))
  .join('\n');

const indexPath = path.join(ROOT, 'index.html');
let html = fs.readFileSync(indexPath, 'utf8');
html = replaceBlock(html, 'SITES', siteCards);
html = replaceBlock(html, 'REPOS', ownRows);
html = replaceBlock(html, 'FORKS', forkRows);
if (/BEGIN -->\s*<!-- AUTO:\w+:END/.test(html)) {
  console.error('FATAL: 有 AUTO 区块未被填充');
  process.exit(1);
}
const stamp = new Date().toISOString().slice(0, 10);
html = html.replace(/<!-- AUTO:UPDATED -->[\s\S]*?<!-- \/AUTO:UPDATED -->/g, '<!-- AUTO:UPDATED -->' + stamp + '<!-- /AUTO:UPDATED -->');
fs.writeFileSync(indexPath, html);
log.push('written ' + indexPath + ' (' + html.length + ' bytes, 站点 ' + siteNames.length + ' / 自研 ' + ownNames.length + ' / fork ' + forkNames.length + ')');
console.log(log.join('\n'));