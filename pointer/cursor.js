/*
 * wg-cursor：隐藏系统指针，用 DOM 图层自绘指针。
 * 图标是 pointer/cur/ 里的 96px 位图（从 .cur 提取），图层里按 32px 显示；
 * busy 仍然是 SVG，因为位图转不起来。
 *
 * 用法：
 *   <link rel="stylesheet" href="pointer/pointer.css">   <!-- 可选，仅作兜底 -->
 *   <script src="pointer/cursor.js" defer></script>
 *
 * 手动控制：
 *   WGCursor.set("move")       // 临时指定，下一次 pointermove 重新自动判定
 *   WGCursor.busy(true)        // 忙碌转圈，false 恢复
 *   WGCursor.destroy()         // 拆掉图层、还原系统指针
 */
(function () {
    "use strict";

    if (window.WGCursor) return;

    // 触屏设备没有光标形状可看，缩放三角提示要留着（样式里挂 wg-touch 恢复）
    try {
        if (navigator.maxTouchPoints > 0) {
            document.documentElement.classList.add("wg-touch");
        }
    } catch (error) { /* 老浏览器没有 maxTouchPoints，忽略 */ }

    if (!window.matchMedia || !window.matchMedia("(pointer: fine)").matches) return;

    // 打了这个标记，说明这个文档自己带了指针引擎，父文档别再接管
    if (document.documentElement) {
        document.documentElement.setAttribute("data-wg-cursor-self", "1");
    }

    var script = document.currentScript;
    var BASE = script && script.src ? new URL(".", script.src).href : "";

    /* 自报家门：跨源（file:// 每个文件都是 opaque origin）时父文档读不到子文档，
       只能靠子页主动说一句"我这个文档自己有指针引擎，你别画了" */
    try {
        if (window.parent && window.parent !== window) {
            window.parent.postMessage({ __wgCursor: "self" }, "*");
        }
    } catch (error) { /* 父页不存在就算了 */ }

    /* 位图来自下载目录的 .cur，96×96 四帧，图层里按 32px 显示（3 倍，高分屏也清晰）
       热点 = 原 .cur 热点 ÷ 3 */
    var CFG = {
        arrow: { file: "cur/arrow.png", hx: 3, hy: 9 },
        link: { file: "cur/link.png", hx: 12.3, hy: 7 },
        text: { file: "cur/text.png", hx: 15.7, hy: 15.7 },
        busy: { file: "busy.svg", hx: 16, hy: 16 },
        help: { file: "cur/help.png", hx: 3, hy: 9 },
        notallowed: { file: "cur/notallowed.png", hx: 15.7, hy: 15.7 },
        crosshair: { file: "cur/crosshair.png", hx: 15.7, hy: 15.7 },
        move: { file: "cur/move.png", hx: 15.7, hy: 15.7 },
        ew: { file: "cur/ew.png", hx: 15.7, hy: 15.7 },
        ns: { file: "cur/ns.png", hx: 15.7, hy: 15.7 },
        nwse: { file: "cur/nwse.png", hx: 15.7, hy: 15.7 },
        nesw: { file: "cur/nesw.png", hx: 15.7, hy: 15.7 },
        pen: { file: "cur/pen.png", hx: 5, hy: 7 },
        person: { file: "cur/person.png", hx: 10.3, hy: 7 },
        pin: { file: "cur/pin.png", hx: 10.3, hy: 7 },
        up: { file: "cur/up.png", hx: 16, hy: 4 }
    };

    var CLICKABLE = 'a[href],area[href],button,summary,select,label[for],' +
        'input[type="button"],input[type="submit"],input[type="reset"],input[type="checkbox"],' +
        'input[type="radio"],input[type="file"],[role="button"],[role="link"],[role="tab"],' +
        '[role="menuitem"],[onclick]';
    var TEXTUAL = 'textarea,input:not([type]),input[type="text"],input[type="password"],' +
        'input[type="search"],input[type="email"],input[type="number"],input[type="tel"],' +
        'input[type="url"],[contenteditable=""],[contenteditable="true"]';
    var DEAD = 'button:disabled,input:disabled,select:disabled,[aria-disabled="true"]';

    var layer = null;
    var img = null;
    var styleEl = null;
    var current = "";
    var state = "arrow";
    var busy = false;
    var visible = false;
    var overFrame = false;
    var x = -100;
    var y = -100;
    var queued = false;
    var pressed = false;
    var pressCursor = "";   // 按下时判定的指针形状，整个拖动过程锁定，别中途变回箭头

    function preload() {
        Object.keys(CFG).forEach(function (key) {
            var el = new Image();
            el.src = BASE + CFG[key].file;
        });
    }

    function ensureLayer() {
        if (layer) return;

        styleEl = document.createElement("style");
        styleEl.textContent =
            "html.wg-cursor-on,html.wg-cursor-on *{cursor:none !important}" +
            "#wg-cursor-layer{position:fixed;left:0;top:0;width:0;height:0;z-index:2147483647;" +
            "pointer-events:none;will-change:transform;contain:layout style}" +
            "#wg-cursor-layer img{position:absolute;width:32px;height:32px;display:block;" +
            "pointer-events:none;user-select:none;-webkit-user-drag:none;" +
            "transition:transform .08s ease-out}" +
            ".app-window.maximized .wg-resize-zone,.app-window.fullscreen .wg-resize-zone{display:none}";
        document.head.appendChild(styleEl);

        layer = document.createElement("div");
        layer.id = "wg-cursor-layer";
        layer.setAttribute("aria-hidden", "true");

        img = document.createElement("img");
        img.alt = "";
        img.width = 32;
        img.height = 32;
        img.draggable = false;
        img.style.visibility = "hidden";

        layer.appendChild(img);
        document.documentElement.appendChild(layer);
        document.documentElement.classList.add("wg-cursor-on");
    }

    function paint(name) {
        var conf = CFG[name] || CFG.arrow;
        var src = BASE + conf.file;
        state = CFG[name] ? name : "arrow";
        if (current === src) return;
        current = src;
        img.src = src;
        img.style.marginLeft = (-conf.hx) + "px";
        img.style.marginTop = (-conf.hy) + "px";
    }

    /* 窗口右/下边缘 8px 和右下角 18px 原本压在跨源 iframe 上，父文档收不到 hover，
       光标只好听子页的。铺几块透明热区把指针留在父文档里，自绘指针才画得准 */
    function installResizeZones(win) {
        if (!win || win.__wgZones || !win.appendChild) return;
        win.__wgZones = true;
        // 热区统一 8px：和 desktop.js 的边缘判定阈值一致，角上就不会出现「只认一个方向」的死角
        var corner = 8;
        var defs = [
            ["wg-rz-e", "position:absolute;right:0;top:0;bottom:" + corner + "px;width:8px;z-index:4;background:transparent"],
            ["wg-rz-s", "position:absolute;left:0;bottom:0;right:" + corner + "px;height:8px;z-index:4;background:transparent"],
            ["wg-rz-se", "position:absolute;right:0;bottom:0;width:" + corner + "px;height:" + corner + "px;z-index:4;background:transparent"]
        ];
        for (var i = 0; i < defs.length; i++) {
            var zone = document.createElement("div");
            zone.className = "wg-resize-zone " + defs[i][0];
            zone.setAttribute("aria-hidden", "true");
            zone.setAttribute("style", defs[i][1]);
            win.appendChild(zone);
        }
    }

    function ensureResizeZones() {
        var wins = document.querySelectorAll(".app-window");
        for (var i = 0; i < wins.length; i++) installResizeZones(wins[i]);
    }

    /* 窗口缩放：桌面给的是右下角 18px 手柄 + 右/下 8px 边缘（desktop.js 的 enableWindowResize 口径），
       这里用同一套规则返回对应的双向箭头，别让它一直是普通箭头 */
    function resizeCursorAt(px, py) {
        var el = null;
        try {
            el = document.elementFromPoint(px, py);
        } catch (error) {
            return null;
        }
        if (!el || !el.closest) return null;
        if (el.closest(".wg-rz-se") || el.closest(".window-resize-handle")) return "nwse";
        if (el.closest(".wg-rz-e")) return "ew";
        if (el.closest(".wg-rz-s")) return "ns";
        var win = el.closest(".app-window");
        if (!win || win.classList.contains("maximized") || win.classList.contains("fullscreen")) return null;
        var rect = win.getBoundingClientRect();
        var corner = 18;
        var edge = 8;
        if (px > rect.right - corner && py > rect.bottom - corner) return "nwse";
        if (px > rect.right - edge) return "ew";
        if (py > rect.bottom - edge) return "ns";
        return null;
    }

    function resolve(target) {
        if (busy) return "busy";
        if (pressed && pressCursor) return pressCursor;
        if (!target || target.nodeType !== 1) return "arrow";

        var forced = target.closest("[data-cursor]");
        if (forced) {
            var value = forced.getAttribute("data-cursor");
            if (CFG[value]) return value;
            if (value === "default") return "arrow";
        }
        var edgeCursor = resizeCursorAt(x, y);
        if (edgeCursor) return edgeCursor;
        if (target.closest(DEAD)) return "notallowed";
        if (target.closest(TEXTUAL)) return "text";
        if (target.closest(CLICKABLE)) return "link";
        return "arrow";
    }

    function place() {
        queued = false;
        if (!layer) return;
        layer.style.transform = "translate3d(" + x + "px," + y + "px,0)";
        if (visible && img.style.visibility !== "visible") {
            img.style.visibility = "visible";
        } else if (!visible && img.style.visibility !== "hidden") {
            img.style.visibility = "hidden";
        }
    }

    function schedule() {
        if (!queued) {
            queued = true;
            requestAnimationFrame(place);
        }
    }

    function onMoveAt(px, py, target) {
        x = px;
        y = py;
        visible = true;
        overFrame = false;
        paint(resolve(target));
        // 可见性和首次落点同步给，别等下一帧，免得闪一下系统指针
        if (img && img.style.visibility !== "visible") img.style.visibility = "visible";
        if (layer && !layer.style.transform) {
            layer.style.transform = "translate3d(" + x + "px," + y + "px,0)";
        }
        schedule();
    }

    function onMove(event) {
        var target = event.target;
        // 松手事件要是落在跨源 iframe 里，父文档收不到，这里用按键状态兜底复位
        if (pressed && !event.buttons) onUp();
        // 指针压在 iframe 上时父文档偶尔也会收到 move；确认子页自己在画才让位。
        // 按住拖拽时一律由父层画：窗口在动，子页坐标系是死的，让位就会卡住
        if (target && target.tagName === "IFRAME" && !pressed && shouldGiveWay(target)) {
            overFrame = true;
            onLeave();
            return;
        }
        onMoveAt(event.clientX, event.clientY, target);
    }

    /* ---- iframe：仍然只有父文档这一个图层，把子文档的事件接进来 ----
       子文档里塞一个 cursor:none 的样式，事件用子文档坐标 + iframe 偏移换算成父文档坐标 */
    function styleDoc(doc) {
        if (!doc || !doc.documentElement || doc.documentElement.__wgStyled) return;
        try {
            var s = doc.createElement("style");
            s.textContent = "html,html *{cursor:none !important}";
            (doc.head || doc.documentElement).appendChild(s);
            doc.documentElement.__wgStyled = true;
        } catch (error) { /* 跨源就算了 */ }
    }

    /* 判定 iframe 归谁管。必须每次现判：iframe 一开始是 about:blank（跟父同源，
       看着"能读"），导航到目标页之后才变成跨源（file:// 下每个文件都是 opaque origin），
       绑定时判一次会被这个中间状态骗过去 */
    function refreshFrameMode(frame) {
        var doc = null;
        try {
            doc = frame.contentDocument;
        } catch (error) {
            // 跨源：只能靠子页自己 postMessage 报过到才能确认它在画
            frame.__wgMode = frame.__wgSelf ? "self" : "unknown";
            return frame.__wgMode;
        }
        if (!doc || !doc.documentElement) {
            frame.__wgMode = frame.__wgSelf ? "self" : "unknown";
            return frame.__wgMode;
        }
        var url = "";
        try {
            url = doc.URL || "";
        } catch (error) {
            frame.__wgMode = frame.__wgSelf ? "self" : "unknown";
            return frame.__wgMode;
        }
        if (!url || url === "about:blank") {
            frame.__wgMode = null;      // 还在空文档阶段，别急着定，等 load 再判
            return "loading";
        }
        var self = false;
        try {
            self = !!doc.documentElement.getAttribute("data-wg-cursor-self");
        } catch (error) {
            self = true;                // 属性都读不到，说明还是跨源
        }
        if (self) frame.__wgSelf = true;
        frame.__wgMode = self ? "self" : "parent";
        return frame.__wgMode;
    }

    /* 只有确认"子页自己在画"才让位。unknown（跨源又没报到）时父层继续画，
       宁可短暂两个箭头，也不能一个都没有 */
    function shouldGiveWay(frame) {
        return refreshFrameMode(frame) === "self";
    }

    function hideIfUnowned(target) {
        if (!target || target.tagName !== "IFRAME") return;
        if (pressed) return;            // 拖拽中不让位，窗口在动
        if (!shouldGiveWay(target)) return;
        overFrame = true;
        onLeave();
    }

    /* 指针进到 iframe 里，父文档就收不到 pointermove 了，本图层必须让位，否则会僵在原地 */
    function watchFrame(frame) {
        if (frame.__wgWatch) return;
        frame.__wgWatch = true;
        var giveWay = function () {
            if (!shouldGiveWay(frame)) return;
            overFrame = true;
            onLeave();
        };
        frame.addEventListener("pointerenter", giveWay, true);
        frame.addEventListener("mouseenter", giveWay, true);
        frame.addEventListener("pointerover", giveWay, true);
    }

    /* 坐标换算：窗口会被拖动、缩放、最大化，所以偏移必须每次现算，不能绑定时缓存 */
    function toViewport(frame, cx, cy) {
        var x = cx;
        var y = cy;
        var el = frame;
        while (el) {
            var rect;
            try {
                rect = el.getBoundingClientRect();
            } catch (error) {
                break;
            }
            var w = el.offsetWidth || rect.width;
            var k = w ? rect.width / w : 1;          // 桌面若对窗口做了缩放，这里一并吃掉
            x = x * k + rect.left + (el.clientLeft || 0) * k;
            y = y * k + rect.top + (el.clientTop || 0) * k;
            el = el.ownerDocument && el.ownerDocument.defaultView
                ? el.ownerDocument.defaultView.frameElement
                : null;
        }
        return { x: x, y: y };
    }

    function bindFrame(frame) {
        var mode = refreshFrameMode(frame);
        if (mode !== "parent") return;   // 子页自己画 / 还在加载，都不接管

        var doc = null;
        try {
            doc = frame.contentDocument;
        } catch (error) {
            return;
        }
        if (!doc || !doc.documentElement) return;

        var rec = frame.__wgRect;
        if (!rec || rec.doc !== doc) {
            // 首次绑定，或 iframe 换过 src（元素还在、文档已经换了）——都得重新接
            frame.__wgRect = { doc: doc };
            frame.__wgMode = "parent";
            // 用捕获阶段，应用里 stopPropagation 也拦不住
            doc.addEventListener("pointermove", function (event) {
                var p = toViewport(frame, event.clientX, event.clientY);
                onMoveAt(p.x, p.y, event.target);
            }, { capture: true, passive: true });
            doc.addEventListener("pointerdown", function (event) {
                var p = toViewport(frame, event.clientX, event.clientY);
                onMoveAt(p.x, p.y, event.target);
                onDown(event);
            }, true);
            doc.addEventListener("pointerup", onUp, true);
            doc.addEventListener("pointerover", function (event) {
                hideIfUnowned(event.target);
            }, true);
            doc.addEventListener("load", function (event) {
                var target = event.target;
                if (target && target.tagName === "IFRAME") scanFrames(doc);
            }, true);
            doc.addEventListener("mouseleave", onLeave, false);
        }

        styleDoc(doc);
        scanFrames(doc);
    }

    function scanFrames(doc) {
        var frames;
        try {
            frames = doc.getElementsByTagName("iframe");
        } catch (error) {
            return;
        }
        for (var i = 0; i < frames.length; i++) {
            // iframe 本体也压一层 cursor:none，窗口边缘附近别漏出系统光标
            if (frames[i].style && frames[i].style.cursor !== "none") frames[i].style.cursor = "none";
            watchFrame(frames[i]);
            bindFrame(frames[i]);
        }
        ensureResizeZones();
    }

    function bindFrames() {
        // iframe 换 src 会重建文档，加载完成后重新接一次
        document.addEventListener("load", function (event) {
            var target = event.target;
            if (target && target.tagName === "IFRAME") scanFrames(document);
        }, true);

        // 指针进入没接管的 iframe（跨源 / file://）时父文档收不到事件，先把图层藏起来
        document.addEventListener("pointerover", function (event) {
            hideIfUnowned(event.target);
        }, true);

        // 兜底：指针离开本文档时 relatedTarget 为空。拖窗口、切窗口都会触发，
        // 所以必须用最后坐标做一次命中测试，确认真压在 iframe 上才让位
        document.addEventListener("pointerout", function (event) {
            if (event.relatedTarget) return;
            var hit = null;
            try {
                hit = document.elementFromPoint(x, y);
            } catch (error) {
                hit = null;
            }
            var frame = hit && hit.tagName === "IFRAME" ? hit
                : (hit && hit.closest ? hit.closest("iframe") : null);
            if (frame) hideIfUnowned(frame);
        }, true);

        // 跨源时读不到子文档，靠子页 postMessage 自报"我有自己的指针引擎"
        window.addEventListener("message", function (event) {
            var data = event.data;
            if (!data || data.__wgCursor !== "self") return;
            var frames = document.getElementsByTagName("iframe");
            for (var i = 0; i < frames.length; i++) {
                var frame = frames[i];
                var same = false;
                try {
                    same = frame.contentWindow === event.source;
                } catch (error) {
                    same = false;
                }
                if (!same) continue;
                frame.__wgSelf = true;
                frame.__wgMode = "self";
                // 只有指针真的压在这个 iframe 上才让位。窗口拖动、iframe 重载都会走到这里，
                // 无条件隐藏会让指针凭空消失（系统指针已经 cursor:none 了）
                var hit = null;
                try {
                    hit = document.elementFromPoint(x, y);
                } catch (error) {
                    hit = null;
                }
                var onIt = hit && (hit === frame || (hit.closest && hit.closest("iframe") === frame));
                if (onIt && !pressed && shouldGiveWay(frame)) {
                    overFrame = true;
                    onLeave();
                }
                return;
            }
        }, false);

        // 应用窗口是动态建的
        if (window.MutationObserver) {
            var pending = false;
            new MutationObserver(function () {
                if (pending) return;
                pending = true;
                requestAnimationFrame(function () {
                    pending = false;
                    scanFrames(document);
                });
            }).observe(document.documentElement, { childList: true, subtree: true });
        }

        scanFrames(document);
    }

    function onLeave() {
        visible = false;
        if (img) img.style.visibility = "hidden";
        if (!queued) {
            queued = true;
            requestAnimationFrame(place);
        }
    }

    function onDown(event) {
        pressed = true;
        pressCursor = "";
        var target = event && event.target;
        if (target && target.closest) {
            var win = target.closest(".app-window");
            var movable = win && !win.classList.contains("maximized") && !win.classList.contains("fullscreen");
            var resize = resizeCursorAt(x, y);
            if (resize) pressCursor = resize;                       // 拉边框 / 角
            else if (movable && target.closest(".window-header")) pressCursor = "move";  // 拖标题栏
        }
        if (pressCursor) paint(pressCursor);
        if (img) img.style.transform = "scale(0.94)";
    }

    function onUp() {
        pressed = false;
        pressCursor = "";
        if (img) img.style.transform = "scale(1)";
        // 松手后立刻按当前指针对应的元素重新判定，别停在 move 上
        try {
            paint(resolve(document.elementFromPoint(x, y)));
        } catch (error) { /* 坐标可能已经失效，下次 move 会自己纠正 */ }
    }

    function onBlur() {
        onLeave();
        onUp();
    }

    function bind(on) {
        var method = on ? "addEventListener" : "removeEventListener";
        document[method]("pointermove", onMove, { passive: true });
        document[method]("pointerdown", onDown, true);
        document[method]("pointerup", onUp, true);
        document[method]("mouseleave", onLeave, false);
        window[method]("blur", onBlur, false);
    }

    var api = {
        set: function (name) {
            if (!CFG[name]) return;
            busy = name === "busy";
            paint(name);
        },
        busy: function (flag) {
            busy = !!flag;
            paint(busy ? "busy" : "arrow");
        },
        refresh: function () {
            img.style.visibility = "hidden";
            current = "";
            paint(resolve(document.elementFromPoint(x, y)));
        },
        syncFrames: function () {
            scanFrames(document);
        },
        // 排障用：控制台里跑一下就知道每个 iframe 是父接管、自己接管还是读不到
        frames: function () {
            var list = [];
            var frames = document.getElementsByTagName("iframe");
            for (var i = 0; i < frames.length; i++) {
                var el = frames[i];
                var state = "未接管";
                var mode = refreshFrameMode(el);
                if (mode === "parent") state = "父接管";
                else if (mode === "self") state = "子自绘";
                else if (mode === "unknown") state = "子页未报到，父层兜底";
                else state = "加载中";
                list.push({ src: el.getAttribute("src"), state: state, owned: !!el.__wgMode });
            }
            return list;
        },
        destroy: function () {
            bind(false);
            if (layer && layer.parentNode) layer.parentNode.removeChild(layer);
            if (styleEl && styleEl.parentNode) styleEl.parentNode.removeChild(styleEl);
            document.documentElement.classList.remove("wg-cursor-on");
            layer = null;
            img = null;
            styleEl = null;
            delete window.WGCursor;
        }
    };

    ensureLayer();
    preload();
    paint("arrow");
    bind(true);
    bindFrames();

    window.WGCursor = api;
})();
