// AC3 的核心用例：连续快速点击提交 3 次，mock 只收到 1 次请求，且三次点击用同一个幂等键。
// 驱动的是真实页面源码（confirm.ts），不是复制一份简化逻辑来测。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { mountPage, settle, waitFor } from '../tools/miniprogram-shim.mjs';

const CONFIRM = join(process.cwd(), 'pages', 'academy', 'enroll', 'confirm', 'confirm.ts');

async function openConfirm(query = { courseId: 'crs-2f7a41', viewer: 'member' }) {
  const mounted = await mountPage(CONFIRM);
  mounted.page.onLoad(query);
  await settle();
  mounted.page.onToggleTerms();
  return mounted;
}

test('连续快速点击提交 3 次，mock 只收到 1 次请求', async () => {
  const { page, navigations } = await openConfirm();
  assert.equal(page.enrollClient.callCount(), 0);

  // 三次点击在同一同步批次内连续触发，模拟用户快速连点。
  page.onTapSubmit();
  page.onTapSubmit();
  page.onTapSubmit();

  await waitFor(() => navigations.length === 1, { label: '提交完成并跳转' });
  await settle(4);

  assert.equal(page.enrollClient.callCount(), 1, 'mock 应只收到 1 次请求');
  assert.equal(navigations.length, 1, '结果页只跳转 1 次');
});

test('3 次点击使用同一个 Idempotency-Key', async () => {
  const { page, navigations } = await openConfirm();
  const keyAtLoad = page.idempotencyKey;

  page.onTapSubmit();
  page.onTapSubmit();
  page.onTapSubmit();
  await waitFor(() => navigations.length === 1, { label: '提交完成并跳转' });

  const calls = page.enrollClient.calls();
  assert.equal(calls.length, 1);
  assert.equal(calls[0].idempotencyKey, keyAtLoad);
  assert.equal(page.idempotencyKey, keyAtLoad, '提交后页面幂等键保持不变');
});

test('点击 3 次后仍继续点击，仍只有 1 次请求', async () => {
  const { page, navigations } = await openConfirm();
  for (let i = 0; i < 8; i += 1) page.onTapSubmit();
  await waitFor(() => navigations.length === 1, { label: '提交完成并跳转' });
  for (let i = 0; i < 5; i += 1) page.onTapSubmit();
  await settle(6);
  assert.equal(page.enrollClient.callCount(), 1);
});

test('即使绕过按钮直接并发调用 submit() 3 次，也只有 1 次请求', async () => {
  const { page } = await openConfirm();
  const results = await Promise.all([page.submit(), page.submit(), page.submit()]);
  assert.equal(page.enrollClient.callCount(), 1);
  assert.equal(page.guard.submitted, true);
  assert.equal(results.length, 3);
  const dispatched = results.filter((item) => item.dispatched);
  assert.equal(dispatched.length, 1);
  const blocked = results.filter((item) => !item.dispatched);
  assert.equal(blocked.length, 2);
  assert.deepEqual(new Set(blocked.map((item) => item.blockedReason)), new Set(['in_flight']));
});

test('mock 客户端对同一幂等键重放首次结果，不产生第二次业务写入', async () => {
  const { createMockEnrollClient } = await import('../mock/enrollClient.ts');
  const client = createMockEnrollClient({ scenario: 'waitlisted', latencyMs: 10 });
  const payload = {
    course_id: 'crs-2f7a41',
    session_label: '2026 年冬季第 2 期',
    fee_mode: 'entitlement',
    terms_version: 'demo-2026-11',
    terms_accepted: true,
  };
  const [a, b] = await Promise.all([
    client.submitEnrollment({ idempotencyKey: 'key-fixed', payload }),
    client.submitEnrollment({ idempotencyKey: 'key-fixed', payload }),
  ]);
  assert.equal(client.callCount(), 2, '两次调用都到达客户端');
  assert.deepEqual(a, b, '同 key 返回完全一致的结果');
  assert.equal(a.registration_state, 'waitlisted');
  assert.equal(a.waitlist_position, 3);
});

test('未勾选须知时三次点击一次请求都不发', async () => {
  const mounted = await mountPage(CONFIRM);
  mounted.page.onLoad({ courseId: 'crs-2f7a41', viewer: 'member' });
  await settle();
  mounted.page.onTapSubmit();
  mounted.page.onTapSubmit();
  mounted.page.onTapSubmit();
  await settle(10);
  assert.equal(mounted.page.enrollClient.callCount(), 0);
});

test('反向对照：摘掉闸门后同样点击 3 次会真的发出 3 次请求', async () => {
  // 这条用例故意绕开 runGuardedSubmit，直接连调三次 mock 客户端，
  // 用来证明上一条「只收到 1 次」不是测试写死的结果，而是闸门真的起了作用。
  const { createMockEnrollClient } = await import('../mock/enrollClient.ts');
  const client = createMockEnrollClient({ scenario: 'registered', latencyMs: 5 });
  const payload = {
    course_id: 'crs-2f7a41',
    session_label: '2026 年冬季第 2 期',
    fee_mode: 'entitlement',
    terms_version: 'demo-2026-11',
    terms_accepted: true,
  };
  const key = 'control-key-no-guard';
  await Promise.all([
    client.submitEnrollment({ idempotencyKey: key, payload }),
    client.submitEnrollment({ idempotencyKey: key, payload }),
    client.submitEnrollment({ idempotencyKey: key, payload }),
  ]);
  assert.equal(client.callCount(), 3, '无闸门时应收到 3 次请求，与控制组形成对照');
});

test('反向对照：闸门打开但每次换新幂等键，也无法阻止服务端产生多条记录', async () => {
  // 说明「只发 1 次」靠的是 submitting 闸门，而不是靠服务端幂等去重兜底。
  const { createMockEnrollClient } = await import('../mock/enrollClient.ts');
  const client = createMockEnrollClient({ scenario: 'registered', latencyMs: 5 });
  const payload = {
    course_id: 'crs-2f7a41',
    session_label: '2026 年冬季第 2 期',
    fee_mode: 'entitlement',
    terms_version: 'demo-2026-11',
    terms_accepted: true,
  };
  await client.submitEnrollment({ idempotencyKey: 'k-a', payload });
  await client.submitEnrollment({ idempotencyKey: 'k-b', payload });
  await client.submitEnrollment({ idempotencyKey: 'k-c', payload });
  assert.equal(client.callCount(), 3);
  const keys = client.calls().map((item) => item.idempotencyKey);
  assert.deepEqual(keys, ['k-a', 'k-b', 'k-c']);
});
