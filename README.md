# dian-sen.github.io

个人项目主站导航，地址：https://dian-sen.github.io/

## 它是什么

一个纯静态的单页导航，用一张 HTML 汇总所有通过 GitHub Pages 托管上线的项目站点，以及暂未建站的公开仓库。没有构建步骤、没有依赖、没有 JS 框架。

## 收录内容

| 区块 | 内容 |
| --- | --- |
| 在线站点 | ExcelWorkbench（离线表格工作台）、facex（固件表盘提取） |
| 自研项目 | HowToLiveBetter、mi-fitness-band-spoof、MiFitDeviceMask、WatchfaceMaker、XiaomiWatchfaceInstaller、OnePlus 15 游戏镜像规范、oronbox-personal-builder、cfip、singbox-ruleset |
| Fork 与参考 | NetProxy-Magisk、Magisk_AsoulOpt、FlClash、proton.me、heart-rate-server、LSPosed、Xposed 模块发布页 |

## 怎么维护

1. 直接改 `index.html`：想加一个站点，复制一张 `<article class="card">`，替换标题、描述、标签、在线地址和仓库链接。
2. 只有源码没有站点的项目，放进 `<ul class="repos">` 列表，一行一个 `<li>`。
3. 提交并 push 到 `main`，GitHub Pages 会自动重建，一般 1 分钟内生效。

改了哪些地方要同步：

- 新增 Pages 站点 → 加一张卡片，并更新本 README 的「收录内容」表格。
- 站点下线 → 删卡片，把仓库挪进下方列表。
- 改版式或配色 → 只动 `<head>` 里的 `<style>`，所有颜色走 `:root` 变量。

## 相关仓库的自动部署

- ExcelWorkbench：`.github/workflows/pages.yml` 在 `browser-local/` 变更时自动构建并部署到 https://dian-sen.github.io/excel-workbench/
- facex：同仓 `.github/workflows/pages.yml` 自动部署到 https://dian-sen.github.io/facex/
