// 欢迎页正文。
// 和 startmenu 一样，文案跟着 localStorage 的 wg_lang 走（zh-cn / en-us / en-xa）。
// en-xa 不手写，由 en-us 自动生成伪本地化，用来检查文本膨胀后的排版。
window.WG_WELCOME_I18N = {
    "zh-cn": [
        {
            id: "about",
            label: "关于系统",
            title: "关于大雁系统",
            html: "<p>大雁系统（Wildgoose System）是一套从零开始的、运行在浏览器里的桌面环境，不需要本地安装。</p>" +
                  "<p>本版本为<b>SE</b>（Second Edition），由<b>BE</b>（Beginning Edition）过度而来。</p>" +
                  "<p>我们欢迎您使用和测试，点击左边的按钮开始探索。</p>"
        },
        {
            id: "apps",
            label: "应用商店",
            title: "应用商店",
            html: "<p>应用商店在开始菜单里。打开之后左侧是三个入口：<b>应用</b>、<b>卸载</b>、<b>安装 Wgapp</b>。</p>" +
                  "<p>右侧是应用卡片，顶部带搜索框。装好的应用会自动出现在开始菜单和桌面图标里。</p>" +
                  "<p>目前应用商店软件缺少，如果可以请反馈</p>" +
                  "<p><button class=\"cta\" id=\"app_feedback\">打开反馈页面</button></p>" +
                  "<p>点击下方按钮打开应用商店</p>" +
                  "<p><button class=\"cta\" id=\"app_appstore\">打开应用商店</button></p>"
        },
        {
            id: "settings",
            label: "设置与个性化",
            title: "设置与个性化",
            html: "<p>设置里的「个性化」界面可以切换白色和黑色主题。</p>" +
                  "<p>「个性化」页面里还能换桌面壁纸：可以选多张图片轮播，并设置切换间隔。</p>" +
                  "<p>点击下方按钮打开设置</p>" +
                  "<p><button class=\"cta\" id=\"app_settings\">打开设置</button></p>"
        },
        {
            id: "browser",
            label: "内置浏览器",
            title: "内置浏览器",
            html: "<p>内置浏览器可以直接打开网页，窗口跟其他应用一样支持拖动、缩放和吸附。</p>" +
                  "<p>网页跑在独立的 iframe 里，不会影响桌面本身。</p>" +
                  "<p>点击下方按钮打开内置浏览器</p>" +
                  "<p><button class=\"cta\" id=\"app_browser\">打开内置浏览器</button></p>"
        },
        {
            id: "start",
            label: "开始使用",
            title: "开始使用",
            html: "<p>左上角的「开始」按钮打开应用列表，右侧四个按钮分别是重启、关机、注销和刷新桌面。</p>" +
                  "<p>双击桌面图标可以打开应用，右键图标可以固定到开始菜单或任务栏。</p>"
        }
    ],
    "en-us": [
        {
            id: "about",
            label: "About",
            title: "About Wildgoose System",
            html: "<p>Wildgoose System is a desktop environment built from scratch that runs entirely in the browser — no local installation required.</p>" +
                  "<p>This release is <b>SE</b> (Second Edition), evolved from <b>BE</b> (Beginning Edition).</p>" +
                  "<p>You are welcome to use and test it. Click the entries on the left to start exploring.</p>"
        },
        {
            id: "apps",
            label: "App store",
            title: "App store",
            html: "<p>The app store lives in the Start menu. Once opened, the left side has three entries: <b>Apps</b>, <b>Uninstall</b>, <b>Install Wgapp</b>.</p>" +
                  "<p>The right side shows app cards with a search box on top. Installed apps show up automatically in the Start menu and as desktop icons.</p>" +
                  "<p>Feedback is welcome — the store is still short of apps.</p>" +
                  "<p><button class=\"cta\" id=\"app_feedback\">Open feedback page</button></p>" +
                  "<p>Click the button below to open the app store</p>" +
                  "<p><button class=\"cta\" id=\"app_appstore\">Open app store</button></p>"
        },
        {
            id: "settings",
            label: "Settings",
            title: "Settings and personalization",
            html: "<p>The <b>Personalization</b> page in Settings switches between the light and dark themes.</p>" +
                  "<p>Wallpaper can be changed there too: pick several images for a slideshow and set the switch interval.</p>" +
                  "<p>Click the button below to open Settings</p>" +
                  "<p><button class=\"cta\" id=\"app_settings\">Open Settings</button></p>"
        },
        {
            id: "browser",
            label: "Browser",
            title: "Built-in browser",
            html: "<p>The built-in browser opens web pages directly, and its window supports dragging, resizing and snapping like any other app.</p>" +
                  "<p>Pages run inside their own iframe, so they never affect the desktop itself.</p>" +
                  "<p>Click the button below to open the built-in browser</p>" +
                  "<p><button class=\"cta\" id=\"app_browser\">Open built-in browser</button></p>"
        },
        {
            id: "start",
            label: "Getting started",
            title: "Getting started",
            html: "<p>The <b>Start</b> button at the top left opens the app list; the four buttons on the right are Restart, Shut down, Sign out and Refresh desktop.</p>" +
                  "<p>Double-click a desktop icon to open an app, and right-click an icon to pin it to the Start menu or taskbar.</p>"
        }
    ]
};

// en-xa：由 en-us 自动生成伪本地化，只替换标签之间的文本，不动标签和属性
(function () {
    var MAP = {
        a: "á", b: "þ", c: "ç", d: "đ", e: "é", f: "ƒ", g: "ğ", h: "ĥ",
        i: "í", j: "ĵ", k: "ķ", l: "ĺ", m: "ḿ", n: "ñ", o: "ô", p: "ƥ",
        q: "ǫ", r: "ŕ", s: "š", t: "ť", u: "ü", v: "ṽ", w: "ŵ", x: "ẋ",
        y: "ý", z: "ž"
    };

    function pseudoLetters(text) {
        return text.replace(/[A-Za-z]+/g, function (word) {
            var out = "";
            for (var i = 0; i < word.length; i++) {
                var ch = word.charAt(i);
                var low = ch.toLowerCase();
                var m = MAP[low] || ch;
                out += (ch === low) ? m : m.charAt(0).toUpperCase() + m.slice(1);
            }
            return out;
        });
    }

    function pseudoText(text) {
        if (!text.trim()) return text;
        return "‹" + pseudoLetters(text) + "›";
    }

    function pseudoHtml(html) {
        return html.replace(/>([^<]*)</g, function (all, text) {
            return ">" + pseudoText(text) + "<";
        });
    }

    window.WG_WELCOME_I18N["en-xa"] = window.WG_WELCOME_I18N["en-us"].map(function (tab) {
        return {
            id: tab.id,
            label: pseudoText(tab.label),
            title: pseudoText(tab.title),
            html: pseudoHtml(tab.html)
        };
    });
})();

// 旧接口保留：默认中文，避免其他页面直接引用时炸掉
window.WG_WELCOME_TABS = window.WG_WELCOME_I18N["zh-cn"];
