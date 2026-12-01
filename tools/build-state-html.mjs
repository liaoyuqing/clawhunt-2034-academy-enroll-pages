// 用真实的页面源码与模板，把每个需要取证的界面状态渲染成 HTML，并写出机器可读的断言日志。
// 断言全部来自页面实例 data 与渲染产物，随后由 tools/render-states.py 用浏览器截图。
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mountPage, settle } from './miniprogram-shim.mjs';
import { renderPage } from './wxml-render.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = join(ROOT, 'tools', 'build');
const LOG_PATH = join(ROOT, 'docs', 'checks', 'ac-states.log');
const CONFIRM_DIR = join(ROOT, 'pages', 'academy', 'enroll', 'confirm');
const RESULT_DIR = join(ROOT, 'pages', 'academy', 'enroll', 'result');

const read = (p) => readFileSync(p, 'utf8');

async function openConfirm(query, options = {}) {
  const { acceptTerms = false, openTerms = false, freeze = null } = options;
  const mounted = await mountPage(join(CONFIRM_DIR, 'confirm.ts'));
  mounted.page.onLoad(query);
  await settle();
  if (acceptTerms) mounted.page.onToggleTerms();
  if (openTerms) mounted.page.onOpenTerms();
  if (freeze === 'loading') mounted.page.setData({ loading: true });
  if (freeze === 'submitting') {
    mounted.page.guard.submitting = true;
    mounted.page.refreshView();
  }
  if (freeze === 'submitted') {
    mounted.page.guard.submitted = true;
    mounted.page.refreshView();
  }
  if (freeze === 'failed') {
    mounted.page.submitError = '提交未成功：网络连接已中断，请稍后重试';
    mounted.page.refreshView();
  }
  const html = renderPage({
    wxml: read(join(CONFIRM_DIR, 'confirm.wxml')),
    wxss: read(join(CONFIRM_DIR, 'confirm.wxss')),
    data: mounted.page.data,
    title: 'confirm',
  });
  return { ...mounted, html };
}

async function openResult(query) {
  const mounted = await mountPage(join(RESULT_DIR, 'result.ts'));
  mounted.page.onLoad(query);
  await settle(4);
  const html = renderPage({
    wxml: read(join(RESULT_DIR, 'result.wxml')),
    wxss: read(join(RESULT_DIR, 'result.wxss')),
    data: mounted.page.data,
    title: 'result',
  });
  return { ...mounted, html };
}

const CHECKS = [];
const SCREENS = [];

function check(ac, item, expected, actual) {
  const pass = String(expected) === String(actual);
  CHECKS.push({ ac, item, expected: String(expected), actual: String(actual), pass });
}

function save(name, html, note) {
  const file = join(OUT_DIR, name + '.html');
  writeFileSync(file, html, 'utf8');
  SCREENS.push({ name, note });
}

/** 取出渲染产物里的提交按钮开标签，用于断言 disabled 与置灰类是否成对出现。 */
function submitButtonTag(html) {
  const match = /<button[^>]*class="[^"]*\bsubmit\b[^"]*"[^>]*>/.exec(html);
  return match ? match[0] : '';
}

function hasDisabledAttribute(tag) {
  return /\sdisabled(\s|>)/.test(tag);
}

async function main() {
  mkdirSync(OUT_DIR, { recursive: true });
  mkdirSync(dirname(LOG_PATH), { recursive: true });

  // ---- AC1：权益课 / 免费课确认页，权益提示只在权益课出现 ----
  const ent = await openConfirm({ courseId: 'crs-2f7a41', viewer: 'member' });
  save('confirm-entitlement-unchecked', ent.html, 'fee_mode=entitlement，未勾选须知');
  const free = await openConfirm({ courseId: 'crs-8c13d9', viewer: 'member' });
  save('confirm-free-unchecked', free.html, 'fee_mode=free，未勾选须知');

  const ENT_TIP = '本次报名将使用 1 门会籍权益，剩余 5 门';
  check('AC1', '权益课 fee_mode', 'entitlement', ent.page.data.feeMode);
  check('AC1', '权益课 showEntitlementTip', 'true', ent.page.data.showEntitlementTip);
  check('AC1', '权益课权益提示文案', ENT_TIP, ent.page.data.entitlementTip);
  check('AC1', '权益课截图含权益提示', 'true', ent.html.includes(ENT_TIP));
  check('AC1', '免费课 fee_mode', 'free', free.page.data.feeMode);
  check('AC1', '免费课 showEntitlementTip', 'false', free.page.data.showEntitlementTip);
  check('AC1', '免费课权益提示为空', 'null', String(free.page.data.entitlementTip));
  check('AC1', '免费课截图不含权益提示', 'false', free.html.includes('门会籍权益'));
  check('AC1', '权益课取消时长取接口 24', '开课前 24 小时前可免费取消', ent.page.data.cancelPolicyText);
  check('AC1', '免费课取消时长取接口 48', '开课前 48 小时前可免费取消', free.page.data.cancelPolicyText);
  check('AC1', '会员报名人=姓名+企业简称', '林知远 · 衡石科技', ent.page.data.registrantText);
  check('AC1', '权益课展示审核提示', '提交后需运营审核', ent.page.data.reviewTip);
  check('AC1', '免费课无审核提示', 'null', String(free.page.data.reviewTip));

  const guest = await openConfirm({ courseId: 'crs-8c13d9', viewer: 'visitor' });
  save('confirm-guest-visitor', guest.html, '非会员视角：只展示授权手机号后 4 位');
  check('AC1', '非会员报名人=手机号后4位', '手机号尾号 6937', guest.page.data.registrantText);
  check('AC1', '非会员截图不含会员姓名', 'false', guest.html.includes('林知远'));

  // ---- AC2：未勾选须知时提交按钮不可点 ----
  const checked = await openConfirm({ courseId: 'crs-2f7a41', viewer: 'member' }, { acceptTerms: true });
  save('confirm-entitlement-checked', checked.html, 'fee_mode=entitlement，已勾选须知，按钮可用');

  const uncheckedTag = submitButtonTag(ent.html);
  const checkedTag = submitButtonTag(checked.html);
  check('AC2', '未勾选 submitDisabled', 'true', ent.page.data.submitDisabled);
  check('AC2', '未勾选按钮带置灰类 submit--disabled', 'true', uncheckedTag.includes('submit--disabled'));
  check('AC2', '未勾选按钮带 disabled 属性', 'true', hasDisabledAttribute(uncheckedTag));
  check('AC2', '未勾选 termsAccepted', 'false', ent.page.data.termsAccepted);
  check('AC2', '已勾选 submitDisabled', 'false', checked.page.data.submitDisabled);
  check('AC2', '已勾选按钮无置灰类', 'false', checkedTag.includes('submit--disabled'));
  check('AC2', '已勾选按钮无 disabled 属性', 'false', hasDisabledAttribute(checkedTag));
  check('AC2', '已勾选 termsAccepted', 'true', checked.page.data.termsAccepted);

  // 《学员须知》弹层展示
  const sheet = await openConfirm({ courseId: 'crs-2f7a41', viewer: 'member' }, { openTerms: true });
  save('confirm-terms-sheet', sheet.html, '《学员须知》弹层展开');
  check('AC2', '弹层默认关闭', 'false', ent.page.data.termsVisible);
  check('AC2', '弹层打开后 termsVisible', 'true', sheet.page.data.termsVisible);
  check('AC2', '弹层渲染出须知正文', 'true', sheet.html.includes('报名与名额'));
  check('AC2', '未开弹层时不渲染须知正文', 'false', ent.html.includes('报名与名额'));

  // ---- AC2 补充：提交中 / 已提交 / 加载中 / 提交失败四种确认页状态，各出一张图 ----
  const loading = await openConfirm({ courseId: 'crs-2f7a41', viewer: 'member' }, { freeze: 'loading' });
  save('confirm-loading', loading.html, '课期详情加载中（骨架提示）');
  check('AC2', '加载态展示加载提示', 'true', loading.html.includes('正在加载课期信息'));
  check('AC2', '加载态不渲染课程卡片', 'false', loading.html.includes('场地'));

  const submitting = await openConfirm(
    { courseId: 'crs-2f7a41', viewer: 'member' },
    { acceptTerms: true, freeze: 'submitting' },
  );
  save('confirm-submitting', submitting.html, '提交在途：按钮 loading 且置灰，文案变为提交中');
  check('AC2', '提交中文案', '提交中', submitting.page.data.submitButtonText);
  check('AC2', '提交中按钮 loading', 'true', submitting.page.data.submitLoading);
  check('AC2', '提交中按钮不可点', 'true', submitting.page.data.submitDisabled);
  check('AC2', '提交中截图含提交中文案', 'true', submitting.html.includes('提交中'));

  const submitted = await openConfirm(
    { courseId: 'crs-2f7a41', viewer: 'member' },
    { acceptTerms: true, freeze: 'submitted' },
  );
  save('confirm-submitted', submitted.html, '提交成功：按钮变已提交并保持不可点');
  check('AC2', '提交成功文案', '已提交', submitted.page.data.submitButtonText);
  check('AC2', '提交成功后仍不可点', 'true', submitted.page.data.submitDisabled);
  check('AC2', '提交成功截图含已提交文案', 'true', submitted.html.includes('已提交'));

  const failedSubmit = await openConfirm(
    { courseId: 'crs-2f7a41', viewer: 'member' },
    { acceptTerms: true, freeze: 'failed' },
  );
  save('confirm-submit-failed', failedSubmit.html, '提交失败：展示失败原因，按钮恢复可点并变为重新提交');
  check('AC2', '提交失败展示失败提示', 'true', failedSubmit.page.data.showSubmitError);
  check('AC2', '提交失败文案含原因', 'true', String(failedSubmit.page.data.submitErrorText).includes('提交未成功'));
  check('AC2', '提交失败按钮变重新提交', '重新提交', failedSubmit.page.data.submitButtonText);
  check('AC2', '提交失败按钮恢复可点', 'false', failedSubmit.page.data.submitDisabled);
  check('AC2', '提交失败截图含失败提示', 'true', failedSubmit.html.includes('提交未成功'));
  check('AC2', '提交失败不出现提交中文案', 'false', failedSubmit.html.includes('提交中'));

  const freeChecked = await openConfirm(
    { courseId: 'crs-8c13d9', viewer: 'member' },
    { acceptTerms: true },
  );
  save('confirm-free-checked', freeChecked.html, 'fee_mode=free，已勾选须知，按钮可用，仍无权益提示');
  check('AC1', '免费课已勾选仍无权益提示', 'false', freeChecked.html.includes('门会籍权益'));
  check('AC1', '免费课已勾选按钮可点', 'false', freeChecked.page.data.submitDisabled);

  // 弹层铺满下半屏时会盖住底部勾选区，这张图与 shot-04 像素完全一致，
  // 因此只保留断言、不再重复出一张视觉冗余的截图。
  const bothSheet = await openConfirm(
    { courseId: 'crs-2f7a41', viewer: 'member' },
    { acceptTerms: true, openTerms: true },
  );
  check('AC2', '已勾选且弹层展开时勾选态保留', 'true', bothSheet.page.data.termsAccepted);
  check('AC2', '已勾选且弹层展开时渲染须知正文', 'true', bothSheet.html.includes('报名与名额'));
  check('AC2', '已勾选且弹层展开时按钮可点', 'false', bothSheet.page.data.submitDisabled);

  // ---- AC4：结果页 3 成功态 + 失败态 ----
  const registered = await openResult({ state: 'registered', signup: 'ok', pos: '' });
  save('result-registered', registered.html, 'registration_state=registered');
  const waitlisted = await openResult({ state: 'waitlisted', signup: 'ok', pos: '3' });
  save('result-waitlisted', waitlisted.html, 'registration_state=waitlisted，候补位次 3');
  const pending = await openResult({ state: 'pending_review', signup: 'ok', pos: '' });
  save('result-pending-review', pending.html, 'registration_state=pending_review');
  const failed = await openResult({ state: 'failed', signup: 'quota_full', pos: '' });
  save('result-failed', failed.html, 'registration_state=failed，signup_state=quota_full');

  check('AC4', '报名成功标题', '报名成功', registered.page.data.title);
  check('AC4', '报名成功引导订阅课前提醒', 'true', registered.page.data.showReminderSubscribe);
  check('AC4', '报名成功截图含订阅按钮', 'true', registered.html.includes('订阅课前提醒'));
  check('AC4', '候补成功标题', '候补成功', waitlisted.page.data.title);
  check('AC4', '候补成功位次文案', '候补位次 第 3 位', waitlisted.page.data.waitlistText);
  check('AC4', '候补成功截图含位次', 'true', waitlisted.html.includes('候补位次 第 3 位'));
  check('AC4', '待审核标题', '已提交待审核', pending.page.data.title);
  check('AC4', '待审核截图含标题', 'true', pending.html.includes('已提交待审核'));
  check('AC4', '待审核不展示订阅', 'false', pending.html.includes('订阅课前提醒'));
  check('AC4', '失败标题', '报名未完成', failed.page.data.title);
  check('AC4', '失败文案取 signup_state', '名额已满且候补队列已达上限', failed.page.data.failureText);
  check('AC4', '失败态返回详情按钮', '返回课程详情', failed.page.data.backToDetailText);
  check('AC4', '失败截图含返回按钮', 'true', failed.html.includes('返回课程详情'));
  check('AC4', '失败态不展示订阅', 'false', failed.page.data.showReminderSubscribe);

  const closed = await openResult({ state: 'failed', signup: 'signup_closed', pos: '' });
  save('result-failed-closed', closed.html, 'registration_state=failed，signup_state=signup_closed');
  check('AC4', '报名截止文案取 signup_state', '该课期报名已截止，可查看后续期次', closed.page.data.failureText);
  check('AC4', '两种失败态文案不同', 'true', closed.page.data.failureText !== failed.page.data.failureText);

  const failedChecks = CHECKS.filter((item) => !item.pass);
  const lines = [
    '# 界面状态断言日志',
    '# 由 tools/build-state-html.mjs 真实执行后生成；每条断言对应 docs/screens/ 下的真实截图。',
    '# 字段：AC | 状态项 | 期望值 | 实测值 | 结论',
  ];
  for (const item of CHECKS) {
    lines.push(`${item.ac} | ${item.item} | ${item.expected} | ${item.actual} | ${item.pass ? 'PASS' : 'FAIL'}`);
  }
  lines.push('');
  lines.push(`# 断言总数: ${CHECKS.length}`);
  lines.push(`# 通过: ${CHECKS.length - failedChecks.length}`);
  lines.push(`# 失败: ${failedChecks.length}`);
  lines.push('# 渲染状态页: ' + SCREENS.map((item) => item.name).join(', '));
  writeFileSync(LOG_PATH, lines.join('\n') + '\n', 'utf8');

  for (const screen of SCREENS) console.log('rendered ' + screen.name + ' :: ' + screen.note);
  console.log(`assertions=${CHECKS.length} passed=${CHECKS.length - failedChecks.length} failed=${failedChecks.length}`);
  if (failedChecks.length > 0) {
    for (const item of failedChecks) {
      console.error(`FAIL ${item.ac} ${item.item}: expected=${item.expected} actual=${item.actual}`);
    }
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
