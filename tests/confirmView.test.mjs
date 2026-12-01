import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildConfirmView } from '../logic/confirmView.ts';
import { createGuardState } from '../logic/submitGuard.ts';
import { ENTITLEMENT_SESSION, FREE_SESSION, GUEST_REGISTRANT, MEMBER_REGISTRANT } from '../mock/fixtures.ts';

test('权益课视图带权益提示与审核提示', () => {
  const view = buildConfirmView({
    session: ENTITLEMENT_SESSION,
    registrant: MEMBER_REGISTRANT,
    guard: createGuardState(false),
  });
  assert.equal(view.showEntitlementTip, true);
  assert.equal(view.entitlementTip, '本次报名将使用 1 门会籍权益，剩余 5 门');
  assert.equal(view.reviewTip, '提交后需运营审核');
  assert.equal(view.cancelPolicyText, '开课前 24 小时前可免费取消');
  assert.equal(view.submitDisabled, true);
});

test('免费课视图不带权益提示与审核提示', () => {
  const view = buildConfirmView({
    session: FREE_SESSION,
    registrant: MEMBER_REGISTRANT,
    guard: createGuardState(true),
  });
  assert.equal(view.showEntitlementTip, false);
  assert.equal(view.entitlementTip, null);
  assert.equal(view.showReviewTip, false);
  assert.equal(view.reviewTip, null);
  assert.equal(view.submitDisabled, false);
});

test('按钮文案随提交状态变化', () => {
  const idle = buildConfirmView({
    session: ENTITLEMENT_SESSION,
    registrant: MEMBER_REGISTRANT,
    guard: createGuardState(true),
  });
  assert.equal(idle.submitButtonText, '确认报名');
  assert.equal(idle.submitLoading, false);

  const submitting = buildConfirmView({
    session: ENTITLEMENT_SESSION,
    registrant: MEMBER_REGISTRANT,
    guard: { termsAccepted: true, submitting: true, submitted: false },
  });
  assert.equal(submitting.submitButtonText, '提交中');
  assert.equal(submitting.submitLoading, true);
  assert.equal(submitting.submitDisabled, true);

  const done = buildConfirmView({
    session: ENTITLEMENT_SESSION,
    registrant: MEMBER_REGISTRANT,
    guard: { termsAccepted: true, submitting: false, submitted: true },
  });
  assert.equal(done.submitButtonText, '已提交');
  assert.equal(done.submitDisabled, true);
});

test('非会员视图只呈现手机号后 4 位', () => {
  const view = buildConfirmView({
    session: FREE_SESSION,
    registrant: GUEST_REGISTRANT,
    guard: createGuardState(false),
  });
  assert.equal(view.registrantText, '手机号尾号 6937');
  assert.equal(view.registrantText.includes('衡石'), false);
});
