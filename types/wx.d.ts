// 小程序运行时 API 的最小声明：只为本地类型检查提供调用形状，不引入第三方类型包。
// 真实工程接入官方 miniprogram-api-typings 后可直接删除本文件。

interface PageInstanceBase {
  setData(data: Record<string, unknown>, callback?: () => void): void;
}

interface WxNavigateOptions {
  url: string;
  success?: () => void;
  fail?: (err: { errMsg?: string }) => void;
}

interface WxApi {
  navigateTo(options: WxNavigateOptions): void;
  redirectTo(options: WxNavigateOptions): void;
  showToast(options: { title: string; icon?: string; duration?: number }): void;
}

declare const wx: WxApi;

/** Page 的泛型声明让对象字面量里的方法拿到完整 this（data + 自定义字段 + setData）。 */
declare function Page<T extends { data: unknown }>(
  options: T & ThisType<T & PageInstanceBase>,
): void;

declare function App(options: Record<string, unknown>): void;
declare function getApp<T = Record<string, unknown>>(): T;
