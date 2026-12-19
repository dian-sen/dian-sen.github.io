#!/usr/bin/env node
// 主站 index.html 结构校验：标记齐全、区块非空、标签配平、外链格式正确。
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.argv[2] ? path.resolve(process.argv[2]) : process.cwd();
const fail = (m) => { console.error('FAIL: ' + m); process.exit(1); };
const file = path.join(ROOT, 'index.html');
if (!fs.existsSync(file)) fail('index.html 不存在');
const html = fs.readFileSync(file, 'utf8');

for (const key of ['SITES', 'REPOS', 'FORKS']) {
  if (!html.includes('<!-- AUTO:' + key + ':BEGIN -->')) fail('缺少标记 AUTO:' + key + ':BEGIN');
  if (!html.includes('<!-- AUTO:' + key + ':END -->')) fail('缺少标记 AUTO:' + key + ':END');
}
const block = (key) => {
  const a = html.indexOf('<!-- AUTO:' + key + ':BEGIN -->');
  const b = html.indexOf('<!-- AUTO:' + key + ':END -->');
  return html.slice(a, b);
};

const sites = block('SITES');
const cards = [...sites.matchAll(/<article class="card">/g)].length;
if (cards === 0) fail('在线站点区块为空');
if (!/href="https:\/\/dian-sen\.github\.io\/[^"]*\/"/.test(sites)) fail('在线站点缺少站点地址');

const repos = block('REPOS');
const forks = block('FORKS');
const rows = [...repos.matchAll(/<li><div><b><a href="[^"]+">/g)].length
  + [...forks.matchAll(/<li><div><b><a href="[^"]+">/g)].length;
if (rows === 0) fail('仓库列表为空');

// 每个链接必须是完整的 https 地址，不允许相对路径或空 href
for (const m of html.matchAll(/<a\b[^>]*href="([^"]*)"[^>]*>/g)) {
  const href = m[1];
  if (href === '' || href === '#') fail('存在空链接');
  if (!/^(https:|#)/.test(href)) fail('非法链接: ' + href);
}

if (!html.includes('</html>')) fail('index.html 结尾异常');

// 标签配平
const tags = /<(\/?)(html|head|body|div|header|footer|article|section|nav|main|ul|li|p|span|a|h1|h2|style|title|strong|b|small|i|em)\b[^>]*?(\/?)>/g;
const stack = [];
let m;
while ((m = tags.exec(html))) {
  const closing = m[1] === '/', tag = m[2], selfClose = m[3] === '/';
  if (selfClose) continue;
  if (!closing) stack.push(tag);
  else if (stack.pop() !== tag) fail('标签不匹配: ' + tag);
}
if (stack.length) fail('未闭合标签: ' + stack.join(','));

const updated = (html.match(/<!-- AUTO:UPDATED -->([^<]*)<!-- \/AUTO:UPDATED -->/) || [])[1];
console.log('verify ok: ' + cards + ' 张站点卡片、' + rows + ' 条仓库、更新时间 ' + updated);
