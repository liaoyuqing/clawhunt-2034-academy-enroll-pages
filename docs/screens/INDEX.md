# 截图索引

本目录下全部 PNG 均为**真实渲染结果**：由 `tools/build-state-html.mjs` 用工程内的 `.wxml` 模板、`.wxss` 样式与真实页面逻辑（`confirm.ts` / `result.ts`）渲染出 HTML，再由 `tools/render-states.py` 调用本机 Microsoft Edge（Chromium 内核，Playwright 驱动，无头模式）在 390×844 视口、2 倍像素密度下截图。没有任何一张是手绘示意图或外部图片。

**关于微信开发者工具**：本次交付环境里微信开发者工具的桌面进程无法启动（Electron 启动阶段直接崩溃，`Failed to load default app`），因此改用上述本地渲染链路取证。渲染使用的是同一份 WXML/WXSS 与同一份页面状态归约逻辑，不改变任何判定路径；切换到装有微信开发者工具的机器后，用 `docs/README-RUN.md` 的导入步骤可以在模拟器里复现同样的界面。

## 复现命令

```
npm install
npm run states   # 用真实页面逻辑渲染 10 个状态页到 tools/build/
npm run shots    # 用浏览器真实截图到 docs/screens/，并写 docs/checks/screens-manifest.json
npm run layout   # 校验每个状态页的关键元素真实可见且尺寸非零
```

一次跑完全部检查与截图：`npm run check:all`（同时对每一步写原始日志到 `docs/checks/`）。

## 逐张对应关系

| 截图 | 页面 | registration_state / 关键状态 | 画面要点 | 对应 AC | 生成命令 |
| --- | --- | --- | --- | --- | --- |
| shot-01-confirm-entitlement-unchecked.png | 报名确认页 | fee_mode=entitlement，未勾选《学员须知》 | 课程名/期次/时间/场地/报名人（林知远 · 衡石科技）齐全；出现「本次报名将使用 1 门会籍权益，剩余 5 门」；「提交后需运营审核」；「开课前 24 小时前可免费取消」；底部按钮为置灰不可点状态 | AC1 + AC2 | `npm run states && npm run shots` |
| shot-02-confirm-free-unchecked.png | 报名确认页 | fee_mode=free，未勾选《学员须知》 | 同一套字段，但**没有**权益提示行，也**没有**审核提示；免费取消小时数取自接口下发的 48；按钮同样置灰 | AC1 | `npm run states && npm run shots` |
| shot-03-confirm-entitlement-checked.png | 报名确认页 | fee_mode=entitlement，已勾选《学员须知》 | 勾选框变为已勾选（蓝底白勾），提交按钮变为可用主色按钮 | AC2（对照组） | `npm run states && npm run shots` |
| shot-04-confirm-terms-sheet.png | 报名确认页 | 《学员须知》弹层展开 | 底部弹层展示须知正文（示例文案，正式文案待客户下发）与「我已阅读」按钮，背景压暗 | AC2（须知以弹层展示） | `npm run states && npm run shots` |
| shot-05-confirm-guest-visitor.png | 报名确认页 | 非会员视角 | 报名人一栏只显示「手机号尾号 6937」，不出现任何姓名或企业简称 | AC1（报名人展示规则） | `npm run states && npm run shots` |
| shot-06-result-registered.png | 报名结果页 | registration_state=registered | 标题「报名成功」，副文案引导，出现「订阅课前提醒」按钮 | AC4 | `npm run states && npm run shots` |
| shot-07-result-waitlisted.png | 报名结果页 | registration_state=waitlisted，waitlist_position=3 | 标题「候补成功」，徽标显示「候补位次 第 3 位」 | AC4 | `npm run states && npm run shots` |
| shot-08-result-pending-review.png | 报名结果页 | registration_state=pending_review | 标题「已提交待审核」，说明审核期间无需重复提交，无订阅按钮 | AC4 | `npm run states && npm run shots` |
| shot-09-result-failed-quota-full.png | 报名结果页 | registration_state=failed，signup_state=quota_full | 标题「报名未完成」，失败原因「名额已满且候补队列已达上限」，出现「返回课程详情」按钮 | AC4 | `npm run states && npm run shots` |
| shot-10-result-failed-closed.png | 报名结果页 | registration_state=failed，signup_state=signup_closed | 同一失败布局，文案换成「该课期报名已截止，可查看后续期次」，证明确实按 signup_state 取文案 | AC4（补充证据） | `npm run states && npm run shots` |

## 机器可读对照

- `docs/checks/ac-states.log`：43 条状态断言（AC / 状态项 / 期望值 / 实测值 / 结论），每条都对应上面某张截图。
- `docs/checks/screens-manifest.json`：每张 PNG 的视口、CSS 像素尺寸与字节数，由截图脚本写出。
- `docs/checks/layout-check.json` 与 `docs/checks/layout.log`：每个状态页关键元素的真实包围盒与可见性，排除「截图为空白」的可能。

## 像素尺寸

确认页 5 张：CSS 390×844，2 倍像素密度导出 780×1688。
结果页 3 张（报名成功 / 候补成功 / 待审核）：CSS 390×720，导出 780×1440。
失败页 2 张：CSS 390×760，导出 780×1520。
以上数值由 PNG 文件头的 IHDR 宽高实际读出，与 `docs/checks/screens-manifest.json` 的 `cssPixels` 一一对应。
