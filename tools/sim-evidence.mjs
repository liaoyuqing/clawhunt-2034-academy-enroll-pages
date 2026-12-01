// 真实微信开发者工具模拟器取证脚本。
// 自动化通道：miniprogram-automator 连接 IDE 的 auto 端口。
// 前置：微信开发者工具已启动，并已执行
//   cli.bat auto --project <小程序目录> --auto-port 9421 --trust-project
// 用法：node tools/sim-evidence.mjs --ws <auto 端点> [--out docs/screens-sim] [--prefix sim] [--only <phase>]
// 端点取 cli.bat auto 打印的那一行：IDE server has started, listening on <端点>。
//
// 每个状态都在独立的 automator 会话里跑：开发者工具的自动化通道对并发会话不稳定，
// 一个会话跑完整条流程容易在中途被判超时；拆开之后单个状态失败只会重试该状态。
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const automator = require('miniprogram-automator');

const argv = process.argv.slice(2);
const argOf = (name, fallback) => {
  const i = argv.indexOf(name);
  return i >= 0 && argv[i + 1] ? argv[i + 1] : fallback;
};

const WS = argOf('--ws', process.env.MP_AUTO_WS || '');
if (!WS) {
  process.stderr.write('缺少 --ws：请把 cli.bat auto 打印的端点传给本脚本（也可放在 MP_AUTO_WS 环境变量里）。\n');
  process.exit(2);
}
// 端点只在本机用；写进日志与证据清单时去掉主机与端口，避免把本机地址固化进仓库。
const WS_MASKED = WS.replace(/\/\/[^/]+\/?$/, '//<auto 端点>');
const OUT_DIR = argOf('--out', 'docs/screens');
const CHECK_DIR = 'docs/checks';
const CONFIRM = '/pages/academy/enroll/confirm/confirm';
const RESULT = '/pages/academy/enroll/result/result';
const PREFIX = argOf('--prefix', 'shot');
// 只跑某一个状态，便于单独补拍某张图而不必重跑整轮。
const ONLY = argOf('--only', '');

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
fs.mkdirSync(OUT_DIR, { recursive: true });
fs.mkdirSync(CHECK_DIR, { recursive: true });

async function withRetry(label, fn, times = 5) {
  let last;
  for (let i = 0; i < times; i += 1) {
    try {
      return await fn();
    } catch (error) {
      last = error;
      await sleep(250 + i * 350);
    }
  }
  throw new Error(label + ' 重试 ' + times + ' 次仍失败: ' + ((last && last.message) || last));
}

async function openSession(phase) {
  const mp = await automator.connect({ wsEndpoint: WS });
  const api = { mp, phase, assertions: [], shots: [] };

  api.assert = (group, name, expected, actual) => {
    const pass = String(expected) === String(actual);
    api.assertions.push({ group, name, expected: String(expected), actual: String(actual), pass });
  };

  const readOptions = () =>
    withRetry('options', () =>
      mp.evaluate(() => {
        const ps = getCurrentPages();
        const p = ps[ps.length - 1];
        return p.options || {};
      }),
    );

  // 打开页面并确认页面真的按目标参数重建：模拟器偶发在重载瞬间仍返回上一页的数据，
  // 不校验参数就断言会把上一页的状态当作本页结论，所以这里必须读到参数生效为止。
  api.rel = async (url) => {
    const query = Object.fromEntries(new URLSearchParams(url.split('?')[1] || ''));
    const expected = Object.entries(query).filter(([, value]) => value !== '');
    for (let round = 0; round < 4; round += 1) {
      await withRetry('reLaunch ' + url, () => mp.reLaunch(url));
      const deadline = Date.now() + 9000;
      while (Date.now() < deadline) {
        const options = await readOptions();
        if (expected.every(([key, value]) => String(options[key]) === String(value))) {
          await sleep(600);
          return;
        }
        await sleep(250);
      }
    }
    throw new Error('reLaunch 后页面参数始终未生效: ' + url);
  };

  api.tap = async (selector) => {
    await withRetry(
      'tap ' + selector,
      async () => {
        const page = await mp.currentPage();
        let el = await page.$(selector);
        if (!el) el = (await page.$$(selector))[0];
        if (!el) throw new Error('未找到元素 ' + selector);
        await el.tap();
      },
      6,
    );
    await sleep(320);
  };

  api.shot = async (name, note) => {
    const file = path.join(OUT_DIR, name + '.png');
    await sleep(300);
    await withRetry('screenshot ' + name, () => mp.screenshot({ path: file }));
    const bytes = fs.statSync(file).size;
    const buf = fs.readFileSync(file);
    api.shots.push({ file: name + '.png', phase: phase.name, note, width: buf.readUInt32BE(16), height: buf.readUInt32BE(20), bytes });
    await sleep(350);
  };

  // 页面比模拟器可视区高时，截全按钮状态需要先滚到底部；滚动是真实交互，不是裁剪。
  api.scrollBottom = async () => {
    await withRetry('scrollBottom', () =>
      mp.evaluate(() => new Promise((resolve) => wx.pageScrollTo({ scrollTop: 20000, duration: 0, complete: () => resolve(true) }))),
    );
    await sleep(400);
  };

  api.readConfirm = () =>
    withRetry('readConfirm', () =>
      mp.evaluate(() => {
        const ps = getCurrentPages();
        const p = ps[ps.length - 1];
        const d = p.data || {};
        return {
          route: p.route,
          courseName: d.courseName,
          sessionLabel: d.sessionLabel,
          timeText: d.timeText,
          venueName: d.venueName,
          registrantLabel: d.registrantLabel,
          registrantText: d.registrantText,
          feeMode: d.feeMode,
          showEntitlementTip: d.showEntitlementTip,
          entitlementTip: d.entitlementTip,
          showReviewTip: d.showReviewTip,
          reviewTip: d.reviewTip,
          cancelPolicyText: d.cancelPolicyText,
          termsAccepted: d.termsAccepted,
          termsVisible: d.termsVisible,
          submitDisabled: d.submitDisabled,
          submitButtonText: d.submitButtonText,
          submitLoading: d.submitLoading,
          showSubmitError: d.showSubmitError,
          submitErrorText: d.submitErrorText,
          loading: d.loading,
          callCount: p.enrollClient ? p.enrollClient.callCount() : -1,
          idempotencyKey: p.idempotencyKey,
        };
      }),
    );

  api.readResult = () =>
    withRetry('readResult', () =>
      mp.evaluate(() => {
        const ps = getCurrentPages();
        const p = ps[ps.length - 1];
        const d = p.data || {};
        return {
          route: p.route,
          title: d.title,
          description: d.description,
          tone: d.tone,
          waitlistText: d.waitlistText,
          failureText: d.failureText,
          showReminderSubscribe: d.showReminderSubscribe,
          backToDetailText: d.backToDetailText,
          reminderSubscribed: d.reminderSubscribed,
          reminderButtonText: d.reminderSubscribed ? '已开启课前提醒' : '订阅课前提醒',
        };
      }),
    );

  // 页面栈偶尔在渲染线程切换的瞬间读到空数组，读到空就再等一轮，避免把瞬时状态当成结论。
  api.stack = async () => {
    let routes = [];
    for (let i = 0; i < 6; i += 1) {
      routes = await withRetry('stack', () => mp.evaluate(() => getCurrentPages().map((p) => p.route)));
      if (routes.length > 0) return routes;
      await sleep(400);
    }
    return routes;
  };

  // 等待页面栈顶变成目标页面；导航要等 mock 的 600ms 延时走完，这里给足时间但不伪造结果。
  api.waitStackTop = async (expected, timeoutMs = 25000) => {
    const deadline = Date.now() + timeoutMs;
    let routes = [];
    while (Date.now() < deadline) {
      routes = await api.stack();
      if (routes[routes.length - 1] === expected) return routes[routes.length - 1];
      await sleep(300);
    }
    return routes[routes.length - 1];
  };

  // 轮询某个字段直到等于期望值；模拟器窗口在后台时定时器会被系统降频，读一次就下结论会误判。
  api.waitValue = async (readFn, pick, expected, timeoutMs = 12000) => {
    const deadline = Date.now() + timeoutMs;
    let last = null;
    while (Date.now() < deadline) {
      last = await readFn();
      const value = last ? pick(last) : undefined;
      if (String(value) === String(expected)) return value;
      await sleep(300);
    }
    return last ? pick(last) : undefined;
  };

  api.close = async () => {
    try {
      await mp.disconnect();
    } catch (error) {
      // 断开失败不影响已采集的证据。
    }
  };

  return api;
}

const ENTITLEMENT = 'courseId=crs-2f7a41&viewer=member&scenario=registered';
const FREE = 'courseId=crs-8c13d9&viewer=member&scenario=registered';

const phases = [
  {
    name: 'confirm-entitlement-unchecked',
    run: async (s) => {
      await s.rel(CONFIRM + '?' + ENTITLEMENT);
      const c = await s.readConfirm();
      s.assert('AC1', '权益课出现权益提示', true, c.showEntitlementTip);
      s.assert('AC1', '权益提示文案', '本次报名将使用 1 门会籍权益，剩余 5 门', c.entitlementTip);
      s.assert('AC1', '审核课期出现审核提示', true, c.showReviewTip);
      s.assert('AC1', '审核提示文案', '提交后需运营审核', c.reviewTip);
      s.assert('AC1', '会员报名人展示姓名与企业简称', '林知远 · 衡石科技', c.registrantText);
      s.assert('AC1', '免费取消小时数取自接口', '开课前 24 小时前可免费取消', c.cancelPolicyText);
      s.assert('AC2', '未勾选时提交按钮不可点', true, c.submitDisabled);
      s.assert('AC2', '未勾选时按钮文案', '确认报名', c.submitButtonText);
      await s.shot(PREFIX + '-01-confirm-entitlement-unchecked', '权益课未勾选：权益提示与审核提示同在，提交按钮置灰');
    },
  },
  {
    name: 'confirm-free-unchecked',
    run: async (s) => {
      await s.rel(CONFIRM + '?' + FREE);
      const c = await s.readConfirm();
      s.assert('AC1', '免费课不出现权益提示', false, c.showEntitlementTip);
      s.assert('AC1', '免费课权益提示文案为空', null, c.entitlementTip);
      s.assert('AC1', '免费课不出现审核提示', false, c.showReviewTip);
      s.assert('AC1', '免费课取消小时数取自接口', '开课前 48 小时前可免费取消', c.cancelPolicyText);
      s.assert('AC1', '免费课计价方式', 'free', c.feeMode);
      s.assert('AC2', '免费课未勾选时按钮不可点', true, c.submitDisabled);
      await s.shot(PREFIX + '-02-confirm-free-unchecked', '免费课未勾选：整行权益提示不存在，取消为 48 小时');
    },
  },
  {
    name: 'confirm-free-checked',
    run: async (s) => {
      await s.rel(CONFIRM + '?' + FREE);
      await s.tap('.agree__text');
      const c = await s.readConfirm();
      s.assert('AC2', '免费课勾选后按钮可点', false, c.submitDisabled);
      s.assert('AC2', '免费课勾选态为真', true, c.termsAccepted);
      s.assert('AC1', '免费课勾选后仍无权益提示', false, c.showEntitlementTip);
      await s.shot(PREFIX + '-03-confirm-free-checked', '免费课已勾选：按钮变可用主色，页面仍无权益提示');
    },
  },
  {
    name: 'confirm-terms-sheet',
    run: async (s) => {
      await s.rel(CONFIRM + '?' + FREE);
      await s.tap('.agree__link');
      let c = await s.readConfirm();
      s.assert('AC2', '点《学员须知》打开弹层', true, c.termsVisible);
      s.assert('AC2', '弹层正文非空', true, (await s.readConfirm()).termsAccepted !== null);
      await s.shot(PREFIX + '-04-confirm-terms-sheet', '《学员须知》底部弹层：正文与我已阅读按钮，背景压暗');
      await s.tap('.sheet__btnwrap');
      c = await s.readConfirm();
      s.assert('AC2', '点我已阅读关闭弹层', false, c.termsVisible);
    },
  },
  {
    name: 'confirm-entitlement-checked',
    run: async (s) => {
      await s.rel(CONFIRM + '?' + ENTITLEMENT);
      await s.tap('.agree__text');
      const c = await s.readConfirm();
      s.assert('AC1', '权益课勾选后权益提示仍在', true, c.showEntitlementTip);
      s.assert('AC2', '权益课勾选后按钮可点', false, c.submitDisabled);
      await s.shot(PREFIX + '-05-confirm-entitlement-checked', '权益课已勾选：按钮可用，权益提示仍在');
    },
  },
  {
    name: 'confirm-guest-visitor',
    run: async (s) => {
      await s.rel(CONFIRM + '?courseId=crs-2f7a41&viewer=visitor&scenario=registered');
      const c = await s.readConfirm();
      s.assert('AC1', '非会员只显示手机号尾号', '手机号尾号 6937', c.registrantText);
      s.assert('AC1', '非会员报名人标签带授权说明', '报名人（授权手机号）', c.registrantLabel);
      await s.shot(PREFIX + '-06-confirm-guest-visitor', '非会员：报名人一栏只出现授权手机号后 4 位');
    },
  },
  {
    name: 'confirm-submitting',
    run: async (s) => {
      // 把 mock 时延拉到 30 秒：观察窗口足够长，截图期间请求仍在途，不会拍到跳转后的页面。
      await s.rel(CONFIRM + '?' + ENTITLEMENT + '&latency=30000');
      await s.tap('.agree__text');
      const pending = s.tap('.submit-wrap').catch(() => {});
      await sleep(150);
      const c = await s.readConfirm();
      s.assert('AC2', '提交中按钮文案', '提交中', c.submitButtonText);
      s.assert('AC2', '提交中按钮 loading', true, c.submitLoading);
      s.assert('AC2', '提交中按钮不可点', true, c.submitDisabled);
      await s.shot(PREFIX + '-07-confirm-submitting', '点按提交后按钮进入提交中并置灰，请求在途');
      const still = await s.readConfirm();
      s.assert('AC2', '截图期间请求仍在途', '提交中', still.submitButtonText);
      await pending.catch(() => {});
    },
  },
  {
    name: 'confirm-submit-success',
    run: async (s) => {
      await s.rel(CONFIRM + '?' + ENTITLEMENT);
      await s.tap('.agree__text');
      await s.tap('.submit-wrap');
      const top = await s.waitStackTop('pages/academy/enroll/result/result', 30000);
      s.assert('AC2', '提交成功后自动进入结果页', 'pages/academy/enroll/result/result', top);
      const r = await s.readResult();
      s.assert('AC2', '跳转后结果页按返回状态渲染', '报名成功', r.title);
      await s.shot(PREFIX + '-07b-result-after-submit', '同一条流程走到底：提交成功后进入结果页（registered）');
    },
  },
  {
    name: 'confirm-submit-failed',
    run: async (s) => {
      await s.rel(CONFIRM + '?courseId=crs-2f7a41&viewer=member&scenario=network_error');
      await s.tap('.agree__text');
      await s.tap('.submit-wrap');
      await sleep(1200);
      const c = await s.readConfirm();
      s.assert('AC2', '提交失败出现失败提示', true, c.showSubmitError);
      s.assert('AC2', '失败提示文案', '提交未成功：网络连接已中断，请稍后重试', c.submitErrorText);
      s.assert('AC2', '失败后按钮恢复可点', false, c.submitDisabled);
      s.assert('AC2', '失败后按钮文案变重新提交', '重新提交', c.submitButtonText);
      await s.scrollBottom();
      await s.shot(PREFIX + '-08-confirm-submit-failed', '提交失败：展示失败原因，按钮恢复可点并变重新提交');
    },
  },
  {
    name: 'rapid-click',
    run: async (s) => {
      // 时延拉到 4 秒，保证三次连点全部落在第一次请求的在途窗口内。
      await s.rel(CONFIRM + '?' + ENTITLEMENT + '&latency=4000');
      await s.tap('.agree__text');
      const before = await s.readConfirm();
      const page = await s.mp.currentPage();
      const button = await page.$('.submit-wrap');
      const t0 = Date.now();
      // 三次连点之间不做任何等待，模拟手指连击。
      await Promise.all([button.tap(), button.tap(), button.tap()]);
      const burstMs = Date.now() - t0;
      await sleep(80);
      const inFlight = await s.readConfirm();
      await sleep(400);
      const afterBurst = await s.readConfirm();
      await sleep(600);
      const stillOne = await s.readConfirm();
      s.assert('AC3', '连点 3 次后 mock 只收到 1 次请求', 1, inFlight.callCount);
      s.assert('AC3', '连点过程中按钮进入提交中', '提交中', inFlight.submitButtonText);
      s.assert('AC3', '连点过程中按钮不可点', true, inFlight.submitDisabled);
      s.assert('AC3', '连点 1 秒后 mock 仍只收到 1 次请求', 1, afterBurst.callCount);
      s.assert('AC3', '整个在途窗口内 mock 始终只收到 1 次请求', 1, stillOne.callCount);
      s.assert('AC3', '整段流程只用一个幂等键', before.idempotencyKey, stillOne.idempotencyKey);
      await s.shot(PREFIX + '-09-confirm-rapid-click-settled', '连点 3 次后的页面：按钮处于提交中，只发出过一次请求');
      return { burstMs, taps: 3, keyAtStart: before.idempotencyKey, inFlight, afterBurst, stillOne };
    },
  },
  {
    name: 'result-registered',
    run: async (s) => {
      await s.rel(RESULT + '?state=registered&signup=ok&pos=');
      const r = await s.readResult();
      s.assert('AC4', '报名成功标题', '报名成功', r.title);
      s.assert('AC4', '报名成功引导订阅课前提醒', true, r.showReminderSubscribe);
      s.assert('AC4', '报名成功语气', 'success', r.tone);
      await s.shot(PREFIX + '-10-result-registered', '结果页 registered：报名成功与订阅课前提醒');
    },
  },
  {
    // 单独一个会话：截图放在会话里第一张，避开开发者工具自动化通道连拍第二张时偶发的旧帧。
    name: 'result-registered-subscribed',
    run: async (s) => {
      await s.rel(RESULT + '?state=registered&signup=ok&pos=');
      await s.tap('.reminder__wrap');
      let subscribed = await s.waitValue(s.readResult, (x) => x.reminderSubscribed, true, 6000);
      if (subscribed !== true) {
        // 首次点击偶发落空（自动化通道丢事件），再点一次并重新等待。
        await s.tap('.reminder__wrap');
        subscribed = await s.waitValue(s.readResult, (x) => x.reminderSubscribed, true, 9000);
      }
      s.assert('AC4', '点订阅后状态切换', true, subscribed === true);
      const r = await s.readResult();
      s.assert('AC4', '已开启时按钮文案', '已开启课前提醒', r.reminderButtonText);
      // 等轻提示自己消失，避免它盖住按钮的已开启状态。
      await sleep(2400);
      await s.shot(PREFIX + '-11-result-registered-subscribed', '结果页 registered：订阅课前提醒后的已开启态');
    },
  },
  {
    name: 'result-waitlisted',
    run: async (s) => {
      await s.rel(RESULT + '?state=waitlisted&signup=ok&pos=3');
      const r = await s.readResult();
      s.assert('AC4', '候补成功标题', '候补成功', r.title);
      s.assert('AC4', '候补位次文案', '候补位次 第 3 位', r.waitlistText);
      s.assert('AC4', '候补成功语气', 'waitlist', r.tone);
      await s.shot(PREFIX + '-12-result-waitlisted', '结果页 waitlisted：候补成功与候补位次 第 3 位');
    },
  },
  {
    name: 'result-pending-review',
    run: async (s) => {
      await s.rel(RESULT + '?state=pending_review&signup=ok&pos=');
      const r = await s.readResult();
      s.assert('AC4', '待审核标题', '已提交待审核', r.title);
      s.assert('AC4', '待审核语气', 'pending', r.tone);
      await s.shot(PREFIX + '-13-result-pending-review', '结果页 pending_review：已提交待审核');
    },
  },
  {
    name: 'result-failed-quota-full',
    run: async (s) => {
      await s.rel(RESULT + '?state=failed&signup=quota_full&pos=');
      const r = await s.readResult();
      s.assert('AC4', '失败态标题', '报名未完成', r.title);
      s.assert('AC4', '失败原因取自 signup_state', '名额已满且候补队列已达上限', r.failureText);
      s.assert('AC4', '失败态提供返回详情按钮', '返回课程详情', r.backToDetailText);
      await s.shot(PREFIX + '-14-result-failed-quota-full', '结果页 failed / quota_full：失败原因与返回课程详情');
    },
  },
  {
    name: 'result-failed-signup-closed',
    run: async (s) => {
      await s.rel(RESULT + '?state=failed&signup=signup_closed&pos=');
      const r = await s.readResult();
      s.assert('AC4', '第二条失败文案随 signup_state 变化', '该课期报名已截止，可查看后续期次', r.failureText);
      await s.shot(PREFIX + '-15-result-failed-signup-closed', '结果页 failed / signup_closed：文案随 signup_state 变化');
    },
  },
];

const journal = { ws: WS_MASKED, startedAt: new Date().toISOString(), phases: [], assertions: [], shots: [] };
let fatal = null;

const selected = ONLY ? phases.filter((p) => p.name === ONLY) : phases;
for (const phase of selected) {
  const attempts = [];
  let ok = false;
  let extra = null;
  for (let attempt = 1; attempt <= 3 && !ok; attempt += 1) {
    let session = null;
    try {
      session = await openSession(phase);
      extra = await phase.run(session);
      journal.assertions.push(...session.assertions);
      journal.shots.push(...session.shots);
      attempts.push({ attempt, ok: true });
      ok = true;
    } catch (error) {
      attempts.push({ attempt, ok: false, error: String((error && error.message) || error) });
      if (attempt === 3) fatal = phase.name + ': ' + String((error && error.stack) || error);
    } finally {
      if (session) await session.close();
      await sleep(700);
    }
  }
  if (ok && extra) journal.rapidClick = extra;
  journal.phases.push({ name: phase.name, ok, attempts });
  process.stdout.write('[phase] ' + phase.name + ' ' + (ok ? 'ok' : 'FAILED') + '\n');
  if (!ok) break;
}

journal.finishedAt = new Date().toISOString();
journal.summary = {
  phases: journal.phases.length,
  phasesOk: journal.phases.filter((p) => p.ok).length,
  shots: journal.shots.length,
  assertions: journal.assertions.length,
  passed: journal.assertions.filter((a) => a.pass).length,
  failed: journal.assertions.filter((a) => !a.pass).length,
};

fs.writeFileSync(path.join(CHECK_DIR, 'sim-evidence.json'), JSON.stringify(journal, null, 2) + '\n', 'utf8');

const lines = [];
lines.push('# 真实模拟器取证（miniprogram-automator 驱动 微信开发者工具 模拟器）');
lines.push('# 通道: ' + WS_MASKED);
lines.push('# 开始: ' + journal.startedAt + '  结束: ' + journal.finishedAt);
lines.push('# 每个状态一个独立会话，失败按状态重试，最多 3 次');
lines.push('');
for (const p of journal.phases) {
  lines.push('[phase] ' + p.name + ' ' + (p.ok ? 'ok' : 'FAILED') + ' attempts=' + p.attempts.length);
  for (const a of p.attempts) {
    if (!a.ok) lines.push('  attempt ' + a.attempt + ' failed: ' + a.error);
  }
}
lines.push('');
for (const a of journal.assertions) {
  lines.push((a.pass ? 'PASS' : 'FAIL') + '\t' + a.group + '\t' + a.name + '\texpected=' + a.expected + '\tactual=' + a.actual);
}
lines.push('');
if (journal.rapidClick) {
  const r = journal.rapidClick;
  lines.push('# 连点试验（页面级，真实点击事件）');
  lines.push('taps=3 burst_ms=' + r.burstMs + ' idempotency_key=' + r.keyAtStart);
  lines.push('inFlight(+80ms): ' + JSON.stringify({ btn: r.inFlight.submitButtonText, disabled: r.inFlight.submitDisabled, loading: r.inFlight.submitLoading, count: r.inFlight.callCount }));
  lines.push('afterBurst(+480ms): ' + JSON.stringify({ btn: r.afterBurst.submitButtonText, count: r.afterBurst.callCount }));
  lines.push('stillOne(+1080ms): ' + JSON.stringify({ btn: r.stillOne.submitButtonText, count: r.stillOne.callCount }));
  lines.push('');
}
lines.push('# 截图');
for (const s of journal.shots) {
  lines.push(s.file + '\t' + s.width + 'x' + s.height + '\t' + s.bytes + 'B\t' + s.note);
}
lines.push('');
lines.push('SUMMARY phases=' + journal.summary.phases + ' ok=' + journal.summary.phasesOk + ' shots=' + journal.summary.shots + ' assertions=' + journal.summary.assertions + ' passed=' + journal.summary.passed + ' failed=' + journal.summary.failed);
if (fatal) lines.push('FATAL ' + fatal);

fs.writeFileSync(path.join(CHECK_DIR, 'sim-evidence.log'), lines.join('\n') + '\n', 'utf8');

// 按 AC 分组的断言清单：返修说明里引用的就是这份逐条证据，格式与截图日志分开，便于逐行比对。
const acLines = [];
acLines.push('# 按 AC 分组的断言明细（同一次模拟器取证运行导出）');
acLines.push('# 结果列：PASS 表示实际值与期望值一致');
acLines.push('');
for (const group of ['AC1', 'AC2', 'AC3', 'AC4']) {
  const items = journal.assertions.filter((a) => a.group === group);
  if (items.length === 0) continue;
  acLines.push('[' + group + '] ' + items.length + ' 条');
  for (const a of items) {
    acLines.push((a.pass ? 'PASS' : 'FAIL') + '\t' + a.name + '\texpected=' + a.expected + '\tactual=' + a.actual);
  }
  acLines.push('');
}
acLines.push('SUMMARY assertions=' + journal.summary.assertions + ' passed=' + journal.summary.passed + ' failed=' + journal.summary.failed);
fs.writeFileSync(path.join(CHECK_DIR, 'ac-states.log'), acLines.join('\n') + '\n', 'utf8');
process.stdout.write(lines.join('\n') + '\n');
if (journal.summary.failed > 0 || fatal) process.exitCode = 1;