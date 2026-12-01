// 应用入口：仅登记全局配置，接口层由 mock 提供（对接真实后端的切换点见 README「对接点」）。
App({
  globalData: {
    appName: "会员空间平台",
    enrollApiMode: "mock",
  },
  onLaunch() {},
});
