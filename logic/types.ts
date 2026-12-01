// 报名域的类型定义。字段命名与后端契约（S3-MINI 会员小程序 v1）保持一致；
// 本仓库先用 mock 提供数据，切换真实接口时只替换 mock/ 下的实现。

export type FeeMode = 'entitlement' | 'free' | 'paid';

export type RegistrationState =
  | 'registered' // 报名成功
  | 'waitlisted' // 候补成功
  | 'pending_review' // 已提交待审核
  | 'failed';

export type SignupState =
  | 'ok'
  | 'signup_closed'
  | 'quota_full'
  | 'not_eligible'
  | 'duplicate_signup'
  | 'network_error';

/** 报名人：会员可见姓名与企业简称，非会员只可见授权手机号后 4 位。 */
export interface Registrant {
  is_member: boolean;
  member_name: string | null;
  company_short_name: string | null;
  phone_last4: string | null;
}

/** 课期与课程信息（确认页展示所需的全部字段）。 */
export interface CourseSession {
  course_id: string;
  course_name: string;
  session_label: string;
  start_at: string;
  end_at: string;
  timezone: string;
  venue_name: string;
  fee_mode: FeeMode;
  /** fee_mode=entitlement 时，本单占用的会籍权益门数（当前规则固定 1 门）。 */
  entitlement_used: number;
  /** fee_mode=entitlement 时，扣除本次后剩余的会籍权益门数。 */
  entitlement_remaining: number;
  /** 免费取消截止的小时数，由接口下发（例如 24 表示开课前 24 小时前可免费取消）。 */
  cancel_free_hours: number;
  /** 该课期是否需要运营审核。 */
  review_required: boolean;
  /** 《学员须知》文案。客户正式文案尚未下发，仓库内为自拟示例文案（见 mock/terms.ts）。 */
  terms_text: string;
  terms_version: string;
}

/** 报名接口返回体。 */
export interface EnrollResponse {
  registration_id: string;
  registration_state: RegistrationState;
  signup_state: SignupState;
  /** registration_state=waitlisted 时的候补位次（从 1 开始）。 */
  waitlist_position: number | null;
  /** 失败时给运营排查用的追踪号；界面不展示给学员。 */
  trace_id: string | null;
}

export interface EnrollRequestPayload {
  course_id: string;
  session_label: string;
  fee_mode: FeeMode;
  terms_version: string;
  terms_accepted: boolean;
}
