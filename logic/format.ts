// 展示层的纯格式化函数：不依赖 wx / 页面实例，可直接被单元测试覆盖。

const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

function pad2(value: number): string {
  return value < 10 ? `0${value}` : String(value);
}

/** 把 ISO8601 时间格式化成「2026年12月8日 周二 14:00」。固定时区展示，避免设备差异。 */
export function formatSessionTime(isoStart: string, isoEnd: string): string {
  const start = new Date(isoStart);
  const end = new Date(isoEnd);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return '';
  }
  const datePart = `${start.getUTCFullYear()}年${start.getUTCMonth() + 1}月${start.getUTCDate()}日`;
  const weekday = WEEKDAYS[start.getUTCDay()];
  const startClock = `${pad2(start.getUTCHours())}:${pad2(start.getUTCMinutes())}`;
  const endClock = `${pad2(end.getUTCHours())}:${pad2(end.getUTCMinutes())}`;
  return `${datePart} ${weekday} ${startClock}-${endClock}`;
}

/** 免费取消说明文案，小时数完全取自接口字段。 */
export function formatCancelPolicy(hours: number): string {
  if (!Number.isFinite(hours) || hours <= 0) {
    return '本课期不支持免费取消，请谨慎报名';
  }
  return `开课前 ${hours} 小时前可免费取消`;
}

/** 权益提示文案：只在 fee_mode=entitlement 的课期出现。 */
export function formatEntitlementTip(used: number, remaining: number): string {
  return `本次报名将使用 ${used} 门会籍权益，剩余 ${remaining} 门`;
}

/** 会员展示「姓名 · 企业简称」；非会员只展示授权手机号后 4 位。 */
export function formatRegistrant(registrant: {
  is_member: boolean;
  member_name: string | null;
  company_short_name: string | null;
  phone_last4: string | null;
}): { label: string; text: string } {
  if (registrant.is_member) {
    const name = (registrant.member_name ?? '').trim();
    const company = (registrant.company_short_name ?? '').trim();
    const text = company ? `${name} · ${company}` : name;
    return { label: '报名人', text: text || '会员信息待完善' };
  }
  const last4 = (registrant.phone_last4 ?? '').trim();
  return {
    label: '报名人（授权手机号）',
    text: last4 ? `手机号尾号 ${last4}` : '手机号待授权',
  };
}
