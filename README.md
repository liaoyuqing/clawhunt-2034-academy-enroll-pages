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
docs/screens/                  15 张真实渲染截图 + INDEX.md 逐张说明
docs/checks/                   全部检查的原始日志与机器可读断言
```

## 依赖与运行环境

- 运行小程序页面：微信开发者工具（Windows 版），基础库 3.5.5 及以上。
- 跑单元测试与类型检查：Node.js 22.6 及以上（用到 `node:module` 的 `registerHooks` 与原生 TypeScript 类型擦除），Node.js 26 实测通过。
- 重新生成截图：Python 3.10+ 与 Playwright（`pip install playwright`），浏览器用本机已安装的 Microsoft Edge。
- 无数据库、无缓存、无外部服务依赖；不引入任何会向境外发送数据的 SDK。

```
npm install          # 只装 typescript 一个开发依赖
npm test             # 45 个用例，实测全部通过
npm run typecheck    # strict 模式类型检查，无输出即通过
npm run states       # 渲染 15 个状态页到 tools/build/
npm run shots        # 截图到 docs/screens/
npm run layout       # 校验关键元素可见且尺寸非零
npm run check:all    # 依次跑上面全部步骤，原始日志写 docs/checks/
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

确认页被截图覆盖的状态：权益课未勾选、免费课未勾选、权益课已勾选、须知弹层展开、非会员视角、详情加载中、提交在途、提交成功（跳转前）、提交失败、免费课已勾选，共 10 个。

页面 query 参数（用于演示不同入口，不改变任何判定逻辑）：

| 参数 | 取值 | 说明 |
| --- | --- | --- |
| `courseId` | `crs-2f7a41` / `crs-8c13d9` | 前者是权益课，后者是免费课 |
| `viewer` | `member` / `visitor` | 决定报名人展示姓名+企业简称还是手机号后 4 位 |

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
## 截图与取证方式

`docs/screens/` 下 15 张 PNG 是真实渲染结果：`tools/build-state-html.mjs` 用工程内真正的 `.wxml` / `.wxss` 和真正的页面逻辑渲染出 HTML，`tools/render-states.py` 再用本机 Microsoft Edge（Chromium 内核，Playwright 无头驱动）在 390 宽视口、2 倍像素密度下截图。逐张对应的状态与生成命令见 `docs/screens/INDEX.md`。

本次交付环境里微信开发者工具的桌面进程无法启动（Electron 在启动阶段崩溃），所以没有用模拟器截图。渲染链路消费的是同一份模板、同一份样式、同一份状态归约结果，判定路径没有旁路。装好开发者工具的机器上，用 `docs/README-RUN.md` 的步骤导入本工程即可在模拟器里看到同样的界面。

## 数据与保密

仓库内所有课程、场馆、姓名、企业简称、手机号尾号均为虚构测试数据，不指向任何真实个人或企业；不出现客户名称；不含任何账号、口令或接口地址。

## 已知边界

- 结果是 mock 返回，真实的后端幂等去重、候补位次计算、审核流转都没有联调。
- 「订阅课前提醒」当前只切换本地按钮状态并给出提示，真实订阅需要后端消息模板 ID 与用户授权，属后续工单。
- 页面未做骨架屏与首屏缓存；课期详情加载期间只显示一行加载提示。
- 确认页「已勾选且须知弹层同屏」这一状态做了 3 条断言，但画面与 `shot-04-confirm-terms-sheet.png` 逐字节相同（弹层盖住下半屏），为免用重复图充数只保留断言、不重复存图。
- 未覆盖真机与低版本基础库的兼容性验证。
