# 猪猪小屋 · 2026 圣诞请柬

用浏览器直接打开 [圣诞请柬.html](./圣诞请柬.html)。插画、贴纸、页面字体和代码都在这一个文件里。`index.html` 是只有 1.7 KB 的分享入口：只带微信卡片所需的 meta 并立即跳转到 `圣诞请柬.html`，避免微信爬虫解析 5.7 MB 的完整单文件。当前微信分享链接由 WorkBuddy 内置托管发布（`https://christmas-invite-67794.app.workbuddy.host/?sharecode=Q5PT2BKPDY`）；GitHub Pages 的 github.io 地址在微信内抓取不到，不作为默认分享地址。

## 使用

页面内嵌完整的《Cozy Christmas》（MP3 128 kbps 立体声，44.1 kHz，3:00；由原始 192 kbps 转码，原始文件保留在 git 历史中）。打开时自动尝试有声循环播放。如果浏览器限制自动播放，首次轻触页面即可启动。右上角的音符按钮可以暂停或继续播放，切换步骤时保留播放位置和开关状态。

点按按钮时会播放 `click.wav`（取自 `Clicked_In.wav`，保留原始 24 位音频，去除附加标签） 并缩放回弹。签名、拖动贴纸和点击禁用按钮时不会播放音效。点击音效与背景音乐独立，右上角音符只控制背景音乐。开启系统的减少动态效果后，按钮跳过回弹。

1. 点「我来赴约」，填写姓名，确认出席。
2. 用手指或鼠标在蓝色雪地签名。「撤销」只撤回最后一笔，「清空」移除全部笔迹。
3. 从贴纸栏直接拖到信纸上，松手贴好。在信纸外松手会取消。也可以点按添加，再拖动移位或点信纸上的目标位置。双击旋转 30°，点 × 删除。键盘可用方向键移动、回车旋转、Delete 删除。
4. 确认后点「保存到本地」，得到 1536 × 2304 的 PNG。iOS 或微信内会弹出整图，可长按保存或点下载链接。
5. 「寄出回信」会播放信纸装封、投递和窗景动画。点「查看请柬」可回到成品页。系统开启减少动态效果时直接显示窗景。

姓名、签名和贴纸仅保存在当前页的内存中。点「上一步」可继续修改，关闭或刷新前请保存图片。页面不会发送姓名、签名或出席记录。

## 微信分享卡片

链接在微信中分享时的预览卡片由分享入口 `index.html`（模板 `src/entry.html`）头部的 Open Graph 标签决定，完整页面 `圣诞请柬.html` 带同样标签作为兜底：

- `og:title`：你收到一份邀请函
- `og:description`：快来打开看看
- `og:image`：`assets/share.jpg`（300 × 300 JPEG，需与页面一同部署）
- `og:url`、`canonical`：分享链接 `https://christmas-invite-67794.app.workbuddy.host/?sharecode=Q5PT2BKPDY`
- 入口页只负责展示卡片并立即跳转到 `圣诞请柬.html`，跳转地址保留同一个 `sharecode` 查询参数

分享链接配置在 `src/build.cjs` 的 `pageUrl`，`og:image` 与跳转地址由它自动推导并保留同一 `sharecode` 查询参数（托管链接缺少该参数会返回 403）。更换地址后执行 `PAGE_URL=https://你的地址/ node src/build.cjs` 重新构建。微信会缓存抓取结果，修改后需等缓存过期，或用带新查询参数的链接（如 `&v=2`）验证。

## 修改与验证

- `src/entry.html` 是分享入口模板；完整页面结构、样式和交互分别在 `src/index.html`、`src/style.css`、`src/app.js`。源文件含资源占位符，请打开构建后的 HTML 体验。
- 在本目录执行 `node src/build.cjs` 重新生成 `圣诞请柬.html`（完整单文件）和 `index.html`（轻量分享入口），只需要 Node.js。字体使用站酷快乐体的静态文案子集，授权见 `assets/OFL.txt`。其他文字采用设备可用字体。
- 测试使用 Node.js、Playwright、pngjs 和本机 Chrome。执行 `node --test --test-reporter=spec tests/invitation.test.cjs` 检查模拟触摸、鼠标、尺寸适配和 PNG 内容。执行 `node tests/preview.cjs` 生成预览及流程截图。
- [插画资源](./assets/)和[内置图像生成工具的提示词](./插画提示词.md)随项目保存。
