import { test } from 'node:test';
import assert from 'node:assert/strict';
import { canSubmit, createGuardState, runGuardedSubmit } from '../logic/submitGuard.ts';

function deferred() {
  let resolve;
  const promise = new Promise((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

test('未勾选须知时按钮不可点', () => {
  const guard = createGuardState(false);
  assert.equal(canSubmit(guard), false);
  assert.equal(canSubmit(createGuardState(true)), true);
});

test('未勾选时不会产生任何请求', async () => {
  const guard = createGuardState(false);
  let calls = 0;
  const outcome = await runGuardedSubmit(guard, 'k-1', async () => {
    calls += 1;
    return 'ok';
  });
  assert.equal(calls, 0);
  assert.equal(outcome.dispatched, false);
  assert.equal(outcome.blockedReason, 'terms_not_accepted');
});

test('请求在途时按钮不可点，且第二次调用被闸门拦下', async () => {
  const guard = createGuardState(true);
  const gate = deferred();
  let calls = 0;
  const first = runGuardedSubmit(guard, 'k-1', async () => {
    calls += 1;
    return gate.promise;
  });
  await Promise.resolve();
  assert.equal(guard.submitting, true);
  assert.equal(canSubmit(guard), false);
  const second = await runGuardedSubmit(guard, 'k-1', async () => {
    calls += 1;
    return 'unexpected';
  });
  assert.equal(second.dispatched, false);
  assert.equal(second.blockedReason, 'in_flight');
  gate.resolve('done');
  const firstOutcome = await first;
  assert.equal(firstOutcome.dispatched, true);
  assert.equal(firstOutcome.result, 'done');
  assert.equal(calls, 1);
});

test('提交成功后不再允许重复提交', async () => {
  const guard = createGuardState(true);
  let calls = 0;
  await runGuardedSubmit(guard, 'k-1', async () => {
    calls += 1;
    return 'ok';
  });
  const again = await runGuardedSubmit(guard, 'k-1', async () => {
    calls += 1;
    return 'ok';
  });
  assert.equal(calls, 1);
  assert.equal(again.blockedReason, 'already_submitted');
  assert.equal(canSubmit(guard), false);
});

test('sender 抛错时 submitting 会复位，允许用户重试', async () => {
  const guard = createGuardState(true);
  await assert.rejects(
    runGuardedSubmit(guard, 'k-1', async () => {
      throw new Error('network');
    }),
  );
  assert.equal(guard.submitting, false);
  assert.equal(canSubmit(guard), true);
});
