// Node 的 ESM 解析钩子：让 .mjs 脚本可以直接 import 工程里的 .ts 源码，
// 免去为跑单元测试与状态渲染而额外引入打包器。Node 22+ 的 registerHooks 提供该能力。
import { registerHooks } from 'node:module';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const TS_LIKE = /\.[cm]?[jt]sx?$/;

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith('.') && !TS_LIKE.test(specifier) && context.parentURL) {
      for (const ext of ['.ts', '.tsx']) {
        try {
          const candidate = new URL(specifier + ext, context.parentURL);
          if (existsSync(fileURLToPath(candidate))) {
            return nextResolve(specifier + ext, context);
          }
        } catch {
          // 解析失败时继续尝试下一个后缀。
        }
      }
    }
    return nextResolve(specifier, context);
  },
});
