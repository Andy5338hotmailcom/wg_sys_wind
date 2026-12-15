# Wind 主题音效 · MIDI 娱乐版

仅供玩。**不接入系统**，`media/` 里的 mp3/ogg 才是正式资产。

## 文件

| MIDI | 时长 | 主奏 |
|---|---|---|
| startup_wind.mid | 7.29s | 颤音琴 + 竖琴 + 长笛，D-F#-A-D 上行 |
| shutdown_wind.mid | 6.29s | 颤音琴 + 长笛，先扬后落 |
| error_wind.mid | 0.65s | 马林巴两声短促下行 |
| welcomestart_wind.mid | 29.92s | 颤音琴主旋律 + 竖琴分解 + 长笛对句 |
| welcomebackground_wind.mid | 11.11s | 竖琴 8 分音符型，4 小节整循环 |
| oobestart_wind.mid | 28.74s | 陶笛主旋律 + 竖琴长音，更空旷 |
| oobackground_wind.mid | 42.60s | 竖琴慢琶音，16 小节整循环 |

七段合计 5.3 KB，比原 wav 版小 4400 倍。

## 规格

- Type-1 MIDI，PPQ 480，D 大调（两个升号）
- GM 音色：11 颤音琴 / 12 马林巴 / 73 长笛 / 46 竖琴 / 79 陶笛
- 风声：GM 121 Breath Noise + 122 Seashore，低力度长音铺底（这是 MIDI 里唯一能近似"风"的手段，实际听感是气声，不是真风声）
- 两段循环都按整小节构造：welcomebackground 4 小节 @94bpm，oobackground 16 小节 @90bpm，循环点在拍点上
- 欢迎页与 OOBE 用同一段旋律动机和同一套和声进行，配器不同

## 试听

- 直接听：`preview\*.mp3`（FluidR3 GM 音色库渲染，接近 Windows 自带波表的效果）
- 原始 MIDI：双击用 Windows Media Player 打开，走系统波表

## 注意

- 浏览器不能播 `.mid`，`<audio>` 不支持，必须外挂 JS 合成器 + 音色库。所以这套只能离线玩，不要接进 `desktop.js`。
- 旋律是按 wind 版音效的情绪重写的，不是音频转录，音符不会一一对应。