# DSH 本地补丁记录

机主环境：屏幕 1280×800（工作区 1280×752），Windows。

## 1. 主窗口启动尺寸（改 DSH 安装包）

- 文件：`D:\Users\51993\AppData\Local\Programs\DeepSeek Harness\resources\app.asar`
- 位置：内部 `lib/main.js`，`createWindow()` 里的 `new BrowserWindow({ ... })`
- 改动：`width: 1280` → `1160`，`height: 820` → `700`
  - 绝对偏移（字节）：181890937（宽）、181890952（高），等长替换，asar 其它偏移不受影响
- 原因：默认 1280×820 比屏幕（高 800 / 工作区 752）还高，启动就像全屏且底部被切
- 还原：`node restore-window.mjs` 然后重启 DSH
- 注意：**DSH 自动更新会覆盖 app.asar**，更新后窗口会回到 1280×820，需要重新打一次
- 校验前提：Electron 的 asar 完整性校验 fuse 是 disabled，所以改 asar 不会导致启动失败

## 本地 token 记账（诊断用，可随删）

`node usage-report.mjs` 读 `$DSH_HOME/storages/session_projcache/sessions/*.json` 里的
`tokenUsage.totals`，按会话汇总：未命中缓存输入 / 缓存命中输入 / 输出 / 模型调用次数。
平台页面的「Tokens」是服务端口径（按 API 请求聚合），两者数量级一致但不会完全相等。

## 本地 token 记账（诊断用，可随删）

`node usage-report.mjs` 读 `$DSH_HOME/storages/session_projcache/sessions/*.json` 里的
`tokenUsage.totals`，按会话汇总：未命中缓存输入 / 缓存命中输入 / 输出 / 模型调用次数。
平台页面的「Tokens」是服务端口径（按 API 请求聚合），两者数量级一致但不会完全相等。

## 2. 开机动画：自动出声、点击不进全屏（改插件源码）

- 文件：`C:\Users\51993\.dsh\plugin-sources\dsh-boot-animation\lib\client.js`
  （插件是以 `link:` 方式装进 profile 的，profile 里 `node_modules\dsh-boot-animation` 指向这里）
- 改动三处：
  1. `video.muted = true;` → `false`（起播带声音）
  2. `<video muted: true>` → `muted: false`
  3. `requestFullscreen()` 调用加死条件 `if (false)`（点击不再进真全屏）
- 备份：同目录 `lib\client.js.bak`
- 还原：把 `.bak` 覆盖回 `client.js`，重启 DSH
- 兜底：若 Chromium 仍以「需要用户手势」拦截带声音的自动播放，插件原有的「点击播放」态会接管，点一下即出声
- 注意：**重装/更新该插件会覆盖这几处改动**
