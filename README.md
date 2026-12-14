# FORMA · 粒子剧场 / Particle Theater

[在线体验 / Live demo](https://forma-starlight.pages.dev/)

拖动星尘，让鲸、蝴蝶、水母、莲花和银河在指尖聚散。打开声音后，触碰画面还会触发音符。网页使用原生 JavaScript、WebGL 和 Web Audio，无需登录或安装依赖。

## 语言

右上角的 EN 和 ZH 可以随时切换语言，当前作品、声音、播放状态和调节参数都会保留。首次访问主页时，中文浏览器默认显示中文，其他语言的浏览器默认显示英文。手动切换后，浏览器会记住你的选择。

分享时可用 [中文版](https://forma-starlight.pages.dev/?lang=zh) 或 [English](https://forma-starlight.pages.dev/?lang=en) 直接指定语言。链接里的 lang 参数优先于浏览器已保存的偏好。

Use EN or ZH in the top bar to switch languages without interrupting the animation. Your browser remembers the selection. Add ?lang=en or ?lang=zh to a link to open the English or Chinese interface directly.

## 运行

在仓库根目录启动静态 HTTP 服务即可，无需构建。已安装 Python 3 的电脑可运行以下命令。

    python -m http.server 8763 --bind 127.0.0.1

然后用浏览器打开 [本地网页](http://127.0.0.1:8763/)。请通过 HTTP 加载素材，以便浏览器读取原画的像素。

To run locally, start the HTTP server above from the repository root and open [localhost](http://127.0.0.1:8763/). No build step or package installation is required.

## 操作

- 按住鼠标或手指拖动可拨动星尘。开启声音后，拖动也能触发音符。
- 数字 1 到 5 可选择作品，方向键可前后切换。
- M 控制声音，F 切换沉浸模式，S 导出没有界面元素的 PNG。空格可以暂停或继续播放。控件获得焦点时，空格和方向键保留控件本身的功能。
- 调节面板可以改变流动速度、密度、扩散程度和色相，设置在场景之间保留，刷新页面后复位。

## 实现

- index.html 和 forma.css 负责界面布局，show.js 管理场景、手势、背景绘制和图片导出。
- particles.js 将五幅 AI 创作的 WebP 原画采样成点云，按场景计算每个粒子的空间位置，再用 WebGL 着色器完成运动、色相变换和泛光。
- fallback.js 在不支持 WebGL 时使用 Canvas 2D，粒子数量、光晕和转场效果会有所简化。
- sound.js 用 Web Audio 在浏览器内实时合成环境音乐，无需外部音频。
- Title.woff2 为 Noto Serif SC 的标题字形子集，字体许可见 NotoSerifSC-OFL.txt。
