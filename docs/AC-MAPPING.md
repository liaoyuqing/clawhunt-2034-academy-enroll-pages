# 验收点对照表

四条验收点各自的可执行证据位置。所有证据都在本仓库内，命令可复跑。

证据分两套，冲突时以模拟器那套为准：

| 套 | 位置 | 规模 | 说明 |
| --- | --- | --- | --- |
| 模拟器（主） | `docs/screens-sim/`、`docs/checks/sim-evidence.*` | 16 张截图、54 条断言 | 微信开发者工具模拟器里跑真实小程序代码，`miniprogram-automator` 驱动与截图 |
| 离线渲染（备） | `docs/screens/`、`docs/checks/ac-states.log` | 15 张截图、63 条断言 | 同一份 `.wxml` / `.wxss` + 同一份页面逻辑渲染成 HTML 后由 Edge 截图，用于无开发者工具的机器 |

单元测试 45 条是两套共用的基础（不依赖 `wx`），见 `docs/checks/unit-tests.log`。

| 验收点 | 原文要求 | 实现位置 | 证据 | 复跑命令 |
| --- | --- | --- | --- | --- |
| AC1（模拟器） | 权益课与免费课的报名确认页各有截图，权益提示只在权益课出现 | `logic/confirmView.ts` 的 `showEntitlementTip` 分支、`logic/format.ts` 的 `formatEntitlementTip` | `docs/screens-sim/sim-01-confirm-entitlement-unchecked.png`、`sim-05-confirm-entitlement-checked.png`（权益课，两次都含权益提示）与 `sim-02-confirm-free-unchecked.png`、`sim-03-confirm-free-checked.png`（免费课，两次都无权益提示）成对；`sim-06-confirm-guest-visitor.png` 为非会员视角（报名人只出现手机号后 4 位）；`docs/checks/sim-evidence.json` 中 AC1 的 15 条断言 | `node tools/sim-evidence.mjs --ws <auto 端点>` |
| AC1（离线渲染） | 同上 | `logic/confirmView.ts` 的 `showEntitlementTip` 分支、`logic/format.ts` 的 `formatEntitlementTip` | `docs/screens/shot-01-confirm-entitlement-unchecked.png`（权益课，含提示）与 `docs/screens/shot-02-confirm-free-unchecked.png`（免费课，无提示）成对；`shot-15-confirm-free-checked.png` 为免费课勾选后的对照，同样没有权益提示；`docs/checks/ac-states.log` 中 AC1 的 17 条断言 | `npm run check:all` |
| AC2（模拟器） | 未勾选《学员须知》时提交按钮不可点 | `logic/submitGuard.ts` 的 `canSubmit`；`confirm.wxml` 的 `disabled="{{submitDisabled}}"` | `sim-01` / `sim-02`（未勾选，按钮置灰不可点）对 `sim-03` / `sim-05`（勾选后可点）；须知弹层 `sim-04-confirm-terms-sheet.png`；提交在途 `sim-07`、提交成功 `sim-07b`、提交失败 `sim-08`；`docs/checks/sim-evidence.json` 中 AC2 的 19 条断言 | `node tools/sim-evidence.mjs --ws <auto 端点>` |
| AC2（离线渲染） | 同上 | `logic/submitGuard.ts` 的 `canSubmit`；`confirm.wxml` 的 `disabled="{{submitDisabled}}"` 与 `submit--disabled` 类 | `docs/screens/shot-01-confirm-entitlement-unchecked.png` 与 `shot-02-confirm-free-unchecked.png`（未勾选，置灰不可点）对 `shot-03-confirm-entitlement-checked.png` 与 `shot-15-confirm-free-checked.png`（勾选后可点）成对；须知以弹层展示见 `shot-04-confirm-terms-sheet.png`；提交在途、已提交、提交失败三个按钮态见 `shot-12` / `shot-13` / `shot-14`；`docs/checks/ac-states.log` 中 AC2 的 30 条断言；`tests/confirmPage.test.mjs` 12 条用例（含「未勾选须知时按钮 disabled，勾选后可点」与「提交失败时展示失败提示并把按钮变回可点的重新提交」） | `npm test`、`npm run check:all` |
| AC3（模拟器，页面级） | 连续快速点击提交 3 次，mock 只收到 1 次请求 | `logic/submitGuard.ts` 的 `runGuardedSubmit` 单飞闸门；`confirm.ts` 的 `onTapSubmit` | 模拟器里同一同步批次连点 3 次（三次 `tap` 共 4 ms），随后 +80 ms / +480 ms / +1080 ms 三个时刻读到的 mock 请求数都是 1，三次 `Idempotency-Key` 相同；截图 `sim-09-confirm-rapid-click-settled.png`；原始读数在 `docs/checks/sim-evidence.json` 的 `rapidClick` 字段与 `docs/checks/sim-evidence.log` | `node tools/sim-evidence.mjs --ws <auto 端点>` |
| AC3（单元测试） | 同上 | `logic/submitGuard.ts` 的 `runGuardedSubmit` 单飞闸门；`logic/idempotency.ts` 的页面级幂等键 | `tests/rapidClick.test.mjs` 8 条用例；`docs/checks/unit-tests.log` 的 `PASS 连续快速点击提交 3 次，mock 只收到 1 次请求` 与 `SUMMARY total=45 pass=45 fail=0` | `npm test` |
| AC4（模拟器） | 结果页三种成功状态与一种失败状态各有截图 | `logic/resultView.ts` 的 `buildResultView` | `sim-10-result-registered.png`（报名成功，含订阅课前提醒）、`sim-11-result-registered-subscribed.png`（订阅后的已开启态）、`sim-12-result-waitlisted.png`（候补成功，第 3 位）、`sim-13-result-pending-review.png`（已提交待审核）、`sim-14-result-failed-quota-full.png`（失败）；`sim-15-result-failed-signup-closed.png` 是第二条失败文案，证明文案确实按 `signup_state` 取；`docs/checks/sim-evidence.json` 中 AC4 的 14 条断言 | `node tools/sim-evidence.mjs --ws <auto 端点>` |
| AC4（离线渲染） | 同上 | `logic/resultView.ts` 的 `buildResultView` | `docs/screens/shot-06-result-registered.png`（报名成功）、`shot-07-result-waitlisted.png`（候补成功，位次 3）、`shot-08-result-pending-review.png`（已提交待审核）、`shot-09-result-failed-quota-full.png`（失败，名额已满）；`shot-10-result-failed-closed.png` 为第二条失败文案（报名已截止）的补充证据，证明文案确实按 `signup_state` 取；`docs/checks/ac-states.log` 中 AC4 的 16 条断言 | `npm run check:all` |

## 全部 15 张截图与 AC 的归属

| 截图 | 归属 AC |
| --- | --- |
| `shot-01-confirm-entitlement-unchecked.png` | AC1、AC2 |
| `shot-02-confirm-free-unchecked.png` | AC1、AC2 |
| `shot-03-confirm-entitlement-checked.png` | AC1、AC2 |
| `shot-04-confirm-terms-sheet.png` | AC2 |
| `shot-05-confirm-guest-visitor.png` | AC1（报名人展示规则） |
| `shot-06-result-registered.png` | AC4 |
| `shot-07-result-waitlisted.png` | AC4 |
| `shot-08-result-pending-review.png` | AC4 |
| `shot-09-result-failed-quota-full.png` | AC4 |
| `shot-10-result-failed-closed.png` | AC4（补充） |
| `shot-11-confirm-loading.png` | AC2（补充） |
| `shot-12-confirm-submitting.png` | AC2、AC3（界面侧佐证） |
| `shot-13-confirm-submitted.png` | AC2（补充） |
| `shot-14-confirm-submit-failed.png` | AC2（补充） |
| `shot-15-confirm-free-checked.png` | AC1（关键对照）、AC2 |

每张图对应的状态、视口与实际像素尺寸见 `docs/screens/INDEX.md`。
## 模拟器断言的分组明细（54 条）

| 分组 | 断言条数 | 覆盖的状态 |
| --- | --- | --- |
| AC1 | 15 | 权益课与免费课的确认页四态、非会员视角 |
| AC2 | 19 | 未勾选不可点、须知弹层开合、勾选后可点、提交在途、提交成功跳转、提交失败与重试 |
| AC3 | 6 | 连点 3 次后的请求数与幂等键一致性 |
| AC4 | 14 | 结果页四种状态 + 订阅前后两态 + 两条失败文案 |
| 合计 | 54 | 16 个状态 |

逐条名称、期望值与实际值见 `docs/checks/sim-evidence.json` 的 `assertions`，逐张截图见 `docs/screens-sim/INDEX.md`。

## 离线渲染断言的分组明细（63 条）

| 分组 | 断言条数 | 覆盖的状态页 |
| --- | --- | --- |
| AC1 | 17 | `confirm-entitlement-unchecked`、`confirm-free-unchecked`、`confirm-entitlement-checked`、`confirm-free-checked`、`confirm-guest-visitor` |
| AC2 | 30 | 上列确认页五态，加 `confirm-terms-sheet`、`confirm-loading`、`confirm-submitting`、`confirm-submitted`、`confirm-submit-failed` |
| AC4 | 16 | `result-registered`、`result-waitlisted`、`result-pending-review`、`result-failed`、`result-failed-closed` |
| 合计 | 63 | 15 个状态页 |

## AC3 的负向对照

为了说明「只收到 1 次」不是测试写死的结果，`tests/rapidClick.test.mjs` 里另有两条例外对照：

- 摘掉闸门直接连调三次 mock 客户端，`callCount()` 确实是 3。
- 闸门正常但每次都换新的幂等键，服务端仍会产生三条记录。

两条对照都通过，说明拦住重复请求的是 `runGuardedSubmit` 的 `submitting` 状态，而不是别的什么。

## 需求里没有明确写、实现时按常规补的判定

| 情况 | 处理 | 位置 |
| --- | --- | --- |
| 结果页收到不认识的 `registration_state` | 兜底按报名成功渲染，避免空白页 | `result.ts` 的 `normalizeRegistrationState` |
| 结果页收到不认识的 `signup_state` | 兜底为「提交时网络异常，请稍后重试」 | `logic/resultView.ts` 的 `signupStateText` |
| 候补成功但接口没给位次 | 显示「候补位次 待运营确认」，不显示错误的 0 或空 | `logic/resultView.ts` |
| 免费取消小时数为 0 或负数 | 显示「本课期不支持免费取消，请谨慎报名」 | `logic/format.ts` 的 `formatCancelPolicy` |
| 会员没有企业简称 | 只显示姓名，不留悬空的分隔点 | `logic/format.ts` 的 `formatRegistrant` |
| 非会员的接口里带了姓名 | 一律忽略，只显示手机号后 4 位 | `logic/format.ts` 的 `formatRegistrant` |
| 提交请求抛错 | 展示「提交未成功：<原因>」，按钮恢复可点并变为「重新提交」，沿用同一个幂等键 | `confirm.ts` 的 `submit()`、`logic/confirmView.ts` |
