#!/usr/bin/env node
// 生成器自测：用固定仓库数据跑一遍，确认新增站点/仓库/fork 会被收录，
// 私有与归档仓库被排除，并且重复生成结果字节一致（幂等）。
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const ROOT = path.resolve(process.argv[2] || '.');
const fail = (m) => { console.error('FAIL: ' + m); process.exit(1); };

const fixture = [
  { name: 'excel-workbench', html_url: 'https://github.com/dian-sen/excel-workbench', description: '', language: 'JavaScript', fork: false, private: false, archived: false, has_pages: true, pushed_at: '2026-12-18T00:00:00Z' },
  { name: 'brand-new-site', html_url: 'https://github.com/dian-sen/brand-new-site', description: '新上线站点', language: 'TypeScript', fork: false, private: false, archived: false, has_pages: true, pushed_at: '2026-12-19T10:00:00Z' },
  { name: 'brand-new-repo', html_url: 'https://github.com/dian-sen/brand-new-repo', description: '新自研仓库', language: 'Rust', fork: false, private: false, archived: false, has_pages: false, pushed_at: '2026-12-19T11:00:00Z' },
  { name: 'brand-new-fork', html_url: 'https://github.com/dian-sen/brand-new-fork', description: '新 fork', language: 'C', fork: true, private: false, archived: false, has_pages: false, pushed_at: '2026-12-19T09:00:00Z' },
  { name: 'archived-thing', html_url: 'https://github.com/dian-sen/archived-thing', description: '归档', language: 'Go', fork: false, private: false, archived: true, has_pages: false, pushed_at: '2025-01-01T00:00:00Z' },
  { name: 'private-thing', html_url: 'https://github.com/dian-sen/private-thing', description: '私有', language: 'Go', fork: false, private: true, archived: false, has_pages: false, pushed_at: '2025-01-01T00:00:00Z' }
];

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'hub-selftest-'));
fs.copyFileSync(path.join(ROOT, 'index.html'), path.join(tmp, 'index.html'));
fs.copyFileSync(path.join(ROOT, 'hub.data.json'), path.join(tmp, 'hub.data.json'));
fs.copyFileSync(path.join(ROOT, 'hub_build.mjs'), path.join(tmp, 'hub_build.mjs'));
fs.writeFileSync(path.join(tmp, 'fixture.json'), JSON.stringify(fixture, null, 2));

const run = () => execFileSync(process.execPath, [path.join(tmp, 'hub_build.mjs'), tmp], {
  env: { ...process.env, HUB_FIXTURE_REPOS: path.join(tmp, 'fixture.json') },
  encoding: 'utf8'
});

run();
const first = fs.readFileSync(path.join(tmp, 'index.html'), 'utf8');
run();
const second = fs.readFileSync(path.join(tmp, 'index.html'), 'utf8');
if (first !== second) fail('生成不幂等：两次结果不一致');

const block = (k) => {
  const a = first.indexOf('<!-- AUTO:' + k + ':BEGIN -->');
  const b = first.indexOf('<!-- AUTO:' + k + ':END -->');
  return first.slice(a, b);
};

if (!block('SITES').includes('brand-new-site')) fail('新增 Pages 站点未被收录');
if (!block('REPOS').includes('brand-new-repo')) fail('新增自研仓库未被收录');
if (!block('FORKS').includes('brand-new-fork')) fail('新增 fork 未被收录');
if (first.includes('archived-thing')) fail('归档仓库被收录');
if (first.includes('private-thing')) fail('私有仓库被收录');

execFileSync(process.execPath, [path.join(ROOT, 'hub_verify.mjs'), tmp], { stdio: 'inherit' });
console.log('selftest ok: 新增站点/仓库/fork 自动收录，私有与归档排除，生成幂等');
