// 报名确认页：加载课期与报名人 → 勾选《学员须知》→ 提交（带 Idempotency-Key，单飞提交）。
import { buildConfirmView, type ConfirmViewModel } from '../../../../logic/confirmView';
import { createIdempotencyKey } from '../../../../logic/idempotency';
import { createGuardState, runGuardedSubmit } from '../../../../logic/submitGuard';
import type { CourseSession, Registrant } from '../../../../logic/types';
import {
  createMockEnrollClient,
  fetchRegistrant,
  fetchSessionDetail,
  type MockEnrollClient,
  type MockScenario,
} from '../../../../mock/enrollClient';

interface ConfirmPageData extends ConfirmViewModel {
  loading: boolean;
  termsVisible: boolean;
  /** t-checkbox-group 的受控值；来源始终是 guard.termsAccepted。 */
  termsValue: string[];
}

interface TermsGroupChangeEvent {
  detail: { value?: string[] };
}

interface PopupVisibleEvent {
  detail: { visible?: boolean };
}

interface ConfirmQuery {
  courseId?: string;
  viewer?: string;
  /** 演示用的 mock 场景开关；缺省走报名成功。 */
  scenario?: string;
  /** 演示用的 mock 时延（毫秒），用于把「提交中」这类瞬时状态留出观察窗口。 */
  latency?: string;
}

const SCENARIOS: MockScenario[] = [
  'registered',
  'waitlisted',
  'pending_review',
  'failed_quota_full',
  'failed_closed',
  'network_error',
];

function normalizeScenario(raw?: string): MockScenario {
  const hit = SCENARIOS.find((item) => item === raw);
  return hit ?? 'registered';
}

Page({
  data: {
    loading: true,
    termsVisible: false,
    termsValue: [] as string[],
    courseName: '',
    sessionLabel: '',
    timeText: '',
    venueName: '',
    registrantLabel: '报名人',
    registrantText: '',
    feeMode: 'free',
    entitlementTip: null,
    showEntitlementTip: false,
    cancelPolicyText: '',
    reviewTip: null,
    showReviewTip: false,
    termsText: '',
    termsAccepted: false,
    submitDisabled: true,
    submitButtonText: '确认报名',
    submitLoading: false,
    submitErrorText: null,
    showSubmitError: false,
  } as ConfirmPageData,

  // 非渲染状态：接口数据、提交闸门、幂等键与 mock 客户端。
  session: null as CourseSession | null,
  registrant: null as Registrant | null,
  guard: createGuardState(false),
  idempotencyKey: '',
  scenario: 'registered' as MockScenario,
  // 上一次提交的失败提示；null 表示没有失败。放在非渲染字段里，
  // 让 refreshView 在计算视图模型时就拿到它，避免按钮文案与提示错位。
  submitError: null as string | null,
  // 在 onLoad 里创建，避免页面实例化时把非简单值挂到页面对象上（开发者工具会告警）。
  enrollClient: null as MockEnrollClient | null,

  onLoad(query: ConfirmQuery) {
    // 幂等键在页面进入时生成一次，整个提交流程复用同一个值。
    this.idempotencyKey = createIdempotencyKey();
    this.guard = createGuardState(false);
    const viewer = query.viewer === 'visitor' ? 'visitor' : 'member';
    const courseId = query.courseId ?? 'crs-2f7a41';
    this.scenario = normalizeScenario(query.scenario);
    const latencyMs = Number(query.latency);
    this.enrollClient = createMockEnrollClient({
      scenario: this.scenario,
      ...(Number.isFinite(latencyMs) && latencyMs > 0 ? { latencyMs } : {}),
    });
    void this.loadDetail(courseId, viewer);
  },

  async loadDetail(courseId: string, viewer: 'member' | 'visitor') {
    this.setData({ loading: true });
    const [session, registrant] = await Promise.all([
      fetchSessionDetail({ courseId, viewer }),
      fetchRegistrant(viewer),
    ]);
    this.session = session;
    this.registrant = registrant;
    this.refreshView({ loading: false });
  },

  /** 视图的唯一出口：任何状态变化都重新归约一次，避免分散的 setData 漏字段。 */
  refreshView(extra: Partial<ConfirmPageData> = {}) {
    if (!this.session || !this.registrant) return;
    const view = buildConfirmView({
      session: this.session,
      registrant: this.registrant,
      guard: this.guard,
      submitErrorText: this.submitError,
    });
    this.setData({
      ...view,
      // 勾选状态仍是 guard 的单一来源，组件组只镜像它。
      termsValue: this.guard.termsAccepted ? ['accepted'] : [],
      ...extra,
    });
  },

  onToggleTerms() {
    this.guard.termsAccepted = !this.guard.termsAccepted;
    this.refreshView();
  },

  /** t-checkbox-group 的 change：勾选态仍写回 guard，再经 refreshView 单向刷新。 */
  onTermsGroupChange(event: TermsGroupChangeEvent) {
    const values = event?.detail?.value ?? [];
    this.guard.termsAccepted = values.indexOf('accepted') >= 0;
    this.refreshView();
  },

  /** t-popup 的 visible-change：只同步可见性，不碰勾选态。 */
  onTermsVisibleChange(event: PopupVisibleEvent) {
    const visible = event?.detail?.visible ?? false;
    this.setData({ termsVisible: visible });
  },

  onOpenTerms() {
    this.setData({ termsVisible: true });
  },

  onCloseTerms() {
    this.setData({ termsVisible: false });
  },

  onTapSubmit() {
    // disabled 的按钮小程序不会派发 tap；这里再挡一次，覆盖快速连点与脚本调用。
    if (this.data.submitDisabled) {
      if (!this.guard.termsAccepted) {
        wx.showToast({ title: '请先阅读并同意《学员须知》', icon: 'none' });
      }
      return;
    }
    void this.submit();
  },

  async submit() {
    const session = this.session;
    if (!session) return;
    // 每次提交先清掉上一次的失败提示；失败时再由 catch 重新写入。
    this.submitError = null;
    let outcome;
    try {
      outcome = await runGuardedSubmit(this.guard, this.idempotencyKey, (key) => {
        // 闸门已把 submitting 置为 true，这里同步刷新，按钮立刻进入 loading 并置灰。
        this.refreshView();
        if (!this.enrollClient) throw new Error('报名接口尚未初始化');
        return this.enrollClient.submitEnrollment({
          idempotencyKey: key,
          payload: {
            course_id: session.course_id,
            session_label: session.session_label,
            fee_mode: session.fee_mode,
            terms_version: session.terms_version,
            terms_accepted: true,
          },
        });
      });
    } catch (error) {
      // 网络或服务异常：闸门已在 finally 里复位 submitting，按钮恢复可点并显示「重新提交」。
      this.submitError = `提交未成功：${(error as Error).message || '请稍后重试'}`;
      this.refreshView();
      return null;
    }
    this.refreshView();
    if (!outcome.dispatched || !outcome.result) return outcome;
    const response = outcome.result;
    wx.navigateTo({
      url:
        `/pages/academy/enroll/result/result?state=${response.registration_state}` +
        `&signup=${response.signup_state}` +
        `&pos=${response.waitlist_position ?? ''}`,
    });
    return outcome;
  },
});
