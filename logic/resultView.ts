// 结果页的状态归约：把接口返回的 registration_state / signup_state 映射成展示模型。
// 三个成功态、一个失败态，全部在这里收口，页面只负责渲染。

import type { RegistrationState, SignupState } from './types';

export interface ResultViewModel {
  /** 页面在主视觉上使用的大标题。 */
  title: string;
  /** 副标题 / 说明文案。 */
  description: string;
  /** 图标语义，供 wxss 选择配色与图形。 */
  tone: 'success' | 'waitlist' | 'pending' | 'failure';
  /** 是否展示「订阅课前提醒」引导（仅报名成功）。 */
  showReminderSubscribe: boolean;
  /** 候补位次文案；仅在候补成功时有值。 */
  waitlistText: string | null;
  /** 失败态时返回详情按钮的文案；其他状态为 null。 */
  backToDetailText: string | null;
  /** 失败态的主文案，来自 signup_state 映射。 */
  failureText: string | null;
}

const SIGNUP_STATE_TEXT: Record<SignupState, string> = {
  ok: '报名已受理',
  signup_closed: '该课期报名已截止，可查看后续期次',
  quota_full: '名额已满且候补队列已达上限',
  not_eligible: '当前会籍等级不满足该课期的报名条件',
  duplicate_signup: '该课期你已报过名，请在报名记录中查看',
  network_error: '提交时网络异常，请稍后重试',
};

export function signupStateText(state: SignupState): string {
  return SIGNUP_STATE_TEXT[state] ?? SIGNUP_STATE_TEXT.network_error;
}

export function buildResultView(input: {
  registrationState: RegistrationState;
  signupState: SignupState;
  waitlistPosition: number | null;
}): ResultViewModel {
  const { registrationState, signupState, waitlistPosition } = input;

  if (registrationState === 'registered') {
    return {
      title: '报名成功',
      description: '已为你保留课期名额，开课前会提醒你准时到场。',
      tone: 'success',
      showReminderSubscribe: true,
      waitlistText: null,
      backToDetailText: null,
      failureText: null,
    };
  }

  if (registrationState === 'waitlisted') {
    const position =
      typeof waitlistPosition === 'number' && waitlistPosition > 0 ? waitlistPosition : null;
    return {
      title: '候补成功',
      description: position
        ? '名额已满，你已进入候补队列，有位次释放时按顺序通知你。'
        : '名额已满，你已进入候补队列，有位次释放时按顺序通知你。',
      tone: 'waitlist',
      showReminderSubscribe: false,
      waitlistText: position ? `候补位次 第 ${position} 位` : '候补位次 待运营确认',
      backToDetailText: null,
      failureText: null,
    };
  }

  if (registrationState === 'pending_review') {
    return {
      title: '已提交待审核',
      description: '报名信息已提交，运营审核通过后会通知你，审核期间无需重复提交。',
      tone: 'pending',
      showReminderSubscribe: false,
      waitlistText: null,
      backToDetailText: null,
      failureText: null,
    };
  }

  return {
    title: '报名未完成',
    description: signupStateText(signupState),
    tone: 'failure',
    showReminderSubscribe: false,
    waitlistText: null,
    backToDetailText: '返回课程详情',
    failureText: signupStateText(signupState),
  };
}
