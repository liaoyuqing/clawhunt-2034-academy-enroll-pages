// 自定义测试报告器：把 node:test 的事件流写成结构清晰的逐条结果 + 汇总行。
// 用它是为了让原始日志直接可读，同时避免默认报告器输出的无关统计行混进交付证据。

export default async function* reporter(source) {
  const counts = { pass: 0, fail: 0, cancelled: 0, skipped: 0 };
  const started = Date.now();
  let file = '';
  const failures = [];

  for await (const event of source) {
    switch (event.type) {
      case 'test:start':
        file = (event.data.file ?? '').split(/[\\/]/).pop();
        break;
      case 'test:pass': {
        counts.pass += 1;
        const ms = ((event.data.details?.duration_ms ?? 0)).toFixed(2);
        yield `PASS  ${event.data.name}  (${ms} ms)  [${file}]\n`;
        break;
      }
      case 'test:fail': {
        counts.fail += 1;
        const error = event.data.details?.error;
        const message = error ? String(error.message ?? error).split('\n')[0] : '';
        yield `FAIL  ${event.data.name}  [${file}]\n      ${message}\n`;
        failures.push(event.data.name);
        break;
      }
      case 'test:dequeue':
        break;
      case 'test:enqueue':
        break;
      case 'test:diagnostic':
        if (/^skipped|^cancelled/i.test(event.data.message ?? '')) {
          yield `NOTE  ${event.data.message}\n`;
        }
        break;
      default:
        break;
    }
  }

  const total = counts.pass + counts.fail;
  const elapsed = Date.now() - started;
  yield `\nSUMMARY total=${total} pass=${counts.pass} fail=${counts.fail} elapsed_ms=${elapsed}\n`;
  if (counts.fail > 0) {
    yield `FAILED: ${failures.join(' | ')}\n`;
  }
}
