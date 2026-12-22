# 报表匠 v5 （rws_v5）

> 基线：rws_v1 @ 4.0.71（行为一致）· 当前 VERSION：5.0.15（已打包，应急链）

## 5.0.15（design-taste 界面设计优化：主题一致性 / 层级 / 质感）

- 主题一致性：`components.css` 手动 `[data-theme="light"]` 的 `--mut` 由旧值 `#94a3b8` 同步为 `#5b6b82`（5.0.13 漏改）；`[data-theme="light"/"dark"]` 补齐品牌色 / `--pri` / `--sh` 并重置，修「系统暗色 + 强制浅色」串色；`tokens.css` 深色品牌色提亮 `--blue:#7cb0ff`、`--teal:#5eead4`、`--ok:#4ade80`、`--warn:#fbbf24`、`--err:#f87171`（对 `#1B2433` 5.64–10.54:1，对 `#232e3f` 4.95–9.25:1），深色 `--pri:#3b4d66`、`--pri-d:#28364a`；4 处硬编码灰（`.chip` / `.tabs button` / `.tb-item .n` / `.cell-arr` 与设置页回收站图标）改用 token；`html` 背景随 `--bg`。
- 层级：`.sec-title` 改 `13px/600/--sub` + 字距（原 15px 墨色），新增 `.card>.sec-title:first-child{margin-top:0}`；`.ph-sub` 12→13px；`.hero-num b` / `.rec-qty` / `.totalbar b` / `.qc-rate b` 加 `tabular-nums`；`.qc-rate b` 色改 `--blue`。
- 工作台（`24-help.js` `viewWork`）：新增概览 `.hero`（班别 + 日期 + 今日报表 / 模板 / 产品）+ `.quick` 三个快捷入口（新建报表 / 模板管理 / 产品线）；空态文案改「点上方「新建报表」选模板开始填写」。
- 质感：`.rec` 加 `box-shadow:var(--sh)`；`.hero::after` 高光；`.empty` 加文件图标（mask 跟 `--mut`）与 `--sh`；新增 `.quick/.qk` 样式。
- 控件：`select.inp` 补下拉箭头（浅 / 深各一套，`:root[data-theme]` 覆盖）；`.tb-item.on::before` 底栏选中胶囊；`99-boot.js` 滚动监听 + `.ph.scrolled` 顶栏阴影；`.btn.danger` 描边改 `rgba(220,38,38,.28)`。
- 门禁 7 道全过；`/tmp/t_515.js` 定向断言全过（含对比度实算）；t_510 / t_511 / t_512 回归通过。
- 产物：通用 MD5 `b934cefa9f36513218dddd211915d19a`，F22 MD5 `d122d7bbd37986f1698c91429eabb98f`。

## 5.0.14（字体不跟随系统）

- 移除 5.0.13 加进字体栈的 `system-ui` 与 `'Noto Sans SC'`，恢复原固定字体栈 `-apple-system, BlinkMacSystemFont, 'PingFang SC', 'Microsoft YaHei', 'WenQuanYi Micro Hei', sans-serif`。
- `html,body` 增加 `-webkit-text-size-adjust:100%;text-size-adjust:100%`，避免系统字号缩放影响排版。
- 其余 5.0.13 改动（对比度/触控/字号 token/圆角动效 token/无障碍语义）保留。
- 门禁 7 道全过；`t_514` 4 条自测通过。
- 产物：通用 MD5 `8894e0ffcbb0af2fb1324a78d37cc4ef`，F22 MD5 `b9c9924accaa92843e9eb3df94123ebc`。

## 5.0.13（design-taste 评审 A 方案：对比度/触控/字号/token/无障碍）

- 对比度：`--mut` 浅色 `#94a3b8`→`#5b6b82`（白底 5.43:1、`#f4f6fa` 5.02:1，WCAG AA 达标）；深色 `--mut` 不动。
- 触控：`.rec-bot .more` 28→40px；`.btn.sm` 3 处重复定义合并为 1 处并加 `min-height:44px;padding:10px 12px;font-size:13px`。
- 字号：新增 `--fs-xs:12px/--fs-sm:13px/--fs-base:15px`；界面 10/10.5/11/11.5px 共 15 个选择器提到 12px；body 用 `--fs-base`(15px)、行高 1.6；字体栈加 `system-ui`/`Noto Sans SC`。
- token：圆角 9 档裸值收敛为 `--r`/`--r-sm`/999/50%；新增 `--t1/--t2/--t3/--ease`，弹层动画改 token；新增 `.hint`(6处)/`.sp-8`(8处) 替换 JS 内联；新增 `prefers-reduced-motion`。32 处 `!important` 全在打印/原生截图链路（`.paper-wrap`/`native-print`/`#printRoot`/`.fx-dbl`），保留未动（功能性覆盖）。
- 无障碍：`#asheet/#dlg` 加 `role="dialog" aria-modal="true"`，`#toast` 加 `role="status" aria-live="polite"`；askDialog 聚焦确认按钮；新增 Esc 关闭 dlg/asheet（`23-dialog.js`）。
- 门禁 7 道全过；`/tmp/t_513.js` 23 条全过；t_512/t_511/t_510 回归通过。
- 产物：通用 MD5 `19789344760f9a5b5860545fbad4993f`，F22 MD5 `2c39ec91beafb6c6f6a8399af10df29d`。

## 5.0.12（模板维度独立页面 + 入口移到产品页）

- `33-actions.js`：`lineMenu` 去掉「模板维度（时间 / 项目）」行；删除 `lineTplDims` 弹窗动作；新增 `goPdims` → `#/pdims/<pid>`。
- `24-help.js`：新增 `viewProductDims(pid)` 单独页面——列出该产品关联模板，每张卡片显示「已配置/未配置」+ 时间摘要（首段/每段/夜班偏移/时段数）+ 不良项目，按钮 `data-act="lineTplDim" data-id="pid|tid"` 打开原 5 字段配置弹窗；无关联模板给空态提示；`bar('模板维度', '', '#/p/'+pid)`。
- `24-help.js`：`viewProduct` 在 hero 与「本产品报表」之间新增「模板维度」区块 + `data-act="goPdims"` 入口按钮；说明文案改「点上方「模板维度」进入单独页面配置」。
- `90-route.js`：route 加 `pdims`；`backTarget` 对 `pdims` 返回 `#/p/<id>`；isList 含 `pdims`；render 加 `viewProductDims(r.id)` 分支。
- `26-design.js`：维度卡片按钮从 `lineTplDim` 改为 `goPdims`（跳该产品模板维度页）；路径文案改「进入产品 → 模板维度」。
- 文案同步：模板管理底部提示、设计页维度卡片、`11-sheet-fx.js` 填表时间提示改「产品页 → 模板维度」。
- 门禁 7 道全过；定向自测 `/tmp/t_512.js` 19 条全过，`t_511`/`t_510` 回归通过。
- 产物：通用 MD5 `25bacc7c02ae683ae281d1d42494cfeb`，F22 MD5 `c4a019402e19e4cf0aaee4e138614f43`。

## 5.0.11（新建报表模板列表过滤与名称精简）

- `33-actions.js` `newReport`：只列 `tplProdIds(t).length > 0` 的模板（未关联产品的模板不出现）；不再拼接产品名前缀，列表只显示模板名称（空名回退「未命名模板」）；若无可选模板则 toast 提示「还没有关联产品的模板，去 设置 → 模板管理 为模板关联产品」而不弹空列表。
- 模板管理页仍列出全部模板（含未关联），关联关系在卡片「⋯」→「关联产品」维护。
- 门禁 7 道全过，定向自测 `/tmp/t_511.js` 7 条 + `/tmp/t_510.js` 回归通过。
- 产物：通用 MD5 `88dfb20fffd09b1e5095ca8fc657c07f`，F22 MD5 `e2ec99ff10817f2f9c9944f4aa0e35e4`。

## 5.0.10（修复填写/生成报表未按产品维度配置）

- 根因①：`newReport(tpl)` 首次渲染就 `STATE.fillProd = null`，而 `fill/fillIn` 又同步 `render()`，路由 hashchange 再渲染一次 → 第二次拿不到所选产品，`productId=''`，`fxEnsure` 读不到产品维度配置。现新增 `fillWantPid(tpl)`（选中产品仍关联则沿用，否则回退 `tplSoleProd`），`newReport` 不清空选中产品；`fill/fillIn` 去掉同步 `render()`，改 `if (location.hash !== '#/fill/'+tid) location.hash=...; else render();`。
- 根因②：草稿键仅 `rws_draft_<tplId>`，旧草稿（productId 空/旧产品）直接沿用覆盖所选产品。现新增 `fillDraftOf(tpl, kind)`，仅当 `d.productId === fillWantPid(tpl)` 才沿用，否则新建报表；`viewFill`/`fxFillView`/`qcFillView` 三处统一改用。
- `clearFill` 新报表保留 `STATE.rep.productId/productName`。
- 门禁 7 道全过，定向自测 21 条全过（`/tmp/t_510.js` 输出 `T510_OK`）。
- 产物：通用 MD5 `1e0f821c2049d5654179b1209ecf1a87`，F22 MD5 `7dc514827ad425e4ea1ac0af62f80079`。

## 5.0.9（模板多产品关联 + 产品页去模板）
- 模板默认不归属产品（`newTemplate().prodIds = []`，不再自动补 `productId`）；新增 `tplProdIds/tplInProd/tplSoleProd/prodTpls`，旧数据 `productId` 视为单个关联（`prodIds` 为数组时以它为准）。
- 模板管理：卡片显示关联产品 chips（已配维度高亮）/「未关联产品」；`tplMenu` 加「关联产品（已关联 N 个）」→ `tplAssoc` 勾选弹层 + `tplAssocTg` 切换（取消关联同时清 `p.tplCfg[tid]`）；顶部加「图片建模板」入口；新建走 `newTpl`（默认无产品），移除 `newTplPick/newTplIn`。
- 产品页改名 `viewProduct`：只留产品信息（关联模板数 / 报表数）+ 该产品报表列表，去掉模板列表与「图片建模板 / 新建模板」按钮；`lineTplDims` 只列 `prodTpls(p.id)`。
- 填写：`fill` 在模板关联多产品时弹 `fillIn` 选产品（`STATE.fillProd` 供 `newReport` 采用）；单关联自动带产品、无关联留空；`dimOptions / prodMachines / fxProductName / fxCfgOf / fxEnsure` 改为按 `tplSoleProd` 与 `rep.productId`。
- 复制到其他产品 / 复制产品线 / 删除产品（只解除关联）/ `scanBuild` / 汇总模板 `sumMake` / 回收站恢复 / `sumFindTpl`（汇总模板复用）全部改按多产品关联。
- 返回：design / fill(无 rid) / scan → `#/tpls`；fill(有 rid) → `#/view/<rid>`；product → `#/lines`。`t_store.js` 3 条断言改为「模板默认不归属产品」。
- 门禁全过（t_store 40 passed）；定向自测 28 条断言全过。通用版 `46ef0e7540859816094236a260ed046f`，F22 版 `2c06d585c86dd83d96bb16ff97e1b958`。


## 5.0.8（模板管理页 + 产品 × 模板维度配置）
- 设置新增「模板管理」独立页 `#/tpls`（`viewTpls` / `goTpls`）：跨产品列出全部模板（名称 / 版面 / 列数 / 抬头项 / 所属产品 / 更新时间）+ 填写出表 / 设计 / 复制到其他产品 / 导出 / 删除；「新建」走 `newTplPick` → `newTplIn`（先选归属产品，含未分类）。返回 `#/settings`，底栏高亮「设置」。
- 产品线管理 → 点产品 → 「模板维度（时间 / 项目）」：`lineTplDims` 列该产品模板（标注已/未配置），`lineTplDim` 弹 5 字段（首段开始 HH:MM、时长 5–720、夜班偏移 0–23、时段 1–10、不良项目）→ 写 `p.tplCfg[tplId] = { fxTime:{start,dur,shift,slots}, fxItems }` 存 products。
- `11-sheet-fx.js`：新增 `prodTplCfg(pid,tid)` / `fxCfgOf(tpl,pid)`，`fxItemsOf` / `fxAutoTimes` 支持可选 `pid`（产品 × 模板配置优先，模板级回退）；`fxEnsure` 按 `rep.productId` 传产品；填表页提示文案改指产品线管理。
- 设计页（`26-design.js`）原时间 / 项目维度可编辑卡片改为只读说明 + 「配置本产品的模板维度」直达 `lineTplDim`。
- 门禁全过；定向自测 19 条断言全过（产品级优先 / 回退 / 不串配置 / 路由 / 构建产物）。通用版 `be3564931088373a49ee0e54ef021e19`，F22 版 `cc5dbd53c8c41b1a16dc4469ecfd4af7`。


## 5.0.7（报表页按钮移到标题下方）
- `28-view-report.js`：`bar(title, '', ...)` 不再在标题右侧放按钮，新增 `.rep-acts no-print` 行（汇总 + 导出）位于标题下方、meta 卡上方；`components.css` 新增 `.rep-acts`（flex，等宽 40px 高按钮）。
- 门禁全过；通用版 `a6eea42e9ca983498f5a84509f111902`，F22 版 `78bd86abf01e32613433a3c3a5a0f522`。

## 5.0.6（返回逻辑审查）
- `backTarget()`：product → `#/lines`（原 `#/`）；design 无产品 → `#/lines`；fill 无产品 → `#/lines`；scan 无 pid → `#/lines`；其余不变（shift/lines/help/trash → settings；view → reports；design/fill 有产品 → `#/p/<pid>`/`#/view/<rid>`；一级 tab 交原生）。
- `scanSave` 保存后跳所属产品 `#/p/<pid>`（原 `#/templates` 无路由 → 实际落工作台），无归属跳 `#/lines`。
- `26-design.js` / `27-fill.js` 模板不存在的兜底链接 `#/` → `#/lines`；`36-scan.js` bar backHash 兜底同步。
- 门禁全过；backTarget 16 条路由映射自测全过。

## 5.0.5（移除顶部返回箭头）
- `bar()` 与使用帮助页头不再渲染 `ph-back` 返回按钮，所有页面顶部标题只剩标题（返回改用系统返回键/手势，`__handleBack` 按当前页面推导父级）；`ACTIONS.back` 与 `.ph-back` 样式保留未删。
- 门禁全过；包内 JS 无 `data-act="back"`。

## 5.0.4（模板复制 → 复制到其他产品）
- `ACTIONS.dup` 改为弹出目标产品线选择（只列其他产品，无其他产品时 toast 提示去产品线管理新增），新增 `ACTIONS.dupTo` 执行复制：新 id、`productId` 改为目标产品、目标已有同名模板自动加序号（「入库单 2」…），原模板不动，toast「已复制到「产品名」」。`tplMenu` 文案改为「复制到其他产品…」。
- 7 道门禁全过；`dup/dupTo` 抽取真函数定向自测 7 条断言全过。

## 5.0.3（工作台只留报表 + 去掉机种归位按钮）
- 工作台 `viewWork` 移除产线区块（产线标题/新增产品线/恢复备份/机种归位按钮、搜索框、`listBox plist` 卡片列表），只保留「最近报表」；副标题「日期 · 报表 N 份」，右上角＋改为 `newReport`。此前 5.0.2 因同文件并行 edit 竞态，`viewWork` 改动曾丢失（包内仍是旧工作台），5.0.3 已修正并验证。
- 产品线管理页顶栏只保留「新增」，**无「机种归位」按钮**（`fixByMachine` 动作函数保留但无入口）；`snapshot.js` 断言改为「无归位按钮」。

## 5.0.2（已作废，被 5.0.3 取代）
- 仅打包了 5.0.1 两屏 + 误留的旧工作台，未交付。

## 5.0.1（从物料管理系统移植两屏）

## 5.0.1（从物料管理系统移植两屏）
- 班别设置独立页 `#/shift`（设置入口）：当前班别 + 距下一班倒计时（`shiftNow`，跨天判定同 mms）；A 班开始/结束 `input[type=time]`；B 班时间段自动推算（`shiftSpans`）；A/B 名称可改；保存校验（时间合法性、开始≠结束）失败阻止；恢复默认 08:00–20:00 / 白班 / 夜班。
- 产品线管理独立页 `#/lines`（设置入口，**不进工作台**，工作台保持原样）：卡片 = 序号色块 + 名称 + 模板套数 + 机型/状态/颜色/形态统计 + ≡ 拖动把手（Pointer Events 拖动排序，松手写回 products 顺序）；新增弹层含标识色色板（`inputDialog` 的 `type:'color'` 字段）；卡片维护菜单 `lineMenu`（进入产品 / 维度值 / 标识色 `p.color` / 改名 / 复制 / 删除）。
- 设置页原内嵌班别输入框与右上角保存按钮移除，改为「班别设置」「产品线管理」两个入口 cell。
- 路由：`shift`/`lines` 入 `route()/backTarget()/isList/curTab`；图标新增 `drag`/`clock`；CSS 新增 `.sh-*`/`.ln-*`/`.sw-*`。
- 打包：`pack_apk.py` 基底 4.0.71 → 5.0.1（versionCode 50001），release 重签（证书 742ea20d…40db3efb）；交付 `/sdcard/APK_RWS/rws_v5.0.1/` 8 文件。

## 目录

```
rws_v5/
├── VERSION                 # 版本唯一来源（build_src.py 注入 window.RWS_VER）
├── src/
│   ├── index.template.html # 壳（/*@INJECT_CSS@*/ 与 /*@INJECT_JS@*/ 两个占位行）
│   ├── css/  tokens.css(22-57)  components.css(58-714)  f22.css
│   └── js/                   25 个分区文件（按 4.0.71 index.html 行号无损切分）
├── assets/index.html       # build_src.py 产物（单文件，与原版同结构）
├── core/rws-core.js        # 纯逻辑（logo/fx/qc），未改
├── tools/                  # build_src.py / split_v4_to_v5.py / 4 道 node 闸门
├── android/                # WebView 壳源码（未改）
└── docs/
```

## 构建

```bash
python3 tools/build_src.py        # src/ → assets/index.html（断言 RWS_VER 锚点唯一）
node tools/check_html.js assets/index.html
node tools/snapshot.js  assets/index.html
node tools/check_refs.js
node tools/verify.js core/rws-core.js assets/index.html
node tools/t_render.js
node tools/t_store.js             # 数据层 v5 单测（假 localStorage 实跑：迁移/增量写/回收站/快照/回退）
```

`tools/split_v4_to_v5.py` 是一次性迁移脚本（4.0.71 index.html → src/），带「重建 == 原文」逐字符断言，已完成使命，保留备查。

## 5.0.0 相对 4.0.71 的改动（框架 / 布局 / 操作逻辑）

- **框架**：5900 行单文件拆为 `src/`（2 个 CSS + 25 个 JS 分区），`build_src.py` 内联回单文件；纯 python，无 npm，无打包器。
- **信息架构**：底栏 2 tab → **3 tab（工作台 / 档案 / 设置）**。
  - 工作台 `#/`（默认首屏）：产品线卡片列表 + 搜索 + 新增/恢复备份/机种归位 + 最近 3 份报表。
  - 档案 `#/reports`：全部报表（标题改为「报表档案」）。
  - 设置 `#/settings`：外观 / 语言 / 班别 / 数据 / 帮助（移除「产品线管理」入口，产品线归工作台）。
- **路由与返回**：默认路由 `work`；`#/products` 兼容映射到工作台；`backTarget()`：产品/设计/填报/识别 → 产品页或工作台，报表查看 → `#/reports`，帮助/回收站 → `#/settings`，三个 tab 根页返回 `false` 交原生退后台。
- **操作逻辑修复**：`clearQ` 用 `route().view` 判断清空哪个搜索框（旧代码依赖不存在的 `STATE.view`）；帮助/识别页返回到 `#/`；新建报表无模板提示改为工作台路径。
- **i18n**：新增 `tab_work`，`tab_report` 简/繁改为「档案 / 檔案」，设置页副标题更新。

## 5.0.0 数据层 v5（P2）

- 存储分键：`rws5.meta` / `rws5.products` / `rws5.templates` / `rws5.reports`（索引）/ `rws5.report.<id>`（正文）/ `rws5.trash` / `rws5.snap.1..3`。
- `migrate4to5()`：旧键先备份 `rws4.backup.<ts>` → 转换（补 productId、品质明细 qc 版式、白名单补 `tpl_fx_qc`）→ 回读校验 → 写 `rws5.meta`；幂等；失败自动 `DB._legacy` 回退旧存储。
- `saveReports` 只重写有变化的正文；删报表同时删正文键；回收站（`trashPush/restore/drop/clear`，50 条 / 30 天）；自动快照（每日首次打开 + 恢复备份前 + 快照回滚前，环形 3 份）。
- 设置 → 数据：恢复上一份快照、回收站（`#/trash`）、清理旧版数据（仅迁移后显示）；备份导出加 `format:'rws-backup', schema:5`（仍兼容 v4 字段）。

## 5.0.0 导出统一（P4）

- 唯一入口 `RWS.exportImage(repId | 'sum:<tplId>')` / `RWS.printSheet(tpl, rep)`。
- 文件名：`<产品>_<模板>_<日期>_<班别>.png`（非法字符替换）。
- 管线：html2canvas（主）→ `AndroidNative.renderPng` 原生离屏（仅在 html2canvas 不可用时兜底）→ SVG rasterize / captureImage；失败均有 toast。
- 保留 F22「点导出直接出图」分支（与方案里两端合一有偏差，避免小屏机弹层回归）。

## 5.0.0 应急打包（tools/pack_apk.py）

环境无 aapt2/javac，走应急链：以 4.0.71 APK 为基底，替换 `assets/index.html`（F22 版额外写入 `src/css/f22.css` 并在 `RWS_VER` 锚点前注入 `<link href="f22.css">`），二进制重建 manifest 字符串池（4.0.71→5.0.0，versionCode 40071→50000），重写 zip（剔 META-INF、STORED 4 字节对齐），再由 apksigner + release keystore 重签（证书 SHA-256 `742ea20d…40db3efb`）。

```bash
python3 tools/pack_apk.py --base <4.0.71.apk> --out /tmp/gen.apk --index assets/index.html \
    --version-name 5.0.0 --version-code 50000
python3 tools/pack_apk.py --base <4.0.71.apk> --out /tmp/f22.apk --index assets/index.html \
    --f22-css src/css/f22.css --version-name 5.0.0 --version-code 50000
# apksigner sign --ks <keystore> --ks-key-alias rws --ks-pass pass:… --key-pass pass:… --out 报表工坊_v5.0.0.apk /tmp/gen.apk
```

交付：`/sdcard/APK_RWS/rws_v5.0.0/`（8 文件）+ `/sdcard/Download/rws_v5.0.0.apk`、`rws_v5.0.0_f22.apk`。通用版 MD5 `0ee450e4722f647667de6ab14b1d7891`，F22 版 `5de738524ab183d03bdcd11d84d56acc`。Java 侧 dex 未变（与 4.0.71 同）。装机需手动（release 签名 vs 设备 4.0.70 debug → 先导出备份 → 卸载 → 安装 → 恢复）。

## 未做（P5 等）

- 模板 logo 拆 `rws5.asset.<md5>`（暂留模板内联；报表正文已分键，不再连带重写）。
- 实机验证（未装机；设备仍是 4.0.70 debug 签名）。
