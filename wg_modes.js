(function () {
    "use strict";

    var root = document.documentElement;
    var mode = root.dataset.wgMode === "3" ? "3" : "0";
    if (mode !== root.dataset.wgMode) root.dataset.wgMode = mode;

    window.addEventListener("storage", function (event) {
        if (event.key === "WG_mode") {
            var nextMode = event.newValue === "3" ? "3" : "0";
            if (nextMode !== root.dataset.wgMode) window.location.reload();
        }
        if (event.key === "WG_color") {
            root.dataset.wgTheme = event.newValue === "b" ? "b" : "w";
        }
    });

    if (mode !== "3") return;

    var panel = document.querySelector(".wg-quickpanel");
    var statusbar = document.querySelector(".wg-statusbar");
    var statusClock = document.querySelector(".wg-statusbar-clock");
    var wifiIcon = document.getElementById("wifi");
    var batteryIcon = document.getElementById("battery");
    var wifiFrame = document.getElementById("wifiFrame");
    // 蓝牙面板尚未实现，连同假状态一起注释掉，避免点图标没反应
    // var bluetoothButton = document.querySelector(".wg-statusbar-bluetooth");
    var wifiState = { known: false, enabled: false };
    var hidePanelTimer = null;
    var gesture = null;
    var statusTap = null;

    if (statusbar) statusbar.hidden = false;
    if (statusbar && wifiIcon) statusbar.appendChild(wifiIcon);
    if (statusbar && batteryIcon) statusbar.appendChild(batteryIcon);
    // 蓝牙图标是「打开蓝牙面板」的入口（面板本身有），按规格搬去状态栏右上
    var bluetoothIcon = document.getElementById("bluetooth");
    if (statusbar && bluetoothIcon) statusbar.appendChild(bluetoothIcon);

    function readFlag(key) {
        try {
            return localStorage.getItem(key) === "1";
        } catch (error) {
            console.error("无法读取设备模式设置：", error);
            return false;
        }
    }

    function writeValue(key, value) {
        try {
            localStorage.setItem(key, String(value));
        } catch (error) {
            console.error("无法保存设备模式设置：", error);
        }
    }

    function updateClock() {
        if (!statusClock) return;
        var now = new Date();
        var pad = function (value) { return String(value).padStart(2, "0"); };
        // 秒数跟任务栏设置共用同一个开关：wg_taskbar_time 为 "0" 就不显示秒
        var withSeconds = true;
        try {
            withSeconds = localStorage.getItem("wg_taskbar_time") !== "0";
        } catch (error) { /* 忽略 */ }
        var clock = pad(now.getHours()) + ":" + pad(now.getMinutes())
            + (withSeconds ? ":" + pad(now.getSeconds()) : "");
        var date = now.getFullYear() + "/" + pad(now.getMonth() + 1) + "/" + pad(now.getDate());
        statusClock.textContent = clock + " " + date;
    }

    function postWifiMessage(message) {
        if (!wifiFrame || !wifiFrame.contentWindow) return;
        wifiFrame.contentWindow.postMessage(message, "*");
    }

    function renderToggles() {
        // 蓝牙 / 飞行模式 / 勿扰 / 旋转锁定 目前没有后端，对应按钮已注释，这里一并注释
        // var bluetoothEnabled = readFlag("WG_bluetooth");
        // var airplaneEnabled = readFlag("WG_airplane");
        // var dndEnabled = readFlag("WG_dnd");
        // var rotationLocked = readFlag("WG_rotation_lock");
        // if (bluetoothButton) {
        //     bluetoothButton.setAttribute("aria-pressed", bluetoothEnabled ? "true" : "false");
        //     bluetoothButton.title = bluetoothEnabled ? "蓝牙：已开启" : "蓝牙：已关闭";
        // }
        Array.prototype.forEach.call(document.querySelectorAll(".wg-quick-toggle"), function (button) {
            var key = button.dataset.toggle;
            var active = key === "wifi" ? wifiState.enabled : false;
            button.classList.toggle("is-active", active);
            button.setAttribute("aria-pressed", active ? "true" : "false");
        });
        if (wifiIcon) {
            wifiIcon.classList.toggle("is-off", wifiState.known && !wifiState.enabled);
            wifiIcon.classList.toggle("is-unknown", !wifiState.known);
        }
    }

    function closeIconPanels() {
        // 时间 / Wi-Fi / 电量三个面板在 desktop.js 里，打开快捷面板时先收掉它们
        if (typeof window.setTimePanel === "function") window.setTimePanel(false);
        if (typeof window.setWifiPanel === "function") window.setWifiPanel(false);
        if (typeof window.setBatteryPanel === "function") window.setBatteryPanel(false);
    }

    function setPanelOpen(open) {
        if (!panel) return;
        if (hidePanelTimer !== null) {
            clearTimeout(hidePanelTimer);
            hidePanelTimer = null;
        }
        if (open) {
            closeIconPanels();
            panel.hidden = false;
            panel.setAttribute("aria-hidden", "false");
            requestAnimationFrame(function () {
                panel.classList.add("is-open");
            });
        } else {
            panel.classList.remove("is-open");
            panel.setAttribute("aria-hidden", "true");
            hidePanelTimer = setTimeout(function () {
                if (!panel.classList.contains("is-open")) panel.hidden = true;
                hidePanelTimer = null;
            }, 240);
        }
    }

    // 蓝牙未实现，这层先注释，等蓝牙面板做好再解开
    // function setBluetoothEnabled(enabled) {
    //     writeValue("WG_bluetooth", enabled ? "1" : "0");
    //     renderToggles();
    // }

    function setWifiEnabled(enabled) {
        if (!wifiState.known || wifiState.enabled !== enabled) {
            postWifiMessage({ type: "wifi-set-enabled", enabled: enabled });
        }
    }

    function openSettings() {
        setPanelOpen(false);
        if (typeof window.openAppById === "function") {
            window.openAppById("settings");
        } else {
            console.error("无法打开设置：应用窗口管理器尚未就绪。");
        }
    }

    // 快捷面板里的 Wi-Fi / 蓝牙不是开关，是跳到对应面板（开关状态在面板里改）
    function jumpToPanel(name) {
        setPanelOpen(false);
        var opener = window["set" + name + "Panel"];
        if (typeof opener === "function") {
            opener(true);
        } else {
            console.error("找不到面板：" + name);
        }
    }

    function handleToggle(key) {
        if (key === "wifi") {
            jumpToPanel("Wifi");
        } else if (key === "bluetooth") {
            jumpToPanel("Bluetooth");
        } else if (key === "settings") {
            openSettings();
        }
        // 飞行模式 / 勿扰 / 旋转锁定 没有后端，按钮与分支一起注释掉
        // else if (key === "airplane") { ... }
    }

    function startGesture(event) {
        if (event.button !== 0 || event.isPrimary === false) return;
        gesture = {
            pointerId: event.pointerId,
            startY: event.clientY,
            lastY: event.clientY,
            lastTime: performance.now(),
            velocity: 0,
            delta: 0,
            dragging: false,
            settled: false,
            wasOpen: !panel.hidden && panel.classList.contains("is-open")
        };
    }

    function setDragTransform(delta) {
        var offset = gesture.wasOpen
            ? Math.min(0, delta)
            : Math.max(0, Math.min(delta, panel.offsetHeight + 20));
        if (!gesture.wasOpen) {
            panel.style.transform = "translate(-50%, calc(-100% - 16px + " + offset + "px))";
        } else {
            panel.style.transform = "translate(-50%, " + offset + "px)";
        }
    }

    function finishGesture(event, cancelled) {
        if (!gesture || event.pointerId !== gesture.pointerId) return;
        var current = gesture;
        gesture = null;
        statusbar.classList.remove("is-pulling");
        if (!current.dragging) return;
        panel.classList.remove("is-dragging");
        panel.style.transform = "";
        if (cancelled) {
            setPanelOpen(current.wasOpen);
            return;
        }
        // 一滑就到底：越过 6px 时已经吸附开了/收了，这里不再二次判定
        if (current.settled) return;
        var open = current.wasOpen
            ? !(current.delta < -6 || current.velocity < -0.2)
            : current.delta > 6 || current.velocity > 0.2;
        setPanelOpen(open);
    }

    if (statusClock) {
        updateClock();
        window.setInterval(updateClock, 1000);
    }

    // 蓝牙未实现，状态栏蓝牙按钮的点击绑定一并注释
    // if (bluetoothButton) {
    //     bluetoothButton.addEventListener("click", function () {
    //         setBluetoothEnabled(!readFlag("WG_bluetooth"));
    //     });
    // }

    if (panel) {
        panel.addEventListener("click", function (event) {
            var toggle = event.target.closest("[data-toggle]");
            if (toggle) {
                handleToggle(toggle.dataset.toggle);
                return;
            }
            if (event.target.closest(".wg-quick-settings")) openSettings();
        });
        Array.prototype.forEach.call(panel.querySelectorAll("[data-slider]"), function (slider) {
            var kind = slider.dataset.slider;
            var key = kind === "brightness" ? "WG_brightness"
                : kind === "opacity" ? "WG_opacity" : null;
            if (!key) return; // 音量滑条已注释，遇到也跳过
            var minimum = Number(slider.min);
            var maximum = Number(slider.max);
            var fallback = kind === "brightness" ? 1 : 1;
            var storedValue = localStorage.getItem(key);
            var stored = storedValue === null ? NaN : Number(storedValue);
            slider.value = Number.isFinite(stored)
                ? Math.min(maximum, Math.max(minimum, stored))
                : fallback;
            if (kind === "brightness") {
                root.style.setProperty("--wg-brightness", slider.value);
            } else {
                root.style.setProperty("--wg-glass-alpha", slider.value);
            }
            slider.addEventListener("input", function () {
                writeValue(key, slider.value);
                if (kind === "brightness") {
                    root.style.setProperty("--wg-brightness", slider.value);
                } else {
                    root.style.setProperty("--wg-glass-alpha", slider.value);
                }
            });
        });
        panel.addEventListener("pointerdown", function (event) {
            if (event.target.closest("button, input, label")) return;
            startGesture(event);
        });
    }

    if (statusbar) {
        // 点状态栏上的图标 → 打开各自的面板，同时把快捷面板收回去
        [wifiIcon, batteryIcon].forEach(function (icon) {
            if (!icon) return;
            icon.addEventListener("click", function () {
                setPanelOpen(false);
            });
        });
        statusbar.addEventListener("pointerdown", function (event) {
            // 空白区：既记下滑手势起点，也记一次可能的点击
            if (event.target.closest("button")) return;
            if (event.clientY > 34) return;
            statusTap = {
                pointerId: event.pointerId,
                x: event.clientX,
                y: event.clientY,
                time: performance.now()
            };
            startGesture(event);
        });
        statusbar.addEventListener("click", function (event) {
            if (event.target.closest(".wg-statusbar-time")) {
                setPanelOpen(false);
                var taskbarTime = document.getElementById("time");
                if (taskbarTime) taskbarTime.click();
            }
        });
    }

    document.addEventListener("pointermove", function (event) {
        if (!gesture || event.pointerId !== gesture.pointerId) return;
        var now = performance.now();
        var delta = event.clientY - gesture.startY;
        var step = event.clientY - gesture.lastY;
        var elapsed = Math.max(1, now - gesture.lastTime);
        gesture.velocity = step / elapsed;
        gesture.delta = delta;
        gesture.lastY = event.clientY;
        gesture.lastTime = now;
        // 移动超过 8px 就不算「点击」，别让一次滑动被当成 tap
        if (statusTap && Math.abs(delta) > 8) statusTap = null;
        // 越过 6px 就认定方向，直接整块带出来（不跟手半吊着）
        if (!gesture.dragging && Math.abs(delta) > 6) {
            gesture.dragging = true;
            gesture.settled = true;
            panel.hidden = false;
            panel.classList.remove("is-dragging");
            statusbar.classList.add("is-pulling");
            if (gesture.wasOpen && delta < 0) {
                setPanelOpen(false);
            } else if (!gesture.wasOpen && delta > 0) {
                setPanelOpen(true);
            } else {
                // 方向反了（已开还往下、或已关还往上）→ 维持原状态
                gesture.settled = false;
            }
            event.preventDefault();
            return;
        }
        if (gesture.dragging) {
            event.preventDefault();
        }
    }, { passive: false });

    document.addEventListener("pointerup", function (event) {
        if (statusTap && event.pointerId === statusTap.pointerId) {
            var tap = statusTap;
            statusTap = null;
            var moved = Math.abs(event.clientX - tap.x) + Math.abs(event.clientY - tap.y);
            var elapsed = performance.now() - tap.time;
            if (moved < 8 && elapsed < 300) {
                // 点状态栏空白区 = 开关快捷面板
                gesture = null;
                setPanelOpen(panel.hidden || !panel.classList.contains("is-open"));
                return;
            }
        }
        finishGesture(event, false);
    });
    document.addEventListener("pointercancel", function (event) {
        statusTap = null;
        finishGesture(event, true);
    });

    document.addEventListener("pointerdown", function (event) {
        if (panel.hidden || panel.contains(event.target)) return;
        // 状态栏自己的点击由 statusbar 处理（开关面板），别在这里先关掉
        if (statusbar && statusbar.contains(event.target)) return;
        setPanelOpen(false);
    }, true);

    document.addEventListener("keydown", function (event) {
        if (event.key === "Escape" && !panel.hidden) setPanelOpen(false);
    });

    window.addEventListener("message", function (event) {
        if (!wifiFrame || event.source !== wifiFrame.contentWindow) return;
        var data = event.data;
        if (!data || data.type !== "wifi-state") return;
        wifiState = { known: data.known === true, enabled: data.enabled === true };
        renderToggles();
    });

    window.addEventListener("storage", function (event) {
        if (["WG_bluetooth", "WG_airplane", "WG_dnd", "WG_rotation_lock"].indexOf(event.key) !== -1) {
            renderToggles();
        }
        if (event.key === "WG_brightness") {
            var value = Number(event.newValue);
            if (Number.isFinite(value)) root.style.setProperty("--wg-brightness", Math.min(1, Math.max(0.4, value)));
        }
        // 设置里改了「显示秒」要立刻反映到状态栏时钟
        if (event.key === "wg_taskbar_time") updateClock();
    });

    var brightnessValue = localStorage.getItem("WG_brightness");
    var savedBrightness = brightnessValue === null ? NaN : Number(brightnessValue);
    if (Number.isFinite(savedBrightness)) {
        root.style.setProperty("--wg-brightness", Math.min(1, Math.max(0.4, savedBrightness)));
    }
    renderToggles();
    if (wifiFrame) {
        wifiFrame.addEventListener("load", function () {
            postWifiMessage({ type: "wifi-state-request" });
        });
        postWifiMessage({ type: "wifi-state-request" });
    }
})();
