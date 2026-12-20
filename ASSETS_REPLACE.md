# ASSETS_REPLACE.md — 素材替换清单

替换原则：**保持文件名与比例不变**，直接覆盖 `assets/` 下同名文件即可，无需改代码。
所有占位素材均由 `tools/gen-assets.mjs` 在本地程序化生成，不含任何真实地图、真实数据或外部图片。

## 一、视频 assets/video/

| 文件 | 用途 | 当前规格 | 体积上限 | 替换注意 |
|---|---|---|---|---|
| `hero_loop.mp4` | 首屏背景静音循环视频 | 1920×1080 · 24fps · 10s · H.264 (Baseline) · yuv420p · 无音轨 · faststart | 8MB | 必须 H.264 + **无音轨**（`-an`）；时长 8–15s；首尾尽量衔接以便循环；poster 取第 1 帧 |
| `s01_linfen_loop.mp4` | S-01 开场与区位锁定（弹层内播放） | 1920×1080 · 30fps · 15s · H.264 · 无音轨 | 8MB | 同上；15s 左右；真实地图须用带审图号底图 |
| `s02_baotou_loop.mp4` | S-02 三维沙盘与光效（弹层内播放） | 1920×1080 · 24fps · 10s · H.264 · 无音轨 | 8MB | 同上；10–15s |

转码命令（任意来源视频 → 合规静音 H.264）：

```bash
ffmpeg -i input.mov -t 12 -vf "scale=1920:1080:force_original_aspect_ratio=decrease,pad=1920:1080:(ow-iw)/2:(oh-ih)/2,fps=24" -an -c:v libx264 -profile:v baseline -pix_fmt yuv420p -b:v 3M -maxrate 5M -movflags +faststart hero_loop.mp4
```

## 二、图片 assets/img/（全部 WebP，宽 1600–2560，单张 <150KB）

| 文件 | 用途 | 尺寸 | 替换注意 |
|---|---|---|---|
| `hero_poster.webp` | 首屏视频海报（视频加载前 / 失败时显示） | 1920×1080 | 取 `hero_loop.mp4` 第 1 帧，避免闪变 |
| `s01_poster.webp` | S-01 视频海报 + 列表缩略图 | 1920×1080 | 取视频代表帧；同比例 16:9 |
| `s01_page_01.webp` · `s01_page_02.webp` | S-01 高保真核心单页 ×2 | 1920×1080 | 导出 PPT 单页为 PNG 后转 WebP；保持 16:9 |
| `s02_poster.webp` | S-02 视频海报 | 1920×1080 | 取第 1 帧 |
| `s02_sandbox.webp` | S-02 高精度沙盘图 + 列表缩略图 | 2560×1440 | 16:9；单张 <500KB |
| `s02_before.webp` / `s02_after.webp` | S-02 前后对比滑块（原稿 / 完成稿） | 1920×1080 | 两张**必须同尺寸同构图**，滑块才能对齐 |
| `a01_before.webp` / `a01_after.webp` | A-01 Before/After 滑块（原稿截图 / 重构页） | 1920×1080 | 同上；原稿截图需脱敏 |
| `a01_page_01.webp` · `02` · `03` | A-01 核心页 ×3 | 1920×1080 | 16:9 |
| `a02_dna_board.webp` | A-02 视觉 DNA 板 + 列表缩略图 | 1920×1080 | 16:9 |
| `a02_chart01_before/after.webp` | A-02 图表一对比滑块 | 1600×900 | 成对同尺寸；16:10 |
| `a02_chart02_before/after.webp` | A-02 图表二对比滑块 | 1600×900 | 成对同尺寸；16:10 |
| `a02_page_01.webp` | A-02 核心页 | 1920×1080 | 16:9 |
| `b01_pages_grid.webp` | B-01 全本页面拼图 + 列表缩略图 | 2560×1440 | 4–6 张页面整齐拼图；长图建议分段 |
| `b01_table_before/after.webp` | B-01 表格规整前后对比滑块 | 1600×900 | 成对同尺寸；16:10 |
| `qr_wechat_placeholder.webp` | 微信二维码占位 | 600×600 | 替换为真实二维码；正方形；建议 PNG/WebP |

## 三、矢量图 assets/svg/

| 文件 | 用途 | 尺寸（viewBox） | 替换注意 |
|---|---|---|---|
| `s01_storyboard.svg` | S-01 动效分镜（六格） | 1200×700 | 可直接编辑文字；或用真实动画截图替换（保持比例） |
| `a01_logic_line.svg` | A-01 逻辑主线（六段） | 1200×260 | 编辑节点文字与页码范围 |
| `sop_flow.svg` | 六步 SOP 独立矢量版（供 PPT / 其他材料复用；页面内为响应式 HTML 版本） | 1200×220 | 可编辑 |
| `favicon.svg` | 站点图标 | 64×64 | — |

## 四、文档 assets/docs/

| 文件 | 用途 | 规格 | 替换注意 |
|---|---|---|---|
| `project_kickoff_checklist.pdf` | 项目启动资料清单下载 | A4 · 约 1–2 页 · 648KB | 上限 2MB；替换时同步更新 HTML 源 |
| `project_kickoff_checklist.html` | 上述 PDF 的可打印源 | — | 修改后用浏览器“打印 → 另存为 PDF”重新生成 |

## 五、可替换的文本占位（详见 CONTENT_MAP.md）

| 位置 | 当前内容 | 说明 |
|---|---|---|
| `#contact-email` 与 `js/main.js` 顶部 `CONTACT.email` | `wangli@example.com` | 占位邮箱，两处需同步替换 |
| `#quote-s` `#quote-a` `#quote-b` | S / A / B 价值短句 | 原文以省略号结尾，当前为补全示意，请替换为完整原文 |

## 六、合规提醒

- **地图**：站内所有地形 / 沙盘 / 区位画面均为抽象程序化图形。替换为真实地图时，必须使用带审图号的地图或自然资源部标准地图服务，不得绘制、使用未审图的中国地图。
- **脱敏**：替换的项目画面须去除敏感数据、坐标与未公开信息；每个案例卡片均保留“脱敏说明”。
- **声音**：所有视频不得带音轨，页面不会自动播放声音。
