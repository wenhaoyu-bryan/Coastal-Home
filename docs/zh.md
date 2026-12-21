# 用 Codex 搭一辆自己的海边房车

[返回项目](../README.md) · [查看线框拆解效果](inside.jpg)

用 Node.js 24 和支持 WebGL 2 的浏览器。在终端运行以下命令。

```sh
git clone https://github.com/wenhaoyu-bryan/Coastal-Home.git
cd Coastal-Home
npm ci
npm run dev
```

打开终端给出的地址，点右下角的「中文」。拖动看四周，按 WASD 或推手机摇杆走动，E 操作车门。点「物件」也能选桌上的东西。

## 打开这个文件夹，依次把三段话交给 Codex

**先放进自己的内容**。在第一段话下面附上两个作品的链接、简介和一篇短文。

> 先读 AGENTS.md 和 content/site.json。保留第一个 #study 拆解入口，把其余作品和日记换成下方真实内容，补齐中英文。不要改房车模型。跑 npm run build，给我本地预览，先不发布。

**再换一幅画**。只把允许分发且去掉位置元数据的图片放入 public/prints/。第一张适合竖图，第二张适合横图，关窗后会裁成约 2.62 比 1 的宽幅。最后一张对应餐盘。

> 我已经放好 public/prints/bay.webp。把它插到相册第一位，id 用 bay，加上中英文图注。检查相框、翻页、关窗换景和手机布局。运行 npm run check。

**换一个喜欢的时间**。从 [房车场景](../src/room/walk.ts) 开始，改完在同一个座位比对效果。

> 让初始时间变成傍晚五点半。核对时间控件、光照和阴影。手动调到另一个时间，打开「拆解房车」，依次试线框、材质、光照、物理和交互。退出后保留我选的时间和视角。

## 预览和发布

运行 `npm run build` 和 `npm run preview`。在手机和桌面宽度检查英文首页、`?lang=zh`、`#study`、`#court`，确认关掉动画后仍可操作。将 `dist/` 里的文件连同许可说明放到静态托管服务即可。仓库内的自动检查只构建，不部署。[GitHub Pages 发布说明](codex.md#4-verify-and-publish-your-own-copy)

示例包含五张原创插画、两段器乐、海浪声和投篮轨迹回放。作者个人站的文章、相册、流媒体和完整篮球游戏由个人站独立维护。放进 `public/` 的文件会随网站一起公开。
