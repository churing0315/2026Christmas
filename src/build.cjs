const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const encode = file => fs.readFileSync(path.join(root, 'assets', file)).toString('base64');
const page = read('src/index.html')
  .replace('@license', () => read('assets/OFL.txt'))
  .replace('/* CSS */', () => read('src/style.css'))
  .replace('/* JS */', () => read('src/app.js'))
  .replace(/@asset\(([\w.-]+)\)/g, (_, file) => {
    const ext = path.extname(file).slice(1);
    const mime = {mp3:'audio/mpeg',wav:'audio/wav',woff:'font/woff2'}[ext] || 'image/'+ext;
    return 'data:'+mime+';base64,'+encode(file);
  });
fs.writeFileSync(path.join(root, '圣诞请柬.html'), page);
console.log('已生成独立版圣诞请柬', Buffer.byteLength(page));
