import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { mountPage, settle } from '../tools/miniprogram-shim.mjs';

const RESULT = join(process.cwd(), 'pages', 'academy', 'enroll', 'result', 'result.ts');

async function openResult(query) {
  const mounted = await mountPage(RESULT);
  mounted.page.onLoad(query);
  await settle(2);
  return mounted;
}

test('三种成功态各有独立标题与语气', async () => {
  const registered = await openResult({ state: 'registered', signup: 'ok', pos: '' });
  assert.equal(registered.page.data.title, '报名成功');
  assert.equal(registered.page.data.tone, 'success');
  assert.equal(registered.page.data.showReminderSubscribe, true);

  const waitlisted = await openResult({ state: 'waitlisted', signup: 'ok', pos: '3' });
  assert.equal(waitlisted.page.data.title, '候补成功');
  assert.equal(waitlisted.page.data.tone, 'waitlist');
  assert.equal(waitlisted.page.data.waitlistText, '候补位次 第 3 位');

  const pending = await openResult({ state: 'pending_review', signup: 'ok', pos: '' });
  assert.equal(pending.page.data.title, '已提交待审核');
  assert.equal(pending.page.data.tone, 'pending');
});

test('候补成功展示位次，位次缺失时降级为待确认', async () => {
  const withPos = await openResult({ state: 'waitlisted', signup: 'ok', pos: '7' });
  assert.equal(withPos.page.data.waitlistText, '候补位次 第 7 位');
  const noPos = await openResult({ state: 'waitlisted', signup: 'ok', pos: '' });
  assert.equal(noPos.page.data.waitlistText, '候补位次 待运营确认');
});

test('失败态按 signup_state 给出文案并展示返回详情按钮', async () => {
  const quota = await openResult({ state: 'failed', signup: 'quota_full', pos: '' });
  assert.equal(quota.page.data.title, '报名未完成');
  assert.equal(quota.page.data.tone, 'failure');
  assert.equal(quota.page.data.failureText, '名额已满且候补队列已达上限');
  assert.equal(quota.page.data.backToDetailText, '返回课程详情');
  assert.equal(quota.page.data.showReminderSubscribe, false);

  const closed = await openResult({ state: 'failed', signup: 'signup_closed', pos: '' });
  assert.equal(closed.page.data.failureText, '该课期报名已截止，可查看后续期次');
  const notEligible = await openResult({ state: 'failed', signup: 'not_eligible', pos: '' });
  assert.equal(notEligible.page.data.failureText, '当前会籍等级不满足该课期的报名条件');
  const duplicate = await openResult({ state: 'failed', signup: 'duplicate_signup', pos: '' });
  assert.equal(duplicate.page.data.failureText, '该课期你已报过名，请在报名记录中查看');
});

test('未知 signup_state 兜底为网络异常文案，不抛错', async () => {
  const unknown = await openResult({ state: 'failed', signup: 'something_else', pos: '' });
  assert.equal(unknown.page.data.failureText, '提交时网络异常，请稍后重试');
});

test('非法 registration_state 兜底为报名成功，避免空白页', async () => {
  const bogus = await openResult({ state: 'nonsense', signup: 'ok', pos: '' });
  assert.equal(bogus.page.data.title, '报名成功');
});

test('失败态返回详情按钮触发导航', async () => {
  const { page, navigations } = await openResult({ state: 'failed', signup: 'quota_full', pos: '' });
  page.onBackToDetail();
  assert.deepEqual(navigations, ['/pages/academy/enroll/confirm/confirm']);
});

test('订阅课前提醒按钮切换为已开启', async () => {
  const { page, toasts } = await openResult({ state: 'registered', signup: 'ok', pos: '' });
  assert.equal(page.data.reminderSubscribed, false);
  page.onSubscribeReminder();
  assert.equal(page.data.reminderSubscribed, true);
  assert.deepEqual(toasts, ['已开启课前提醒']);
});
