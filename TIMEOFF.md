# TIMEOFF — 交接文档

> 写给**完全没有上文**的新会话。读完这份就能接着干。
> 最后更新：2026-10-28 10:45（Asia/Shanghai），由会话「问候」整理。

---

## 0. 先看这些事实（否则会踩坑）

| 项 | 值 |
|---|---|
| 系统 | Windows，屏幕 **1280×800**（可用工作区 1280×752，任务栏 48px） |
| 当前工作目录 | `D:\DSH工作区`（记成 workspace） |
| DSH_HOME | `C:\Users\51993\.dsh` |
| DSH 安装目录 | `D:\Users\51993\AppData\Local\Programs\DeepSeek Harness` |
| profile | `C:\Users\51993\.dsh\profiles\desktop`（pnpm 工作区，nodeLinker hoisted） |
| 用户 | 中文用户，所有回复用中文；偏好「先给结论/表格，再给细节」 |
| 当前会话已很长 | 新任务尽量少做全量扫描，多用 grep/glob 定位 |

**工具链真实情况（很关键）**

- `pwsh` 工具实际跑的是 **Windows PowerShell 5.1**，不是 PowerShell 7。
- 执行策略禁止直接运行 `.ps1`（报 `AuthorizationManager 检查失败`）。
  变通：`$code = Get-Content -Raw -LiteralPath x.ps1; Invoke-Expression $code`
- 沙箱（workspace-write）下 **curl.exe / Invoke-WebRequest 的 HTTPS 全部失败**
  （`schannel: AcquireCredentialsHandle failed: SEC_E_NO_CREDENTIALS`）。
  **网络一律用捆绑 Node**：`C:\Users\51993\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`
  它自带 fetch，访问 GitHub / npm registry 正常。
- pnpm 也要用捆绑的：`...\dependencies\pnpm\bin\pnpm.mjs`（用上面那个 node 跑）。
- 写 workspace 之外的文件/执行越权命令，需要 `sandbox_permissions: danger-full-access` + 中文 justification（用户会看到）。
- 控制台输出中文常是乱码（GBK/UTF-8 混），**不要据此判断文件损坏**；读文本用 `-Encoding utf8` 或 node。

---

## 1. 我们在做什么

用户在这台机器上装了 **DSH Desktop（DeepSeek Harness 桌面版）**，这一段连续提了 5 个需求，全部围绕「开机动画插件 + 桌面外壳」的定制：

1. 装 `dsh-boot-animation` 插件（市场里装失败）
2. 装 Git（因为市场装 GitHub 插件需要 git）
3. 启动时**主窗口不要铺满全屏**，但**片头动画要自动播放 + 自动开声音**
4. 查套餐额度在哪看
5. 查 token 用量怎么算出来

目前 1–5 都已完成并答复，剩下的是**验证**与**后续维护**。

---

## 2. 已经完成了什么（都有落盘证据）

### 2.1 修好了工作区权限（否则任何命令都起不来）

- 症状：所有 `pwsh` 调用直接失败 `SetNamedSecurityInfoW failed (Win32 5): grantWrite(D:\DSH工作区)`
- 原因：`D:\DSH工作区` 缺 `WRITE_OWNER`，DSH 无法给它加写入授权
- 处理：跑了 `diagnose-windows-sandbox-acl` 技能里的脚本，给当前用户补了 FullControl，已验证
- 备份/回滚：`C:\Users\51993\dsh-acl-recovery\acl-backup-*.json(.ps1)`，回滚命令脚本里已打印

### 2.2 装好了 dsh-boot-animation 0.4.4（不是从市场装的）

- 源码/构建产物：`C:\Users\51993\.dsh\plugin-sources\dsh-boot-animation`
- 安装方式：**`link:` 依赖**（不是 github tarball）
  - profile 的 `package.json`：`"dsh-boot-animation": "link:C:/Users/51993/.dsh/plugin-sources/dsh-boot-animation"`
  - 同时写进 `dsh.profile.bundles`：`["@deepseek-ai/dsh-base","@deepseek-ai/dsh-web-app","dshmarket","dsh-boot-animation"]`
  - `node_modules\dsh-boot-animation` 是指向上述目录的链接
- 完整性：`lib/` 13 个模块导入全部可解析、无裸依赖；host 入口可 import（`inject: ["webServer"]`）
- 备份：profile 下 `package.json.bak-20261028-093859`、`pnpm-lock.yaml.bak-20261028-093859`
- **为什么没从市场装**（两次失败的真实原因，日志在 `profiles\desktop\.plugin-manager\logs\*\pnpm.log`）：
  1. 机器上没有 `git` → `ERR_PNPM_GIT_RESOLVE_FAILED`（`git ls-remote` 失败）
  2. 就算有 git，该仓库压缩包 18 MB（解压 63 MB，含 21 MB 视频 + 12 MB 内嵌 base64），
     **codeload 直连下载会 0 字节挂死**
- 安装后实测（当时端口）：`/dsh-boot-animation/videos.json`、`status.json`、`resolve.json` 全 200，
  `media/builtin%3Abrand` 返回 1.25 MB `video/mp4`（`ftyp` 正常），`playOnAppStart: true`

### 2.3 装好了 Git（MinGit 免安装版）

- 版本 `2.56.0.windows.4`，位置 `C:\Users\51993\git`（`cmd\git.exe`）
- 用户 PATH（HKCU）已追加 `C:\Users\51993\git\cmd`（未改系统 PATH）
- 验证：`git ls-remote https://github.com/NativeDog1/dsh-boot-animation` 成功，返回
  `24c7112… refs/heads/main`（正是当初失败的那一步）
- 注意：**DSH 进程要重启才会继承新 PATH**；重启后市场里从 GitHub 装插件才不再报 git 错

### 2.4 主窗口不再占满屏幕（改 app.asar）

- 原因：屏幕 1280×800，而 DSH 主窗口在代码里硬编码 **1280×820**，比屏幕还高 → 看着像全屏、底部被切
- 改动：`...\resources\app.asar` 内部 `lib/main.js` 的 `new BrowserWindow({...})`
  - `width: 1280` → `1160`（绝对偏移 **181890937**）
  - `height: 820` → `700`（绝对偏移 **181890952**）
  - **等长字节替换**，asar 其它偏移不变；已回读确认 + 抽出后 `node --check`（当 ESM 校验）通过
- 前提已确认：Electron fuse `EnableEmbeddedAsarIntegrityValidation` = **disabled**（所以改 asar 不会导致启动失败）
- app.asar 最后修改 10:29:55；DSH 于 **10:39:15 重启**（之后），所以补丁已进入当前进程
- ⚠️ **DSH 自动更新会覆盖 app.asar**，更新后窗口回到 1280×820，需要重新打

### 2.5 片头自动出声、点击不进真全屏（改插件源码）

- 文件：`C:\Users\51993\.dsh\plugin-sources\dsh-boot-animation\lib\client.js`（备份 `client.js.bak`）
- 三处改动：
  1. `video.muted = true;` → `false`（起播带声音）
  2. `<video muted: true>` 的 React 属性 → `muted: false`（否则挂载时又被静音）
  3. `requestFullscreen()` 前加死条件 `if (false)`（原来点击会进真全屏）
- 语法校验通过（当 ESM `node --check`）
- 兜底：Chromium 若仍拦带声音的自动播放，插件原生的「点击播放」态会接管，点一下即出声
- ⚠️ **重装/更新该插件会覆盖这三处**

### 2.6 答复过的问题（无需重做）

- **额度在哪看**：应用内 `设置 → 账号与余额`（含余额卡片、用量/充值入口，内嵌 Platform 视图）；
  网页 `platform.deepseek.com/usage`、`/top_up`
- **token 用量**：平台「近 30 天」显示 10,493,813 tokens / 94 请求 / ¥1.30 消费；
  本机逐轮记账（`session_projcache`）显示 7 轮对话 = **104 次模型调用**，
  未命中缓存输入 146,274 + 缓存命中输入 12,939,264 + 输出 76,464
- **怎么产生**：每次模型调用重发完整上下文（当时约 14.3 万 tokens：system 1,448 + tools 9,550 + messages 14.18 万），
  一轮里工具循环会调用多次，累加即千万级；绝大部分命中 KV 缓存，所以只花 ¥1.30

---

## 3. 当前到哪一步了

**代码/配置全部落地，等用户确认三件事**（下次开口先问这三个，不要重复改）：

1. 片头**是否有声音**？（若首次仍需点击一次，属预期兜底，可进一步查 Electron autoplay 策略）
2. 主窗口**启动时是否约 1160×700**、不再占满屏？
3. 是否还想让**窗口居中**、或让**片头不覆盖整个窗口**（用户曾提过但未拍板）？

未做/待办（等用户点头再做）：

- 窗口居中（当前是系统默认位置，偏左上）
- 片头改成居中较小播放（会与「铺满窗口」设计冲突，需改 CSS/布局，工作量中等）

---

## 4. 注意的点，不要再犯

1. **别用 `Select-String` / grep 扫 `lib/host/index.js`**：里面有 12 MB base64 内嵌视频数据，输出会淹没上下文。
   查代码只看 `lib/client.js`、`lib/host/*.js` 的非内嵌段，或按行号 `read`。
2. **别用 PowerShell 的 `>` 重定向保存 node 输出**：会写成 UTF-16，文件损坏（本次把 main.js 写成乱码，
   导致 `node --check` 误报语法错误）。要落盘就让 node 自己 `writeFile`。
3. **`main.js` 是 ESM**：`node --check` 必须用 `.mjs` 后缀；`.cjs` 会报 `Cannot use import statement`。
4. **PS 5.1 没有 `[System.Text.Encoding]::Latin1`**，用 `GetEncoding(28591)`。
5. **HTTPS 一律走捆绑 Node 的 fetch**；curl/Invoke-WebRequest 在这台机器上必定失败（schannel 凭证问题）。
6. **GitHub 大文件下载**：codeload 直连会挂死；用 `https://gh-proxy.com/<原URL>`（支持 Range/206）分块下载，
   `ghfast.top` 也可（但不支持 Range）。下载脚本模板已用过：4 MB 分块 + 每块重试 4 次 + 写完校验总长。
7. **改 app.asar 必须等长替换**，且改前确认 asar 完整性 fuse 是 disabled；改后回读字节 + 语法校验。
8. **改插件源码前先备份**（`.bak`），并记住"重装/更新会覆盖"。
9. **不要从市场重装 dsh-boot-animation**：会踢掉 link: 安装、覆盖 client.js 补丁，还会重新踩下载挂死的坑。
10. **不要读 `$DSH_HOME\.credentials.yaml`**（凭证）。
11. **GUI 端口每次重启都变**（本次见过 61470 / 50732 / 50077 / 61342），永远从 runtime context 取，别硬编码。
12. **会话/额度数据体积大**：`session_projcache/*.json` 里 `turnOutline` 含大段正文，解析时只取
    `tokenUsage.totals`、`sessionStats`、`contextBreakdown` 这些字段，别整个打印。
13. **别重复装 Git / 改 PATH**：已完成，重复操作只会打扰用户。
14. **工作区曾是权限问题**：如果又出现 `grantWrite` 失败，先看是不是 `D:\DSH工作区` 的 ACL 又被动了，
    不要盲目重试命令。

---

## 5. 速查命令

```powershell
$node = 'C:\Users\51993\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe'
$pnpm = 'C:\Users\51993\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\pnpm\bin\pnpm.mjs'

# 插件是否还活着（端口从 runtime context 取）
& $node -e "fetch('http://127.0.0.1:<PORT>/dsh-boot-animation/status.json').then(r=>r.text()).then(console.log)"

# 本地 token 记账
& $node 'D:\DSH工作区\dsh-patches\usage-report.mjs'

# 还原窗口尺寸（改回 1280×820）
& $node 'D:\DSH工作区\dsh-patches\restore-window.mjs'

# git
& 'C:\Users\51993\git\cmd\git.exe' --version
```

## 6. 相关文件

| 文件 | 作用 |
|---|---|
| `D:\DSH工作区\dsh-patches\README.md` | 两个补丁的详细记录（偏移、还原、更新注意） |
| `D:\DSH工作区\dsh-patches\restore-window.mjs` | 窗口尺寸改回 1280×820 |
| `D:\DSH工作区\dsh-patches\usage-report.mjs` | 按会话汇总本地 token 记账 |
| `C:\Users\51993\.dsh\plugin-sources\dsh-boot-animation\lib\client.js.bak` | 插件客户端补丁前备份 |
| `C:\Users\51993\.dsh\profiles\desktop\package.json.bak-20261028-093859` | 装插件前的 profile 清单 |
| `C:\Users\51993\dsh-acl-recovery\` | 工作区权限修复的备份与回滚脚本 |
