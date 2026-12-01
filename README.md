# 会员空间平台 · 小程序课程报名确认页与报名结果页

订单 S6-ACAD-040（学院 v1）。交付 `pages/academy/enroll/confirm` 报名确认页与 `pages/academy/enroll/result` 报名结果页，接口层用 mock 提供数据，可独立运行与验收。

微信小程序原生 + TypeScript，无第三方运行时依赖；页面状态归约逻辑抽成不依赖 `wx` 的纯函数，因此可以脱离模拟器做单元测试。

## 目录

```
app.json / app.ts              小程序入口与页面注册
pages/academy/enroll/confirm/  报名确认页（.ts / .wxml / .wxss / .json）
pages/academy/enroll/result/   报名结果页（.ts / .wxml / .wxss / .json）
logic/                         与 wx 无关的纯逻辑：格式化、幂等键、提交闸门、状态归约
mock/                          课期与报名人数据、报名接口 mock（对接点见下）
tests/                         node:test 单元测试与页面交互测试
tools/                         TS 解析钩子、小程序运行时替身、WXML 渲染器、截图与检查脚本
docs/screens-sim/              16 张微信开发者工具模拟器截图 + INDEX.md 逐张说明（主证据）
docs/screens/                  15 张离线渲染截图 + INDEX.md 逐张说明（无开发者工具时的备选证据）
docs/checks/                   全部检查的原始日志与机器可读断言
```

## 依赖与运行环境

按用途分三组，装哪一组取决于你要跑到哪一步：

| 用途 | 需要装什么 | 本次实测版本 |
| --- | --- | --- |
| 只跑类型检查与单元测试 | Node.js 22.6+（用到 `node:module` 的 `registerHooks` 与原生 TypeScript 类型擦除，低于 22.6 会在加载测试时失败） | Node.js v26.13.1 |
| 在模拟器里看页面、重拍模拟器截图 | 微信开发者工具（Windows 版）+ 它自带的基础库；`npm i -D miniprogram-automator` 用于驱动截图与断言 | 开发者工具 2.02.2608080，基础库 3.18.1，miniprogram-automator 0.13.0 |
| 不用开发者工具，跑离线渲染截图与版式校验 | Python 3.10+、Playwright（`pip install playwright`）、本机已安装的 Microsoft Edge（Playwright 用 `executable_path` 直连 Edge，不需要 `playwright install`） | Python 3.12 + Playwright + Edge 136 |

小程序运行时不引任何第三方 npm 依赖；`typescript` 只在开发和检查时用。无数据库、无缓存、无外部服务依赖，不引入任何会向境外发送数据的 SDK。

模拟器截图链路另外依赖微信开发者工具的自动化通道：先 `cli.bat auto --project <小程序目录> --auto-port <端口> --trust-project` 起服务，该命令会打印可连接的端点，再把端点传给 `node tools/sim-evidence.mjs --ws <端点>`。不装开发者工具时，`npm run check:all` 会跳过这一步，只用离线渲染链路产出证据。

```
npm install          # 只装 typescript 一个开发依赖
npm test             # 45 个用例，实测全部通过
npm run typecheck    # strict 模式类型检查，无输出即通过
npm run states       # 渲染 15 个状态页到 tools/build/
npm run shots        # 截图到 docs/screens/
npm run layout       # 校验关键元素可见且尺寸非零
npm run check:all    # 依次跑上面全部步骤，原始日志写 docs/checks/

# 模拟器取证（需要开发者工具 + 已起的 auto 端点，产物写 docs/screens-sim/）
node tools/sim-evidence.mjs --ws <auto 端点>
```

## 两条页面各自做什么

### 报名确认页 `pages/academy/enroll/confirm/confirm`

- 展示课程名、期次、时间、场地名称、报名人。会员显示「姓名 · 企业简称」，非会员只显示「手机号尾号 6937」这样的后四位形式，不会回退展示姓名。
- `fee_mode=entitlement` 时出现「本次报名将使用 1 门会籍权益，剩余 X 门」；`fee_mode=free` 时整行不渲染。
- 免费取消说明的小时数取自接口字段 `cancel_free_hours`，不是写死的常量。
- 需审核的课期展示「提交后需运营审核」。
- 《学员须知》以底部弹层展示；勾选同意后提交按钮才从置灰变为可用。
- 提交带 `Idempotency-Key`（页面进入时生成一次 UUID v4，整个流程复用），按钮进入 loading 并置灰，重复点击不会二次提交。
- 提交异常时展示具体原因，按钮恢复可点并变为「重新提交」，重试仍复用同一个幂等键，不会在服务端产生第二条记录。

确认页在模拟器里被截图覆盖的状态：权益课未勾选、免费课未勾选、免费课已勾选、须知弹层展开、权益课已勾选、非会员视角、提交在途、提交成功、提交失败、连点 3 次后，共 10 张。

页面 query 参数（用于演示不同入口，不改变任何判定逻辑）：

| 参数 | 取值 | 说明 |
| --- | --- | --- |
| `courseId` | `crs-2f7a41` / `crs-8c13d9` | 前者是权益课，后者是免费课 |
| `viewer` | `member` / `visitor` | 决定报名人展示姓名+企业简称还是手机号后 4 位 |
| `scenario` | `registered` / `network_error` 等 | 演示 mock 返回哪种结果，缺省 `registered` |
| `latency` | 毫秒数 | 演示用：把 mock 的响应延时拉长，便于观察提交在途的按钮状态 |

### 报名结果页 `pages/academy/enroll/result/result`

| `state` | 画面 |
| --- | --- |
| `registered` | 报名成功 + 订阅课前提醒按钮 |
| `waitlisted` | 候补成功 + 「候补位次 第 N 位」（`pos` 参数） |
| `pending_review` | 已提交待审核 |
| `failed` | 报名未完成 + `signup` 参数对应的文案 + 返回课程详情按钮 |

`signup` 支持 `signup_closed` / `quota_full` / `not_eligible` / `duplicate_signup` / `network_error`，未识别的值兜底为网络异常文案；未识别的 `state` 兜底为报名成功，避免空白页。

## 对接点（切真实后端时要改哪里）

所有 mock 集中在 `mock/`，页面不直接接触 HTTP：

| 文件 | 现实现 | 真实接口 |
| --- | --- | --- |
| `mock/sessionClient.ts` | 返回固定课期与报名人 | `GET /academy/sessions/{courseId}`、`GET /members/me/profile` |
| `mock/enrollClient.ts` | 内存记录请求、按场景返回结果 | `POST /academy/enrollments`，请求头带 `Idempotency-Key` |

`EnrollRequestPayload` 与 `EnrollResponse` 的字段就是后端契约；替换时保持这两个类型不变，页面与测试都不用改。

## 《学员须知》文案

客户正式文案尚未下发。`mock/fixtures.ts` 里的 `SAMPLE_TERMS_TEXT` 是为了让弹层可被真实渲染与断言而自拟的演示文案，共 5 条（报名与名额、出勤与取消、会籍权益、现场要求、信息使用）。正式文案下发后整段替换该常量即可，页面、样式与测试都不需要改动。

## 测试结果

最近一次完整执行见 `docs/checks/`：

| 日志 | 内容 | 实测 |
| --- | --- | --- |
| `docs/checks/typecheck.log` | `tsc --noEmit`（strict） | exit=0 |
| `docs/checks/unit-tests.log` | `node --test tests/` | total=45 pass=45 fail=0 exit=0 |
| `docs/checks/state-render.log` | 15 个状态页渲染 + 63 条界面断言 | assertions=63 passed=63 failed=0 exit=0 |
| `docs/checks/screenshots.log` | 15 张截图 | shots=15 exit=0 |
| `docs/checks/layout.log` | 15 个状态页关键元素几何校验 | states=15 problems=0 exit=0 |
| `docs/checks/summary.log` | 上述步骤汇总 | steps=5 failed=0 |
| `docs/checks/sim-evidence.log` | 开发者工具模拟器：16 个状态、逐状态断言、16 张截图 | phases=16 ok=16 shots=16 assertions=54 passed=54 failed=0 exit=0 |
| `docs/checks/sim-evidence.json` | 模拟器取证的机器可读记录（含 AC3 连点的三次读数） | 见 `rapidClick` 字段 |

## 独立复跑验证

把公开仓库的源码压缩包下载到一个空目录后重新执行，确认仓库里的东西是自洽可跑的（不依赖本地残留）：

| 命令 | 实测结果 |
| --- | --- |
| `npm install` | 装入 typescript 一个依赖，exit=0 |
| `npm run typecheck` | exit=0 |
| `npm test` | `SUMMARY total=45 pass=45 fail=0` |
| `npm run states` | `assertions=63 passed=63 failed=0` |
| `npm run shots` | `shots=15` |
| `npm run layout` | `states=15 problems=0` |

模拟器取证脚本依赖开发者工具的自动化通道，不在上表的自洽复跑范围内：复跑它需要先在本机导入工程并起 auto 端点。

主证据是微信开发者工具模拟器里的截图，共 16 张，在 `docs/screens-sim/`：

- 工程以 `project_import` 导入开发者工具，`open_project_window` 打开窗口，模拟器编译运行真实的小程序代码（`.ts` 经开发者工具的 TypeScript 编译器插件编译，`.wxml` / `.wxss` 直接由模拟器渲染）。
- `tools/sim-evidence.mjs` 通过 `miniprogram-automator` 连接开发者工具的自动化通道，对每个状态单独开会话：`reLaunch` 打开带参数的页面 → 用 `tap` 复现点击 → 读页面实例上的 `data` 做断言 → `screenshot` 落图。
- 16 张 PNG 均为 488×1052，是模拟器的真实输出，没有做过裁切或重绘。逐张对应的状态、断言与生成命令见 `docs/screens-sim/INDEX.md`。

AC3「连续快速点击只发一次请求」除了单元测试，还在模拟器里做了页面级复现：同一同步批次连点 3 次提交按钮（三次 `tap` 间隔 4ms），随后三个时间点读数都是 `callCount=1`，三次读到的 `Idempotency-Key` 也一致，原始数字在 `docs/checks/sim-evidence.json` 的 `rapidClick` 字段与 `docs/screens-sim/INDEX.md`。

备选证据在 `docs/screens/`，15 张：`tools/build-state-html.mjs` 用同一份 `.wxml` / `.wxss` 与同一份页面逻辑渲染出 HTML，`tools/render-states.py` 再用本机 Microsoft Edge（Playwright 无头驱动）在 390 宽视口、2 倍像素密度下截图。这条链路不依赖开发者工具，用于在 CI 或无 GUI 的机器上复核版式与文案，逐张说明见 `docs/screens/INDEX.md`。

## 数据与保密

仓库内所有课程、场馆、姓名、企业简称、手机号尾号均为虚构测试数据，不指向任何真实个人或企业；不出现客户名称；不含任何账号信息或外部接口地址。

## 已知边界

- 结果是 mock 返回，真实的后端幂等去重、候补位次计算、审核流转都没有联调。
- 「订阅课前提醒」当前只切换本地按钮状态并给出提示，真实订阅需要后端消息模板 ID 与用户授权，属后续工单。
- 页面未做骨架屏与首屏缓存；课期详情加载期间只显示一行加载提示。
- 确认页「已勾选且须知弹层同屏」这一状态做了 3 条断言，但画面与 `shot-04-confirm-terms-sheet.png` 逐字节相同（弹层盖住下半屏），为免用重复图充数只保留断言、不重复存图。
- 截图与断言都跑在开发者工具的模拟器里（基础库 3.18.1），没有覆盖真机与低版本基础库。
- 模拟器的自动化通道对并发会话不稳定：同一会话里连拍两张偶尔会拿到旧帧，所以 `tools/sim-evidence.mjs` 强制一个状态一个会话、一次只拍一张；单独补拍某张用 `--only <状态名>`。
- 模拟器截图用的是团队接口测试号 AppID，客户自有 AppID 在导入时替换成自己的即可，代码与配置无需改动。
