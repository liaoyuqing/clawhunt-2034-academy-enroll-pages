# 在微信开发者工具里运行

## 导入

1. 打开微信开发者工具，选「导入项目」。
2. 目录选本仓库根目录（含 `app.json` 的那一层）。
3. AppID 填客户自有小程序的 AppID；仓库不存放任何 AppID 与凭据，`project.config.json` 里的 `appid` 留空。
4. 基础库选 3.5.5 或以上，编译模式选「普通编译」。

## 逐个状态复现

在开发者工具的「编译模式」里新增自定义编译条件，页面路径与参数如下（参数只决定演示数据，不绕过任何判定）：

| 要看的画面 | 页面路径 | 参数 |
| --- | --- | --- |
| 权益课确认页 | `pages/academy/enroll/confirm/confirm` | `courseId=crs-2f7a41&viewer=member` |
| 免费课确认页 | `pages/academy/enroll/confirm/confirm` | `courseId=crs-8c13d9&viewer=member` |
| 非会员确认页 | `pages/academy/enroll/confirm/confirm` | `courseId=crs-8c13d9&viewer=visitor` |
| 报名成功 | `pages/academy/enroll/result/result` | `state=registered&signup=ok` |
| 候补成功 | `pages/academy/enroll/result/result` | `state=waitlisted&signup=ok&pos=3` |
| 已提交待审核 | `pages/academy/enroll/result/result` | `state=pending_review&signup=ok` |
| 失败（名额已满） | `pages/academy/enroll/result/result` | `state=failed&signup=quota_full` |
| 失败（报名截止） | `pages/academy/enroll/result/result` | `state=failed&signup=signup_closed` |

确认页里勾选《学员须知》前后的按钮状态、提交时的 loading，直接在模拟器里点即可看到；提交完成后会自动跳到结果页。

## 在控制台验证「连点 3 次只发 1 次请求」

模拟器 Console 里执行下面三行，会依次打印 mock 收到的请求次数与幂等键：

```
const p = getCurrentPages().pop();
p.onTapSubmit(); p.onTapSubmit(); p.onTapSubmit();
setTimeout(() => console.log('calls', p.enrollClient.callCount(), 'key', p.idempotencyKey), 1500);
```

预期输出 `calls 1`。

这段控制台片段是给人工复现用的（本交付环境无法启动开发者工具，因此未在模拟器里实跑）；与之等价的自动化断言在 `tests/rapidClick.test.mjs`，走的是同一份 `onTapSubmit` → `runGuardedSubmit` → `submitEnrollment` 调用链，`npm test` 可复跑。

## 没有开发者工具时的替代验证

本仓库自带本地渲染链路，不依赖开发者工具也能产出真实截图：

```
npm install
npm run check:all
```

结果落在 `docs/checks/`，截图落在 `docs/screens/`。渲染消费的是同一份 `.wxml` / `.wxss` 与同一份页面逻辑，详见 `docs/screens/INDEX.md`。
