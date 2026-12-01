# 验收点对照表

四条验收点各自的可执行证据位置。所有证据都在本仓库内，命令可复跑。

| 验收点 | 原文要求 | 实现位置 | 证据 | 复跑命令 |
| --- | --- | --- | --- | --- |
| AC1 | 权益课与免费课的报名确认页各有截图，权益提示只在权益课出现 | `logic/confirmView.ts` 的 `showEntitlementTip` 分支 | `docs/screens/shot-01-confirm-entitlement-unchecked.png`、`docs/screens/shot-02-confirm-free-unchecked.png`；`docs/checks/ac-states.log` 中 AC1 的 15 条断言 | `npm run check:all` |
| AC2 | 未勾选《学员须知》时提交按钮不可点 | `logic/submitGuard.ts` 的 `canSubmit`；`confirm.wxml` 的 `disabled="{{submitDisabled}}"` 与 `submit--disabled` 类 | `docs/screens/shot-01-confirm-entitlement-unchecked.png`（置灰不可点）与 `docs/screens/shot-03-confirm-entitlement-checked.png`（勾选后可用）成对；`docs/checks/ac-states.log` 中 AC2 的 12 条断言；`tests/confirmPage.test.mjs` 中「未勾选须知时按钮 disabled，勾选后可点」 | `npm test` |
| AC3 | 连续快速点击提交 3 次，mock 只收到 1 次请求 | `logic/submitGuard.ts` 的 `runGuardedSubmit` 单飞闸门；`logic/idempotency.ts` 的页面级幂等键 | `tests/rapidClick.test.mjs` 8 条用例；`docs/checks/unit-tests.log` 的 `PASS 连续快速点击提交 3 次，mock 只收到 1 次请求` 与 `SUMMARY total=42 pass=42 fail=0` | `npm test` |
| AC4 | 结果页三种成功状态与一种失败状态各有截图 | `logic/resultView.ts` 的 `buildResultView` | `docs/screens/shot-06-result-registered.png`、`shot-07-result-waitlisted.png`、`shot-08-result-pending-review.png`、`shot-09-result-failed-quota-full.png`；`shot-10-result-failed-closed.png` 作为第二条失败文案的补充；`docs/checks/ac-states.log` 中 AC4 的 16 条断言 | `npm run check:all` |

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
