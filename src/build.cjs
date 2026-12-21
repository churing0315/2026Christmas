const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const encode = file => fs.readFileSync(path.join(root, 'assets', file)).toString('base64');
// 分享链接（页面最终访问地址，含 sharecode 等查询参数）。
// 更换部署地址时用环境变量 PAGE_URL 覆盖后重新构建：
// PAGE_URL=https://example.com/invite/ node src/build.cjs
const pageUrl = process.env.PAGE_URL || 'https://christmas-invite-67794.app.workbuddy.host/?sharecode=Q5PT2BKPDY';
const imageUrl = new URL('assets/share.jpg', pageUrl);
imageUrl.search = new URL(pageUrl).search;
const page = read('src/index.html')
  .replaceAll('__PAGE_URL__', () => pageUrl)
  .replaceAll('__IMAGE_URL__', () => imageUrl.href)
  .replace('@license', () => read('assets/OFL.txt'))
  .replace('/* CSS */', () => read('src/style.css'))
  .replace('/* JS */', () => read('src/app.js'))
  .replace(/@asset\(([\w.-]+)\)/g, (_, file) => {
    const ext = path.extname(file).slice(1);
    const mime = {mp3:'audio/mpeg',wav:'audio/wav',woff:'font/woff2'}[ext] || 'image/'+ext;
    return 'data:'+mime+';base64,'+encode(file);
  });
for (const name of ['圣诞请柬.html', 'index.html']) {
  fs.writeFileSync(path.join(root, name), page);
}
console.log('已生成独立版圣诞请柬与 index.html', Buffer.byteLength(page));
console.log('页面地址:', pageUrl);
console.log('分享图:', imageUrl.href);
