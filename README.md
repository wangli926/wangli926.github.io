# 王莉｜空间规划视觉叙事 — 作品集网站

纯静态个人作品集网站：无框架、无构建、无外链、无自动声音。直接用本地服务器预览，也可直接双击 `index.html` 查看基础版。

## 启动预览

任选其一（在 `D:\WorkBuddy_Output\Portfolio_WangLi_2026-12-20\` 目录下执行）：

```bash
# 方式 A：本机自带 Node（无需安装任何依赖）
node tools/serve.mjs 8080

# 方式 B：有 Python 时
python -m http.server 8080
```

打开 **http://127.0.0.1:8080/** 。
直接双击 `index.html` 也能看（file:// 协议）：样式、脚本、视频、图片均已验证可用，仅本地服务器下的体验最完整。

## 目录结构

```
index.html                       页面（全部文案在此；六个 .chapter[data-steps] 粘性舞台）
css/style.css                    样式（配色变量、舞台分层、六类动画、响应式、reduced-motion、无脚本兜底）
js/main.js                       交互（滚动进度→步骤、视频单播、菜单、弹层、滑块、表单）
assets/
  video/  hero_loop.mp4 · s01_linfen_loop.mp4 · s02_baotou_loop.mp4
  img/    23 张 WebP（海报、单页、前后对比、二维码占位）
  svg/    s01_storyboard.svg · a01_logic_line.svg · sop_flow.svg · favicon.svg
  docs/   project_kickoff_checklist.pdf（+ 同名 .html 打印源）
  fonts/  空。当前使用系统字体回退链；如需内置字体，放入此目录并在 style.css 中声明
tools/                           开发工具（不是网站运行依赖）
  gen-assets.mjs / drawlib.js / lab.html / cdp.mjs   程序化生成占位素材 + CDP 封装
  serve.mjs                      零依赖本地静态服务器（支持视频 Range）
  check.mjs                      自检脚本（逐步状态、动画审计、1440/1366/390、reduced-motion、file://）
  screenshots/                   各章节各步骤截图 + check-report.json
ASSETS_REPLACE.md                素材替换清单
CONTENT_MAP.md                   文案位置地图
README.md
```

## 页面结构（背景是 3D 舞台，滚动是镜头）

每个章节 = `.chapter[data-steps]`（用 `--chapter-h` 决定滚动行程）+ 内部 `.stage`（`position: sticky; height: 100vh; overflow: hidden`），舞台分三层：`.layer-bg`（底图 / 视频，随进度缓推）→ `.layer-mark`（内联 SVG 标注：锁定框、准星、边界、SOP 细线）→ `.layer-info`（文字与卡片）。`js/main.js` 只做一件事：把章节进度写入 `--p`（章节进度 0–1）与 `--q`（步内进度 0–1），并按进度切换 `data-step` 及 `is-active / is-past / is-next / is-dim`；其余全部由 CSS 完成。

| 章节 | 行程 | 步骤 | 看点 |
|---|---|---|---|
| 01 Hero | 100vh | 1 | 视频铺满、标题遮罩擦除、四角锁定、履历轴、双按钮 |
| 02 护城河 | 320vh | 3 | 左侧三张证据卡同位替换；右上 SOP 六步细线随滚动描边；等高线 + 视觉 DNA 六维；光扫一次、大数字只脉冲一次、底部对比条 |
| 03 作战室 | 600vh | 5 | 左侧层级索引 + 右侧舞台每次一个案例：S-01 锁定/边界描边，S-02 光扫 + 指标卡 + 小对比窗，A-01 Before/After 遮罩线随滚动 scrub + 逻辑线，A-02 DNA 板与图表依次点亮，B-01 档案网格归位 + 大标签 |
| 04 服务矩阵 | 200vh | 3 | 三卡聚焦扩展、暖金描边、交付清单逐条、边界栏放大一次 |
| 05 交付流程 | 250vh | 4 | 路径随滚动生长、节点锁定框依次出现、“支付 50% 启动金”徽章只脉冲一次、PDF 延迟出现 |
| 06 发起诊断 | 100vh | 1 | 深墨收尾、地形拉远、左标题右表单、底部收束句 |

动画只保留六类：镜头缓推 / 遮罩擦除 / 四角锁定 / SVG 描边 / 卡片上移淡入 / 非焦点压暗，缓动统一 `cubic-bezier(0.22,1,0.36,1)`，无弹跳、无旋转飞入、无粒子、无自动轮播、无无限循环，不劫持滚轮。同一时间只播放一条视频（按章节可见性与场景激活决定，弹层打开时舞台视频暂停）。`prefers-reduced-motion` 下全部改为静态淡入、视频隐藏；无 JS 时所有步骤内容顺次可见。

## 替换真实素材的流程

1. 打开 `ASSETS_REPLACE.md`，按“文件路径”一列逐个替换 `assets/` 下的文件，**保持文件名不变**即无需改代码。
2. 打开 `CONTENT_MAP.md`，按 ID 定位 `index.html` 中的文案进行修改。
3. 在项目目录运行 `node tools/check.mjs` 复检（横向滚动、视频、弹层、滑块、外链、离线）。

## 全局规格

- 配色：`--bg-deep #0E1512` · `--bg-warm #F5F3EE` · `--bg-rock #D8D4CB` · `--ink #16211D` · `--green #1F4D3A` · `--navy #16283A` · `--gold #C8A45C`（`css/style.css` 顶部变量）。暖金只用于当前锁定框、关键数字、按钮与活动节点
- 字体：系统回退链，无在线字体。标题 Noto Sans SC / 思源黑体 / 苹方 / 微软雅黑，字重 900；标注与数字 Roboto Mono / Consolas 回退
- 版心：桌面 1440×900 下版心 1360px、左右边距 72px；标题 44–72px、正文 17–20px、注释 13–14px。移动端 390×844：视频降级为静态海报 + 轻淡入，保留 sticky 但行程缩短，不做重度 scrub
- 明暗节奏：Hero 深色 → 护城河深色（地形舞台）→ 作战室深墨 → 服务矩阵暖白 → 流程岩灰 → 联系深色收尾
- 动效：见上文“页面结构”；`prefers-reduced-motion` 下关闭全部动画与视频自动播放

## 自检结果（node tools/check.mjs，Chrome 无头）

146 项全部通过，要点：
- 1440×900 与 1366×768：六章节行程 100/320/600/200/250/100vh；02 三步始终只有一张证据卡聚焦、旧卡 0.25 退后、SOP 描边随进度并在第 3 步描完、数字只脉冲一次；03 五步每次只有一个场景、索引高亮、全页同时只播一条视频、A-01 遮罩线随滚动 scrub（50%→65%→80%）、A-02 两张图表依次点亮；04 一卡聚焦展开、另两卡 0.45 压暗、交付清单错峰出现；05 路径随滚动生长、徽章只动画一次、悬浮按钮在本章退场；06 收尾淡入
- 动画审计：无无限循环动画；所有动画与过渡的缓动均为 `cubic-bezier(0.22,1,0.36,1)`；样式表无 `infinite`、无外链
- 390×844：视频降级为静态图、sticky 与步骤切换保留、卡片可点开、菜单可展开、无横向滚动
- 5 个案例弹层均可打开/关闭（按钮、×、Esc、点击遮罩），弹层视频播放时舞台视频暂停；对比滑块可拖动
- `prefers-reduced-motion`：无视频自动播放、无运行中动画、步骤仍可切换且静态可读
- file:// 直接打开：样式与脚本生效、步骤切换、视频可播放、图片全部可见
- 无控制台错误/警告，所有资源 HTTP 状态正常，无外链；资料清单 PDF 可下载

截图见 `tools/screenshots/`（`1440-s01-hero` … `1440-s06-contact`、`1366-*`、`390-*`、`RM-*`，每个多步章节按 `s02-step1…3` 命名）。

## 已知限制

1. **联系方式为占位**：邮箱 `wangli@example.com` 与微信二维码均为占位，需替换（见 `ASSETS_REPLACE.md`）。表单通过 mailto 调起邮件客户端，没有后端，不会出现“提交成功”的假提示。
2. **价值短句为补全示意**：S / A / B 三条价值短句的原文以省略号结尾，站内为按语义补全的版本，请替换为完整原文（`index.html` 中 `#quote-s` `#quote-a` `#quote-b`）。
3. **仅 WebP，未配 JPG 兜底**：所有现代浏览器（Chrome / Edge / Firefox / Safari 14+）均支持 WebP；如必须支持 Safari 13 及以下，可在 `<img>` 外包 `<picture>` 增加 JPG 源。
4. **地图合规**：当前所有地形、沙盘、区位画面均为程序化抽象图，不含真实地理边界。替换为真实地图时，须使用带审图号的地图或自然资源部标准地图服务，不得使用未审图的中国地图。
5. **弹层依赖 `<dialog>`**：Chrome 37+ / Safari 15.4+ / Firefox 98+；更旧浏览器会以普通块的方式显示弹层内容（脚本已做降级，不会报错）。
6. **无头环境的剪贴板**：自检在无头浏览器中无法访问剪贴板，页面会如实提示“复制失败，请手动选中邮箱复制”；在正常浏览器中可复制。
7. `tools/` 目录与 `tools/screenshots/` 是开发与验收产物，可整体删除，不影响网站运行。
8. **步骤切换依赖 JS**：粘性舞台的 `--p / --q` 与 `data-step` 由脚本写入；脚本未执行时（`html.no-js`）所有步骤内容按顺序静态展开，仍可完整阅读。
9. **滚动行程固定为 vh 倍数**：章节高度写死为 320vh / 600vh / 200vh / 250vh，在极矮的桌面窗口（高度 < 700px）下 05 的合作守则区域可能需要滚动才能看全。
10. **底图自带标注**：`s02_sandbox.webp` 等占位图内含“示例占位·待替换”等字样与角标，与页面的锁定框叠在一起；替换真实素材后即消失。

## 环境检查结果（开发时）

- Node 22：可用（素材生成与自检脚本基于它）
- Python：系统 PATH 无 Python（仅 WorkBuddy 内置），故预览命令以 `node tools/serve.mjs` 为准
- Pillow：无；占位图改用 Node + 无头 Chrome Canvas 生成，未使用 Python
- FFmpeg：系统 PATH 无；使用本机已有的 FFmpeg（Lenovo LegionZone 组件）完成 H.264 编码
- Playwright：无；使用 Chrome DevTools Protocol（Node 22 内置 WebSocket）完成截图与自检
