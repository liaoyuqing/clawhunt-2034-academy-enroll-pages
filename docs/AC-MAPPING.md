# 验收点对照表

四条验收点各自的可执行证据位置。全部证据都在本仓库内，命令可复跑。

界面证据只有一套：微信开发者工具模拟器（基础库 3.18.2）里跑真实小程序代码，`miniprogram-automator` 驱动真实点击后截图并读页面实例断言，产物在 `docs/screens/` 与 `docs/checks/sim-evidence.*`，共 16 张截图、54 条断言。单元测试 45 条是不依赖 `wx` 的基础层，见 `docs/checks/unit-tests.log`。

| 验收点 | 原文要求 | 实现位置 | 证据 | 复跑命令 |
| --- | --- | --- | --- | --- |
| AC1 | 权益课与免费课的报名确认页各有截图，权益提示只在权益课出现 | `logic/confirmView.ts` 的 `showEntitlementTip` 分支、`logic/format.ts` 的 `formatEntitlementTip`；提示块在 `confirm.wxml` 里整行 `wx:if` | `shot-01-confirm-entitlement-unchecked.png`、`shot-05-confirm-entitlement-checked.png`（权益课，两态都含权益提示）与 `shot-02-confirm-free-unchecked.png`、`shot-03-confirm-free-checked.png`（免费课，两态都无权益提示）成对；`shot-06-confirm-guest-visitor.png` 为非会员视角（报名人只出现手机号后 4 位）；`docs/checks/ac-states.log` 中 AC1 的 15 条断言 | `npm run evidence -- --ws <auto 端点>` |
| AC2 | 未勾选《学员须知》时提交按钮不可点 | `logic/submitGuard.ts` 的 `canSubmit` 同时驱动 `t-button` 的 `disabled`、按钮文案与 `onTapSubmit` 的拦截；须知以 `t-popup` 展示，勾选由 `t-checkbox` 承担 | `shot-01` / `shot-02`（未勾选，按钮置灰不可点）对 `shot-03` / `shot-05`（勾选后可点）；须知弹层 `shot-04-confirm-terms-sheet.png`；提交在途 `shot-07`、提交成功跳转 `shot-07b`、提交失败 `shot-08`；`docs/checks/ac-states.log` 中 AC2 的 19 条断言；另有 `tests/confirmPage.test.mjs` 12 条用例 | `npm run evidence -- --ws <auto 端点>`、`npm test` |
| AC3（页面级） | 连续快速点击提交 3 次，mock 只收到 1 次请求 | `logic/submitGuard.ts` 的 `runGuardedSubmit` 单飞闸门；`confirm.ts` 的 `onTapSubmit` | 模拟器里同一批次连点 3 次（三次 `tap` 共 2~12 ms），随后 +80 ms / +480 ms / +1080 ms 三个时刻读到的 mock 请求数都是 1，三次 `Idempotency-Key` 相同；截图 `shot-09-confirm-rapid-click-settled.png`；原始读数在 `docs/checks/sim-evidence.json` 的 `rapidClick` 字段与 `docs/checks/sim-evidence.log` | `npm run evidence -- --ws <auto 端点>` |
| AC3（单元测试） | 同上 | `logic/submitGuard.ts` 的 `runGuardedSubmit`；`logic/idempotency.ts` 的页面级幂等键 | `tests/rapidClick.test.mjs` 8 条用例；`docs/checks/unit-tests.log` 的 `PASS 连续快速点击提交 3 次，mock 只收到 1 次请求` 与 `SUMMARY total=45 pass=45 fail=0` | `npm test` |
| AC4 | 结果页三种成功状态与一种失败状态各有截图 | `logic/resultView.ts` 的 `buildResultView`；失败原因用 `t-cell` 展示，按钮用 `t-button` | `shot-10-result-registered.png`（报名成功，含订阅课前提醒）、`shot-11-result-registered-subscribed.png`（订阅后的已开启态）、`shot-12-result-waitlisted.png`（候补成功，第 3 位）、`shot-13-result-pending-review.png`（已提交待审核）、`shot-14-result-failed-quota-full.png`（失败）；`shot-15-result-failed-signup-closed.png` 是第二条失败文案，证明文案确实按 `signup_state` 取；`docs/checks/ac-states.log` 中 AC4 的 14 条断言 | `npm run evidence -- --ws <auto 端点>` |

## 统一技术约定（TDesign）的证据位置

| 约定 | 落点 |
| --- | --- |
| 组件库版本固定 | `package.json` 的 `dependencies` 是 `"tdesign-miniprogram": "1.18.0"`，不带 `^` / `~` |
| 页面声明 usingComponents | `confirm.json` 声明 `t-button` / `t-checkbox` / `t-checkbox-group` / `t-cell` / `t-cell-group` / `t-popup`；`result.json` 声明 `t-button` / `t-cell` / `t-cell-group` |
| 勾选、提交按钮、学员须知弹层、列表行都换成组件 | 勾选 `t-checkbox` + `t-checkbox-group`；提交与各操作按钮 `t-button`；须知弹层 `t-popup`；确认页五行信息与结果页失败原因 `t-cell-group` + `t-cell` |
| 组件真实渲染的证明 | 16 张截图来自模拟器，`miniprogram_npm/tdesign-miniprogram` 参与编译；`shot-01` 的五行右对齐 `note`、圆形勾选框、主色按钮即组件产物 |
| 换组件没改行为 | 45 条单元测试与 54 条模拟器断言全部通过，覆盖权益提示、审核提示、取消小时数、报名人展示、按钮三驱动、连点单飞、结果页四态 |

## 16 张截图与 AC 的归属

| 截图 | 归属 AC |
| --- | --- |
| `shot-01-confirm-entitlement-unchecked.png` | AC1、AC2 |
| `shot-02-confirm-free-unchecked.png` | AC1、AC2 |
| `shot-03-confirm-free-checked.png` | AC1、AC2 |
| `shot-04-confirm-terms-sheet.png` | AC2 |
| `shot-05-confirm-entitlement-checked.png` | AC1、AC2 |
| `shot-06-confirm-guest-visitor.png` | AC1（报名人展示规则） |
| `shot-07-confirm-submitting.png` | AC2、AC3（界面侧佐证） |
| `shot-07b-result-after-submit.png` | AC2（提交成功跳转）、AC4 |
| `shot-08-confirm-submit-failed.png` | AC2（失败与重试） |
| `shot-09-confirm-rapid-click-settled.png` | AC3 |
| `shot-10-result-registered.png` | AC4 |
| `shot-11-result-registered-subscribed.png` | AC4 |
| `shot-12-result-waitlisted.png` | AC4 |
| `shot-13-result-pending-review.png` | AC4 |
| `shot-14-result-failed-quota-full.png` | AC4 |
| `shot-15-result-failed-signup-closed.png` | AC4（第二条失败文案） |

每张图对应的状态、生成命令与实际像素尺寸见 `docs/screens/INDEX.md`。

## 模拟器断言的分组明细（54 条）

| 分组 | 断言条数 | 覆盖的状态 |
| --- | --- | --- |
| AC1 | 15 | 权益课与免费课的确认页四态、非会员视角 |
| AC2 | 19 | 未勾选不可点、须知弹层开合、勾选后可点、提交在途、提交成功跳转、提交失败与重试 |
| AC3 | 6 | 连点 3 次后的请求数与幂等键一致性 |
| AC4 | 14 | 结果页四种状态 + 订阅前后两态 + 两条失败文案 |
| 合计 | 54 | 16 个状态 |

逐条名称、期望值与实际值见 `docs/checks/sim-evidence.json` 的 `assertions` 与 `docs/checks/ac-states.log`。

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
