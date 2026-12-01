// 全部为虚构测试数据：课程、场馆、会员姓名与企业简称都不指向任何真实机构。
// 数据形状与后端契约一致，切换真实接口时只替换 mock/ 下的实现。

import type { CourseSession, Registrant } from '../logic/types';

// 《学员须知》示例文案。客户正式文案尚未下发，这里是为了让弹层可被真实渲染与断言而自拟的演示文案；
// 上线前整段替换为运营提供的正式文本，页面与测试都不需要改动。
export const SAMPLE_TERMS_TEXT = [
  '一、报名与名额：提交报名后名额以系统确认结果为准；候补学员按位次顺序递补。',
  '二、出勤与取消：请在免费取消截止时间前完成取消，逾期取消将按课期规则计入出勤记录。',
  '三、会籍权益：使用会籍权益报名的课期，提交成功后即扣除对应权益门数，取消后按规则返还。',
  '四、现场要求：请携带本人有效证件到场签到，迟到超过 20 分钟不予入场。',
  '五、信息使用：报名信息仅用于本次课程的组织与服务，不用于其他用途。',
].join('\n');

/** 权益课：fee_mode=entitlement，且需要运营审核。 */
export const ENTITLEMENT_SESSION: CourseSession = {
  course_id: 'crs-2f7a41',
  course_name: '产业资源对接实战工作坊',
  session_label: '2026 年冬季第 2 期',
  start_at: '2026-12-08T14:00:00Z',
  end_at: '2026-12-08T17:00:00Z',
  timezone: 'Asia/Shanghai',
  venue_name: '云栖会员空间 · 三层阶梯厅',
  fee_mode: 'entitlement',
  entitlement_used: 1,
  entitlement_remaining: 5,
  cancel_free_hours: 24,
  review_required: true,
  terms_text: SAMPLE_TERMS_TEXT,
  terms_version: 'demo-2026-11',
};

/** 免费课：fee_mode=free，无需审核，免费取消小时数取接口下发的 48。 */
export const FREE_SESSION: CourseSession = {
  course_id: 'crs-8c13d9',
  course_name: '会员开放日 · 供应链主题分享',
  session_label: '2026 年 12 月第 1 期',
  start_at: '2026-12-12T06:30:00Z',
  end_at: '2026-12-12T08:30:00Z',
  timezone: 'Asia/Shanghai',
  venue_name: '云栖会员空间 · 一层路演厅',
  fee_mode: 'free',
  entitlement_used: 0,
  entitlement_remaining: 6,
  cancel_free_hours: 48,
  review_required: false,
  terms_text: SAMPLE_TERMS_TEXT,
  terms_version: 'demo-2026-11',
};

/** 会员报名人：展示姓名与企业简称。 */
export const MEMBER_REGISTRANT: Registrant = {
  is_member: true,
  member_name: '林知远',
  company_short_name: '衡石科技',
  phone_last4: '4821',
};

/** 非会员报名人：只展示授权手机号后 4 位。 */
export const GUEST_REGISTRANT: Registrant = {
  is_member: false,
  member_name: null,
  company_short_name: null,
  phone_last4: '6937',
};

export function sessionById(id: string): CourseSession {
  if (id === FREE_SESSION.course_id) return FREE_SESSION;
  return ENTITLEMENT_SESSION;
}
