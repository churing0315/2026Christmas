const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const encode = file => fs.readFileSync(path.join(root, 'assets', file)).toString('base64');
// 站点访问地址（末尾不带斜杠）。部署域名变化时用环境变量 SITE_URL 覆盖：
// SITE_URL=https://example.com node src/build.cjs
const siteUrl = (process.env.SITE_URL || 'https://churing0315.github.io/2026Christmas').replace(/\/+$/, '');
const page = read('src/index.html')
  .replaceAll('__SITE_URL__', () => siteUrl)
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
console.log('已生成独立版圣诞请柬与 index.html', Buffer.byteLength(page), '站点地址:', siteUrl);
