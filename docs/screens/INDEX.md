# 截图索引

本目录下全部 15 张 PNG 均为**真实渲染结果**：由 `tools/build-state-html.mjs` 用工程内的 `.wxml` 模板、`.wxss` 样式与真实页面逻辑（`confirm.ts` / `result.ts`）渲染出 HTML，再由 `tools/render-states.py` 调用本机 Microsoft Edge（Chromium 内核，Playwright 驱动，无头模式）按手机视口、2 倍像素密度截图。没有任何一张是手绘示意图、设计稿或外部图片。

**这套图和模拟器那套的关系**：主证据是 `docs/screens-sim/` 下 16 张微信开发者工具模拟器截图（真实模拟器输出，见 `docs/screens-sim/INDEX.md`）。本目录的 15 张是备选链路：同一份 WXML/WXSS 与同一份页面状态归约逻辑渲染成 HTML 后用 Edge 截图，用于在没有开发者工具的机器（如 CI）上复核版式与文案，不改变任何判定路径。两套结论一致；正文引用截图时以 `docs/screens-sim/` 为准。

## 复现命令

```
npm install
npm run states   # 用真实页面逻辑渲染 15 个状态页到 tools/build/
npm run shots    # 用浏览器真实截图到 docs/screens/，并写 docs/checks/screens-manifest.json
npm run layout   # 校验每个状态页的关键元素真实可见且尺寸非零
```

一次跑完全部检查与截图：`npm run check:all`（逐步写原始日志到 `docs/checks/`，末尾 `docs/checks/summary.log` 汇总 5 个步骤的退出码）。

截图脚本的视口宽度固定为 390 CSS 像素（与主流手机逻辑宽度一致），`device_scale_factor=2`，`full_page=True`，因此 PNG 的像素尺寸是 CSS 尺寸的两倍。

编号沿用最初的 shot-01…shot-10（确认页 5 张 + 结果页 5 张），新增的确认页状态接在 shot-11…shot-15，保证既有文件名不变、便于逐条比对。

## 逐张对应关系

| # | 截图 | 页面 | 状态 / 参数 | CSS 视口 | PNG 像素 | 画面要点 | 对应 AC | 生成命令 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | `shot-01-confirm-entitlement-unchecked.png` | 确认页 | fee_mode=entitlement，未勾选《学员须知》 | 390x844 | 780x1688 | 课程名 / 期次 / 时间 / 场地 / 报名人（林知远 · 衡石科技）齐全；出现「本次报名将使用 1 门会籍权益，剩余 5 门」；「提交后需运营审核」；「开课前 24 小时前可免费取消」（小时数取自接口）；底部按钮置灰不可点 | AC1、AC2 | `npm run states && npm run shots` |
| 2 | `shot-02-confirm-free-unchecked.png` | 确认页 | fee_mode=free，未勾选《学员须知》 | 390x844 | 780x1688 | 同一套字段，但没有权益提示行，也没有审核提示；免费取消 48 小时取自接口；按钮同样置灰 | AC1、AC2 | `npm run states && npm run shots` |
| 3 | `shot-03-confirm-entitlement-checked.png` | 确认页 | fee_mode=entitlement，已勾选《学员须知》 | 390x844 | 780x1688 | 勾选框变为蓝底白勾，提交按钮变为可用主色按钮，权益提示仍在 | AC1、AC2（可点对照组） | `npm run states && npm run shots` |
| 4 | `shot-04-confirm-terms-sheet.png` | 确认页 | 《学员须知》弹层展开 | 390x844 | 780x1688 | 底部弹层展示须知正文与「我已阅读」按钮，背景压暗；正文为演示用自拟示例，正式文案待客户下发 | AC2（须知以弹层展示） | `npm run states && npm run shots` |
| 5 | `shot-05-confirm-guest-visitor.png` | 确认页 | 非会员视角 | 390x844 | 780x1688 | 报名人一栏只显示「手机号尾号 6937」，不出现姓名或企业简称 | AC1（报名人展示规则） | `npm run states && npm run shots` |
| 6 | `shot-06-result-registered.png` | 结果页 | registration_state=registered | 390x720 | 780x1440 | 标题「报名成功」，副文案引导，出现「订阅课前提醒」按钮 | AC4 | `npm run states && npm run shots` |
| 7 | `shot-07-result-waitlisted.png` | 结果页 | registration_state=waitlisted，waitlist_position=3 | 390x720 | 780x1440 | 标题「候补成功」，徽标显示「候补位次 第 3 位」 | AC4 | `npm run states && npm run shots` |
| 8 | `shot-08-result-pending-review.png` | 结果页 | registration_state=pending_review | 390x720 | 780x1440 | 标题「已提交待审核」，说明审核期间无需重复提交，无订阅按钮 | AC4 | `npm run states && npm run shots` |
| 9 | `shot-09-result-failed-quota-full.png` | 结果页 | registration_state=failed，signup_state=quota_full | 390x760 | 780x1520 | 标题「报名未完成」，原因「名额已满且候补队列已达上限」，出现「返回课程详情」按钮 | AC4 | `npm run states && npm run shots` |
| 10 | `shot-10-result-failed-closed.png` | 结果页 | registration_state=failed，signup_state=signup_closed | 390x760 | 780x1520 | 同一失败布局，文案换成「该课期报名已截止，可查看后续期次」，证明确实按 signup_state 取文案 | AC4（补充证据） | `npm run states && npm run shots` |
| 11 | `shot-11-confirm-loading.png` | 确认页 | 课期详情加载中 | 390x600 | 780x1200 | 显示「正在加载课期信息」，提交按钮不渲染，避免误触 | AC2（补充：加载态） | `npm run states && npm run shots` |
| 12 | `shot-12-confirm-submitting.png` | 确认页 | 提交流程在途 | 390x900 | 780x1800 | 按钮文案变「提交中」并进入 loading 与置灰，此期间再点不会发出第二次请求 | AC2、AC3（界面侧佐证） | `npm run states && npm run shots` |
| 13 | `shot-13-confirm-submitted.png` | 确认页 | 提交成功、跳转前的瞬间 | 390x900 | 780x1800 | 按钮变「已提交」并保持不可点，勾选态保留，防止回退后重复提交 | AC2（补充：已提交态） | `npm run states && npm run shots` |
| 14 | `shot-14-confirm-submit-failed.png` | 确认页 | 提交异常 | 390x940 | 780x1880 | 出现失败提示「提交未成功：网络连接已中断，请稍后重试」，按钮恢复可点并变为「重新提交」，重试沿用同一幂等键 | AC2（补充：失败可恢复） | `npm run states && npm run shots` |
| 15 | `shot-15-confirm-free-checked.png` | 确认页 | fee_mode=free，已勾选《学员须知》 | 390x844 | 780x1688 | 按钮可用，但整页仍无权益提示，与 shot-03 直接成对，证明权益提示只跟 fee_mode 走 | AC1（关键对照） | `npm run states && npm run shots` |

## 为什么没有「已勾选且弹层同屏」这张图

`tools/build-state-html.mjs` 确实构造了这个状态并做了 3 条断言（勾选态保留、弹层渲染出须知正文、按钮为可用），但它的截图与 `shot-04-confirm-terms-sheet.png` 逐字节相同（两张 PNG 的 sha256 前 16 位都是 `117e9d176e3427a6`）——弹层铺满下半屏，把勾选区完全盖住了，肉眼看不出任何差别。为免用两张一样的图凑数，只保留断言、不重复存图。该状态的断言仍计入 63 条总数。

## 机器可读对照

- `docs/checks/ac-states.log`：63 条状态断言（AC / 状态项 / 期望值 / 实测值 / 结论），每条都对应上面某张截图。分组为 AC1 17 条、AC2 30 条、AC4 16 条。
- `docs/checks/screens-manifest.json`：每张 PNG 的状态名、视口、CSS 像素尺寸与字节数，由截图脚本写出。
- `docs/checks/layout-check.json` 与 `docs/checks/layout.log`：15 个状态页关键元素的真实包围盒与可见性，排除「截图为空白」的可能，实测 `states=15 problems=0`。
- `docs/checks/unit-tests.log`：45 条单元测试的逐条 PASS/FAIL 与末行 `SUMMARY total=45 pass=45 fail=0`。

## 像素尺寸汇总

| 分组 | 张数 | CSS 视口 | PNG 像素 |
| --- | --- | --- | --- |
| 确认页主状态（权益课未勾选 / 免费课未勾选 / 权益课已勾选 / 须知弹层 / 非会员） | 5 | 390x844 | 780x1688 |
| 确认页加载态 | 1 | 390x600 | 780x1200 |
| 确认页提交中 / 已提交 | 2 | 390x900 | 780x1800 |
| 确认页提交失败 | 1 | 390x940 | 780x1880 |
| 确认页免费课已勾选 | 1 | 390x844 | 780x1688 |
| 结果页三种成功态 | 3 | 390x720 | 780x1440 |
| 结果页两种失败态 | 2 | 390x760 | 780x1520 |

以上数值由 PNG 文件头 IHDR 的宽高实际读出，与 `docs/checks/screens-manifest.json` 的 `cssPixels` 一一对应。
