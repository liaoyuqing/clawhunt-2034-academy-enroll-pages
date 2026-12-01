# 在微信开发者工具里运行

## 导入

1. 打开微信开发者工具，选「导入项目」。
2. 目录选本仓库根目录（含 `app.json` 的那一层）。
3. AppID 填客户自有小程序的 AppID。仓库里 `project.config.json` 的 `appid` 是交付验证用的团队接口测试号，替换成客户自己的即可，代码与配置不需要改。
4. 基础库选 3.5.5 或以上（本次截图在 3.18.2 上跑通），编译模式选「普通编译」。
5. `project.config.json` 的 `setting.useCompilerPlugins` 已声明 `typescript`，页面是 `.ts`，不要取消这个插件，否则会报找不到 `confirm.js`。
6. 菜单「工具 → 构建 npm」一次，生成 `miniprogram_npm/tdesign-miniprogram` 后组件才能被解析；这一步产物按机器生成、不入库，克隆或换版本后都要重做。

## 逐个状态复现

在开发者工具的「编译模式」里新增自定义编译条件，页面路径与参数如下（参数只决定演示数据，不绕过任何判定）：

| 要看的画面 | 页面路径 | 参数 |
| --- | --- | --- |
| 权益课确认页 | `pages/academy/enroll/confirm/confirm` | `courseId=crs-2f7a41&viewer=member` |
| 免费课确认页 | `pages/academy/enroll/confirm/confirm` | `courseId=crs-8c13d9&viewer=member` |
| 非会员确认页 | `pages/academy/enroll/confirm/confirm` | `courseId=crs-8c13d9&viewer=visitor` |
| 提交失败 | `pages/academy/enroll/confirm/confirm` | `courseId=crs-2f7a41&viewer=member&scenario=network_error` |
| 报名成功 | `pages/academy/enroll/result/result` | `state=registered&signup=ok` |
| 候补成功 | `pages/academy/enroll/result/result` | `state=waitlisted&signup=ok&pos=3` |
| 已提交待审核 | `pages/academy/enroll/result/result` | `state=pending_review&signup=ok` |
| 失败（名额已满） | `pages/academy/enroll/result/result` | `state=failed&signup=quota_full` |
| 失败（报名截止） | `pages/academy/enroll/result/result` | `state=failed&signup=signup_closed` |

确认页里勾选《学员须知》前后的按钮状态、弹层展开、提交时的 loading，直接在模拟器里点即可看到；提交完成后会自动跳到结果页。

## 在控制台验证「连点 3 次只发 1 次请求」

模拟器 Console 里执行下面三行，会打印 mock 收到的请求次数与幂等键：

```
const p = getCurrentPages().pop();
p.onTapSubmit(); p.onTapSubmit(); p.onTapSubmit();
setTimeout(() => console.log('calls', p.enrollClient.callCount(), 'key', p.idempotencyKey), 1500);
```

预期输出 `calls 1`。

同一件事已经在模拟器里用真实点击自动化跑过一遍：`tools/sim-evidence.mjs` 的 `rapid-click` 状态连点 3 次（三次 `tap` 共 2~12 ms），+80 ms / +480 ms / +1080 ms 三个时刻读到的请求数都是 1，读数与截图见 `docs/checks/sim-evidence.json` 与 `docs/screens/shot-09-confirm-rapid-click-settled.png`。单元测试层面的等价断言在 `tests/rapidClick.test.mjs`，走同一份 `onTapSubmit` → `runGuardedSubmit` → `submitEnrollment` 调用链。

## 用自动化通道重拍模拟器截图

```
# 仓库根目录下
npm install
cli.bat project-manager project_import --project <本仓库绝对路径>
cli.bat ide open_project_window --project <本仓库绝对路径>
cli.bat project-action build_npm --project <本仓库绝对路径>   # 换过 TDesign 版本才需要
cli.bat auto --project <本仓库绝对路径> --auto-port <端口> --trust-project   # 打印可连接的端点
node tools/sim-evidence.mjs --ws <上一步打印的端点>
```

脚本会重写 `docs/screens/shot-*.png` 与 `docs/checks/sim-evidence.*`、`docs/checks/ac-states.log`：16 个状态、16 张截图、54 条断言。只补拍某一张用 `--only <状态名>`，状态名见 `docs/screens/INDEX.md`。注意自动化通道一次只服务一个会话：同时开着别的 automator 客户端时，新会话会超时。

## 不开开发者工具时能做什么

```
npm install
npm run check:all
```

这一步只跑类型检查与 45 条单元测试，结果落在 `docs/checks/typecheck.log` 与 `docs/checks/unit-tests.log`。截图与断言必须在开发者工具的模拟器里跑，仓库不提供其他渲染链路。
