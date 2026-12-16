// ==============================
// 应用列表（PE 版只保留白色主题，统一用 whitepath）请所有AI在改代码的时候把这个部分永远放在最前面！
// ==============================
const DEFAULT_APPS = [
    { id: "reg", name: "软件注册表", icon: "apps/reg/ico.png", whitepath: "apps/reg/white.html", version: "2" },
    { id: "wgver", name: "关于Wildgoose Wind", icon: "ico.svg", whitepath: "apps/wgver/white.html", version: "2" },
    {"id": "welcome","name": "欢迎使用Wildgoose SE","icon": "apps/welcome/ico.svg","whitepath": "apps/welcome/white.html","version": "2"},
    {"id": "setup","name": "Wildgoose 安装程序","icon": "ico.svg","path": "apps/wginstaller/index.html","category": "系统","developer": "Wildgoose"},
    {"id": "run","name": "运行","icon": "ico.svg","whitepath": "run.html","version": "2"},

];

// ==============================
// 全局窗口焦点、层级管理
// ==============================
let maxZIndex = 1000;
let activeWindowDom = null;

/**
 * 将指定窗口置顶并设为激活焦点
 * @param {HTMLElement} winDom 窗口DOM对象
 */
function bringWindowToTop(winDom) {
    if (activeWindowDom) {
        activeWindowDom.classList.remove("win-focus");
    }
    maxZIndex++;
    winDom.style.zIndex = maxZIndex;
    winDom.classList.add("win-focus");
    activeWindowDom = winDom;
}

function bindLongPressContextMenu(element, handler) {
    let pressTimer = null;
    let activePointerId = null;
    let pressStart = null;
    let longPressTriggered = false;
    let suppressClick = false;
    let suppressClickTimer = null;

    function clearPressTimer() {
        if (pressTimer !== null) {
            clearTimeout(pressTimer);
            pressTimer = null;
        }
    }

    function triggerLongPress(event) {
        longPressTriggered = true;
        suppressClick = true;
        if (suppressClickTimer !== null) clearTimeout(suppressClickTimer);
        suppressClickTimer = setTimeout(() => {
            suppressClick = false;
            suppressClickTimer = null;
        }, 1000);
        handler({ clientX: event.clientX, clientY: event.clientY });
    }

    element.addEventListener("pointerdown", event => {
        clearPressTimer();
        longPressTriggered = false;
        if (event.pointerType === "mouse") return;
        if (event.button !== 0 || event.isPrimary === false) return;
        activePointerId = event.pointerId;
        pressStart = { x: event.clientX, y: event.clientY };
        if (event.isTrusted && element.setPointerCapture) {
            element.setPointerCapture(event.pointerId);
        }
        pressTimer = setTimeout(() => {
            if (activePointerId === event.pointerId) triggerLongPress(event);
        }, 500);
    });

    element.addEventListener("pointermove", event => {
        if (event.pointerId !== activePointerId) return;
        if (Math.hypot(event.clientX - pressStart.x, event.clientY - pressStart.y) > 12) {
            clearPressTimer();
            activePointerId = null;
            pressStart = null;
        }
    });

    const finishPress = event => {
        if (event.pointerId !== activePointerId) return;
        clearPressTimer();
        activePointerId = null;
        pressStart = null;
    };
    element.addEventListener("pointerup", finishPress);
    element.addEventListener("pointercancel", event => {
        finishPress(event);
        longPressTriggered = false;
    });

    element.addEventListener("contextmenu", event => {
        event.preventDefault();
        event.stopPropagation();
        if (event.pointerType && event.pointerType !== "mouse") return;
        if (activePointerId !== null) {
            if (!longPressTriggered) {
                clearPressTimer();
                triggerLongPress(event);
            }
            return;
        }
        if (longPressTriggered) return;
        handler(event);
    });

    element.addEventListener("click", event => {
        if (!suppressClick) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        suppressClick = false;
        if (suppressClickTimer !== null) {
            clearTimeout(suppressClickTimer);
            suppressClickTimer = null;
        }
    }, true);

    return function consumeLongPress() {
        if (!longPressTriggered) return false;
        longPressTriggered = false;
        return true;
    };
}

function bindTouchDoubleTap(element, callback, consumeLongPress) {
    let pointer = null;
    let lastTapAt = 0;
    let lastTouchOpenAt = 0;

    element.addEventListener("pointerdown", event => {
        if (event.pointerType === "mouse" || event.button !== 0 || event.isPrimary === false) return;
        pointer = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false };
    });
    element.addEventListener("pointermove", event => {
        if (!pointer || event.pointerId !== pointer.id) return;
        if (Math.hypot(event.clientX - pointer.x, event.clientY - pointer.y) > 12) {
            pointer.moved = true;
        }
    });
    element.addEventListener("pointerup", event => {
        if (!pointer || event.pointerId !== pointer.id) return;
        const moved = pointer.moved;
        pointer = null;
        if (consumeLongPress() || moved) {
            lastTapAt = 0;
            return;
        }
        const now = performance.now();
        if (now - lastTapAt <= 400) {
            lastTapAt = 0;
            lastTouchOpenAt = now;
            callback();
        } else {
            lastTapAt = now;
        }
    });
    element.addEventListener("pointercancel", () => {
        pointer = null;
        lastTapAt = 0;
    });
    element.addEventListener("dblclick", () => {
        if (performance.now() - lastTouchOpenAt > 500) callback();
    });
}

// 解析应用实际加载路径：PE 只有白色主题，直接取 whitepath，没有则回退 path（兼容旧格式）
function resolveAppPath(app) {
    return app.whitepath || app.path;
}

// PE 只保留白色主题，这里只做「确保是白色」的刷新，收到任何 theme 都不再切换
function applyDesktopTheme() {
    if (window.WGUI) window.WGUI.refreshTheme();
    const themeLink = document.getElementById("desktop-theme");
    if (themeLink && !/whitedesktop\.css$/.test(themeLink.href || "")) {
        themeLink.href = "whitedesktop.css";
    }
    const startMenuFrame = document.getElementById("startMenuFrame");
    if (startMenuFrame && startMenuFrame.contentWindow) {
        startMenuFrame.contentWindow.postMessage({ type: "theme-change", theme: "w" }, "*");
    }
    if (typeof syncTimeFrameTheme === "function") syncTimeFrameTheme();
    if (typeof syncWifiFrameTheme === "function") syncWifiFrameTheme();
    if (typeof syncBluetoothFrameTheme === "function") syncBluetoothFrameTheme();
}

// PE 版只显示系统自带应用，不加载 app_list 里的第三方应用
function getLocalApps() {
    return [];
}

function mergeAppList() {
    const localApps = getLocalApps();
    const result = [...DEFAULT_APPS];
    for (const app of localApps) {
        if (!app.id) continue;
        const exists = result.some(item => item.id === app.id);
        if (!exists) {
            result.push(app);
        }
    }
    return result;
}

const APP_LIST = mergeAppList();
let currentRightClickApp = null;
let taskbarUnpinnedOrder = [];

// PE 版自带应用很少，默认不在桌面和任务栏预置任何应用，需要时用注册表编辑器自行指定
if (!localStorage.getItem("fixedApps")) {
    localStorage.setItem("fixedApps", JSON.stringify([]));
}
if (!localStorage.getItem("desktopIcons")) {
    localStorage.setItem("desktopIcons", JSON.stringify([]));
}

// ==============================
// 渲染桌面图标
// ==============================
function renderDesktopIcons() {
    const container = document.getElementById("desktop-icons");
    container.innerHTML = "";
    const ids = JSON.parse(localStorage.getItem("desktopIcons"));
    ids.forEach(id => {
        const app = APP_LIST.find(a => a.id === id);
        if (!app) return;
        const el = document.createElement("div");
        el.className = "desktop-icon";
        el.innerHTML = `<img src="${app.icon}" alt=""><div>${app.name}</div>`;
        const consumeLongPress = bindLongPressContextMenu(el, event => {
            currentRightClickApp = app;
            showContextMenu(event.clientX, event.clientY);
        });
        bindTouchDoubleTap(el, () => openApp(app), consumeLongPress);
        container.appendChild(el);
    });
}

function moveTaskbarItem(taskApps, draggedItem, targetItem, insertBefore) {
    if (draggedItem === insertBefore || draggedItem.nextElementSibling === insertBefore) return;

    const items = [...taskApps.querySelectorAll(".task-app-item")];
    const previousPositions = new Map(items.map(item => [item, item.getBoundingClientRect().left]));
    taskApps.insertBefore(draggedItem, insertBefore);

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    items.forEach(item => {
        if (item === draggedItem) return;
        const offset = previousPositions.get(item) - item.getBoundingClientRect().left;
        if (offset) {
            item.animate(
                [{ transform: `translateX(${offset}px)` }, { transform: "translateX(0)" }],
                { duration: 180, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" }
            );
        }
    });
}

// ==============================
// 渲染任务栏应用图标
// ==============================
function renderTaskbarApps() {
    const taskApps = document.querySelector(".task-apps");
    if (!taskApps) return;
    taskApps.innerHTML = "";
    const fixedIds = JSON.parse(localStorage.getItem("fixedTaskbarApps") || "[]");
    const runningWindows = [...document.querySelectorAll(".app-window")];
    const runningUnpinnedIds = [];
    runningWindows.forEach(win => {
        const appId = win.dataset.id;
        if (!fixedIds.includes(appId) && !runningUnpinnedIds.includes(appId)) {
            runningUnpinnedIds.push(appId);
        }
    });
    taskbarUnpinnedOrder = taskbarUnpinnedOrder.filter(appId => runningUnpinnedIds.includes(appId));
    runningUnpinnedIds.forEach(appId => {
        if (!taskbarUnpinnedOrder.includes(appId)) taskbarUnpinnedOrder.push(appId);
    });
    const appIds = [...fixedIds, ...taskbarUnpinnedOrder];

    appIds.forEach(appId => {
        const app = mergeAppList().find(item => item.id === appId);
        if (!app) return;
        const win = runningWindows.find(item => item.dataset.id === appId);
        const isPinned = fixedIds.includes(appId);
        const item = document.createElement("div");
        item.className = "task-app-item";
        item.dataset.appId = appId;
        item.draggable = true;
        if (isPinned) item.classList.add("pinned");
        if (win) item.classList.add("running");
        item.setAttribute("aria-label", app.name);
        item.innerHTML = `<img src="${app.icon}" alt="">`;
        item.draggable = !window.matchMedia("(pointer: coarse)").matches;
        item.ondragstart = event => {
            item.classList.add("dragging");
            event.dataTransfer.effectAllowed = "move";
            event.dataTransfer.setData("text/plain", appId);
        };
        item.ondragover = event => {
            event.preventDefault();
            const draggedItem = taskApps.querySelector(".task-app-item.dragging");
            if (!draggedItem || draggedItem === item
                || draggedItem.classList.contains("pinned") !== isPinned) return;
            const rect = item.getBoundingClientRect();
            moveTaskbarItem(
                taskApps,
                draggedItem,
                item,
                event.clientX < rect.left + rect.width / 2 ? item : item.nextSibling
            );
        };
        item.ondragend = () => {
            item.classList.remove("dragging");
            if (isPinned) {
                const nextFixedIds = [...taskApps.querySelectorAll(".task-app-item.pinned")]
                    .map(taskItem => taskItem.dataset.appId);
                localStorage.setItem("fixedTaskbarApps", JSON.stringify(nextFixedIds));
            } else {
                taskbarUnpinnedOrder = [...taskApps.querySelectorAll(".task-app-item:not(.pinned)")]
                    .map(taskItem => taskItem.dataset.appId);
            }
        };
        item.onclick = () => {
            const currentWindow = [...document.querySelectorAll(".app-window")]
                .find(windowItem => windowItem.dataset.id === appId);
            if (!currentWindow) {
                openApp(app);
                return;
            }
            const shouldShow = currentWindow.style.display === "none";
            currentWindow.style.display = shouldShow ? "flex" : "none";
            if (shouldShow) bringWindowToTop(currentWindow);
            // 点任务栏收起/再显示窗口，任务栏的满宽/窄条状态要跟着变
            syncMaximizedState();
        };
        bindLongPressContextMenu(item, event => {
            showTaskbarContextMenu(event.clientX, event.clientY, app);
        });
        taskApps.appendChild(item);
    });
}


// ==============================
// 渲染开始菜单（开始菜单已重构为 iframe，主体逻辑在 startmenu.html）
// 此函数负责在列表变更后向 iframe 推送最新应用列表；兼容旧版 DOM 渲染。
// ==============================
function renderStartMenu() {
    const frame = document.getElementById("startMenuFrame");
    if (frame && frame.contentWindow) {
        // iframe 模式：推送最新合并列表 + 当前固定项，触发 iframe 内部重绘
        frame.contentWindow.postMessage(
            {
                type: "startmenu-init",
                apps: mergeAppList(),
                fixed: JSON.parse(localStorage.getItem("fixedApps") || "[]")
            }, "*");
        return;
    }

    // 旧版 DOM 渲染（无 iframe 时兜底）
    const fixedIds = JSON.parse(localStorage.getItem("fixedApps"));
    const fixedEl = document.getElementById("fixedApps");
    const allEl = document.getElementById("allApps");
    if (!fixedEl || !allEl) return;

    fixedEl.innerHTML = `<h4>固定应用</h4>`;
    allEl.innerHTML = `<h4>全部应用</h4>`;

    fixedIds.forEach(id => {
        const app = APP_LIST.find(a => a.id === id);
        if (app) fixedEl.appendChild(createAppItem(app));
    });

    APP_LIST.forEach(app => {
        allEl.appendChild(createAppItem(app));
    });
}

// ==============================
// 创建应用项
// ==============================
function createAppItem(app) {
    const item = document.createElement("div");
    item.className = "app-item";
    item.innerHTML = `<img src="${app.icon}"><span>${app.name}</span>`;
    item.onclick = () => {
        openApp(app);
        const menu = document.getElementById("startMenu");
        if (menu) menu.style.display = "none";
        hideContextMenu();
    };
    bindLongPressContextMenu(item, e => {
        currentRightClickApp = app;
        showContextMenu(e.clientX, e.clientY);
    });
    return item;
}

// ==============================
// 右键菜单
// ==============================
function createContextMenu() {
    const menu = document.createElement("div");
    menu.id = "customContextMenu";
    menu.style.cssText = `
        position: fixed;
        width: 180px;
        background: #222;
        color: white;
        border-radius: 10px;
        padding: 6px 0;
        box-shadow: 0 5px 15px rgba(0,0,0,0.3);
        z-index: 99999;
        display: none;
    `;
    document.body.appendChild(menu);
}

function createTaskbarContextMenu() {
    if (document.getElementById("taskbarContextMenu")) return;
    const menu = document.createElement("div");
    menu.id = "taskbarContextMenu";
    menu.className = "taskbar-context-menu";
    menu.setAttribute("role", "menu");
    document.body.appendChild(menu);
}

function showTaskbarContextMenu(x, y, app) {
    const menu = document.getElementById("taskbarContextMenu");
    if (!menu) return;
    menu.innerHTML = "";

    const fixedIds = JSON.parse(localStorage.getItem("fixedTaskbarApps") || "[]");
    const isPinned = fixedIds.includes(app.id);
    const win = [...document.querySelectorAll(".app-window")]
        .find(item => item.dataset.id === app.id);
    const entries = [
        { text: `${app.name}软件`, action: "open", className: "taskbar-context-title" },
        { text: isPinned ? "从任务栏取消固定" : "固定到任务栏", action: "pin" },
        { text: "关闭软件", action: "close", disabled: !win }
    ];

    entries.forEach(entry => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = entry.className || "";
        button.setAttribute("role", "menuitem");
        button.textContent = entry.text;
        button.disabled = Boolean(entry.disabled);
        button.onclick = event => {
            event.stopPropagation();
            if (entry.action === "open") {
                openApp(app);
            } else if (entry.action === "pin") {
                const latestIds = JSON.parse(localStorage.getItem("fixedTaskbarApps") || "[]");
                const nextIds = isPinned
                    ? latestIds.filter(id => id !== app.id)
                    : [...latestIds, app.id];
                localStorage.setItem("fixedTaskbarApps", JSON.stringify(nextIds));
                renderTaskbarApps();
            } else if (entry.action === "close" && win) {
                win.remove();
                renderTaskbarApps();
            }
            hideContextMenu();
        };
        menu.appendChild(button);
        if (entry.action !== "close") {
            const separator = document.createElement("div");
            separator.className = "taskbar-context-separator";
            menu.appendChild(separator);
        }
    });

    menu.style.display = "block";
    const rect = menu.getBoundingClientRect();
    menu.style.left = Math.max(8, Math.min(x, window.innerWidth - rect.width - 8)) + "px";
    menu.style.top = Math.max(8, Math.min(y, window.innerHeight - rect.height - 8)) + "px";
}

function showContextMenu(x, y) {
    const menu = document.getElementById("customContextMenu");
    if (!menu || !currentRightClickApp) return;
    menu.innerHTML = "";

    const fixedStartList = JSON.parse(localStorage.getItem("fixedApps"));
    const desktopList = JSON.parse(localStorage.getItem("desktopIcons"));
    const fixedTaskbarList = JSON.parse(localStorage.getItem("fixedTaskbarApps") || "[]");
    const isFixedStart = fixedStartList.includes(currentRightClickApp.id);
    const isFixedDesktop = desktopList.includes(currentRightClickApp.id);
    const isFixedTaskbar = fixedTaskbarList.includes(currentRightClickApp.id);

    const menuItems = [
        { text: "打开", action: "open" },
        isFixedStart
            ? { text: "从“开始”取消固定", action: "unfixStart" }
            : { text: "固定到开始", action: "fixStart" },
        isFixedDesktop
            ? { text: "从桌面取消固定", action: "unfixDesktop" }
            : { text: "固定到桌面", action: "fixDesktop" },
        isFixedTaskbar
            ? { text: "从任务栏取消固定", action: "unfixTaskbar" }
            : { text: "固定到任务栏", action: "fixTaskbar" }
    ];

    menuItems.forEach(it => {
        const div = document.createElement("div");
        div.innerText = it.text;
        div.style.padding = "8px 14px";
        div.style.cursor = "pointer";
        div.style.fontSize = "14px";
        div.onclick = () => {
            if (it.action === "open" && currentRightClickApp) openApp(currentRightClickApp);
            if (it.action === "fixStart" && currentRightClickApp) toggleFixed(currentRightClickApp.id, true);
            if (it.action === "unfixStart" && currentRightClickApp) toggleFixed(currentRightClickApp.id, false);
            if (it.action === "fixDesktop" && currentRightClickApp) toggleDesktopPin(currentRightClickApp.id, true);
            if (it.action === "unfixDesktop" && currentRightClickApp) toggleDesktopPin(currentRightClickApp.id, false);
            if (it.action === "fixTaskbar" && currentRightClickApp) toggleTaskbarPin(currentRightClickApp.id, true);
            if (it.action === "unfixTaskbar" && currentRightClickApp) toggleTaskbarPin(currentRightClickApp.id, false);

            hideContextMenu();
            if (it.action === "open") {
                const menu = document.getElementById("startMenu");
                if (menu) menu.style.display = "none";
            }
        };
        div.onmouseover = () => div.style.background = "rgba(255,255,255,0.1)";
        div.onmouseout = () => div.style.background = "transparent";
        menu.appendChild(div);
    });

    // 边界避让，防止菜单超出屏幕
    let posX = x;
    let posY = y;
    const rect = menu.getBoundingClientRect();
    if (posX + rect.width > window.innerWidth) posX = window.innerWidth - rect.width - 10;
    if (posY + rect.height > window.innerHeight) posY = window.innerHeight - rect.height - 10;

    menu.style.left = posX + "px";
    menu.style.top = posY + "px";
    menu.style.display = "block";
}

function hideContextMenu() {
    const menu = document.getElementById("customContextMenu");
    if (menu) menu.style.display = "none";
    const taskbarMenu = document.getElementById("taskbarContextMenu");
    if (taskbarMenu) taskbarMenu.style.display = "none";
}

// 固定/取消固定【开始菜单】原有函数
function toggleFixed(appId, isFix) {
    let fixed = JSON.parse(localStorage.getItem("fixedApps"));
    if (isFix) {
        if (!fixed.includes(appId)) fixed.push(appId);
    } else {
        fixed = fixed.filter(id => id !== appId);
    }
    localStorage.setItem("fixedApps", JSON.stringify(fixed));
    renderStartMenu();
}

// 固定/取消固定【桌面】新增镜像函数
function toggleDesktopPin(appId, isFix) {
    let list = JSON.parse(localStorage.getItem("desktopIcons"));
    if (isFix) {
        if (!list.includes(appId)) list.push(appId);
    } else {
        list = list.filter(id => id !== appId);
    }
    localStorage.setItem("desktopIcons", JSON.stringify(list));
    renderDesktopIcons();
}

function toggleTaskbarPin(appId, isFix) {
    let list = JSON.parse(localStorage.getItem("fixedTaskbarApps") || "[]");
    if (isFix) {
        if (!list.includes(appId)) list.push(appId);
    } else {
        list = list.filter(id => id !== appId);
    }
    localStorage.setItem("fixedTaskbarApps", JSON.stringify(list));
    renderTaskbarApps();
}

// ==============================
// 搜索
// ==============================
function bindSearch() {
    const search = document.getElementById("appSearch");
    if (!search) return;
    search.oninput = () => {
        const key = search.value.toLowerCase();
        const allEl = document.getElementById("allApps");
        if (!allEl) return;
        allEl.innerHTML = `<h4>全部应用</h4>`;
        APP_LIST.forEach(app => {
            if (app.name.toLowerCase().includes(key)) allEl.appendChild(createAppItem(app));
        });
    };
}

// ==============================
// 打开应用（已修复iframe内部点击无法置顶问题）
// ==============================
function openApp(app) {
    const container = document.getElementById("window-container");
    if (!container) return;

    const exists = document.querySelector(`.app-window[data-id="${app.id}"]`);
    if (exists) {
        exists.style.display = "flex";
        bringWindowToTop(exists);
        renderTaskbarApps();
        // 恢复最大化窗口时任务栏切回满宽 dock
        syncMaximizedState();
        return;
    }

    const win = document.createElement("div");
    win.className = "app-window";
    win.dataset.id = app.id;
    win.style.left = "100px";
    win.style.top = "100px";

    win.innerHTML = `
        <div class="window-header">
            <div>${app.name}</div>
            <div class="window-actions">
                <button class="fullscreen-toggle" type="button" aria-label="进入全屏" title="进入全屏">⛶</button>
                <button class="minimize">—</button>
                <button class="maximize">□</button>
                <button class="close">×</button>
            </div>
        </div>
        <iframe src="${resolveAppPath(app)}" sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-modals allow-downloads"></iframe>
        <div class="window-resize-handle" aria-label="调整窗口大小"></div>
    `;

    container.appendChild(win);
    makeWindowDraggable(win);
    bindWindowActions(win);
    renderTaskbarApps();
    bringWindowToTop(win);

    // 点击窗口外层（标题栏、边框）置顶
    win.addEventListener("pointerdown", () => {
        bringWindowToTop(win);
    })
    // iframe 加载完成后，监听内部点击实现置顶
    const iframe = win.querySelector("iframe");
    iframe.addEventListener("load", ()=>{
        iframe.contentWindow.addEventListener("pointerdown", ()=>{
            bringWindowToTop(win);
            closeTaskbarPanels();
        })
    })
}

// ==============================
// 窗口拖动
// ==============================
function makeWindowDraggable(win) {
    const header = win.querySelector(".window-header");
    if (!header) return;
    header.addEventListener("pointerdown", function (e) {
        if (e.button !== 0 || e.isPrimary === false || e.target.closest("button") || win.classList.contains("maximized")
            || win.classList.contains("fullscreen")) return;
        if (e.isTrusted && header.setPointerCapture) {
            header.setPointerCapture(e.pointerId);
        }
        const rect = win.getBoundingClientRect();
        let offsetX = e.clientX - rect.left;
        let offsetY = e.clientY - rect.top;
        const pointerId = e.pointerId;

        function move(e) {
            if (e.pointerId !== pointerId) return;
            win.style.left = e.clientX - offsetX + "px";
            win.style.top = e.clientY - offsetY + "px";
        }
        function stop(e) {
            if (e.pointerId !== pointerId) return;
            document.removeEventListener("pointermove", move);
            document.removeEventListener("pointerup", stop);
            document.removeEventListener("pointercancel", stop);
            win.classList.remove("dragging");
        }

        win.classList.add("dragging");
        document.addEventListener("pointermove", move);
        document.addEventListener("pointerup", stop);
        document.addEventListener("pointercancel", stop);
        e.preventDefault();
    });
}

// ==============================
// 窗口按钮
// ==============================
function closeAppWindow(win) {
    if (win.classList.contains("fullscreen")) {
        document.body.classList.remove("window-fullscreen");
    }
    win.remove();    renderTaskbarApps();
    syncMaximizedState();
}

// ==============================
// only1 模式（PE 单应用独占）
// ?mode=only1 且 ?startupapp=存在的应用ID 时：隐藏任务栏与桌面图标
// 关闭该应用窗口（或应用自己请求关闭）前询问「是否退出」，确认后退出 PE
// ==============================
let only1ModeActive = false;
let only1AppId = "";
// 独占模式下退出提示的标题与正文，可由 ?exittittle= / ?exitnotice= 覆盖
let only1ExitTitle = "退出";
let only1ExitMessage = "退出将结束 Wildgoose PE，确定退出吗？";

// 独占模式的退出确认，窗口关闭按钮与应用内部请求共用
async function confirmOnly1Exit() {
    const confirmed = (window.WGUI && typeof WGUI.confirm === "function")
        ? await WGUI.confirm({
            title: only1ExitTitle,
            message: only1ExitMessage,
            type: "warning"
        })
        : window.confirm(only1ExitMessage);
    return !!confirmed;
}

function enterOnly1Mode(appId, win) {
    only1ModeActive = true;
    only1AppId = appId;
    const taskbar = document.querySelector(".taskbar");
    if (taskbar) taskbar.style.display = "none";
    const icons = document.getElementById("desktop-icons");
    if (icons) icons.style.display = "none";
    // 独占模式：窗口铺满屏幕，标记到 body 上让最大化按 100vh 计算（任务栏此时已隐藏，不需要预留高度）
    document.body.classList.add("only1-mode");
    // 独占模式下最小化会让窗口无路可找回（任务栏此时是隐藏的），直接禁用
    const targetWin = win || document.querySelector(`.app-window[data-id="${appId}"]`);
    if (targetWin) {
        const minBtn = targetWin.querySelector(".minimize");
        if (minBtn) {
            minBtn.disabled = true;
            minBtn.title = "独占模式下不可最小化";
            minBtn.setAttribute("aria-label", "独占模式下不可最小化");
        }
        // 独占模式下不允许全屏：全屏会隐藏标题栏，退出入口没了
        if (targetWin.classList.contains("fullscreen")) {
            targetWin.classList.remove("fullscreen");
            document.body.classList.remove("window-fullscreen");
        }
        const fsBtn = targetWin.querySelector(".fullscreen-toggle");
        if (fsBtn) {
            fsBtn.disabled = true;
            fsBtn.title = "独占模式下不可全屏";
            fsBtn.setAttribute("aria-label", "独占模式下不可全屏");
        }
    }
}

function exitOnly1Mode() {    only1ModeActive = false;
    only1AppId = "";
    document.body.classList.remove("only1-mode");    const taskbar = document.querySelector(".taskbar");
    if (taskbar) taskbar.style.display = "";
    const icons = document.getElementById("desktop-icons");
    if (icons) icons.style.display = "";
    renderDesktopIcons();
}

// 「运行」小窗统一贴在左下角、任务栏上方（不是屏幕正中）
function placeRunWindow(win, w, h) {
    if (!win) return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const taskbar = document.querySelector(".taskbar");
    const reserve = taskbar ? Math.round(taskbar.getBoundingClientRect().height) : 48;
    const runW = w || Math.min(470, Math.round(vw * 0.52));
    const runH = h || Math.min(200, Math.round(vh * 0.45));
    // 用 important 写，避免主题 CSS 里的窗口尺寸/定位规则盖掉
    win.style.setProperty("width", runW + "px", "important");
    win.style.setProperty("height", runH + "px", "important");
    win.style.setProperty("left", "12px", "important");
    win.style.setProperty("top", Math.max(12, Math.round(vh - reserve - runH - 12)) + "px", "important");
}

// 独占模式下的「运行」小窗：不给开始菜单留口子，只认一个应用 id
function openRunDialog() {
    const existing = document.querySelector('.app-window[data-id="run"]');
    if (existing) {
        existing.style.display = "flex";
        bringWindowToTop(existing);
        renderTaskbarApps();
        const oldFrame = existing.querySelector("iframe");
        if (oldFrame && oldFrame.contentWindow) oldFrame.contentWindow.focus();
        return;
    }
    if (typeof window.openAppById === "function") window.openAppById("run");
    const win = document.querySelector('.app-window[data-id="run"]');
    if (!win) return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const w = Math.min(470, Math.round(vw * 0.52));
    const h = Math.min(200, Math.round(vh * 0.45));
    placeRunWindow(win, w, h);
    bringWindowToTop(win);
}

// 是否有窗口处于最大化：决定任务栏要不要铺满屏幕底部
function syncMaximizedState() {
    const wins = Array.from(document.querySelectorAll(".app-window.maximized"));
    const visible = wins.some(function (w) {
        return w.style.display !== "none" && getComputedStyle(w).display !== "none";
    });
    document.body.classList.toggle("has-maximized-window", visible);
}

window.addEventListener("load", syncMaximizedState);

function bindWindowActions(win) {
    const fullscreenBtn = win.querySelector(".fullscreen-toggle");
    const minBtn = win.querySelector(".minimize");
    const maxBtn = win.querySelector(".maximize");
    const closeBtn = win.querySelector(".close");

    let oldWinStyle = {};

    if (fullscreenBtn) fullscreenBtn.onclick = () => {
        const isFullscreen = win.classList.toggle("fullscreen");
        document.body.classList.toggle("window-fullscreen", isFullscreen);
        fullscreenBtn.classList.toggle("is-active", isFullscreen);
        fullscreenBtn.textContent = isFullscreen ? "退出全屏" : "⛶";
        fullscreenBtn.setAttribute("aria-label", isFullscreen ? "退出全屏" : "进入全屏");
        fullscreenBtn.title = isFullscreen ? "退出全屏" : "进入全屏";
        if (isFullscreen) {
            document.querySelectorAll(".app-window.fullscreen").forEach(fullscreenWin => {
                if (fullscreenWin !== win) fullscreenWin.classList.remove("fullscreen");
            });
            const startMenu = document.getElementById("startMenu");
            if (startMenu) startMenu.style.display = "none";
            hideContextMenu();
        }
        bringWindowToTop(win);
    };
    if (minBtn) minBtn.onclick = () => {
        // only1 独占模式：禁用最小化
        if (only1ModeActive && win.dataset.id === only1AppId) return;
        win.style.display = "none";
        renderTaskbarApps();
        // 最大化窗口最小化后任务栏要回到原来的窄条
        syncMaximizedState();
    };
    if (maxBtn) maxBtn.onclick = () => {
        win.classList.toggle("maximized");
        syncMaximizedState();
        bringWindowToTop(win);
        if(win.classList.contains("maximized")){
            oldWinStyle = {
                width: win.style.width,
                height: win.style.height,
                left: win.style.left,
                top: win.style.top
            };
            win.style.width = "100vw";
            win.style.height = "";
            win.style.left = "0";
            win.style.top = "0";
        }else{
            win.style.width = oldWinStyle.width;
            win.style.height = oldWinStyle.height;
            win.style.left = oldWinStyle.left;
            win.style.top = oldWinStyle.top;
        }
    };
    if (closeBtn) closeBtn.onclick = async () => {
        if (only1ModeActive && win.dataset.id === only1AppId) {
            if (!(await confirmOnly1Exit())) return;
            // 走 PE 自己的退出流程（与开始菜单里「退出」按钮一致）
            pemodeexit();
            return;
        }
        closeAppWindow(win);
    };
}

// ==============================
// 窗口缩放
// ==============================
function enableWindowResize() {
    document.addEventListener("pointerdown", function (e) {
        if (e.button !== 0 || e.isPrimary === false) return;
        const win = e.target.closest('.app-window');
        if (!win || win.classList.contains('maximized') || win.classList.contains('fullscreen')) return;
        const rect = win.getBoundingClientRect();
        const edge = 8;
        const handle = e.target.closest(".window-resize-handle");
        let mode = handle ? "se" : "";
        if (!mode && e.clientX > rect.right - edge) mode = 'e';
        if (!mode && e.clientY > rect.bottom - edge) mode += 's';
        if (mode === '') return;
        const pointerId = e.pointerId;
        if (e.isTrusted && win.setPointerCapture) {
            win.setPointerCapture(pointerId);
        }
        const move = ev => {
            if (ev.pointerId !== pointerId) return;
            let w = parseInt(win.style.width) || 600;
            let h = parseInt(win.style.height) || 400;
            if (mode.includes('e')) w = ev.clientX - rect.left + 10;
            if (mode.includes('s')) h = ev.clientY - rect.top + 10;
            win.style.width = Math.max(300, w) + 'px';
            win.style.height = Math.max(200, h) + 'px';
        };
        const stop = event => {
            if (event.pointerId !== pointerId) return;
            document.removeEventListener("pointermove", move);
            document.removeEventListener("pointerup", stop);
            document.removeEventListener("pointercancel", stop);
        };
        document.addEventListener("pointermove", move);
        document.addEventListener("pointerup", stop);
        document.addEventListener("pointercancel", stop);
    });
}

// ==============================
// 时钟
// ==============================
function updateTime() {
    const clockEl = document.getElementById("timeClock");
    const dateEl = document.getElementById("timeDate");
    if (!clockEl && !dateEl) return;
    const now = new Date();
    const pad = value => String(value).padStart(2, "0");
    const withSeconds = true; // PE 版任务栏时间固定带秒，不再读 wg_taskbar_time
    if (clockEl) {
        clockEl.textContent = pad(now.getHours()) + ":" + pad(now.getMinutes())
            + (withSeconds ? ":" + pad(now.getSeconds()) : "");
    }
    if (dateEl) dateEl.textContent = now.getFullYear() + "/" + pad(now.getMonth() + 1) + "/" + pad(now.getDate());
}

// 点进应用 iframe 里时，父文档收不到 pointerdown，只能由应用转告一声，把托盘弹窗收起
function closeTaskbarPanels() {
    if (typeof setTimePanel === "function") setTimePanel(false);
    if (typeof setWifiPanel === "function") setWifiPanel(false);
    if (typeof setBluetoothPanel === "function") setBluetoothPanel(false);
    if (typeof setBatteryPanel === "function") setBatteryPanel(false);
}

// ==============================
// 任务栏时间：点时间弹出日历面板，内容在根目录的 time.html
// ==============================
let timePanelOpen = false;

function syncTimeFrameTheme() {
    const frame = document.getElementById("timeFrame");
    if (!frame || !frame.contentWindow) return;
    try {
        // PE 只有白色主题，固定下发 w
        frame.contentWindow.postMessage({ type: "theme-change", theme: "w" }, "*");
    } catch (error) { /* 忽略 */ }
}

function positionTimePanel() {
    const panel = document.getElementById("timePanel");
    const anchor = document.getElementById("time");
    if (!panel || !anchor || panel.hidden) return;
    positionPopupNear(panel, anchor, 14);
}

function setTimePanel(open) {
    const panel = document.getElementById("timePanel");
    const anchor = document.getElementById("time");
    if (!panel) return;
    if (open === timePanelOpen) return;
    if (open) {
        if (typeof setWifiPanel === "function") setWifiPanel(false);
        if (typeof setBluetoothPanel === "function") setBluetoothPanel(false);
        if (typeof setBatteryPanel === "function") setBatteryPanel(false);
    }
    timePanelOpen = open;
    panel.hidden = !open;
    if (anchor) anchor.classList.toggle("active", open);
    if (open) {
        panel.style.visibility = "hidden";
        positionTimePanel();
        panel.style.visibility = "";
        syncTimeFrameTheme();
        const frame = document.getElementById("timeFrame");
        try { frame.contentWindow.postMessage({ type: "calendar-refresh" }, "*"); } catch (error) { /* 忽略 */ }
    }
}

function initTimePanel() {
    const anchor = document.getElementById("time");
    const panel = document.getElementById("timePanel");
    if (!anchor || !panel) return;
    anchor.addEventListener("click", function (event) {
        event.stopPropagation();
        setTimePanel(!timePanelOpen);
    });
    panel.addEventListener("click", function (event) { event.stopPropagation(); });
    const frame = document.getElementById("timeFrame");
    if (frame) frame.addEventListener("load", syncTimeFrameTheme);
    document.addEventListener("pointerdown", function (event) {
        if (!timePanelOpen) return;
        if (anchor.contains(event.target)) return;
        if (panel.contains(event.target)) return;
        setTimePanel(false);
    }, true);
    // 面板本体是 iframe，点它内部会让父窗口失焦——这里不能用 blur 关面板，否则点一下就没了
    document.addEventListener("keydown", function (event) {
        if (event.key === "Escape" && timePanelOpen) setTimePanel(false);
    });
    window.addEventListener("resize", positionTimePanel);
}

// ==============================
// 任务栏蓝牙：点图标弹出面板，内容在根目录的 bluetooth.html（目前是占位页）
// ==============================
let bluetoothPanelOpen = false;

function syncBluetoothFrameTheme() {
    const frame = document.getElementById("bluetoothFrame");
    if (!frame || !frame.contentWindow) return;
    try {
        // PE 只有白色主题，固定下发 w
        frame.contentWindow.postMessage({ type: "theme-change", theme: "w" }, "*");
    } catch (error) { /* 忽略 */ }
}

function positionBluetoothPanel() {
    const panel = document.getElementById("bluetoothPanel");
    const anchor = document.getElementById("bluetooth");
    if (!panel || !anchor || panel.hidden) return;
    // 与 Wi-Fi、电源面板保持同样的底边高度
    positionPopupNear(panel, anchor, 18);
}

// 每次打开面板都让 bluetooth.html 重新读一次已配对设备
function requestBluetoothRefresh() {
    const frame = document.getElementById("bluetoothFrame");
    if (!frame || !frame.contentWindow) return;
    try {
        frame.contentWindow.postMessage({ type: "bluetooth-refresh" }, "*");
    } catch (error) { /* 忽略 */ }
}

function setBluetoothPanel(open) {
    const panel = document.getElementById("bluetoothPanel");
    const anchor = document.getElementById("bluetooth");
    if (!panel) return;
    if (open === bluetoothPanelOpen) return;
    if (open) {
        if (typeof setTimePanel === "function") setTimePanel(false);
        if (typeof setWifiPanel === "function") setWifiPanel(false);
        if (typeof setBatteryPanel === "function") setBatteryPanel(false);
    }
    bluetoothPanelOpen = open;
    panel.hidden = !open;
    if (anchor) anchor.classList.toggle("active", open);
    if (open) {
        panel.style.visibility = "hidden";
        positionBluetoothPanel();
        panel.style.visibility = "";
        syncBluetoothFrameTheme();
        requestBluetoothRefresh();
    }
}

function initBluetoothPanel() {
    const anchor = document.getElementById("bluetooth");
    const panel = document.getElementById("bluetoothPanel");
    if (!anchor || !panel) return;
    anchor.addEventListener("click", function (event) {
        event.stopPropagation();
        setBluetoothPanel(!bluetoothPanelOpen);
    });
    panel.addEventListener("click", function (event) { event.stopPropagation(); });
    const frame = document.getElementById("bluetoothFrame");
    if (frame) frame.addEventListener("load", syncBluetoothFrameTheme);
    // 面板本体是 iframe，点它内部会让父窗口失焦，所以只按「点面板外面」来关
    document.addEventListener("pointerdown", function (event) {
        if (!bluetoothPanelOpen) return;
        if (anchor.contains(event.target)) return;
        if (panel.contains(event.target)) return;
        setBluetoothPanel(false);
    }, true);
    document.addEventListener("keydown", function (event) {
        if (event.key === "Escape" && bluetoothPanelOpen) setBluetoothPanel(false);
    });
    window.addEventListener("resize", positionBluetoothPanel);
}

// ==============================
// 任务栏 Wi-Fi：点图标弹出面板，内容在根目录的 wifi.html
// ==============================
let wifiPanelOpen = false;

function syncWifiFrameTheme() {
    const frame = document.getElementById("wifiFrame");
    if (!frame || !frame.contentWindow) return;
    try {
        // PE 只有白色主题，固定下发 w
        frame.contentWindow.postMessage({ type: "theme-change", theme: "w" }, "*");
    } catch (error) { /* 忽略 */ }
}

// 每次打开面板都让 wifi.html 重新拉一次网络状态，避免看到过期的信号和连接
function requestWifiRefresh() {
    const frame = document.getElementById("wifiFrame");
    if (!frame || !frame.contentWindow) return;
    try {
        frame.contentWindow.postMessage({ type: "wifi-refresh" }, "*");
    } catch (error) { /* 忽略 */ }
}

function positionWifiPanel() {
    const panel = document.getElementById("wifiPanel");
    const anchor = document.getElementById("wifi");
    if (!panel || !anchor || panel.hidden) return;
    // Wi-Fi 图标比电池图标高 2px，这里用 18 让面板底边和电源面板底边齐平
    positionPopupNear(panel, anchor, 18);
}

function setWifiPanel(open) {
    const panel = document.getElementById("wifiPanel");
    const anchor = document.getElementById("wifi");
    if (!panel) return;
    if (open === wifiPanelOpen) return;
    if (open) {
        if (typeof setTimePanel === "function") setTimePanel(false);
        if (typeof setBluetoothPanel === "function") setBluetoothPanel(false);
        if (typeof setBatteryPanel === "function") setBatteryPanel(false);
    }
    wifiPanelOpen = open;
    panel.hidden = !open;
    if (anchor) anchor.classList.toggle("active", open);
    if (open) {
        panel.style.visibility = "hidden";
        positionWifiPanel();
        panel.style.visibility = "";
        syncWifiFrameTheme();
        requestWifiRefresh();
    }
}

function initWifiPanel() {
    const anchor = document.getElementById("wifi");
    const panel = document.getElementById("wifiPanel");
    if (!anchor || !panel) return;
    anchor.addEventListener("click", function (event) {
        event.stopPropagation();
        setWifiPanel(!wifiPanelOpen);
    });
    panel.addEventListener("click", function (event) { event.stopPropagation(); });
    const frame = document.getElementById("wifiFrame");
    if (frame) frame.addEventListener("load", syncWifiFrameTheme);
    // 面板是 iframe，点它内部会让父窗口失焦，所以只按「点面板外面」来关
    document.addEventListener("pointerdown", function (event) {
        if (!wifiPanelOpen) return;
        if (anchor.contains(event.target)) return;
        if (panel.contains(event.target)) return;
        setWifiPanel(false);
    }, true);
    document.addEventListener("keydown", function (event) {
        if (event.key === "Escape" && wifiPanelOpen) setWifiPanel(false);
    });
    window.addEventListener("resize", positionWifiPanel);
}

// ==============================
// 任务栏电源：优先读本地连接服务，回落到浏览器 Battery API
// 服务在 → 拿到 Windows 的精确电源状态；服务不在 → 浏览器近似值；都没有 → 问号 + 下载入口
// ==============================
const POWER_SERVICE = "http://127.0.0.1:8554";
let batterySnapshot = { percent: null, charging: false, hasBattery: true, minutesLeft: null, source: null, serviceAvailable: false };
let batteryManager = null;
let batteryPanelOpen = false;
let batteryPollTimer = null;
let batteryPollUsed = 0;
let batteryPollInterval = 1000;

function batteryMinutesText(minutes) {
    if (!minutes || minutes <= 0) return "";
    if (minutes >= 60) {
        const hours = Math.floor(minutes / 60);
        const rest = minutes % 60;
        return hours + " 小时" + (rest ? " " + rest + " 分钟" : "");
    }
    return minutes + " 分钟";
}

function renderBattery() {
    const box = document.getElementById("battery");
    if (!box) return;
    const fill = document.getElementById("batteryFill");
    const bolt = document.getElementById("batteryBolt");
    const mark = document.getElementById("batteryMark");
    const snapshot = batterySnapshot;
    const known = snapshot.percent !== null;
    const charging = known && snapshot.charging;
    // 插着电但电池已满时，系统报的是「没在充电」，这时也要显示接电标记
    const plugged = known && (charging || snapshot.acPowered === true);
    if (fill) fill.style.width = known ? Math.max(1, snapshot.percent) + "%" : "0%";
    box.classList.toggle("unknown", !known);
    box.classList.toggle("charging", charging);
    box.classList.toggle("plugged", plugged && !charging);
    box.classList.toggle("low", known && !plugged && snapshot.percent <= 20);
    box.classList.toggle("mid", known && !plugged && snapshot.percent > 20 && snapshot.percent <= 50);
    if (bolt) bolt.hidden = !plugged;
    if (mark) mark.hidden = known;
    box.title = known
        ? ("电池 " + snapshot.percent + "%" + (charging ? " · 充电中" : (plugged ? " · 已接通电源" : "")))
        : "电源：读取不到电量";
}

function renderBatteryPanel() {
    const panel = document.getElementById("batteryPanel");
    if (!panel) return;
    const snapshot = batterySnapshot;
    const known = snapshot.percent !== null;
    const percentEl = document.getElementById("batteryPercent");
    const stateEl = document.getElementById("batteryState");
    const bigFill = document.getElementById("batteryBigFill");
    const big = document.getElementById("batteryBig");
    const bigMark = document.getElementById("batteryBigMark");
    const refresh = document.getElementById("batteryRefresh");
    const download = document.getElementById("batteryDownload");
    const tip = document.getElementById("batteryPanelTip");

    if (percentEl) percentEl.textContent = known ? snapshot.percent + "%" : "—";
    if (bigFill) bigFill.style.width = known ? Math.max(1, snapshot.percent) + "%" : "0%";
    if (bigMark) bigMark.hidden = known;
    if (big) {
        big.classList.toggle("charging", known && snapshot.charging);
        big.classList.toggle("low", known && !snapshot.charging && snapshot.percent <= 20);
        big.classList.toggle("mid", known && !snapshot.charging && snapshot.percent > 20 && snapshot.percent <= 50);
    }

    let stateText = "电量未知";
    if (known) {
        if (snapshot.charging) stateText = "正在充电";
        else if (snapshot.acPowered === true) stateText = "已接通电源";
        else if (snapshot.acPowered === false) stateText = "正在使用电池";
        else stateText = "未在充电";
        const minutesText = batteryMinutesText(snapshot.minutesLeft);
        if (minutesText) stateText += " · 剩余约 " + minutesText;
    }
    if (stateEl) stateEl.textContent = stateText;

    if (refresh) refresh.hidden = !snapshot.serviceAvailable;
    if (download) download.hidden = snapshot.serviceAvailable;

    if (tip) {
        if (snapshot.source === "service") {
            tip.textContent = "数据来自本地服务，读的是 Windows 报告的电源状态。";
        } else if (snapshot.serviceAvailable && snapshot.source === "browser") {
            tip.textContent = "本地服务已连接，但这个版本还不支持读取电源，这里显示的是浏览器读数。升级本地服务后会更准。";
        } else if (snapshot.source === "browser") {
            tip.textContent = "浏览器只能报告大致电量。下载并启动本地服务，可读到 Windows 的精确电源状态。";
        } else if (snapshot.serviceAvailable) {
            tip.textContent = "本地服务已连接，但这个版本还不支持读取电源。升级本地服务后再试。";
        } else {
            tip.textContent = "这台环境既读不到电量，也没有检测到本地服务。下载并启动本地服务后即可读取。";
        }
    }
    positionBatteryPanel();
}

function applyBatterySnapshot(next) {
    batterySnapshot = Object.assign(
        { percent: null, charging: false, hasBattery: true, minutesLeft: null, source: null, serviceAvailable: false, acPowered: null },
        next || {}
    );
    renderBattery();
    renderBatteryPanel();
}

async function fetchServicePower() {
    const controller = new AbortController();
    const timer = setTimeout(function () { controller.abort(); }, 1500);
    try {
        const ping = await fetch(POWER_SERVICE + "/wg/ping", { signal: controller.signal, cache: "no-store" });
        if (!ping.ok) return { alive: false, power: null, pollMs: null };
        const info = await ping.json();
        const caps = Array.isArray(info.caps) ? info.caps : [];
        const token = ping.headers.get("X-WG-Token") || "";
        const pollMs = clampPollInterval(info.poll_ms);
        if (!info.ok || !caps.includes("power") || !token) return { alive: true, power: null, pollMs: pollMs };
        const response = await fetch(POWER_SERVICE + "/wg/power", {
            signal: controller.signal,
            cache: "no-store",
            headers: { "X-WG-Token": token },
        });
        if (!response.ok) return { alive: true, power: null, pollMs: pollMs };
        const power = await response.json();
        return { alive: true, power: power, pollMs: clampPollInterval(power.poll_ms) || pollMs };
    } catch (error) {
        return { alive: false, power: null };
    } finally {
        clearTimeout(timer);
    }
}

function readBrowserPower() {
    return new Promise(function (resolve) {
        if (!navigator.getBattery) { resolve(null); return; }
        const convert = function (manager) {
            const percent = typeof manager.level === "number" ? Math.round(manager.level * 100) : null;
            // 浏览器的 Battery API 不提供「是否接着交流电」，只能确定在不在充电
            resolve({ percent: percent, charging: Boolean(manager.charging), acPowered: null });
        };
        if (batteryManager) { convert(batteryManager); return; }
        navigator.getBattery().then(function (manager) {
            batteryManager = manager;
            const onChange = function () {
                if (batterySnapshot.source === "browser") {
                    applyBatterySnapshot({
                        percent: typeof manager.level === "number" ? Math.round(manager.level * 100) : null,
                        charging: Boolean(manager.charging),
                        acPowered: null,
                        source: "browser",
                        serviceAvailable: batterySnapshot.serviceAvailable,
                    });
                    return;
                }
                // 有服务接手时，浏览器一感知到插拔电就立刻去拉一次服务的精确读数
                refreshPower(false);
            };
            manager.addEventListener("levelchange", onChange);
            manager.addEventListener("chargingchange", onChange);
            convert(manager);
        }).catch(function () {
            resolve(null);
        });
    });
}

async function refreshPower(manual) {
    const refresh = document.getElementById("batteryRefresh");
    if (refresh && manual) refresh.classList.add("spinning");
    const service = await fetchServicePower();
    const browser = await readBrowserPower();
    const alive = Boolean(service && service.alive);
    if (service && service.power) {
        applyBatterySnapshot({
            percent: typeof service.power.percent === "number" ? service.power.percent : null,
            charging: Boolean(service.power.charging),
            hasBattery: service.power.has_battery !== false,
            minutesLeft: typeof service.power.minutes_left === "number" ? service.power.minutes_left : null,
            acPowered: service.power.ac_status === "ac" ? true : (service.power.ac_status === "battery" ? false : null),
            source: "service",
            serviceAvailable: true,
        });
    } else if (browser && browser.percent !== null) {
        applyBatterySnapshot({
            percent: browser.percent,
            charging: browser.charging,
            acPowered: null,
            source: "browser",
            serviceAvailable: alive,
        });
    } else {
        applyBatterySnapshot({ serviceAvailable: alive });
    }
    if (refresh) refresh.classList.remove("spinning");
    // 电量固定按 1 秒轮询：这个接口很轻，不再跟随服务端的降速建议
}

function positionPopupNear(panel, anchor, gap) {
    const rect = anchor.getBoundingClientRect();
    const width = panel.offsetWidth || 236;
    const height = panel.offsetHeight || 120;
    const maxLeft = Math.max(8, window.innerWidth - width - 8);
    let left = rect.left + rect.width / 2 - width / 2;
    if (left > maxLeft) left = maxLeft;
    if (left < 8) left = 8;
    let top = rect.top - height - (typeof gap === "number" ? gap : 20);
    if (top < 8) {
        const below = rect.bottom + 10;
        top = (below + height + 8 > window.innerHeight)
            ? Math.max(8, window.innerHeight - height - 8)
            : below;
    }
    panel.style.left = Math.round(left) + "px";
    panel.style.top = Math.round(top) + "px";
    panel.style.right = "auto";
    panel.style.bottom = "auto";
    panel.style.transform = "none";
}

function positionBatteryPanel() {
    const panel = document.getElementById("batteryPanel");
    const box = document.getElementById("battery");
    if (!panel || !box || panel.hidden) return;
    positionPopupNear(panel, box);
}

// 统一按 batteryPollInterval 一测；用链式 setTimeout，上一次回来才排下一次，请求不会堆积
// 服务端忙的时候会在响应里塞更大的 poll_ms，这里跟着放慢
function scheduleBatteryPoll() {
    const interval = batteryPollInterval;
    if (batteryPollTimer) clearTimeout(batteryPollTimer);
    batteryPollUsed = interval;
    batteryPollTimer = setTimeout(function () {
        batteryPollTimer = null;
        refreshPower(false)
            .catch(function () { /* 单次失败不影响下一轮 */ })
            .then(function () { scheduleBatteryPoll(); });
    }, interval);
}

function clampPollInterval(value) {
    const ms = Number(value);
    if (!Number.isFinite(ms)) return null;
    return Math.min(30000, Math.max(1000, Math.round(ms)));
}

function setBatteryPanel(open) {
    const panel = document.getElementById("batteryPanel");
    const box = document.getElementById("battery");
    if (!panel) return;
    if (open) {
        if (typeof setTimePanel === "function") setTimePanel(false);
        if (typeof setWifiPanel === "function") setWifiPanel(false);
        if (typeof setBluetoothPanel === "function") setBluetoothPanel(false);
    }
    batteryPanelOpen = open;
    panel.hidden = !open;
    if (box) box.classList.toggle("active", open);
    if (open) {
        panel.style.visibility = "hidden";
        positionBatteryPanel();
        panel.style.visibility = "";
        refreshPower(false);
        scheduleBatteryPoll();
    } else {
        scheduleBatteryPoll();
    }
}

function initBattery() {
    const box = document.getElementById("battery");
    const panel = document.getElementById("batteryPanel");
    if (!box) return;
    box.addEventListener("click", function (event) {
        event.stopPropagation();
        setBatteryPanel(!batteryPanelOpen);
    });
    if (panel) {
        panel.addEventListener("click", function (event) { event.stopPropagation(); });
    }
    const refresh = document.getElementById("batteryRefresh");
    if (refresh) {
        refresh.addEventListener("click", function (event) {
            event.stopPropagation();
            refreshPower(true);
        });
    }
    document.addEventListener("pointerdown", function (event) {
        if (!batteryPanelOpen) return;
        if (box.contains(event.target)) return;
        if (panel && panel.contains(event.target)) return;
        setBatteryPanel(false);
    }, true);
    window.addEventListener("blur", function () {
        if (batteryPanelOpen) setBatteryPanel(false);
    });
    document.addEventListener("keydown", function (event) {
        if (event.key === "Escape" && batteryPanelOpen) setBatteryPanel(false);
    });
    renderBattery();
    refreshPower(false);
    scheduleBatteryPoll();
    // 从后台切回来时立刻补一次，不用等下一个间隔
    document.addEventListener("visibilitychange", function () {
        if (!document.hidden) refreshPower(false);
    });
    window.addEventListener("resize", positionBatteryPanel);
}

// ==============================
// 关机 / 重启 / 注销 / 刷新桌面 / 恢复
// ==============================
function shutdown() { location.href = "shutdown.html"; }
function restart() { location.href = "restart.html"; }
function logout() { location.href = "logout.html"; }
function desktopreflash() { location.href = "desktop.html"; }
function restore() { location.href = "./setup/backtobe/1.html"; }
function pemodeexit() { location.href = "../syschoice.html"; }

// ==============================
// 页面加载入口
// ==============================
window.onload = () => {
    createContextMenu();
    createTaskbarContextMenu();
    renderDesktopIcons();
    renderTaskbarApps();
    bindSearch();
    enableWindowResize();

    const desktopBg = document.querySelector(".desktop-bg");
    if(desktopBg){
        desktopBg.addEventListener("pointerdown", (e) => {
            if (e.target.closest(".app-window")) return;
            if (activeWindowDom) {
                activeWindowDom.classList.remove("win-focus");
                activeWindowDom = null;
            }
        })
    }

    const showDesktop = document.querySelector(".show-desktop");
    if (showDesktop) {
        showDesktop.onclick = () => {
            document.querySelectorAll(".app-window").forEach(win => win.style.display = "none");
            const menu = document.getElementById("startMenu");
            if (menu) menu.style.display = "none";
            hideContextMenu();
            renderTaskbarApps();
            // 全部最小化后任务栏收回窄条
            syncMaximizedState();
        };
    }

    const startBtn = document.querySelector(".start-btn");
    if (startBtn) {
        startBtn.onclick = () => {
            // 独占模式下不弹开始菜单（那会把整个桌面/应用列表露出来），改成「运行」小窗
            if (only1ModeActive) {
                openRunDialog();
                return;
            }
            const menu = document.getElementById("startMenu");
            if (!menu) return;
            const willShow = menu.style.display !== "block";
            menu.style.display = willShow ? "block" : "none";
            hideContextMenu();
            // 打开菜单时向 iframe 刷新应用列表，保证刚安装的应用立即可见
            if (willShow) {
                const frame = document.getElementById("startMenuFrame");
                if (frame && frame.contentWindow) {
                    frame.contentWindow.postMessage(
                        { type: "startmenu-init", apps: mergeAppList() }, "*");
                }
            }
        };
    }

    document.onclick = hideContextMenu;

    updateTime();
    setInterval(updateTime, 1000);
    initTimePanel();
    initWifiPanel();
    initBluetoothPanel();
    initBattery();

    // 启动参数最后跑：等桌面、任务栏都初始化好再开窗
    applyStartupParams();
};

// ==============================
// 启动参数（PE 版用）
// 目前支持：
// ?startupapp=应用ID —— 开机直接打开这个应用，窗口居中、比默认 600×400 大一档
// ?mode=only1     —— 单应用独占模式，需配合 startupapp；应用存在时隐藏任务栏与桌面图标，
//                    关闭窗口前询问「是否退出」
// 以后新增参数都从这里取，避免各处自己解析 search
// ==============================
function getStartupParam(name) {
    try {
        const value = new URLSearchParams(window.location.search).get(name);
        return value ? value.trim() : "";
    } catch (e) {
        return "";
    }
}

function applyStartupParams() {
    const startupAppId = getStartupParam("startupapp");
    const mode = getStartupParam("mode");
    if (!startupAppId) return;
    if (typeof window.openAppById !== "function") return;
    try {
        window.openAppById(startupAppId);
    } catch (e) {
        console.warn("startupapp 打开失败：", e);
        return;
    }
    const win = document.querySelector(`.app-window[data-id="${startupAppId}"]`);
    // 应用不存在时不会建窗口，保持普通桌面
    if (!win) return;
    // only1 只在窗口确实建起来后才生效
    if (mode === "only1") {
        // ?exittittle= / ?exitnotice= 自定义退出提示，不写就用内置默认文案
        const exitTitle = getStartupParam("exittittle") || getStartupParam("exittitle");
        const exitNotice = getStartupParam("exitnotice");
        if (exitTitle) only1ExitTitle = exitTitle;
        if (exitNotice) only1ExitMessage = exitNotice;
        enterOnly1Mode(startupAppId, win);
    }
    // 「运行」保持左下角小窗，不放大
    if (startupAppId === "run") {
        placeRunWindow(win);
        bringWindowToTop(win);
        return;
    }
    // 覆盖 openApp 里默认的 left/top 100px，并把尺寸放大到视口的七成多
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const w = Math.min(Math.round(vw * 0.76), 980);
    const h = Math.min(Math.round(vh * 0.74), 700);
    win.style.width = w + "px";
    win.style.height = h + "px";
    win.style.left = Math.round((vw - w) / 2) + "px";
    win.style.top = Math.round((vh - h) / 2) + "px";
    bringWindowToTop(win);
}

// ==============================
// 【修复版】提供给iframe子页面调用：通过appId打开应用（实时读取已安装应用）
// ==============================
window.openAppById = function (appId) {
    // PE 版只认系统自带应用
    function getLocalApps() {
        return [];
    }
    function mergeAppList() {
        const localApps = getLocalApps();
        const result = [...DEFAULT_APPS];
        for (const app of localApps) {
            if (!app.id) continue;
            const exists = result.some(item => item.id === app.id);
            if (!exists) {
                result.push(app);
            }
        }
        return result;
    }
    const latestAppList = mergeAppList();
    const app = latestAppList.find(item => item.id === appId);
    if (!app) {
        console.warn("不存在该应用id：", appId);
        WGUI.alert({ title: "找不到应用", message: "系统未找到该应用，请确认已安装！", type: "warning" });
        return;
    }
    openApp(app);
};

// ==============================
// 【新增】postMessage 接收子页面打开应用请求（解决file跨域拦截）
// ==============================
window.addEventListener("message", async function (e) {
    const data = e.data;
    if (!data) return;

    const startMenuFrame = document.getElementById("startMenuFrame");
    const isStartMenu = startMenuFrame && startMenuFrame.contentWindow === e.source;
    const isAppFrame = Array.from(document.querySelectorAll(".app-window iframe"))
        .some(frame => frame.contentWindow === e.source);
    const expectedOrigin = window.location.protocol === "file:" ? "null" : window.location.origin;
    if (e.origin !== expectedOrigin || (!isStartMenu && !isAppFrame)) return;

    // ==============================
    // PE 安装程序（setup 页面跑在应用窗口的 iframe 里）
    // 握手：iframe 问「宿主是谁」，PE 回答 mode=pe
    // 许可条款页点「开始安装」→ 发消息让宿主跳转到指定页面（默认 desktop.html）
    // ==============================
    if (data.action === "wg-setup-probe") {
        if (e.source && typeof e.source.postMessage === "function") {
            e.source.postMessage({ action: "wg-setup-host", mode: "pe" }, "*");
        }
        return;
    }

    // ==============================
    // 「运行」小窗（独占模式下的唯一入口，输入应用 id 打开）
    // ==============================
    if (data.action === "run-list") {
        const apps = mergeAppList()
            .filter(item => item.id !== "run") // 不必把「运行」自己列在提示里
            .map(item => ({ id: item.id, name: item.name }));
        if (e.source && typeof e.source.postMessage === "function") {
            e.source.postMessage({ action: "run-list", apps: apps }, "*");
        }
        return;
    }

    if (data.action === "run-app") {
        const appId = typeof data.appId === "string" ? data.appId.trim() : "";
        const app = mergeAppList().find(item => item.id === appId);
        if (!app) {
            WGUI.alert({ title: "找不到应用", message: "没有 id 为 " + (appId || "（空）") + " 的应用。", type: "warning" });
            return;
        }
        openApp(app);
        return;
    }

    if (data.action === "run-exit") {
        if (only1ModeActive) {
            if (await confirmOnly1Exit()) pemodeexit();
            return;
        }
        pemodeexit();
        return;
    }

    // 安装程序里选了英文 → 让主窗口（而不是应用小窗）跳去旧版多语言安装程序
    if (data.action === "wg-setup-open-url") {
        const raw = typeof data.url === "string" ? data.url.trim() : "";
        // 绝对 http(s) 地址，或者相对 PE 根目录的站内路径（例如 ../setup/index.html）
        const isAbsolute = /^https?:\/\/[^\s]+$/i.test(raw);
        const isRelative = raw && !/^(?:[a-z][a-z0-9+.-]*:|\/\/|\/)/i.test(raw);
        if (isAbsolute || isRelative) location.href = raw;
        return;
    }

    if (data.action === "wg-setup-pe-license-next") {
        const raw = typeof data.url === "string" ? data.url.trim() : "";
        // 只接受站内相对路径（按 PE 根目录解析），外部地址直接忽略
        const target = raw.replace(/^\.\//, "");
        const isRelative = target && !/^(?:[a-z][a-z0-9+.-]*:|\/\/|\/)/i.test(target);
        location.href = isRelative ? target : "desktop.html";
        return;
    }

    if (data.action === "dialog") {
        window.WGUI.handleRequest(e);
        return;
    }

    if (data.action === "theme-change") {
        applyDesktopTheme(data.theme);
        return;
    }

    // PE 版时间固定显示秒，这个旧消息只做一次刷新，不再保存开关状态
    if (data.action === "taskbar-time-change") {
        updateTime();
        return;
    }

    if (data.action === "closeApp") {
        const appWindow = Array.from(document.querySelectorAll(".app-window")).find(win => {
            const iframe = win.querySelector("iframe");
            return iframe && iframe.contentWindow === e.source;
        });
        if (appWindow) {
            // 单应用独占模式下，应用内部请求关闭 = 退出 PE，先弹确认
            if (only1ModeActive && appWindow.dataset.id === only1AppId) {
                if (await confirmOnly1Exit()) pemodeexit();
                return;
            }
            closeAppWindow(appWindow);
        }
        return;
    }

    // 开始菜单 iframe 请求应用列表 → 回传合并后的完整列表
    if (data.action === "startmenu-request") {
        const latestAppList = mergeAppList();
        const frame = document.getElementById("startMenuFrame");
        if (frame && frame.contentWindow) {
            frame.contentWindow.postMessage(
                { type: "startmenu-init", apps: latestAppList }, "*");
        }
        return;
    }

    // 开始菜单 iframe 电源按钮 → 执行电源动作
    if (data.action === "power") {
        const cmd = data.cmd;
        if (cmd === "shutdown") shutdown();
        else if (cmd === "restart") restart();
        else if (cmd === "logout") logout();
        else if (cmd === "reflash") desktopreflash();
        else if (cmd === "peexit") pemodeexit();
        else if (cmd === "restore") {
            if (data.target === "phase2") {
                location.href = "https://andy5338hotmailcom.github.io/wg_sys_be/setup/backtobe/2.html";
            } else {
                restore();
            }
        }
        return;
    }

    // 开始菜单 iframe 右键应用 → 在主窗口弹出右键菜单
    if (data.action === "startmenu-contextmenu") {
        const app = mergeAppList().find(item => item.id === data.appId);
        if (!app) {
            console.warn("右键菜单：未找到应用", data.appId);
            return;
        }
        currentRightClickApp = app;
        // iframe 内坐标 + iframe 相对视口偏移 = 主窗口坐标
        const frame = document.getElementById("startMenuFrame");
        let x = data.x, y = data.y;
        if (frame) {
            const rect = frame.getBoundingClientRect();
            x = data.x + rect.left;
            y = data.y + rect.top;
        }
        showContextMenu(x, y);
        return;
    }

    // 打开应用（统一使用顶层全局 mergeAppList/getLocalApps，避免函数声明提升遮蔽）
    if (data.action === "openApp" && data.appId) {
        const latestAppList = mergeAppList();
        const app = latestAppList.find(item => item.id === data.appId);
        if (!app) {
            console.warn("不存在该应用id：", data.appId);
            WGUI.alert({ title: "找不到应用", message: "系统未找到该应用，请确认已安装！", type: "warning" });
            return;
        }

        // 只有应用窗口发来的请求才确认；开始菜单是用户直接点击，直接打开
        if (!isStartMenu) {
            let sourceName = "未知应用";
            const sourceWin = Array.from(document.querySelectorAll(".app-window")).find(win => {
                const frame = win.querySelector("iframe");
                return frame && frame.contentWindow === e.source;
            });
            if (sourceWin && sourceWin.dataset.id) {
                const sourceApp = latestAppList.find(item => item.id === sourceWin.dataset.id);
                if (sourceApp) sourceName = sourceApp.name;
            }

            const confirmed = await WGUI.confirm({
                title: "打开软件",
                message: `确定打开 ${app.name} 吗？（来自 ${sourceName}）`
            });
            if (!confirmed) return;
        }

        openApp(app);
        // 打开应用后自动收起开始菜单
        const menu = document.getElementById("startMenu");
        if (menu) menu.style.display = "none";
        hideContextMenu();
    }
});
