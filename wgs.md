# Wildgoose SE × wildgoose_setup 接入计划

> 2026-11-28 · 只读调研了 `E:\git\wildgoose_setup`，本项目侧未改任何文件，wgs 仓库也一个字没动。
> 本文只回答两件事：这两个东西是什么关系、将来怎么接上。

## 0. 命名与版本定性（2026-11-30 定）

**本次对外发布的是 Wildgoose SE；Wind 是另起的一条新线，不是 SE 的改名。**

**发布形态：网页（静态站，浏览器直接打开 URL）。安装器 / launcher / 打包链路都不在 2026-12-31 的发布路径上**，本文从 §1 起的内容留作将来真要做桌面安装包时的预案，不是本次待办。

| 线 | 仓库 | 版本 | 定位 | 现在做什么 |
|---|---|---|---|---|
| **SE（发布线）** | `wg_sys_se` | `2.0.x`（第二代第一版） | 唯一要对外发布的成品 | 走本文的安装器 / launcher / 五条闸口，准备正式版 |
| SE-en | `wg_se_sys_multilingual/en-us` | 与 SE 同版 | SE 的英文分支 | 必须与 SE 同版，不许漂移 |
| **Wind（新线）** | 待建（建议 `wildgoose_wind`） | `2.1.x`（第二代第二版） | 下一代形态（原生壳 / 服务化 / 新开始菜单） | **只立项，不动代码**，等 SE 发布稳定后再从 SE 分叉 |
| BE | `wg_sys_be` | 冻结 | 第一代，结束支持 | 仓库保留、GitHub 归档、下载页标"已停止支持"，旧 exe 不删 |
| BE-pad | `wg-sys-be-pad` | 从未发布 | 平板方向的实验分支，**从来没有对外发布过** | 不存在"结束支持"这回事：直接废弃，仓库留档即可，发布公告里一个字都不提 |

三条工程规则，避免两条线互相踩：

1. **分叉时点明确**：Wind 从 SE 发布版（`2.0.0` 打 tag 之后）复制一份起步，不在 SE 还在改桌面时开叉，否则第一周就冲突。
2. **合并单向**：SE 的 bug 修复可以 cherry-pick 到 Wind；Wind 的架构改动**禁止回灌 SE**。判断标准只有一条——改的是行为还是结构，改结构的一律留 Wind。
3. **版本谱系不混**：SE 走 `2.0.x`，Wind 走 `2.1.x`，`apps/wgver/version.js` 的 `WG_BUILD` 是唯一真源，安装器 `[about] version` 从它读，两处不许手填。

"SE 正式发布"的含义只有五条闸口，达成即发：能装、能起（无地址栏 + 单实例 + 自动拉起 8554 服务）、能卸干净、能升级、双语一致。
这五条全部落在 SE 线上，一条也不需要 Wind 参与——Wind 现在只存在于一个名字和一句话定位里。

---

## 0.1 一句话结论

---

## 0.1 一句话结论

`wildgoose_setup` 是 Windows 里的**真安装器**：把文件落到磁盘、写注册表、建开始菜单快捷方式、能进"应用和功能"卸载。
`wg_sys_se/setup/*.html` 是系统**内部**的首次开机体验：只往 `localStorage` 写 `WG_setup_language` 之类，不落任何真实文件。
两者不抢职责，接口只有三处：**安装目录布局、`startup` 指向的那个 exe、`installrun` 执行的那个 bat**。

第一版建议：`wg_sys_se` 侧做"精简载荷 + 自制 launcher.exe"，`wildgoose_setup` 只被 `--file` 调用，不改它。

它其实有**两个互不相干的用途**，进度显示方式也不该一样：

| 用途 | 装的是什么 | 进度该怎么显示 |
|---|---|---|
| 装系统 | 整个 Wildgoose SE（精简包 40–60 MB 起） | 真进度（按字节解压），够用 |
| 装大雁系统的软件 | 一个 WGAPP（几百 KB ～ 几 MB） | **假进度**（时间驱动 + 仪式感），见 §5.4 |

---

## 1. 关系：两套"安装"各管一段

| | wildgoose_setup | wg_sys_se/setup |
|---|---|---|
| 位置 | `E:\git\wildgoose_setup`（独立仓库，正在活跃开发） | 本项目 `setup/` 目录 |
| 本质 | PyInstaller 打包的 pywebview 应用（WebView2 渲染 HTML 界面） | 纯静态网页 |
| 驱动方式 | `setup.wgs` 定义文件（ini 风格）+ `assets/theme.css` | 直接改 HTML |
| 真实动作 | 解压 zip、建 `.lnk`、写 HKCU、生成 `uninstall.ps1`、执行命令 | 写 `localStorage`、翻页、播动画 |
| 产物 | `dist/WildgooseSetup.exe`（单文件，23.9 MB） | 没有任何产物，只是页面 |
| 什么时候出现 | 用户在**系统外**双击安装 | 用户装完、启动、走到"安装向导"那几页 |
| 卸载 | 应用和功能里一条记录 → `uninstall.ps1` | 不存在卸载概念 |

一次完整的生命周期应该长这样：

```
双击 WildgooseSE-Setup.exe
  → wgs 四步向导（语言 / 位置 / 进度 / 完成）
  → 解压到 %LOCALAPPDATA%\Wildgoose SE\
  → 建开始菜单 lnk（指向 launcher.exe）
  → 写 HKCU\Software\wildgoose.se + Uninstall 项
  → install.bat：停旧服务、起 wg_connect、写开机自启
  → 点"启动" → launcher.exe
      → msedge --app=file:///...\Wildgoose SE\index.html
          → index.html（3.5s 开机动画）
          → syschoice.html（系统选择）
          → setup/1~5.html（系统内的"安装向导"，可选，见 §10.3）
          → OOBE → desktop.html
```

也就是说：**wgs 负责"把它装进这台电脑"，`setup/` 负责"装完之后那一段仪式感"**。两边唯一需要对齐的是目录结构和启动命令。

---

## 2. wildgoose_setup 现在能给我什么（读代码的结论）

### 2.1 定义文件 `setup.wgs`

- `[about]` `owner` / `name` / `version` / `appid`（`appid` 相同视为同一个应用，用于覆盖判定和注册表键名）
- `[sysneed]` `low` / `high`（Windows 版本号字符串，`high` 空表示不限）/ `disk`（如 `"800","MB"`）
- `[style]` 一个 css 路径，`url()` 里的本地图片会一起打包
- `[appsfiles]` `zip`（相对 .wgs 的载荷）/ `startup`（相对安装目录的**启动 exe**）
- `[place]` `defaultplace` / `adminplace` / `linkname`
- `[appx]` `x64` / `x86`（`t`/`f`）
- `[wheninstall]` `installrun`：装完立即执行，**阻塞**，`cwd` 就是安装目录
- `[endrun]` `endrun`：点"启动/关闭"时执行，不阻塞

### 2.2 `installer/engine.py` 的落盘动作（逐条对着源码）

1. `check_environment()`：版本、位数声明、磁盘余量、载荷是否存在，全部 error 级才拦
2. `_extract()`：`zipfile` 逐成员解压，按字节推 0–96% 进度
3. `_create_shortcut()`：PowerShell + `WScript.Shell` 建 `%APPDATA%\...\Programs\<linkname>.lnk`，图标取 exe 第 0 号
4. `_write_registry()`：`HKCU\Software\<appid>`（Name/Version/Owner/InstallPath/Startup/Shortcut）+ `HKCU\Software\Microsoft\Windows\CurrentVersion\Uninstall\<appid>`（DisplayName/Version/Publisher/InstallLocation/DisplayIcon/NoModify/NoRepair/UninstallString）
5. `_write_uninstall()`：生成 `.wg_uninstall.ps1`（按 exe 名杀进程 → 删 lnk → 删两个注册表键 → 删目录）和对外入口 `uninstall.ps1`
6. `_run_command()`：`cmd.exe /c <installrun>`，`cwd=安装目录`，`CREATE_NO_WINDOW`
7. `launch()`：`Popen(startup)`，`cwd` 为 exe 所在目录

### 2.3 编译器 `build.py` 已经升级成单文件

`run_pyinstaller()` 用的是 `--onefile`，并把 `ui/`、`build_info.json`、`payload/` 全部 `--add-data` 塞进 exe；`dist/` 里只有一个 `WildgooseSetup.exe`（23.9 MB，`example.zip` 5.3 MB 在其中）。
**`README.md` 里"目前是 onedir 产物"那段已经过时**，`运行说明.md` 还按 onedir 描述 `_internal\ui` 的排查路径 —— 这是文档滞后，不是能力问题。
`.gitignore` 已忽略 `dist/`、`.build/`、`*.spec`，所以拿它出包不会在 wgs 仓库留下 git 变更。

### 2.4 自检开关

`--selftest`（解压到临时目录验证载荷）、`--uicheck`（开窗抓 title/bridge/steps 写 `%TEMP%\wildgoose_uicheck.json`）、`--no-build`（源码模式调试）、日志在 `%TEMP%\wildgoose_setup.log`。

---

## 3. 缺口：拿它装 Wildgoose SE 会卡在哪

| 需要 | 现状 | 现在的绕法 |
|---|---|---|
| 启动项是网页 | `startup` 必须是一个真实存在的 `.exe`（`_create_shortcut` 里 `if not exe.exists(): raise`） | 自制 `launcher.exe`，或等 wgs 支持 `.bat` / 带参数（→ §8 需求 1） |
| 开机自启服务 | 只有 `installrun`，没有"启动项"字段 | 把"写 `HKCU\...\Run`"塞进 `install.bat`，随 zip 交付 |
| 卸载时停服务、清 Run 项 | 只有装完的钩子，没有卸载前钩子；`uninstall.ps1` 只按 exe 名杀进程 + 删三个东西 | 在载荷里放 `uninstall_hook.bat`，但没字段调用它（→ §8 需求 3） |
| 大载荷 | `--onefile` 会把整个 payload 打进 exe，启动时全量解到 `%TEMP%\_MEIxxxx` | 只能裁载荷（→ §4），或等外置 payload（→ §8 需求 2） |
| 覆盖安装 | 主目录直接覆盖同名文件，不检测旧版本 | 先删后装由 installrun 做，或版本化目录 |
| 中文/英文两套 | 没有语言字段，界面文案在 `installer/ui` 里 | 一个语言一份 `.wgs` 出一份包 |

---

## 4. 体积是第一约束（先看数字）

本项目实测（排除 `.git`）：

| 块 | 体积 | 占比 |
|---|---|---|
| `apps/wgsysoffice` | 1130.6 MB | 82% |
| `wallpaper/` | 202.5 MB | 15% |
| `media/` | 23.9 MB | 1.7% |
| `apps/wg_connect` | 18.5 MB（3 个旧 exe 各 6.4 MB） | 1.3% |
| `setup/`（含 8 张 slide） | 5.9 MB | 0.4% |
| 前端本体（根目录 html/js/css） | 0.3 MB | — |
| **合计** | **1 382 MB / 18 022 个文件** | |

结论很直接：**全量塞进单文件 exe 不可行**（1.38 GB 的 exe，每次启动解包就是以分钟计）。三档方案：

| 档 | 装什么 | 预估包体 | 适用 |
|---|---|---|---|
| 精简包（第一版） | 前端本体 + `media` + `setup` + `ico` + `wg_connect`（只带最新一个 exe）+ 壁纸只留 2–3 张（转 webp） | 约 40–60 MB | 装机、日常使用；`wgsysoffice`、其余壁纸由应用商店装 |
| 标准包 | 精简包 + 全部壁纸（转 webp 压到 ~80 MB） | 约 120–140 MB | 想要视觉完整 |
| 完整包 | 以上 + `wgsysoffice` | 1.3 GB+ | 只能等 wgs 支持外置 payload，或者干脆不做 |

另外 `apps/wg_connect/app/windows/` 里 `0.1.1.exe`、`0.2.1.exe`、`0.3.1.exe` 三个旧包（18.5 MB）**不进载荷**，只取最新的那个；它们留在仓库里是你要的。

---

## 5. 四个核心接入决策

### 5.1 `startup` 那个 exe 怎么造

| 方案 | 做法 | 好处 | 问题 |
|---|---|---|---|
| A（推荐） | 自制 `launcher.exe`（同 wgs 技术栈：pywebview 或纯 C#/Edge WebView2），读同目录 `launcher.ini`，用 `msedge --app=file:///...` 起桌面 | 能管单实例、检测 8554 服务、失败回退默认浏览器；将来"修复/清缓存"有地方落 | 要自己打包一个 exe（约 6–10 MB，onefile） |
| B | 直接把 lnk 指向 `msedge.exe` | 零成本 | `setup.wgs` 没有"参数"字段，lnk 只能指 exe，指望不上 |
| C | 等 wgs 支持 `startup` 带参数 | 最干净 | 依赖那边开发节奏 |

A 的实现要点（写进后续任务，先不做）：

- `launcher.ini`：`entry=desktop.html`、`service=apps\wg_connect\app\windows\0.3.1.exe`、`port=8554`
- 启动顺序：检查 8554 是否已在监听 → 没有就拉起服务（`CREATE_NO_WINDOW`）→ 等 1 秒 → 起 msedge
- 单实例：`CreateMutex("Global\\WildgooseSE")`，已有实例就把窗口切到前台
- `--allow-file-access-from-files` 只在需要跨 iframe 读 DOM 时加；注意加了之后 `file://` 对 `127.0.0.1` 的 fetch 会被拦（此前踩过），所以**默认不加**，靠 `Origin: null` + 一次性 token 的现有方案
- 失败出口：Edge 不存在 → 提示 + 打开默认浏览器；服务起不来 → 照样进桌面，托盘里 Wi-Fi/蓝牙显示"获取失败…"（已有文案）

### 5.2 服务怎么跟着系统走

`install.bat`（放 zip 根目录，`[wheninstall] installrun = "install.bat"`，`cwd` 自动是安装目录）做四件事：

1. 先 `stop`：按"命令行含 `wg_connect` 且进程名不是 powershell/cmd"匹配并 `taskkill /F`（沿用你仓库里 `stop_service.bat` 的匹配逻辑，别按 `python*` 抓，抓不到 `0.3.1.exe`）
2. 把 `apps\wg_connect\app\windows\0.3.1.exe` 复制到 `bin\wg_connect.exe`（避免版本升级时被旧名困住）
3. 起一次，确认 8554 起来（`curl`/`Test-NetConnection`），失败就写日志不阻断安装
4. `HKCU\Software\Microsoft\Windows\CurrentVersion\Run` 写 `WildgooseSEConnect = "...\bin\wg_connect.exe"`

卸载时对应要清 Run 项和进程 —— 现在没有钩子字段，见 §8 需求 3。

### 5.3 目录与注册表契约

- 安装目录：`%LOCALAPPDATA%\Wildgoose SE\`（默认），管理员安装走 `C:\Program Files\Wildgoose SE\`
- **载荷内部结构必须原样保留**：`apps/`、`media/`、`wallpaper/`、`ico/`、`setup/` 与根目录 html 的相对路径全是写死的，任何重排都会把 iframe、CSS、图标打断
- `appid = "wildgoose.se"`（英文包 `wildgoose.se.en`，同一份代码不同 appid 才能并存）
- `HKCU\Software\wildgoose.se` 只放 wgs 写的六个值（Name/Version/Owner/InstallPath/Startup/Shortcut），**系统的偏好继续留在 `localStorage`**，两边不要互相读写
- `version` 单一真源：`apps/wgver/version.js` 的 `WG_BUILD` → 打包脚本读出来写进 `.wgs` 的 `[about] version`，禁止手填两份

### 5.4 装大雁系统的软件时，进度是假的

**现状两处都难看：**

- 系统内：`apps/appstore` 的 `installApp(id)` 直接写一条 `localStorage` 记录，然后 `WGUI.alert("已安装！")`、`"安装成功，重启桌面生效"`。零进度、零画面，点一下就没有了。
- wgs 里：进度是**真字节进度**。`engine._extract()` 每解压完一个成员就 `progress(96% 以内)`，`wizard.js` 的 `window.wgProgress` 原样照抄。载荷只有几百 KB～几 MB 时，进度会在 0.2 秒内从 0 冲到 96%，然后卡在"收尾 / 创建快捷方式 / 写入注册表"原地不动——比不动还难受。

**假进度的做法（一套逻辑，两处可复用）：**

```
显示值 = max(真实百分比, 缓动(elapsed))
```

- 时间基准：按载荷大小估一个"演完"的时长（应用包 3–5 秒，系统包 20–40 秒）
- 缓动曲线：分段（快起步 → 中间匀速 → 末尾收窄），最后 1% 故意拖一下再跳 100
- 字幕：轮播"正在写入文件 X""正在创建快捷方式""正在登记注册表"，和 `setup/5.html` 的 10 张 slide 同一套视觉语言（`setup/wizard.css` 的 `install-progress` / `install-step-*` 组件族）
- 真实进度只当"下限"和"完成信号"：真实先到 100 才允许显示 100，避免装失败却显示完成
- 失败就停在当前值 + 红字，不回退

**两个落点，先做哪个有讲究：**

| 落点 | 动谁 | 什么时候用 |
|---|---|---|
| 系统内 `apps/appstore` | 只动本仓库：把"点安装 → alert"换成 `安装中` 视图 + 假进度 → 完成页 | **先做这个**，用户能看到的就是这里 |
| wgs `installer/ui/wizard.js` + `[progress]` 字段 | 要动 `wildgoose_setup`（§8 需求 7） | 等真要把某个应用打成独立 `.exe` 安装包分发时再做 |

两个落点共用同一套 CSS（`setup/wizard.css` 的 `install-*` 组件族），所以先做系统内那套，将来搬进 wgs 是复制而不是重写。

---

## 6. 谁来负责打包：两条路线

| 路线 | 描述 | 判断 |
|---|---|---|
| **1（本计划采用）** | 本项目新增 `dist/` 打包链路：`build_package.py` 收集清单 → 裁剪 → 生成 zip → 生成 `setup.wgs` → 调 `E:\git\wildgoose_setup\build.py --file ...` 出 exe | wgs 保持通用，本项目自己掌握清单、版本、裁剪策略 |
| 2（不做） | 把 Wildgoose SE 做成 wgs 仓库里的一个内置 profile / 示例 | 会把产品逻辑塞进工具仓库，wgs 还要独立发展，耦合后每次改都要跨仓库 |

路线的实质是：**wgs 是通用工具，SE 是产品；产品侧负责"装什么"，工具侧负责"怎么装"**。这也是"先不给那边改东西"的落点 —— 第一版完全靠 wgs 现有字段就能跑通（除 §8 的三条需求）。

---

## 7. 分阶段落地（每阶段可单独验收）

### 阶段 0：冒烟验证（不改 wgs 一个字节）

- 在 `wg_sys_se\dist\` 手写一份 `setup.wgs`，`zip` 先指 `example.zip` 那类小载荷，`startup` 指一个真 exe
- `py -3.10 build.py --file E:\git\wg_sys_se\dist\setup.wgs --no-run --console`
- 验收：能出 exe、能装、能建 lnk、应用和功能里能看到、能卸干净；确认 `--file` 接受仓库外路径（源码里 `parse_wgs(path)` 是按传入路径解析的，载荷 zip 路径相对 `.wgs` 所在目录，理论上可行，需实测）
- 注意：产物会写进 wgs 的 `dist/`、`.build/`（都在它的 `.gitignore` 里，不会脏它仓库）

### 阶段 1：精简载荷

- `dist/build_package.py`：文件清单（白名单，别用 `Get-ChildItem` 全量扫）、裁剪规则（壁纸转 webp、`wg_connect` 只留最新、排除 `.git`/`build`/`__pycache__`）
- 生成 `payload\wildgoose-se.zip`，打表核对体积
- 验收：解压后 `desktop.html` 直接双击能开、`apps/` 下 iframe 全部正常、Wi-Fi/蓝牙/电池面板仍能连 8554

### 阶段 1b：应用安装的假进度（不依赖 wgs）

- 只动本仓库：`apps/appstore` 的 `installApp(id)` 改成"进入 `安装中` 视图 → 假进度跑 3–5 秒（复用 `setup/wizard.css` 的 `install-*` 组件族）→ 完成页 → 再写记录 / 提示重启桌面"
- 黑白两版一起改（`white.html` / `black.html` 各自现在都有一份 `installApp`）
- 验收：断网也能演完；中途点取消不写记录；失败停在当前值并给红字；两个主题下样式一致

### 阶段 2：launcher + install.bat

- `wg_launcher`（先做 A 方案）、`launcher.ini`、`install.bat`、`uninstall_hook.bat`（先放着，等钩子字段）
- 验收：装完点开始菜单图标 → 3.5 秒开机动画 → `syschoice` → 桌面；关掉服务后再点，能自动把服务拉起来

### 阶段 3：卸载与升级

- 依赖 §8 需求 3、4；之前先用 `installrun` 里的"先删后装"和 `uninstall_hook.bat` 手工兜
- 验收：应用和功能里卸载后无残留（Run 项、服务进程、目录、lnk）；同 appid 重装能覆盖且版本号变化可见

### 阶段 4：双语与版本真源

- 中文包 / 英文包（`en-us` 目录）各一份 `.wgs`，`appid` 加 `.en`
- `version` 从 `version.js` 读
- 验收：两个包装在同一台机器上互不干扰；`WG_BUILD` 与安装器显示一致

---

## 8. wgs 侧需求登记（只记，不改）

| # | 需求 | 为什么 | 现在怎么绕 |
|---|---|---|---|
| 1 | `startup` 支持带参数或 `.bat`/`.cmd` | 网页系统没有天然 exe，靠 launcher 垫一层 | 自制 launcher.exe |
| 2 | `payload` 支持外置（exe 旁边放 `payload\`，或分卷） | 载荷一旦上 100 MB，`--onefile` 每次启动解包就是灾难 | 裁载荷到 60 MB 以内 |
| 3 | `[whenuninstall]` 卸载前命令 | 要停 8554 服务、清 `HKCU\...\Run`、删 `%LOCALAPPDATA%` 下缓存，`uninstall.ps1` 只认 exe 名 | 卸载后手动清，或先删后装求个心理安慰 |
| 4 | 同 `appid` 覆盖安装的版本检测（升级/修复） | 现在直接覆盖同名文件，旧版残留文件会一直躺着 | 版本化目录 + installrun 里删旧 |
| 5 | 界面文案语言字段 | 中文包/英文包现在只能一个语言一份 `installer/ui` | 两份 `.wgs` + 两份包 |
| 6 | `HKLM` / 管理员安装 | 现在写死 `HKCU`，`adminplace` 只是路径 | 只在 `%LOCALAPPDATA%` 装 |
| 7 | `[progress] mode = "fake"` + `min_seconds` / `slides` | 小载荷上真实字节进度会瞬间冲到 96% 然后僵住，装应用时观感极差（§5.4） | 系统内自己画假进度，wgs 保持真进度 |

这六条都不影响第一版落地，属于"wgs 长大之后自然会遇到"的东西，等那边节奏到了再谈。

---

## 9. 风险清单

1. **单文件冷启动**：payload 越大，每次双击解包越慢（PyInstaller onefile 全解到 `%TEMP%\_MEIxxxx`）。这是不把 1.3 GB 塞进去的核心理由
2. **未签名**：SmartScreen 首次拦，测试期选"仍要运行"；长期要签
3. **`file://` 与服务的跨域**：现有 `Origin: null` + 一次性 token 已解决；但**装到别的目录**后 `Origin` 仍是 `null`，理论上不受影响，实测要覆盖 `%LOCALAPPDATA%`、`Program Files`、含中文用户名三种路径
4. **`--allow-file-access-from-files`**：只在需要读 iframe DOM 时加；加了以后 `file://` 页面 fetch `127.0.0.1` 会被拦（此前无头验证踩过），别写进 launcher 默认参数
5. **卸载杀进程**：`uninstall.ps1` 按 `<startup 的 exe 名>` 杀进程。如果 startup 是 `msedge.exe`，等于去杀浏览器 —— 必须靠 launcher 命名（`wg_launcher.exe`）避开
6. **端口 8554 双进程**：`allow_reuse_address` 让两个服务能同绑，历史上出现过"重启了还是旧 caps"。install.bat 必须先确认旧进程死透
7. **中文用户名 / 空格路径**：`%LOCALAPPDATA%` 常见 `C:\Users\用户名\...`，所有 bat 里要引号 + `chcp` 处理；wgs 的 PowerShell 脚本已按单引号转义做过
8. **en-us 分叉漂移**：本轮所有改动（Wi-Fi 面板、蓝牙面板、电池、下载链接 0.3.1）都还没同步到 `en-us`，打包前要一次对齐

---

## 10. 待拍板（有默认建议）

1. **第一版载荷档位**：建议精简包（40–60 MB），`wgsysoffice` 与多余壁纸交给应用商店
2. **启动器**：建议方案 A（自制 launcher.exe），现在就写 ini + 单实例 + 服务探测
3. **系统内的 `setup/1~5.html` 留不留**：真实安装已经由 wgs 做了进度，进入系统后再走一遍"假安装进度"会显得重复。建议保留页面但**默认跳过**（`syschoice` → 直接 OOBE），由 `localStorage` 开关决定要不要演一遍
4. **`appid` 命名**：建议 `wildgoose.se` / `wildgoose.se.en`
5. **安装目录**：建议默认 `%LOCALAPPDATA%\Wildgoose SE\`，管理员安装才用 `Program Files`
6. **假进度先落在哪**：建议先在系统内 `apps/appstore` 把"点安装 → 立刻 alert"换成"安装中视图 + 假进度 → 完成页"（不动 wgs）；wgs 的 `[progress] mode` 字段等真要给单个应用出 exe 包时再提

---

写完了。下一步等你定 §10 的 1、2 两条，我再动 `dist/` 打包链路；`wildgoose_setup` 那边在 §8 的三条需求落地前，一律只读调用。
