# 自定义指针（pointer）

参考 Windows 11 指针风格自绘的一套 SVG 指针，供桌面和窗口页面使用。

## 文件

| 文件 | 用途 | 热点 |
| --- | --- | --- |
| `arrow.svg` | 默认箭头 | 7, 3 |
| `link.svg` | 可点击（手型） | 10, 3 |
| `text.svg` | 文本选择（I 形） | 16, 16 |
| `busy.svg` | 忙碌转圈，1 秒一圈 | 16, 16 |
| `move.svg` | 可移动（四向箭头） | 16, 16 |
| `notallowed.svg` | 禁止 | 16, 16 |
| `crosshair.svg` | 十字定位 | 16, 16 |
| `ew-resize.svg` | 横向拉伸 | 16, 16 |
| `ns-resize.svg` | 纵向拉伸（由 ew 旋转而来） | 16, 16 |
| `pointer.css` | 变量 + 工具类 | — |
| `preview.html` | 预览页，浅底深底各一份 | — |

## 用法

```html
<link rel="stylesheet" href="pointer/pointer.css">
```

```css
body { cursor: var(--wg-cursor-arrow); }
a, .btn { cursor: var(--wg-cursor-link); }
input, textarea { cursor: var(--wg-cursor-text); }
```

或直接写字面量（热点写在 url 后面，空格分隔）：

```css
cursor: url("pointer/arrow.svg") 7 3, default;
cursor: url("pointer/link.svg") 10 3, pointer;
cursor: url("pointer/notallowed.svg") 16 16, not-allowed;
```

末尾那个原生关键字是兜底：SVG 加载失败或浏览器不支持时退回系统指针。

## 关于转圈

`busy.svg` 用的是 SMIL `animateTransform`，直接当图片显示会旋转；但当 **CSS cursor** 用时浏览器只栅格化第一帧，指针不会转。要让指针真的转，需要一层跟随鼠标的 DOM 图层：

```html
<div id="wg-cursor"><img src="pointer/busy.svg" alt=""></div>
```

```css
#wg-cursor {
    position: fixed;
    left: 0;
    top: 0;
    width: 32px;
    height: 32px;
    pointer-events: none;
    z-index: 2147483647;
    transform: translate(-50%, -50%);
}
```

```js
document.addEventListener("pointermove", e => {
    wgCursor.style.left = e.clientX + "px";
    wgCursor.style.top = e.clientY + "px";
});
```

图层里是真正的 SVG 文档，动画生效，转圈就动起来了。忙碌状态就是切这层的 `img.src`，而不是换 `cursor`。

## 画法约定

- 白色实心 + `#1B1B1B` 描边（描边宽度 1.5–2.4，小图形更粗），深浅底都能辨。
- `link.svg` 用「先画粗描边、再盖白色实心」的叠法，多个圆角矩形拼出来的联合轮廓不会露出内部接缝。
- 画布统一 32×32。

## 尺寸

32×32 对应 Windows 的 100% 指针尺寸；150%／200% 要另出 48／64 的版本，别直接放大位图。
