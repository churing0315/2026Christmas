const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const encode = file => fs.readFileSync(path.join(root, 'assets', file)).toString('base64');
// 分享入口地址（页面最终访问地址，含 sharecode 等查询参数）。
// 更换部署地址时用环境变量 PAGE_URL 覆盖后重新构建：
// PAGE_URL=https://example.com/invite/ node src/build.cjs
const pageUrl = process.env.PAGE_URL || 'https://christmas-invite-67794.app.workbuddy.host/?sharecode=Q5PT2BKPDY';
const search = new URL(pageUrl).search;
const imageUrl = new URL('assets/share.jpg', pageUrl);
imageUrl.search = search;
// index.html 只放分享卡片 meta 并立即跳转到完整请柬，避免微信爬虫解析 7.6 MB 的单文件；
// 跳转目标保留同一查询参数（托管平台缺少 sharecode 会返回 403）。
const appHref = encodeURIComponent('圣诞请柬.html') + search;
const fill = html => html
  .replaceAll('__PAGE_URL__', () => pageUrl)
  .replaceAll('__IMAGE_URL__', () => imageUrl.href)
  .replaceAll('__APP_URL__', () => appHref);
const page = fill(read('src/index.html'))
  .replace('@license', () => read('assets/OFL.txt'))
  .replace('/* CSS */', () => read('src/style.css'))
  .replace('/* JS */', () => read('src/app.js'))
  .replace(/@asset\(([\w.-]+)\)/g, (_, file) => {
    const ext = path.extname(file).slice(1);
    const mime = {mp3:'audio/mpeg',wav:'audio/wav',woff:'font/woff2'}[ext] || 'image/'+ext;
    return 'data:'+mime+';base64,'+encode(file);
  });
const entry = fill(read('src/entry.html'));
fs.writeFileSync(path.join(root, '圣诞请柬.html'), page);
fs.writeFileSync(path.join(root, 'index.html'), entry);
console.log('已生成完整请柬 圣诞请柬.html', Buffer.byteLength(page));
console.log('已生成分享入口 index.html', Buffer.byteLength(entry));
console.log('入口地址:', pageUrl);
console.log('跳转目标:', appHref);
console.log('分享图:', imageUrl.href);
