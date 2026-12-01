# 截图清单（微信开发者工具 · 模拟器实拍）

本目录 16 张 PNG 全部由微信开发者工具（2.02.2608080）+ 基础库 3.18.2 的模拟器实拍，由 `miniprogram-automator` 驱动真实点击后截取，不是 HTML 渲染或设计稿导出。

- 生成命令：`npm run evidence`（等价于 `node tools/sim-evidence.mjs --ws ws://<IDE 自动端口>`），前置步骤见 `docs/README-RUN.md`；
- 同一轮运行还产出 `docs/checks/sim-evidence.log`（逐条断言 + 连点原始数字）、`docs/checks/sim-evidence.json`（结构化日志）、`docs/checks/ac-states.log`（按 AC 分组）；
- 视口：模拟器 iPhone 12/13 档，逻辑 390 × 844，输出 PNG 488 × 1052（工具默认缩放）；
- 每张图对应一个独立自动化会话，会话内先按目标状态重新打开页面再截图，避免上一状态残留。

## 逐张对应

| 编号 | 文件 | 页面 | 状态 | 画面要点 | 对应 AC |
| --- | --- | --- | --- | --- | --- |
| shot-01 | [shot-01-confirm-entitlement-unchecked.png](shot-01-confirm-entitlement-unchecked.png) | 确认页 | 权益课 · 未勾选 | 会籍权益提示「本次报名将使用 1 门会籍权益，剩余 5 门」、审核提示「提交后需运营审核」、取消政策 24 小时、提交按钮置灰 | AC1 / AC2 |
| shot-02 | [shot-02-confirm-free-unchecked.png](shot-02-confirm-free-unchecked.png) | 确认页 | 免费课 · 未勾选 | 免费课整行权益提示不存在、无审核提示、取消政策 48 小时、按钮置灰 | AC1 / AC2 |
| shot-03 | [shot-03-confirm-free-checked.png](shot-03-confirm-free-checked.png) | 确认页 | 免费课 · 已勾选 | 勾选后按钮转为主色可用态，页面仍无权益提示 | AC1 / AC2 |
| shot-04 | [shot-04-confirm-terms-sheet.png](shot-04-confirm-terms-sheet.png) | 确认页 | 《学员须知》弹层 | t-popup 底部弹层展示须知全文，背景压暗，底部「我已阅读」 | AC2 |
| shot-05 | [shot-05-confirm-entitlement-checked.png](shot-05-confirm-entitlement-checked.png) | 确认页 | 权益课 · 已勾选 | 勾选后权益提示仍在，按钮可用 | AC1 / AC2 |
| shot-06 | [shot-06-confirm-guest-visitor.png](shot-06-confirm-guest-visitor.png) | 确认页 | 非会员查看 | 报名人一栏只出现「手机号尾号 6937」，标签为「报名人（授权手机号）」 | AC1 |
| shot-07 | [shot-07-confirm-submitting.png](shot-07-confirm-submitting.png) | 确认页 | 提交中 | 按钮进入加载态并置灰，文案「提交中」，mock 时延拉长到 30 秒保证截图时请求仍在途 | AC2 / AC3 |
| shot-07b | [shot-07b-result-after-submit.png](shot-07b-result-after-submit.png) | 结果页 | 提交成功后跳转 | 同一条流程走到底：提交成功自动进入结果页并渲染「报名成功」 | AC2 / AC4 |
| shot-08 | [shot-08-confirm-submit-failed.png](shot-08-confirm-submit-failed.png) | 确认页 | 提交失败 | 展示「提交未成功：网络连接已中断，请稍后重试」，按钮恢复为可点的「重新提交」 | AC2 |
| shot-09 | [shot-09-confirm-rapid-click-settled.png](shot-09-confirm-rapid-click-settled.png) | 确认页 | 连点 3 次后 | 按钮停在「提交中」，mock 只收到 1 次请求；三次连点合计 17ms | AC3 |
| shot-10 | [shot-10-result-registered.png](shot-10-result-registered.png) | 结果页 | registered | 「报名成功」+ 订阅课前提醒卡片与「订阅课前提醒」按钮 | AC4 |
| shot-11 | [shot-11-result-registered-subscribed.png](shot-11-result-registered-subscribed.png) | 结果页 | registered · 已订阅 | 点过订阅后按钮变灰显示「已开启课前提醒」 | AC4 |
| shot-12 | [shot-12-result-waitlisted.png](shot-12-result-waitlisted.png) | 结果页 | waitlisted | 「候补成功」+ 候补位次徽标「候补位次 第 3 位」 | AC4 |
| shot-13 | [shot-13-result-pending-review.png](shot-13-result-pending-review.png) | 结果页 | pending_review | 「已提交待审核」+ 审核说明 | AC4 |
| shot-14 | [shot-14-result-failed-quota-full.png](shot-14-result-failed-quota-full.png) | 结果页 | failed · quota_full | 「报名未完成」+ t-cell「失败原因」=「名额已满且候补队列已达上限」+「返回课程详情」 | AC4 |
| shot-15 | [shot-15-result-failed-signup-closed.png](shot-15-result-failed-signup-closed.png) | 结果页 | failed · signup_closed | 失败原因随 signup_state 变为「该课期报名已截止，可查看后续期次」 | AC4 |

## 像素与体积

| 文件 | 尺寸 | 字节 |
| --- | --- | --- |
| shot-01-confirm-entitlement-unchecked.png | 488×1052 | 130938 |
| shot-02-confirm-free-unchecked.png | 488×1052 | 112399 |
| shot-03-confirm-free-checked.png | 488×1052 | 113768 |
| shot-04-confirm-terms-sheet.png | 488×1052 | 166573 |
| shot-05-confirm-entitlement-checked.png | 488×1052 | 132180 |
| shot-06-confirm-guest-visitor.png | 488×1052 | 133491 |
| shot-07-confirm-submitting.png | 488×1052 | 158291 |
| shot-07b-result-after-submit.png | 488×1052 | 51442 |
| shot-08-confirm-submit-failed.png | 488×1052 | 104401 |
| shot-09-confirm-rapid-click-settled.png | 488×1052 | 158347 |
| shot-10-result-registered.png | 488×1052 | 52975 |
| shot-11-result-registered-subscribed.png | 488×1052 | 51550 |
| shot-12-result-waitlisted.png | 488×1052 | 46787 |
| shot-13-result-pending-review.png | 488×1052 | 42861 |
| shot-14-result-failed-quota-full.png | 488×1052 | 56289 |
| shot-15-result-failed-signup-closed.png | 488×1052 | 57778 |

## 状态与页面参数

确认页：`pages/academy/enroll/confirm/confirm?courseId=<课期>&viewer=<member|visitor>&scenario=<registered|waitlisted|pending_review|failed_quota_full|failed_closed|network_error>&latency=<毫秒>`

结果页：`pages/academy/enroll/result/result?state=<registered|waitlisted|pending_review|failed>&signup=<ok|signup_closed|quota_full|not_eligible|duplicate_signup|network_error>&pos=<候补位次>`

`viewer=visitor` 用非会员身份（只显示授权手机号后 4 位）；`scenario` 决定 mock 客户端返回哪种结果；`latency` 只影响 mock 时延，用于拍「提交中」。

## 与需求文档的口径差异

《学员须知》正式文案客户尚未下发，`mock/terms.js`（经 `mock/fixtures.ts` 导出）里是自拟的演示文案；页面通过接口字段 `terms_text` 渲染，接入真实接口后即替换，页面代码不含硬编码条款。
