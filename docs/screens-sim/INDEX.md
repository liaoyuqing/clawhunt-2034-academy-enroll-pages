# 模拟器截图清单（主证据）

`docs/screens-sim/` 下 16 张 PNG 全部来自微信开发者工具**模拟器**，不是离线渲染、也不是设计稿导出：工程以 `project_import` 导入开发者工具，模拟器编译运行 `pages/academy/enroll/confirm` 与 `pages/academy/enroll/result` 的真实代码，`tools/sim-evidence.mjs` 通过 `miniprogram-automator` 驱动页面并按状态截图。

## 尺寸与来源

| 项 | 实测值 |
| --- | --- |
| 图片尺寸 | 16 张均为 488 × 1052（同一台机器的模拟器输出，未裁切、未缩放） |
| 开发者工具版本 | 2.02.2608080 |
| 基础库版本 | 3.18.1（模拟器控制台打印 `WeChatLib: 3.18.1`） |
| 驱动库 | miniprogram-automator 0.13.0 |
| AppID | 团队接口测试号（`project.config.json` 的 `appid`），客户自有 AppID 导入时替换即可 |
| 机器可读记录 | `docs/checks/sim-evidence.json`（含每张图的宽高、字节数、所属状态，以及 AC3 连点的三次读数） |
| 原始日志 | `docs/checks/sim-evidence.log` |

## 怎么生成

一次性准备（开发者工具已登录）：

```
# 1) 把工程导入开发者工具
cli.bat project-manager project_import --project <本仓库绝对路径>
# 2) 打开工程窗口（模拟器随之启动）
cli.bat ide open_project_window --project <本仓库绝对路径>
# 3) 起自动化通道：该命令会打印可连接的端点
cli.bat auto --project <本仓库绝对路径> --auto-port <端口> --trust-project
```

每次重拍：

```
npm install                                   # 装入 typescript 与 miniprogram-automator
node tools/sim-evidence.mjs --ws <第 3 步打印的端点>            # 16 个状态全跑，重写本目录与 docs/checks/sim-evidence.*
node tools/sim-evidence.mjs --ws <端点> --only result-waitlisted  # 只补拍某一个状态
```

脚本对每个状态单独开会话：`reLaunch` 带参数打开页面 → `tap` 复现点击 → 读页面实例上的 `data` 断言 → 截图 → 断开。单个状态失败最多重试 3 次；断言与截图先记在会话内，成功后才并入 `docs/checks/sim-evidence.json`，所以不会出现「图上是一张、记录里是另一张」。

## 逐张对应

| 截图 | 像素 | 状态（脚本 phase） | 画面要点 | 对应 AC |
| --- | --- | --- | --- | --- |
| `sim-01-confirm-entitlement-unchecked.png` | 488×1052 | `confirm-entitlement-unchecked` | 权益课未勾选：权益提示与审核提示同在，提交按钮置灰 | AC1、AC2 |
| `sim-02-confirm-free-unchecked.png` | 488×1052 | `confirm-free-unchecked` | 免费课未勾选：整行权益提示不存在，取消为 48 小时 | AC1、AC2 |
| `sim-03-confirm-free-checked.png` | 488×1052 | `confirm-free-checked` | 免费课已勾选：按钮变可用主色，页面仍无权益提示 | AC1、AC2 |
| `sim-04-confirm-terms-sheet.png` | 488×1052 | `confirm-terms-sheet` | 《学员须知》底部弹层：正文与我已阅读按钮，背景压暗 | AC2 |
| `sim-05-confirm-entitlement-checked.png` | 488×1052 | `confirm-entitlement-checked` | 权益课已勾选：按钮可用，权益提示仍在 | AC1、AC2 |
| `sim-06-confirm-guest-visitor.png` | 488×1052 | `confirm-guest-visitor` | 非会员：报名人一栏只出现授权手机号后 4 位 | AC1 |
| `sim-07-confirm-submitting.png` | 488×1052 | `confirm-submitting` | 点按提交后按钮进入提交中并置灰，请求在途 | AC2 |
| `sim-07b-result-after-submit.png` | 488×1052 | `confirm-submit-success` | 同一条流程走到底：提交成功后进入结果页（registered） | AC2、AC4 |
| `sim-08-confirm-submit-failed.png` | 488×1052 | `confirm-submit-failed` | 提交失败：展示失败原因，按钮恢复可点并变重新提交 | AC2 |
| `sim-09-confirm-rapid-click-settled.png` | 488×1052 | `rapid-click` | 连点 3 次后的页面：按钮处于提交中，只发出过一次请求 | AC3 |
| `sim-10-result-registered.png` | 488×1052 | `result-registered` | 结果页 registered：报名成功与订阅课前提醒 | AC4 |
| `sim-11-result-registered-subscribed.png` | 488×1052 | `result-registered-subscribed` | 结果页 registered：订阅课前提醒后的已开启态 | AC4 |
| `sim-12-result-waitlisted.png` | 488×1052 | `result-waitlisted` | 结果页 waitlisted：候补成功与候补位次 第 3 位 | AC4 |
| `sim-13-result-pending-review.png` | 488×1052 | `result-pending-review` | 结果页 pending_review：已提交待审核 | AC4 |
| `sim-14-result-failed-quota-full.png` | 488×1052 | `result-failed-quota-full` | 结果页 failed / quota_full：失败原因与返回课程详情 | AC4 |
| `sim-15-result-failed-signup-closed.png` | 488×1052 | `result-failed-signup-closed` | 结果页 failed / signup_closed：文案随 signup_state 变化 | AC4 |

## 断言分布

同一次执行里共 54 条断言，全部通过：AC1（权益提示、审核提示、报名人身份、取消小时数、免费课无权益提示）15 条；AC2（未勾选不可点、须知弹层、提交中、提交成功、提交失败）19 条；AC3（连点只发一次请求）6 条；AC4（结果页四种状态）14 条。逐条名称与期望值/实际值见 `docs/checks/sim-evidence.json` 的 `assertions`。

## AC3 的页面级读数（连点 3 次）

同一同步批次连点提交按钮 3 次，三次 `tap` 共耗时 4 ms：

| 读数时刻 | 按钮文案 | 按钮可点 | loading | mock 收到的请求数 |
| --- | --- | --- | --- | --- |
| +80 ms | 提交中 | false | true | 1 |
| +480 ms | 提交中 | false | true | 1 |
| +1080 ms | 提交中 | false | true | 1 |

三次读到的 `Idempotency-Key` 均为同一个值，即页面进入时生成的那一个。对应的页面截图是 `sim-09-confirm-rapid-click-settled.png`。

## 与离线渲染截图的关系

`docs/screens/` 里的 15 张是另一条链路（同一份 `.wxml` / `.wxss` + 同一份页面逻辑渲染成 HTML，再用 Edge 无头截图），用于在没有开发者工具的机器上复核版式与文案。两条链路的结论一致，但只有本目录的 16 张是模拟器原始输出；正文与 `docs/AC-MAPPING.md` 里引用的截图均指本目录。

## 已知边界

- 全部截图来自开发者工具模拟器，未做真机与低版本基础库适配验证。
- 自动化通道对并发会话不稳定：同一会话连拍第二张偶尔会拿到旧状态帧，因此脚本强制一个状态一个会话、一次只拍一张；补拍用 `--only`。
- `sim-07`（提交在途）用页面 query 参数 `latency` 把 mock 响应延时拉长，纯为让「提交中」这一瞬时态可被稳定截到，不改变任何判定逻辑；不传 `latency` 时按默认 600 ms 走。
- `sim-11` 拍在轻提示消失之后，避免提示条盖住按钮的已开启状态。
