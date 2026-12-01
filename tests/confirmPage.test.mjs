import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { mountPage, settle, waitFor } from '../tools/miniprogram-shim.mjs';

const CONFIRM = join(process.cwd(), 'pages', 'academy', 'enroll', 'confirm', 'confirm.ts');

async function openConfirm(query) {
  const mounted = await mountPage(CONFIRM);
  mounted.page.onLoad(query);
  await settle();
  return mounted;
}

test('权益课展示权益提示，免费课不展示', async () => {
  const ent = await openConfirm({ courseId: 'crs-2f7a41', viewer: 'member' });
  assert.equal(ent.page.data.feeMode, 'entitlement');
  assert.equal(ent.page.data.showEntitlementTip, true);
  assert.equal(ent.page.data.entitlementTip, '本次报名将使用 1 门会籍权益，剩余 5 门');

  const free = await openConfirm({ courseId: 'crs-8c13d9', viewer: 'member' });
  assert.equal(free.page.data.feeMode, 'free');
  assert.equal(free.page.data.showEntitlementTip, false);
  assert.equal(free.page.data.entitlementTip, null);
});

test('会员与非会员的报名人展示规则', async () => {
  const member = await openConfirm({ courseId: 'crs-2f7a41', viewer: 'member' });
  assert.equal(member.page.data.registrantText, '林知远 · 衡石科技');
  const guest = await openConfirm({ courseId: 'crs-8c13d9', viewer: 'visitor' });
  assert.equal(guest.page.data.registrantText, '手机号尾号 6937');
});

test('免费取消小时数与审核提示都来自接口字段', async () => {
  const ent = await openConfirm({ courseId: 'crs-2f7a41', viewer: 'member' });
  assert.equal(ent.page.data.cancelPolicyText, '开课前 24 小时前可免费取消');
  assert.equal(ent.page.data.reviewTip, '提交后需运营审核');
  const free = await openConfirm({ courseId: 'crs-8c13d9', viewer: 'member' });
  assert.equal(free.page.data.cancelPolicyText, '开课前 48 小时前可免费取消');
  assert.equal(free.page.data.showReviewTip, false);
});

test('未勾选须知时按钮 disabled，勾选后可点', async () => {
  const { page } = await openConfirm({ courseId: 'crs-2f7a41', viewer: 'member' });
  assert.equal(page.data.termsAccepted, false);
  assert.equal(page.data.submitDisabled, true);
  page.onToggleTerms();
  assert.equal(page.data.termsAccepted, true);
  assert.equal(page.data.submitDisabled, false);
  page.onToggleTerms();
  assert.equal(page.data.submitDisabled, true);
});

test('未勾选时点击提交不会发起请求，只提示先同意须知', async () => {
  const { page, toasts, navigations } = await openConfirm({ courseId: 'crs-2f7a41', viewer: 'member' });
  page.onTapSubmit();
  await settle(4);
  assert.equal(page.enrollClient.callCount(), 0);
  assert.equal(navigations.length, 0);
  assert.deepEqual(toasts, ['请先阅读并同意《学员须知》']);
});

test('幂等键在 onLoad 生成一次，重复提交沿用同一个值', async () => {
  const { page } = await openConfirm({ courseId: 'crs-2f7a41', viewer: 'member' });
  const firstKey = page.idempotencyKey;
  assert.match(firstKey, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  page.onToggleTerms();
  page.onTapSubmit();
  await waitFor(() => page.guard.submitted, { label: '首次提交完成' });
  assert.equal(page.idempotencyKey, firstKey);
});

test('提交成功后跳转结果页并带上状态参数', async () => {
  const { page, navigations } = await openConfirm({ courseId: 'crs-2f7a41', viewer: 'member' });
  page.onToggleTerms();
  page.onTapSubmit();
  await waitFor(() => navigations.length === 1, { label: '跳转结果页' });
  assert.equal(navigations[0], '/pages/academy/enroll/result/result?state=registered&signup=ok&pos=');
  await waitFor(() => page.data.submitButtonText === '已提交', { label: '按钮回到已提交' });
  assert.equal(page.data.submitDisabled, true);
});

test('请求在途时按钮进入 loading 且不可点', async () => {
  const { page } = await openConfirm({ courseId: 'crs-2f7a41', viewer: 'member' });
  page.onToggleTerms();
  const pending = page.submit();
  // runGuardedSubmit 在调用 sender 前已把 submitting 置为 true，同步刷新后按钮即为 loading。
  assert.equal(page.guard.submitting, true);
  assert.equal(page.data.submitLoading, true);
  assert.equal(page.data.submitDisabled, true);
  assert.equal(page.data.submitButtonText, '提交中');
  await pending;
  assert.equal(page.data.submitLoading, false);
});

test('弹层默认关闭，打开后可关闭', async () => {
  const { page } = await openConfirm({ courseId: 'crs-2f7a41', viewer: 'member' });
  assert.equal(page.data.termsVisible, false);
  page.onOpenTerms();
  assert.equal(page.data.termsVisible, true);
  page.onCloseTerms();
  assert.equal(page.data.termsVisible, false);
});
