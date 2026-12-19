# dian-sen.github.io

个人项目主站导航，地址：https://dian-sen.github.io/

## 它是什么

一个纯静态的单页导航，汇总所有通过 GitHub Pages 托管上线的项目站点，以及暂未建站的开源仓库。页面内容由流水线自动生成，人工只需要维护文案与置顶。

## 目录结构

| 文件 | 作用 | 谁维护 |
| --- | --- | --- |
| `index.html` | 页面模板，含三个 `AUTO:*` 区块与 `AUTO:UPDATED` 时间戳 | 模板手改，区块自动 |
| `hub.data.json` | 站点/仓库的标题、描述、标签、排序、置顶，`extras` 收录组织下其他仓库 | **人手改** |
| `hub_build.mjs` | 生成器：按配置 + 仓库与 Pages 状态重写三个 AUTO 区块 | 脚本 |
| `hub_verify.mjs` | 结构校验：标记齐全、区块非空、链接合法、标签配平 | 脚本 |
| `hub_selftest.mjs` | 生成器自测：新增收录、私有/归档排除、幂等 | 脚本 |
| `.github/workflows/hub.yml` | 流水线：自测 → 生成 → 校验 → 有变化才提交 → 部署 Pages | 脚本 |
| `.github/workflows/notify-hub.yml.sample` | 给项目仓库用的通知模板 | 复制使用 |

## 自动收录规则

生成器每次运行都会拉取 `dian-sen` 的公开仓库，然后分桶：

- **在线站点**：`has_pages = true` 的仓库 → 生成卡片，地址 `https://dian-sen.github.io/<仓库名>/`
- **自研项目**：非 fork、没有 Pages → 列表行
- **Fork 与参考**：fork 且没有 Pages → 列表行
- **排除**：私有仓库、已归档仓库、主站仓库自身
- `hub.data.json` 里的 `section` 字段可以覆盖 fork 判断，`extras` 用来收录其他组织下的仓库（如 Xposed-Modules-Repo）
- 有配置的项目用配置文案；没配置的新仓库自动用仓库名、仓库描述和主语言

## 触发方式

| 触发 | 时机 |
| --- | --- |
| `push` | 改 `hub.data.json` / 脚本 / 模板 / 本 workflow |
| `schedule` | 每天 03:17 UTC 兜底刷新 |
| `workflow_dispatch` | Actions 页面手动运行 |
| `repository_dispatch: pages-deployed` | 项目仓库部署完成时立刻刷新（秒级收录新站点） |

## 日常操作

**新增了一个 Pages 站点**：什么都不用做，等下一次刷新（或让项目仓库发 `pages-deployed` 事件）就会出现在主站。想改文案，在 `hub.data.json` 的 `sites` 里加一段。

**新增了一个仓库（还没建站）**：同上，自动进「自研项目」或「Fork 与参考」。

**置顶**：把仓库名写进 `hub.data.json` 的 `pin` 数组，顺序即展示顺序。

**改版式**：只动 `index.html` 的 `<head><style>`，不要动 `AUTO:*` 标记本身。

推送后流水线会自动跑，`index.html` 没有实质变化时不会产生空提交。

## 让项目仓库通知主站

1. 在项目仓库 Settings → Secrets 新建 `HUB_DISPATCH_TOKEN`（classic PAT，scope 勾 `repo`）。
2. 复制 `.github/workflows/notify-hub.yml.sample` 到该项目仓库的 `.github/workflows/notify-hub.yml`。
3. 之后该项目每次 Actions 成功，都会 ping 主站并触发一次刷新。

没配也能用，只是新站点要等每日定时或下一次主站改动才出现。
