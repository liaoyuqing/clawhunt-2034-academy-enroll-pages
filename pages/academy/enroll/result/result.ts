// 报名结果页：按 registration_state 展示三种成功态与失败态。
import { buildResultView, type ResultViewModel } from '../../../../logic/resultView';
import type { RegistrationState, SignupState } from '../../../../logic/types';

interface ResultPageData extends ResultViewModel {
  reminderSubscribed: boolean;
}

interface ResultQuery {
  state?: string;
  signup?: string;
  pos?: string;
}

const REGISTRATION_STATES: RegistrationState[] = [
  'registered',
  'waitlisted',
  'pending_review',
  'failed',
];

function normalizeRegistrationState(raw?: string): RegistrationState {
  const hit = REGISTRATION_STATES.find((item) => item === raw);
  return hit ?? 'registered';
}

Page({
  data: {
    title: '',
    description: '',
    tone: 'success',
    showReminderSubscribe: false,
    waitlistText: null,
    backToDetailText: null,
    failureText: null,
    reminderSubscribed: false,
  } as ResultPageData,

  onLoad(query: ResultQuery) {
    const registrationState = normalizeRegistrationState(query.state);
    const signupState: SignupState = (query.signup as SignupState) ?? 'ok';
    const position = query.pos ? Number(query.pos) : null;
    const view = buildResultView({
      registrationState,
      signupState,
      waitlistPosition: Number.isFinite(position as number) ? position : null,
    });
    this.setData({ ...view, reminderSubscribed: false });
  },

  /** 报名成功页的课前提醒订阅：只做本地状态切换，真实订阅走服务端消息模板。 */
  onSubscribeReminder() {
    this.setData({ reminderSubscribed: true });
    wx.showToast({ title: '已开启课前提醒', icon: 'none' });
  },

  /** 失败态的返回详情按钮。 */
  onBackToDetail() {
    wx.navigateTo({ url: '/pages/academy/enroll/confirm/confirm' });
  },
});
