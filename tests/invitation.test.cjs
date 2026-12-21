const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const {pathToFileURL}=require('node:url');
const req = name=> require(require.resolve(name,{paths:[__dirname,path.dirname(process.execPath)+'/..']}));
const {chromium}=req('playwright');
const {PNG}=req('pngjs');
const {readFileSync}=require('node:fs');
const pageUrl = pathToFileURL(path.resolve(__dirname,'../圣诞请柬.html')).href;
let browser;
test.before(async()=>browser=await chromium.launch({channel:'chrome'}));
test.after(async()=>browser?.close());
async function open(t,options={},engine=browser){
 const page=await engine.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true,offline:true,acceptDownloads:true,...options});
 page.setDefaultTimeout(5500);
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 t.after(async()=>{await page.close();assert.deepEqual(errors,[])});
 await page.goto(pageUrl);
 await page.waitForSelector('body[data-ready]');
 return page;
}
const touch=async (session,points)=>{
 for(const [i,p] of points.entries())await session.send('Input.dispatchTouchEvent',{
  type:i?'touchMove':'touchStart',touchPoints:[{x:p[0],y:p[1]}]
 });
 await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
};
const stage=page=>page.getAttribute('#stage','data-step');
async function navigate(page,button){
 await page.tap(button);
 await page.waitForFunction(()=>!document.querySelector('#stage').dataset.turning);
}
const next=page=>navigate(page,'#advance'),back=page=>navigate(page,'#prev');
async function makeLetter(p) {
 await next(p);await p.fill('#name','雪梨');await next(p);
 const b=await p.locator('#signature').boundingBox();
 await p.mouse.move(b.x+40,b.y+23);
 await p.mouse.down();await p.mouse.move(b.x+120,b.y+64,{steps:6});await p.mouse.up();
 await next(p);
}
async function musicPage(t,policy){
 const player=await chromium.launch({channel:'chrome',args:['--autoplay-policy='+policy]});
 t.after(()=>player.close());
 return open(t,{},player);
}
async function isPlaying(p){
 await p.waitForFunction(()=>{
  const a=document.querySelector('#bgm');
  return !a.paused&&a.currentTime>.03&&a.readyState>=2&&document.querySelector('#music').getAttribute('aria-pressed')==='true';
 });
}
test('允许自动播放时，进入页面即播放内嵌音乐，循环且跨步骤保留暂停状态',async t=>{
 const p=await musicPage(t,'no-user-gesture-required');
 await isPlaying(p);
 const info=await p.locator('#bgm').evaluate(a=>({duration:a.duration,type:a.src.substring(0,23),loop:a.loop,muted:a.muted,volume:a.volume}));
 assert.ok(info.duration>170);assert.ok(info.loop&&!info.muted&&info.volume>0);
 assert.match(info.type,/^data:audio\/mpeg;base64/);
 await p.locator('#bgm').evaluate(a=>{a.currentTime=a.duration-.3});
 await p.waitForFunction(()=>{const a=document.querySelector('#bgm');return !a.paused&&a.currentTime<3});
 await p.tap('#music');
 const time=await p.locator('#bgm').evaluate(a=>a.currentTime);
 await next(p);await back(p);
 assert.ok(await p.locator('#bgm').evaluate(a=>a.paused));
 assert.equal(await p.locator('#bgm').evaluate(a=>a.currentTime),time);
 await p.tap('#music');await isPlaying(p);
 await next(p);await isPlaying(p);
});
test('有声自动播放受限时，首次轻触即可播放',async t=>{
 const p=await musicPage(t,'user-gesture-required');
 assert.ok(await p.locator('#bgm').evaluate(a=>a.paused));
 await next(p);await isPlaying(p);
 await p.tap('#music');await back(p);
 assert.ok(await p.locator('#bgm').evaluate(a=>a.paused));
});
test('按钮缩放和回弹、每次点击只响一次、签名和拖动保持安静',async t=>{
 const p=await open(t),session=await p.context().newCDPSession(p);
 const embedded=await p.locator('#clickSound').evaluate(a=>a.src.split(',')[1]);
 assert.deepEqual(Buffer.from(embedded,'base64'),readFileSync(path.resolve(__dirname,'../assets/click.wav')));
 await p.evaluate(()=>{
  window.feedbackLog={voices:[],scales:[]};
  const start=AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start=function(...args){
   const result=start.apply(this,args);
   feedbackLog.voices.push({duration:this.buffer.duration,audible:this.buffer.getChannelData(0).some(v=>Math.abs(v)>.001)});
   return result;
  };
  const animate=Element.prototype.animate;
  Element.prototype.animate=function(frames,options){
   const result=animate.call(this,frames,options);
   if(this.id==='advance'&&frames[0].scale)feedbackLog.scales.push(result.effect.getKeyframes().map(f=>Number(f.scale)));
   return result;
  };
 });
 const count=()=>p.evaluate(()=>feedbackLog.voices.length);
 const center=async selector=>{
  const b=await p.locator(selector).boundingBox();
  return [b.x+b.width/2,b.y+b.height/2];
 };
 const [x,y]=await center('#advance');
 await p.mouse.move(x,y);await p.mouse.down();
 assert.ok(await p.locator('#advance').evaluate(b=>Number(getComputedStyle(b).scale)<1));
 assert.equal(await count(),0);
 await p.mouse.up();
 await p.waitForFunction(()=>feedbackLog.voices.length&&document.querySelector('#stage').dataset.step==='2');
 const log=await p.evaluate(()=>feedbackLog);
 assert.equal(log.voices.length,1);
 assert.ok(log.voices[0].audible&&log.voices[0].duration<.3);
 assert.ok(log.scales[0][0]<1&&Math.max(...log.scales[0])>1&&log.scales[0].at(-1)===1);
 await p.touchscreen.tap(...await center('#advance'));assert.equal(await count(),1);
 await p.fill('#name','小满');await next(p);assert.equal(await count(),2);
 await p.locator('#signature').waitFor();
 const [a,b]=await center('#signature');
 await touch(session,[[a-40,b+10],[a,b-10],[a+30,b]]);
 assert.equal(await count(),2);
 await next(p);assert.equal(await count(),3);
 await p.locator('#tray button').first().tap();
 await p.waitForFunction(()=>feedbackLog.voices.length>=4);
 const [sx,sy]=await center('#tray button:nth-child(2)');
 await touch(session,[[sx,sy],[sx,sy-50],await center('#paper')]);
 assert.equal(await p.locator('.sticker').count(),2);
 assert.equal(await count(),4);
 await p.tap('#music');await p.waitForFunction(()=>feedbackLog.voices.length>=5);
 assert.ok(await p.locator('#bgm').evaluate(a=>a.paused));
 await next(p);assert.equal(await count(),6);
 assert.ok(await p.locator('#bgm').evaluate(a=>a.paused));
});
test('触屏五步、输入校验、笔画、贴纸、回看、导出和寄信',async t=>{
 const p=await open(t), session=await p.context().newCDPSession(p);
 assert.equal(await stage(p),'1');await next(p);
 assert.equal(await p.textContent('#verb'),'确认出席');
 assert.ok(await p.isDisabled('#advance'));
 await p.fill('#name','   ');assert.ok(await p.isDisabled('#advance'));
 await p.fill('#name',' 小橙子 ');await next(p);await next(p);
 assert.equal(await stage(p),'3');
 assert.equal(await p.textContent('#toast'),'请先在雪地上签名哦');
 const b=await p.locator('#signature').boundingBox();
 const sign=async()=>touch(session,[[64,53],[102,16],[94,77],[151,41],[195,32],[153,69],[225,69]].map(([x,y])=>[b.x+x,b.y+y]));
 await sign();await sign();await p.tap('#undo');
 assert.ok(await p.isEnabled('#clear'));
 await p.tap('#clear');assert.ok(await p.isDisabled('#undo'));
 await sign();await next(p);assert.equal(await stage(p),'4');
 assert.equal(await p.locator('#tray button').count(),13);
 const button=p.locator('#tray button').first();
 await button.tap();let tile=p.locator('.sticker').first();
 await tile.tap();await tile.tap();
 assert.equal(await tile.evaluate(el=>el.style.getPropertyValue('--rotation')),'30deg');
 await p.tap('.remove');assert.equal(await p.locator('.sticker').count(),0);
 const gift=await p.locator('#tray button').nth(1).boundingBox();
 const source=[gift.x+gift.width/2,gift.y+gift.height/2];
 await touch(session,[source,[source[0]+40,source[1]-16],[source[0]+80,source[1]]]);
 assert.equal(await p.locator('.sticker,.pickup').count(),0);
 const rect=await p.locator('#paper').boundingBox();
 const drop=[rect.x+rect.width*.23,rect.y+rect.height*.55];
 await touch(session,[source,[source[0],source[1]-36],drop]);
 assert.equal(await p.locator('.sticker').count(),1);
 assert.equal(await p.locator('.pickup').count(),0);
 const s=await tile.boundingBox(),paper=await p.locator('#paper').boundingBox();
 assert.ok(Math.abs(s.x+s.width/2-drop[0])<3&&Math.abs(s.y+s.height/2-drop[1])<3);
 const target=[paper.x+paper.width*.82,paper.y+paper.height*.28];
 await touch(session,[[s.x+s.width/2,s.y+s.height/2],[s.x+50,s.y],target]);
 const pos=await tile.boundingBox();
 assert.ok(Math.abs(pos.x+pos.width/2-target[0])<3);
 assert.ok(Math.abs(pos.y+pos.height/2-target[1])<3);
 await tile.tap();await tile.tap();
 assert.equal(await tile.evaluate(el=>el.style.getPropertyValue('--rotation')),'30deg');
 await next(p);assert.ok(!await p.isVisible('.remove'));
 await back(p);await back(p);await back(p);await back(p);
 assert.equal(await stage(p),'1');await next(p);
 assert.equal(await p.inputValue('#name'),' 小橙子 ');
 await p.fill('#name','雪梨');await next(p);
 assert.ok(await p.isEnabled('#undo'));
 await next(p);assert.equal(await p.locator('.sticker').count(),1);await next(p);
 assert.match(await p.textContent('#description'),/致 · 雪梨.*2026 年.*已签名/);
 const [file]=await Promise.all([p.waitForEvent('download'),p.tap('#download')]);
 assert.match(file.suggestedFilename(),/2026.*png$/);
 const png=PNG.sync.read(readFileSync(await file.path()));
 assert.equal(png.width,1536);assert.equal(png.height,2304);
 function count(xmin,ymin,xmax,ymax,predicate) {
  let n=0;
  for(let y=ymin;y<ymax;y++)for(let x=xmin;x<xmax;x++){
   const i=(y*png.width+x)*4;
   if(predicate(png.data[i],png.data[i+1],png.data[i+2]))n++;
  }return n;
 }
 // Blue 6, red gift, blue handwriting in their respective regions.
 assert.ok(count(856,8,950,124,(r,g,b)=>r<145&&b>170&&g>130)>500);
 assert.ok(count(1160,555,1360,730,(r,g,b)=>r>200&&g<112&&b<100)>400);
 assert.ok(count(875,1180,1390,1430,(r,g,b)=>r<60&&g<100&&b>110)>200);
 await next(p);await p.waitForSelector('#mailing:visible');await p.waitForSelector('#ending:visible',{timeout:9000});
 assert.equal(await p.innerText('#ending h2'),'期待你的到来哟\nMerry Christmas');
 assert.equal(await p.locator('#ending h2').evaluate(el=>getComputedStyle(el).textShadow),'none');
 await navigate(p,'#view');assert.equal(await stage(p),'5');assert.ok(await p.isVisible('.sticker'));
});
test('鼠标拖动和双击旋转、移动端保存预览及减少动态效果',async t=>{
 const p=await open(t,{viewport:{width:1280,height:800},deviceScaleFactor:1,isMobile:false,reducedMotion:'reduce',userAgent:'iPhone Safari MicroMessenger'});
 await makeLetter(p);
 const cat=await p.locator('#tray button').nth(8).boundingBox();
 const paper=await p.locator('#paper').boundingBox();
 const x=paper.x+.75*paper.width,y=paper.y+.6*paper.height;
 await p.mouse.move(cat.x+cat.width/2,cat.y+cat.height/2);await p.mouse.down();
 await p.mouse.move(x,y,{steps:10});
 assert.equal(await p.locator('.pickup').count(),1);
 assert.equal(await p.locator('.sticker').count(),0);
 await p.mouse.up();
 assert.equal(await p.locator('.sticker').count(),1);
 const dropped=await p.locator('.sticker').boundingBox();
 assert.ok(Math.abs(dropped.x+dropped.width/2-x)<2&&Math.abs(dropped.y+dropped.height/2-y)<2);
 const s=p.locator('.sticker');await s.dblclick();
 assert.equal(await s.evaluate(el=>el.style.getPropertyValue('--rotation')),'30deg');
 const b=await s.boundingBox();await p.mouse.move(b.x+b.width/2,b.y+b.height/2);await p.mouse.down();
 await p.mouse.move(b.x+85,b.y-65,{steps:6});await p.mouse.up();
 assert.ok((await s.boundingBox()).y<b.y-60);
 await next(p);await p.click('#download');await p.waitForSelector('#saveDialog[open] img');
 await p.locator('#toSave').evaluate(el=>el.decode());
 assert.equal(await p.locator('#toSave').evaluate(el=>el.naturalWidth),1536);
 await p.click('#saveDialog button');await next(p);
 assert.ok(await p.isVisible('#ending'));await p.click('#view');assert.equal(await stage(p),'5');
});
test('四款人物可独立拖放、旋转并保存到 PNG',async t=>{
 const p=await open(t,{reducedMotion:'reduce'});
 await makeLetter(p);
 const session=await p.context().newCDPSession(p);
 const card=await p.locator('#paper').boundingBox();
 const points=[[.2,.61],[.88,.26],[.12,.26],[.88,.68]];
 for(let k=0;k<4;k++){
  const icon=p.locator('#tray button').nth(9+k);
  const r=await icon.boundingBox(),x=r.x+r.width/2,y=r.y+r.height/2;
  const [u,v]=points[k];
  await touch(session,[[x,y],[x,y-30],[card.x+card.width*u,card.y+card.height*v]]);
  const s=p.locator('.sticker').nth(k);
  assert.equal(await s.locator('img').getAttribute('alt'),await icon.getAttribute('aria-label'));
  await s.tap();await s.tap();
  assert.equal(await s.evaluate(el=>el.style.getPropertyValue('--rotation')),'30deg');
 }
 await next(p);
 const [file]=await Promise.all([p.waitForEvent('download'),p.tap('#download')]);
 const png=PNG.sync.read(readFileSync(await file.path()));
 const screen=PNG.sync.read(await p.locator('#paper').screenshot());
 for(const [u,v] of points){
  let sum=0,n=0,dark=0;
  for(let y=-.05;y<.05;y+=.003)for(let x=-.07;x<.07;x+=.003){
   const index=a=>4*(Math.floor((v+y)*a.height)*a.width+Math.floor((u+x)*a.width));
   const i=index(png),j=index(screen);
   if(png.data[i]<155)dark++;
   for(let c=0;c<3;c++){sum+=Math.abs(png.data[i+c]-screen.data[j+c]);n++}
  }
  assert.ok(dark>60&&sum/n<24,JSON.stringify({dark,error:sum/n}));
 }
});
test('不同屏幕宽度的信纸、按钮与贴纸栏',async t=>{
 const p=await open(t,{reducedMotion:'reduce',deviceScaleFactor:1});
 await makeLetter(p);await next(p);
 for(let i=5;i>0;i--){
  for(const [width,height] of [[320,568],[360,640],[375,667],[390,844],[430,932],[768,1024],[844,390],[1366,768]]){
   await p.setViewportSize({width,height});
   const layout=await p.evaluate(()=>({
    overlap:(()=>{
     const m=document.querySelector('#music').getBoundingClientRect(),paper=document.querySelector('#paper').getBoundingClientRect();
     return m.left<paper.right&&m.bottom>paper.top;
    })(),
    width:document.documentElement.scrollWidth,
    h:document.documentElement.scrollHeight,
    available:innerWidth, tray:document.querySelector('#tray').scrollWidth-document.querySelector('#tray').clientWidth,
    outside:[...document.querySelectorAll('#stage button:not(#tray button),#paper')].some(el=>{
     const b=el.getBoundingClientRect();return b.left<-.5||b.right>innerWidth+.5;
    })
   }));
   const id=i+' / '+width+' x '+height+JSON.stringify(layout);
   assert.equal(layout.width,layout.available,id);assert.ok(!layout.outside&&!layout.overlap,id);
   assert.ok(layout.h<=height+5,id);
   if(i===4&&width>=360) assert.ok(layout.tray<2,id);
  }
  if(i>1)await back(p);
 }
});
