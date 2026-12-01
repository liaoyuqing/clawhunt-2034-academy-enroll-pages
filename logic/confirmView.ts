// 确认页的状态归约：接口数据 + 勾选态 + 提交态 → 一份可直接渲染的视图模型。
// 之所以单独抽出来，是为了让「权益提示只在权益课出现」「未勾选不可提交」「提交失败可重试」
// 这几条都能被单元测试直接断言，而不依赖模拟器。

import { formatCancelPolicy, formatEntitlementTip, formatRegistrant, formatSessionTime } from './format';
import { canSubmit, type SubmitGuardState } from './submitGuard';
import type { CourseSession, FeeMode, Registrant } from './types';

export interface ConfirmViewModel {
  courseName: string;
  sessionLabel: string;
  timeText: string;
  venueName: string;
  registrantLabel: string;
  registrantText: string;
  feeMode: FeeMode;
  /** 权益提示文案；非权益课时为 null（模板据此决定是否渲染该行）。 */
  entitlementTip: string | null;
  /** 是否渲染权益提示行，供 WXML 直接绑定。 */
  showEntitlementTip: boolean;
  cancelPolicyText: string;
  /** 审核提示文案；无需审核的课期为 null。 */
  reviewTip: string | null;
  showReviewTip: boolean;
  termsText: string;
  termsAccepted: boolean;
  /** 提交按钮可用性；disabled 时模板呈现置灰样式。 */
  submitDisabled: boolean;
  submitButtonText: string;
  /** 按钮 loading 态，用于阻止重复点击并给出视觉反馈。 */
  submitLoading: boolean;
  /** 提交失败提示；失败后按钮恢复可点并变成「重新提交」。 */
  submitErrorText: string | null;
  showSubmitError: boolean;
}

export function buildConfirmView(input: {
  session: CourseSession;
  registrant: Registrant;
  guard: SubmitGuardState;
  /** 上一次提交的失败提示，成功或未提交时为 null。 */
  submitErrorText?: string | null;
}): ConfirmViewModel {
  const { session, registrant, guard } = input;
  const submitErrorText = input.submitErrorText ?? null;
  const person = formatRegistrant(registrant);
  const isEntitlement = session.fee_mode === 'entitlement';
  const enabled = canSubmit(guard);

  let submitButtonText = '确认报名';
  if (guard.submitting) {
    submitButtonText = '提交中';
  } else if (guard.submitted) {
    submitButtonText = '已提交';
  } else if (submitErrorText) {
    submitButtonText = '重新提交';
  }

  return {
    courseName: session.course_name,
    sessionLabel: session.session_label,
    timeText: formatSessionTime(session.start_at, session.end_at),
    venueName: session.venue_name,
    registrantLabel: person.label,
    registrantText: person.text,
    feeMode: session.fee_mode,
    entitlementTip: isEntitlement
      ? formatEntitlementTip(session.entitlement_used, session.entitlement_remaining)
      : null,
    showEntitlementTip: isEntitlement,
    cancelPolicyText: formatCancelPolicy(session.cancel_free_hours),
    reviewTip: session.review_required ? '提交后需运营审核' : null,
    showReviewTip: session.review_required,
    termsText: session.terms_text,
    termsAccepted: guard.termsAccepted,
    submitDisabled: !enabled,
    submitButtonText,
    submitLoading: guard.submitting,
    submitErrorText,
    showSubmitError: submitErrorText !== null,
  };
}
