// Idempotency-Key 生成：页面进入时生成一次，整个提交流程复用同一个 key。
// 采用 RFC 4122 v4 形状（随机 128 位 + version/variant 位），不依赖 wx 或浏览器 crypto。

function randomHex(len: number, rand: () => number): string {
  let out = '';
  for (let i = 0; i < len; i += 1) {
    out += Math.floor(rand() * 16).toString(16);
  }
  return out;
}

/** 生成 v4 UUID。rand 默认 Math.random，测试可注入确定性随机源。 */
export function createIdempotencyKey(rand: () => number = Math.random): string {
  const hex = randomHex(32, rand).split('');
  hex[12] = '4'; // version 4
  const variantNibble = Math.floor(rand() * 4);
  hex[16] = ['8', '9', 'a', 'b'][variantNibble];
  const s = hex.join('');
  return [
    s.slice(0, 8),
    s.slice(8, 12),
    s.slice(12, 16),
    s.slice(16, 20),
    s.slice(20, 32),
  ].join('-');
}

const UUID_V4 =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

export function isUuidV4(value: string): boolean {
  return UUID_V4.test(value);
}
