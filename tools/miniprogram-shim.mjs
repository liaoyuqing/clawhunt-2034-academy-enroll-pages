// 极简小程序运行时替身：提供 Page / App / wx 三个全局，让页面源码可以在 Node 里被直接驱动。
// 它不是微信运行时，只实现测试与状态渲染所需的最小语义；页面代码本身不做任何环境判断。
import { pathToFileURL } from 'node:url';

function createInstance(options) {
  const instance = {};
  for (const [key, value] of Object.entries(options)) {
    if (key === 'data') continue;
    instance[key] = value;
  }
  instance.data = structuredClone(options.data);
  instance.__setDataCalls = 0;
  instance.setData = function setData(patch, callback) {
    instance.__setDataCalls += 1;
    Object.assign(instance.data, structuredClone(patch));
    if (typeof callback === 'function') callback();
  };
  return instance;
}

/**
 * 导入页面模块并返回被 Page() 注册的实例，外加一个可观测的 wx 替身。
 * 每次调用都带唯一 query 重新 import，规避模块缓存，保证页面状态互不污染。
 */
export async function mountPage(modulePath) {
  let registered = null;
  const navigations = [];
  const toasts = [];
  const wxStub = {
    navigateTo(options) {
      navigations.push(options.url);
    },
    redirectTo(options) {
      navigations.push(options.url);
    },
    showToast(options) {
      toasts.push(options.title);
    },
  };

  globalThis.Page = (options) => {
    registered = createInstance(options);
  };
  globalThis.App = () => {};
  globalThis.wx = wxStub;

  const url = pathToFileURL(modulePath).href + `?mount=${Date.now()}${Math.floor(Math.random() * 1e6)}`;
  await import(url);
  if (!registered) throw new Error('页面模块没有调用 Page(): ' + modulePath);

  return { page: registered, navigations, toasts, wx: wxStub };
}

/** 让已排队的微任务与零延时回调跑完（只覆盖不含真实延时的场景）。 */
export async function settle(rounds = 24) {
  for (let i = 0; i < rounds; i += 1) {
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
}

/**
 * 轮询等待条件成立，最多 timeoutMs 毫秒。
 * 用于等待 mock 客户端的真实延时（默认 600ms）结束，而不是空转微任务队列。
 */
export async function waitFor(predicate, { timeoutMs = 5000, intervalMs = 20, label = 'condition' } = {}) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (predicate()) return true;
    await new Promise((resolve) => setTimeout(resolve, intervalMs));
  }
  throw new Error(`等待超时: ${label}`);
}
