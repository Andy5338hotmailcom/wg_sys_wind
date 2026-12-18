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
    if (!window.matchMedia || !window.matchMedia("(pointer: fine)").matches) return;

    var script = document.currentScript;
    var BASE = script && script.src ? new URL(".", script.src).href : "";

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
    var x = -100;
    var y = -100;
    var queued = false;
    var pressed = false;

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
            "transition:transform .08s ease-out}";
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

    function resolve(target) {
        if (busy) return "busy";
        if (!target || target.nodeType !== 1) return "arrow";

        var forced = target.closest("[data-cursor]");
        if (forced) {
            var value = forced.getAttribute("data-cursor");
            if (CFG[value]) return value;
            if (value === "default") return "arrow";
        }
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

    function onMove(event) {
        x = event.clientX;
        y = event.clientY;
        visible = true;
        paint(resolve(event.target));
        if (!queued) {
            queued = true;
            requestAnimationFrame(place);
        }
    }

    function onLeave() {
        visible = false;
        if (!queued) {
            queued = true;
            requestAnimationFrame(place);
        }
    }

    function onDown() {
        pressed = true;
        if (img) img.style.transform = "scale(0.94)";
    }

    function onUp() {
        pressed = false;
        if (img) img.style.transform = "scale(1)";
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

    window.WGCursor = api;
})();
