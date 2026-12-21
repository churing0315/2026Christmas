const {chromium}=require(require.resolve('playwright',{paths:[__dirname,require('node:path').dirname(process.execPath)+'/..']}));
const {pathToFileURL}=require('node:url'), path=require('node:path'), fs=require('node:fs');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{
 const folder=path.resolve('tests/checks');fs.mkdirSync(folder,{recursive:true});
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,acceptDownloads:true,deviceScaleFactor:1});
 page.on('pageerror',e=>console.log('page error',e.message));page.on('console',m=>{if(m.type()==='error')console.log('console',m.text().slice(0,150))});
 page.setDefaultTimeout(4500);
 const url=pathToFileURL(path.resolve('圣诞请柬.html')).href;
 await page.goto(url);
 await page.waitForSelector('body[data-ready]').catch(async()=>console.log('init failed',await page.locator('#toast').textContent()));
 const shot=async(name)=>{await page.waitForTimeout(270);await page.screenshot({path:path.join(folder,name+'.png'),fullPage:true})};
 const next=async()=>{
  await page.locator('#advance').click();
  await page.waitForFunction(()=>!document.querySelector('#stage').dataset.turning);
 };
 await shot('mobile');
 const phone=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true,reducedMotion:'reduce'});
 await phone.goto(url);await phone.waitForSelector('body[data-ready]');
 await phone.screenshot({path:path.resolve('请柬预览.png')});await phone.close();
 await page.setViewportSize({width:1366,height:800});await shot('desktop');
 await page.setViewportSize({width:375,height:715});await next();await shot('name');
 await page.fill('#name','小满');await next();
 const sign=await page.locator('#signature').boundingBox();
 await page.mouse.move(sign.x+120,sign.y+73);await page.mouse.down();
 for(let [x,y] of [[140,47],[160,22],[140,61],[142,76],[163,57],[190,45],[185,56],[181,39],[194,47],[202,64],[238,57]])await page.mouse.move(sign.x+x,sign.y+y,{steps:4});
 await page.mouse.up();await shot('sign');await next();
 await page.locator('#tray button').nth(3).tap();await shot('tray');
 await next();await shot('end');
 const [download]=await Promise.all([page.waitForEvent('download'),page.click('#download')]);await download.saveAs(path.join(folder,'sample.png'));
 await next();await page.waitForTimeout(1450);await shot('letter');await page.waitForTimeout(1100);await shot('mail');
 await page.waitForSelector('#ending:visible');await page.waitForTimeout(900);await shot('greeting');
 console.log('done');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
