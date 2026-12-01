import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatCancelPolicy, formatEntitlementTip, formatRegistrant, formatSessionTime } from '../logic/format.ts';

test('时间格式化为固定时区的中文表述', () => {
  assert.equal(
    formatSessionTime('2026-12-08T14:00:00Z', '2026-12-08T17:00:00Z'),
    '2026年12月8日 周二 14:00-17:00',
  );
  assert.equal(
    formatSessionTime('2026-12-12T06:30:00Z', '2026-12-12T08:30:00Z'),
    '2026年12月12日 周六 06:30-08:30',
  );
  assert.equal(formatSessionTime('bad', 'bad'), '');
});

test('免费取消文案完全由接口下发的小时数决定', () => {
  assert.equal(formatCancelPolicy(24), '开课前 24 小时前可免费取消');
  assert.equal(formatCancelPolicy(48), '开课前 48 小时前可免费取消');
  assert.equal(formatCancelPolicy(0), '本课期不支持免费取消，请谨慎报名');
  assert.equal(formatCancelPolicy(-2), '本课期不支持免费取消，请谨慎报名');
});

test('权益提示使用固定句式并带上剩余门数', () => {
  assert.equal(formatEntitlementTip(1, 5), '本次报名将使用 1 门会籍权益，剩余 5 门');
  assert.equal(formatEntitlementTip(1, 0), '本次报名将使用 1 门会籍权益，剩余 0 门');
});

test('会员展示姓名与企业简称，缺企业时只显示姓名', () => {
  assert.equal(
    formatRegistrant({ is_member: true, member_name: '林知远', company_short_name: '衡石科技', phone_last4: '4821' }).text,
    '林知远 · 衡石科技',
  );
  assert.equal(
    formatRegistrant({ is_member: true, member_name: '林知远', company_short_name: null, phone_last4: '4821' }).text,
    '林知远',
  );
  assert.equal(
    formatRegistrant({ is_member: true, member_name: '', company_short_name: '', phone_last4: null }).text,
    '会员信息待完善',
  );
});

test('非会员只展示授权手机号后 4 位，绝不回退到姓名', () => {
  const guest = formatRegistrant({
    is_member: false,
    member_name: '不应出现',
    company_short_name: '不应出现',
    phone_last4: '6937',
  });
  assert.equal(guest.text, '手机号尾号 6937');
  assert.equal(guest.text.includes('不应出现'), false);
  assert.equal(
    formatRegistrant({ is_member: false, member_name: null, company_short_name: null, phone_last4: null }).text,
    '手机号待授权',
  );
});
