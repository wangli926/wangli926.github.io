# CONTENT_MAP.md — 文案位置地图

所有文案都在 `index.html`。按 ID 或选择器定位后直接修改，样式无需改动。
`js/main.js` 顶部 `CONTACT.email` 需与 `#contact-email` 保持一致。
页面按「章节 `.chapter[data-steps]` → 粘性舞台 `.stage` → 步骤」组织：带 `data-step-item="k"` 的元素在第 k 步显示（可写多步如 `"1,2"`），章节根的 `data-steps` 为步骤总数。只改文案时不必动这些属性。

## 固定元素

| 内容 | 位置 |
|---|---|
| 左上品牌「WL / 空间规划视觉叙事」 | `.brand` |
| 右上导航（护城河 / 高光作品 / 服务矩阵 / 合作流程 / 发起诊断） | `#site-nav` |
| 右侧章节进度细线 | `.rail` |
| 右下固定按钮「预约视觉诊断」（05、06 两章内自动退场，避免与章内按钮重叠） | `.fab`（指向 `#contact`） |

## 01｜序章（`#hero`）

| 内容 | ID / 选择器 |
|---|---|
| 眉标：独立视觉外脑 · 政企 / 生态修复 / 国土空间规划 | `#hero .eyebrow` |
| 主标题：王莉｜空间规划视觉叙事 | `#hero-title`（`.hero__name` 名字 / `.hero__role` 身份） |
| 定位句 | `#hero-tagline` |
| 介绍第一段（设计院 5 年 / 北大备考） | `#hero-intro-1` |
| 介绍第二段（拒绝 PPT 美工式排版） | `#hero-intro-2` |
| 履历标签 ×3 | `#hero-tags` |
| 按钮：查看 S 级高光 → `#work`；发起项目诊断 → `#contact` | `.hero__actions` |
| 首屏视频与海报 | `.hero-video`（poster 与 source 路径见 ASSETS_REPLACE.md） |

## 02｜护城河（`#why`，320vh，3 步）

| 内容 | ID / 选择器 |
|---|---|
| 标题「为什么找我」 | `#why-title` |
| 顶部判断「不是美化，是空间逻辑、技术精准与评审心理的三重缝合。」 | `#why-lead` |
| 证据卡 1：系统思维（第 1 步） | `#card-sys`（`data-step-item="1"`） |
| 证据卡 2：技术护城河（第 2 步） | `#card-tech`（`data-step-item="2"`） |
| 证据卡 3：高光战绩（第 3 步，含 `.stats` 大数字） | `#card-record`（`data-step-item="3"`） |
| 右上六步 SOP（叙事重构 → … → PPT 交付） | `#sop`：`.sop__list li strong` 步骤名；`.sop__cap span` 六条随滚动切换的说明；`.sop__note` 注释 |
| 视觉 DNA 六维（第 2 步） | `#dna`（每项：`.dna__k` 维度名，`.dna__v` 描述） |
| 底部对比条「普通美工排版 × / 空间视觉叙事 ✓ / 展开对比」 | `#compare .strip__bar` |
| 对比表「普通美工 vs 我」 | `#compare-panel table.compare`（点对比条展开） |

## 03｜作战室（`#work`，600vh，5 步）

| 内容 | ID / 选择器 |
|---|---|
| 标题「高光作品」与导语 | `#work-title`、`#work .lead` |
| 左侧层级索引（S 决胜高光 / A 核心叙事 / B 全案落地 + 五个案例名） | `#case-index .index__item`（可点击跳到对应步骤） |
| 三条价值短句（按步骤切换） | `#quote-s`（第 1–2 步）、`#quote-a`（第 3–4 步）、`#quote-b`（第 5 步） |

右侧舞台每次只显示一个案例（`.scene`），项目名等信息需在「舞台场景」与「弹层」两处同步修改：

| 案例 | 舞台场景 | 弹层 | 舞台标题 / 弹层标题 |
|---|---|---|---|
| S-01 临汾矿山生态修复 · 开场与区位锁定 | `#case-s01` | `#dlg-s01` | `.slate h3` / `#dlg-s01-title` |
| S-02 包头防沙带示范工程 · 三维沙盘 | `#case-s02` | `#dlg-s02` | `.slate h3` / `#dlg-s02-title` |
| A-01 荆江段及洪湖流域山水工程 · 30 页重构 | `#case-a01` | `#dlg-a01` | `.slate h3` / `#dlg-a01-title` |
| A-02 南北盘江石漠化区山水工程 · 视觉 DNA | `#case-a02` | `#dlg-a02` | `.slate h3` / `#dlg-a02-title` |
| B-01 吕梁山西麓生态修复 · 全本 60 页 | `#case-b01` | `#dlg-b01` | `.slate h3` / `#dlg-b01-title` |

场景内结构：`.slate__no` 编号 · `.slate h3` 项目名 · `.slate__sub` 副题 · `.tag` 级别标签 · `.label`（S-01 画面标注「国家级申报」「核心单页」）· `.metrics li`（S-02 指标卡）· `.mini-ba`（S-02 小对比窗）· `.logic__list li`（A-01 逻辑线说明）· `.proof`（A-02 四张证据图）· `.files .file`（B-01 八个档案）· `.big-labels span`（B-01 大标签）· `.meta-bar`（类型 / 我的角色 / 脱敏说明 + `.btn[data-open]` 展开详情）。
弹层内结构：`h3` 项目名 · `.dlg__sub` 副题 · `.meta--row`（交付级别 / 我的角色 / 脱敏说明）· `figure.media` 媒体 · `h4` 小节标题。

## 04｜服务矩阵（`#services`，200vh，3 步）

| 内容 | ID / 选择器 |
|---|---|
| 标题「作战场景」与导语 | `#services-title`、`#services .lead` |
| S 级服务包（第 1 步；定位句 `.tier__pos`，可采购 / 交付物 / 适合场景 / 边界在 `dl.tier__list` 的 `dt`/`dd`） | `#svc-s` |
| A 级服务包（第 2 步） | `#svc-a` |
| B 级服务包（第 3 步） | `#svc-b` |
| 各级「修改 N 轮 · 启动金 50%」 | 各卡片 `.tier__price` |
| 各级交付清单表（聚焦时逐条出现） | 各卡片内 `table.deliv`（原合表 `#deliverables` 已拆分到三张卡片） |
| 所有级别的共同边界（三条边界 + 两条守则） | `#svc-boundary` |

## 05｜交付流程（`#process`，250vh，4 步）

| 内容 | ID / 选择器 |
|---|---|
| 标题与导语 | `#process-title`、`#process .lead` |
| 四个节点（深度诊断 / 策略打样 / 全案装配 / 交付汇报） | `#steps li.node`（每步一个；「支付 50% 启动金」在 `.badge50`） |
| 合作守则 ×5（资料保密与脱敏 / 修改轮次边界 / 源文件交付范围 / 数据真实性原则 / 时间节点与资料清单） | `#faq details`（`summary` 标题，`.faq__body` 正文；首条默认展开） |
| 资料清单 PDF 下载 | `#kickoff-pdf` |
| 发起诊断按钮 | `.process-grid__side .btn--gold` |

## 06｜发起诊断（`#contact`）

| 内容 | ID / 选择器 |
|---|---|
| 标题「把项目底牌交给我，先做一次视觉诊断。」 | `#contact-title` |
| 导语 | `#contact-lead` |
| 服务对象标签 ×4 | `#contact-tags` |
| 邮箱（占位，待替换） | `#contact-email` + `js/main.js` 的 `CONTACT.email` |
| 微信说明 | `#contact-info .contact__row`（第二条） |
| 微信二维码占位图 | `#wechat-qr` |
| 表单（单位与称呼 / 联系邮箱 / 项目类型 / 交付级别意向 / 项目简述） | `#contact-form`（选项在 `select#f-type`、`select#f-level`） |
| 收束句「松弛是沟通状态，极致是交付标准。」与脱敏说明 | `.contact__closing`（`.closing` / `.closing__sub`） |

## 页脚（`#footer`）

| 内容 | 位置 |
|---|---|
| 版权、脱敏声明、不提供源文件下载 | `.site-footer__inner` 三个 `p` |
