import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createIdempotencyKey, isUuidV4 } from '../logic/idempotency.ts';

test('生成的幂等键符合 UUID v4 形状', () => {
  for (let i = 0; i < 200; i += 1) {
    assert.equal(isUuidV4(createIdempotencyKey()), true);
  }
});

test('注入确定性随机源时，版本位与变体位固定', () => {
  const zero = createIdempotencyKey(() => 0);
  const zeroGroups = ['0'.repeat(8), '0'.repeat(4), '4' + '0'.repeat(3), '8' + '0'.repeat(3), '0'.repeat(12)];
  assert.equal(zero, zeroGroups.join('-'));
  let counter = 0;
  const cycling = createIdempotencyKey(() => {
    counter += 1;
    return (counter % 10) / 10;
  });
  assert.equal(isUuidV4(cycling), true);
});

test('两次生成的键不相同（随机源为默认 Math.random）', () => {
  const seen = new Set();
  for (let i = 0; i < 500; i += 1) seen.add(createIdempotencyKey());
  assert.equal(seen.size, 500);
});

test('isUuidV4 拒绝非 v4 与畸形串', () => {
  assert.equal(isUuidV4('00000000-0000-3000-8000-000000000000'), false);
  assert.equal(isUuidV4('not-a-uuid'), false);
  assert.equal(isUuidV4(''), false);
});
