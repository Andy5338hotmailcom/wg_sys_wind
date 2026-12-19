# 自定义指针（pointer）

从你下载目录里那套 `.cur` 提取位图，重做成一套 16 个状态的指针，用 **隐藏系统指针 + DOM 图层自绘** 落地。
外观是「白填充 + 黑色细描边」，浅底深底都读得出来，所以只用一套，不再分深浅。

## 文件

| 文件 | 用途 | 热点（32 画布） |
| --- | --- | --- |
| `cur/arrow.png` | 默认箭头 | 3, 9 |
| `cur/link.png` | 可点击（手型） | 12.3, 7 |
| `cur/text.png` | 文本选择（I 形） | 15.7, 15.7 |
| `busy.svg` | 忙碌转圈，1 秒一圈（SMIL，位图转不起来所以留着 SVG） | 16, 16 |
| `cur/help.png` | 帮助（箭头 + ?） | 3, 9 |
| `cur/notallowed.png` | 禁止 | 15.7, 15.7 |
| `cur/crosshair.png` | 十字定位 | 15.7, 15.7 |
| `cur/move.png` | 四向移动 | 15.7, 15.7 |
| `cur/ew.png` | 横向拉伸（左右分体箭头） | 15.7, 15.7 |
| `cur/ns.png` | 纵向拉伸（上下分体箭头） | 15.7, 15.7 |
| `cur/nwse.png` | 斜向 ↖↘ | 15.7, 15.7 |
| `cur/nesw.png` | 斜向 ↗↙ | 15.7, 15.7 |
| `cur/pen.png` | 手写（铅笔） | 5, 7 |
| `cur/person.png` | 人员 | 10.3, 7 |
| `cur/pin.png` | 固定 | 10.3, 7 |
| `cur/up.png` | 上箭头 / 备选 | 16, 4 |
| `cur/32/*.png` | 同上的 32px 版，CSS `cursor` 兜底用 | — |
| `cursor.js` | 自绘指针引擎（推荐） | — |
| `pointer.css` | CSS 版变量与工具类（兜底/无 JS 环境） | — |
| `demo.html` | 交互演示，含忙碌开关、主题切换 | — |
| `preview.html` | 全部 16 个状态静态预览 | — |

## 用法 B：自绘指针（推荐）

```html
<link rel="stylesheet" href="pointer/pointer.css">   <!-- 可选，仅当 JS 失效时兜底 -->
<script src="pointer/cursor.js" defer></script>
```

引入后系统指针被 `cursor: none` 隐藏，页面上看到的是图层里的位图（96px 源，32px 显示，高分屏 3 倍不糊）。语义自动判定：

| 命中的元素 | 变成 |
| --- | --- |
| `button` / `a[href]` / `label[for]` / `select` / `[role="button"]` / `[onclick]` | 手型 `link` |
| 文本类 `input` / `textarea` / `[contenteditable]` | `text` |
| `:disabled` / `[aria-disabled="true"]` | `notallowed` |
| 其他 | `arrow` |

手动指定优先级最高，写在任意祖先上即可：

```html
<div data-cursor="move">拖这块</div>
<button data-cursor="ew">横向调整</button>
<button data-cursor="help">这里是帮助</button>
```

可用的 `data-cursor` 值：`arrow` `link` `text` `busy` `help` `notallowed` `crosshair`
`move` `ew` `ns` `nwse` `nesw` `pen` `person` `pin` `up`，外加 `default`（等同 `arrow`）。

JS 接口：

```js
WGCursor.busy(true);         // 忙碌转圈（真的会转）
WGCursor.busy(false);        // 停下
WGCursor.set("crosshair");   // 临时指定，下一次移动重新自动判定
WGCursor.refresh();          // 布局大改（弹窗、切页）后重新判定一次
WGCursor.destroy();          // 拆图层，还原系统指针
```

已经处理掉的细节：

- 位置用 `requestAnimationFrame` 合并成每帧一次 `translate3d`，不随 `pointermove` 逐条改样式。
- 鼠标离开窗口、`window.blur` 时图层自动隐藏，不会在屏幕角落留一个僵住的箭头。
- 按下时图标缩到 0.94，给一点点击反馈。
- 触屏设备（`pointer: fine` 不匹配）直接不启用。

## 用法 A：纯 CSS（无 JS 兜底）

```css
body { cursor: var(--wg-cursor-arrow); }
a, .btn { cursor: var(--wg-cursor-link); }
input, textarea { cursor: var(--wg-cursor-text); }
```

```css
cursor: url("pointer/cur/32/arrow.png") 3 9, default;
```

## 关于格式

- 位图是 96×96（原 `.cur` 里的最大帧），四帧里取了最大那张；PNG 是静态的，动画只能在图层里做。
- `busy` 没有对应 `.cur`，沿用之前的 SVG 蓝弧，1 秒一圈。
- 想加光标：把 32px 与 96px 两版放进 `cur/` 与 `cur/32/`，在 `cursor.js` 的 `CFG` 里加一行（`file` 指向 96px 版，`hx/hy` 是 ÷3 后的热点），再在 `pointer.css` 补一个变量。

## iframe / 应用窗口

**`file://` 直接双击打开时，父文档读不到 iframe 的文档**（每个文件都是 `origin: null`，控制台会报 `Blocked a frame with origin "null"`）。所以网页版走的是「应用页面自己引、父文档让位」这条：

应用页面（`apps/**`、`setup/**` 以及 `wifi/bluetooth/time/startmenu/logout/restart/shutdown/passworderror` 共 68 个页面）已经批量加好：

```html
<link rel="stylesheet" href="../../pointer/pointer.css">
<script src="../../pointer/cursor.js" defer></script>
```

父文档检测到 iframe 文档带 `data-wg-cursor-self` 就只隐藏自己的图层、不再重复画；读不到（file:// 或跨源）时同样让位。新增应用页面记得照样加这两行，路径按目录深度写。

跑在 HTTP 服务上（`wg_main` 的 `https://wg.local`）时这套逻辑同样成立，不需要改任何东西。

### 排障

```js
WGCursor.frames()
```

每个 iframe 返回 `父接管` / `子自绘` / `跨源，读不到` / `文档未就绪`。file:// 下看到 `跨源，读不到` 是正常的，靠子页面自绘就行。

## 尺寸

图层里按 32px 显示，对应 Windows 100% 指针尺寸；150%／200% 时浏览器会把图放大，因为源图是 96px，放大到 48／64 仍然清晰。
