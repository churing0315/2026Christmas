(() => {
'use strict';
const $ = id => document.getElementById(id);
const stage = $('stage'), paper = $('paper'), preview = $('invitation');
const card = document.createElement('canvas');
card.width=1536;card.height=2304;
const nameField = $('name'), pad = $('signature'), placed = $('placed');
const next = $('advance'), prev = $('prev'), notice = $('toast');
const ctx = card.getContext('2d'), ink = pad.getContext('2d');
const labels = ['','我来赴约','确认出席','下一步','下一步','寄出回信'];
const stickerNames = ['圣诞树','礼物','雪花','星星','铃铛','拐杖糖','手套','糖果','小猫','眼镜男孩','红裙女孩','眨眼女孩','爱心裙女孩'];
const tiles = [
  '@asset(tile0.webp)','@asset(tile1.webp)','@asset(tile2.webp)',
  '@asset(tile3.webp)','@asset(tile4.webp)','@asset(tile5.webp)',
  '@asset(tile6.webp)','@asset(tile7.webp)','@asset(tile8.webp)',
  '@asset(tile9.webp)','@asset(tile10.webp)','@asset(tile11.webp)','@asset(tile12.webp)'
].map(src => {const img = new Image(); img.src = src; return img});
const base = new Image();
base.src = '@asset(card.webp)';
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const letterWidth = 1024, letterHeight = 1536;
const state = {step:1, strokes:[], stickers:[], active:null, sending:false};
const clamp = (value,min,max) => Math.min(max,Math.max(min,value));
const guest = () => nameField.value.trim();
let toastTimer;
function toast(message) {
 clearTimeout(toastTimer);
 notice.textContent = message;
 notice.classList.add('show');
 toastTimer = setTimeout(() => notice.classList.remove('show'),2100);
}

// Start on entry. If sound is initially blocked, retry within the first gesture.
const bgm=$('bgm'), music=$('music');
let waitingForMusic=true;
function syncMusic(){
 const playing=!bgm.paused&&!bgm.ended;
 music.setAttribute('aria-pressed',String(playing));
 music.title=playing?'暂停背景音乐':'播放背景音乐';
 music.setAttribute('aria-label',music.title);
}
async function startMusic(manual=false){
 try{
  await bgm.play();
  waitingForMusic=false;
 }catch(error){
  if(manual&&error.name!=='AbortError')toast('音乐暂时无法播放，请再试一次');
 }
 syncMusic();
}
function tryMusic(event){
 if(!waitingForMusic||!bgm.paused||music.contains(event.target))return;
 startMusic();
}
bgm.volume=.55;
bgm.addEventListener('playing',()=>{waitingForMusic=false;syncMusic()});
bgm.addEventListener('pause',syncMusic);
music.addEventListener('click',()=>{
 waitingForMusic=false;
 bgm.autoplay=false;
 if(bgm.paused)startMusic(true);
 else bgm.pause();
 syncMusic();
});
for(const type of ['pointerup','touchend','click','keydown','WeixinJSBridgeReady']){
 document.addEventListener(type,tryMusic,{capture:true,passive:true});
}
syncMusic();
startMusic();

// Decode once and mix short button sounds separately from the looping music.
const clickSound=$('clickSound');
let soundContext, clickBuffer;
function playClick(){
 const fallback=()=>{
  clickSound.currentTime=0;
  clickSound.play().catch(()=>{});
 };
 try{
  const Context=window.AudioContext||window.webkitAudioContext;
  if(!Context)return fallback();
  if(!soundContext){
   soundContext=new Context();
   const data=atob(clickSound.src.split(',')[1]);
   clickBuffer=soundContext.decodeAudioData(Uint8Array.from(data,c=>c.charCodeAt(0)).buffer);
  }
  const ready=soundContext.state==='running'?null:soundContext.resume();
  Promise.all([clickBuffer,ready]).then(([buffer])=>{
   const voice=soundContext.createBufferSource();
   voice.buffer=buffer;
   voice.connect(soundContext.destination);
   voice.start();
  }).catch(fallback);
 }catch{fallback()}
}
const rebounds=new WeakMap();
function feedback(button){
 playClick();
 if(motion.matches||!button.animate)return;
 rebounds.get(button)?.cancel();
 const bounce=button.animate([
  {scale:'.90'}, {scale:'1.055',offset:.48}, {scale:'.985',offset:.78}, {scale:'1'}
 ],{duration:190,easing:'ease-out'});
 rebounds.set(button,bounce);
 return bounce.finished.catch(()=>{});
}

// Let the original button complete its rebound before changing the page.
const navigation=new Map();
let turning=false;
document.addEventListener('click',async event=>{
 const button=event.target.closest('button:not(.handle),#saveLink');
 if(!button||button.disabled||button.closest('#tray'))return;
 if(button.id==='saveLink'&&!dialog.open)return;
 const go=navigation.get(button);
 if(!go){feedback(button);return}
 if(turning||state.sending&&button!==$('view'))return;
 turning=true;
 stage.dataset.turning='true';
 try{
  const animation=feedback(button);
  if(animation)await animation;
  go();
 }finally{
  turning=false;
  delete stage.dataset.turning;
 }
},true);

// All letter elements, including the custom year lettering, share a 1024 x 1536 artboard.
function shape(d,fill,stroke,width) {
 const p = new Path2D(d);
 if (fill) {ctx.fillStyle=fill; ctx.fill(p)}
 if (stroke) {ctx.strokeStyle=stroke; ctx.lineWidth=width; ctx.stroke(p)}
}
function circle(x,y,r,color) {
 ctx.fillStyle=color; ctx.beginPath(); ctx.arc(x,y,r,0,Math.PI*2); ctx.fill();
}
function box(x,y,w,h,r,color) {
 ctx.fillStyle=color; ctx.beginPath();
 ctx.moveTo(x+r,y); ctx.arcTo(x+w,y,x+w,y+h,r); ctx.arcTo(x+w,y+h,x,y+h,r);
 ctx.arcTo(x,y+h,x,y,r); ctx.arcTo(x,y,x+w,y,r);ctx.fill();
}
function year() {
 const two='M-16 -10C-11 -32 22 -28 15 -6C12 2 -6 12 -16 21L17 21';
 const zero='M0 -23C-23 -23 -23 24 0 24C22 24 22 -23 0 -23Z';
 const six='M10 -23Q-13 -21 -15 8C-16 28 14 29 15 11C16 -8 -10 -7 -15 6';
 const digits=[two,zero,two,six], colors=['#f56449','#47ac72','#ef9d21','#7796d8'];
 digits.forEach((d,i) => {
  ctx.save();ctx.translate(424+i*59,[46,42,43,46][i]);ctx.rotate([-.13,.09,-.05,.14][i]);
  shape(d,null,'#fffce6',24);shape(d,null,colors[i],15);
  shape(i===3?'M-4 -17l5 -3':'M-12 -13l4 -5',null,'#fff9',3);
  ctx.restore();
 });
 shape('M373 40l-11 -7M373 53l-14 2M650 40l12 -8M650 53l14 2',null,'#ff9241',6);
}
const dark='#653921', green='#27805c';
function write(text,x,y,size,color=dark,maxWidth=820,align='center') {
 ctx.font=size+'px Round, "Yuanti SC", "PingFang SC", "Microsoft YaHei", sans-serif';
 ctx.textBaseline='middle';ctx.textAlign=align;
 ctx.fillStyle=ctx.strokeStyle=color;
 ctx.lineWidth=size*.014;
 ctx.strokeText(text,x,y,maxWidth);
 ctx.fillText(text,x,y,maxWidth);
}
function calendar(x,y) {
 ctx.save();ctx.translate(x,y);ctx.rotate(-.1);
 box(-25,-22,50,47,9,'#f1684a'); box(-20,-7,40,27,5,'#fff7de');
 shape('M-12 -26v11 M12 -26v11',null,dark,5);
 for(let i=0;i<6;i++)circle(-11+(i%3)*11,i<3?2:12,3.2,'#ee7658');
 ctx.restore();
}
function mapPin(x,y) {
 ctx.save();ctx.translate(x,y);ctx.rotate(.11);
 shape('M0 26Q-23 4 -22 -7C-22 -35 22 -35 22 -7Q22 6 0 26Z','#ef6546');
 circle(0,-7,9,'#fff6db');ctx.restore();
}
function heart(x,y,angle,scale) {
 ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.scale(scale,scale);
 shape('M0 15C-34 -7 -10 -24 0 -10C12 -26 31 -5 0 15Z','#fa7960');
 ctx.restore();
}
function paintPreview() {
 if(!preview.clientWidth || !base.naturalWidth)return;
 const width=Math.min(card.width,Math.round(preview.clientWidth*Math.max(2,devicePixelRatio)));
 const height=Math.round(width*1.5);
 if(preview.width!==width || preview.height!==height){
  preview.width=width;preview.height=height;
 }
 const context=preview.getContext('2d');
 context.imageSmoothingQuality='high';
 context.drawImage(card,0,0,width,height);
}
if(window.ResizeObserver)new ResizeObserver(paintPreview).observe(paper);
else window.addEventListener('resize',paintPreview);
function drawLetter() {
 ctx.setTransform(card.width/letterWidth,0,0,card.height/letterHeight,0,0);
 ctx.lineCap='round';ctx.lineJoin='round';
 ctx.drawImage(base,0,0,letterWidth,letterHeight);
 year();
 const signed = state.strokes.length > 0;
 const who = guest() ? '致 · '+guest() : '亲爱的大朋友：';
 const addressed = who.startsWith('致');
 const y = signed ? 342 : 351;
 write(who,addressed?512:534,y,60,dark,740);
 const offset = Math.min(394,ctx.measureText(who).width/2 + 28);
 const mid = 512;
 for(const sign of [-1,1]){
  ctx.save();ctx.translate(mid+sign*offset,y-3);ctx.scale(sign,1);
  shape('M0 -12l14 -10M6 1l20 -1M1 14l13 7',null,'#f3a52b',7);
  ctx.restore();
 }
 write('圣诞节到来，邀请你参加',512,signed?429:448,50);
 const ty=signed?509:537;
 shape('M229 '+(ty+31)+' q125 7 278 1 t282 -1',null,'#ffdc71',15);
 write('猪猪小屋的圣诞派对',512,ty,66,green,645);
 write('，',815,ty+5,41,green);
 heart(163,ty-6,-.3,1.26);heart(875,ty-9,.27,1.22);
 write('期待你的到来。',528,signed?592:628,50);
 const divider=signed?653:701;
 ctx.setLineDash([8,15]);
 shape('M194 '+divider+'h274m88 0h274',null,'#efb256',4);
 ctx.setLineDash([]);heart(512,divider,0,.88);
 const detailsY=signed?721:774;
 calendar(222,detailsY-4);
 write('时间：2026 年 12 月 25 日 晚',270,detailsY,44,dark,595,'left');
 mapPin(222,detailsY+68);
 write('地点：猪猪小屋',270,detailsY+74,44,dark,359,'left');
 if (signed) drawAutograph();
 paintPreview();
 $('description').textContent='2026 INVITATION '+who+' 圣诞节到来，邀请你参加猪猪小屋的圣诞派对，期待你的到来。时间：2026 年 12 月 25 日 晚，地点：猪猪小屋。'+(signed?'已签名。':'');
}

// The pad stores normalized points, so the ink survives resizes and back navigation.
let pen=null, current=null, refresh=0;
function stroke(context,points,w,h,line) {
 if(!points.length) return;
 context.lineCap=context.lineJoin='round';
 context.lineWidth=line; context.strokeStyle=context.fillStyle='#21487e';
 const [x,y]=points[0];
 context.beginPath();context.arc(x*w,y*h,line/2,0,Math.PI*2);context.fill();
 if(points.length<2) return;
 context.beginPath();context.moveTo(x*w,y*h);
 for(let i=1;i<points.length-1;i++){
   const [a,b]=points[i],[c,d]=points[i+1];
   context.quadraticCurveTo(a*w,b*h,(a+c)*w/2,(b+d)*h/2);
 }
 const last=points[points.length-1]; context.lineTo(last[0]*w,last[1]*h);context.stroke();
}
function drawAutograph() {
 let l=1,r=0,t=1,b=0;
 for(const path of state.strokes) for(const [x,y] of path) {
  l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);
 }
 const w=pad.width,h=pad.height;
 const factor=Math.min(302/Math.max(1,(r-l)*w),150/Math.max(1,(b-t)*h),.52);
 shape('M605 959q135 3 308 -15',null,'#efb256',4);
 ctx.save();ctx.translate(757,865);ctx.rotate(-.055);ctx.scale(factor,factor);
 ctx.translate(-w*(l+r)/2,-h*(t+b)/2);
 for(const path of state.strokes) stroke(ctx,path,w,h,Math.max(w*.009,4/factor));
 ctx.restore();
}
function renderPad() {
 ink.clearRect(0,0,pad.width,pad.height);
 for(const path of state.strokes)stroke(ink,path,pad.width,pad.height,pad.width*.009);
 if(current)stroke(ink,current,pad.width,pad.height,pad.width*.009);
 $('guide').hidden=!!(state.strokes.length||current);
 $('undo').disabled=$('clear').disabled=!state.strokes.length;
}
function putPoint(e){
 const bounds=pad.getBoundingClientRect();
 const x=clamp((e.clientX-bounds.left)/bounds.width,0,1);
 const y=clamp((e.clientY-bounds.top)/bounds.height,0,1);
 const last=current[current.length-1];
 if(!last||Math.hypot(x-last[0],y-last[1])>.001)current.push([x,y]);
}
pad.addEventListener('pointerdown', e => {
 if(pen!==null||e.button!==0)return;
 e.preventDefault();pad.setPointerCapture(e.pointerId);
 pen=e.pointerId;current=[];putPoint(e);renderPad();
});
pad.addEventListener('pointermove',e=>{
 if(pen!==e.pointerId)return;
 const samples=e.getCoalescedEvents?.();
 if(samples?.length) samples.forEach(putPoint);else putPoint(e);
 cancelAnimationFrame(refresh);refresh=requestAnimationFrame(renderPad);
});
function finishInk(e){
 if(e && e.pointerId!==pen || pen===null)return;
 if(e?.type==='pointerup')putPoint(e);
 if(current.length)state.strokes.push(current);
 current=null;pen=null;renderPad();drawLetter();
}
for(const type of ['pointerup','pointercancel','lostpointercapture'])pad.addEventListener(type,finishInk);
$('undo').onclick=()=>{finishInk();state.strokes.pop();renderPad();drawLetter()};
$('clear').onclick=()=>{finishInk();state.strokes=[];renderPad();drawLetter()};


// Stickers are DOM elements while editing. x, y and size use the same units as the letter.
let drag=null, lastTap=null;
const sizes=[157,139,136,119,147,145,140,155,164,198,198,198,198];
const starts=[[136,838],[873,359],[129,542],[869,655],[326,960],[892,950],[115,685],[714,988],[147,358]];
function stickerPosition(size,angle,x,y){
 const a=angle*Math.PI/180, edge=(Math.abs(Math.cos(a))+Math.abs(Math.sin(a)))*size/2+7;
 return [clamp(x,edge,letterWidth-edge),clamp(y,edge,letterHeight-edge)];
}
function constrain(s,x,y) {
 [s.x,s.y]=stickerPosition(s.size,s.angle,x,y);
 s.el.style.left=s.x/letterWidth*100+'%';s.el.style.top=s.y/letterHeight*100+'%';
 s.el.style.setProperty('--rotation',s.angle+'deg');
}
function choose(s) {
 state.active?.el.classList.remove('active');
 state.active=s;
 if(s) {
  s.el.classList.add('active');
  placed.appendChild(s.el);
  state.stickers=state.stickers.filter(item=>item!==s);
  state.stickers.push(s);
 }
}
function removeSticker(s) {
 if(state.active===s)choose(null);
 state.stickers=state.stickers.filter(item=>item!==s);
 s.el.remove();lastTap=null;
}
function rotate(s) {
 s.angle=(s.angle+30)%360;
 constrain(s,s.x,s.y);
}
function addSticker(type,drop) {
 const el=document.createElement('div'), remove=document.createElement('button');
 const s={type,el,angle:0,size:sizes[type]};
 el.className='sticker';el.tabIndex=0;el.setAttribute('role','group');
 el.setAttribute('aria-label',stickerNames[type]+'贴纸，方向键移动，回车旋转');
 el.style.width=s.size/letterWidth*100+'%';
 const img=tiles[type].cloneNode();img.alt=stickerNames[type];img.draggable=false;
 remove.className='remove';remove.setAttribute('aria-label','删除'+stickerNames[type]);remove.textContent='×';
 remove.onclick=e=>{e.stopPropagation();removeSticker(s)};
 // A real button gives mobile tap targeting a hit area separate from the small ×.
 const handle=document.createElement('button');
 handle.type='button';handle.className='handle';handle.tabIndex=-1;
 handle.append(img);el.append(handle,remove);
 const count=state.stickers.length;
 const spots=type<9?starts:[[200,933],[902,420],[118,421],[901,1049],...starts];
 const [x,y]=drop || spots.find(([x,y])=>state.stickers.every(k=>Math.hypot(x-k.x,y-k.y)>125)) ||
  [120+(count*237)%790,150+(count*307)%1200];
 constrain(s,x,y);choose(s);lastTap=null;
 if(!drop&&!motion.matches)img.animate([{scale:'.5'},{scale:'1.09',offset:.72},{scale:'1'}],{duration:215});
 el.addEventListener('pointerdown',e=>{
  if(state.step!==4||e.button!==0||drag||e.target===remove)return;
  e.preventDefault();choose(s);
  el.setPointerCapture(e.pointerId);
  drag={s,id:e.pointerId,x:e.clientX,y:e.clientY,cx:s.x,cy:s.y,moved:false};
 });
 el.addEventListener('pointermove',e=>{
  if(drag?.id!==e.pointerId||drag.s!==s)return;
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
  if(!drag.moved&&Math.hypot(dx,dy)<4)return;
  drag.moved=true;
  const unit=letterWidth/paper.getBoundingClientRect().width;
  constrain(s,drag.cx+dx*unit,drag.cy+dy*unit);
 });
 el.addEventListener('pointerup',e=>{
  if(drag?.id!==e.pointerId||drag.s!==s)return;
  if(!drag.moved&&lastTap?.s===s&&performance.now()-lastTap.time<380){
   rotate(s);lastTap=null;
  }else lastTap=drag.moved?null:{s,time:performance.now()};
  drag=null;
 });
 el.addEventListener('lostpointercapture',e=>{if(drag?.id===e.pointerId)drag=null});
 el.addEventListener('keydown',e=>{
  if(e.target!==el||state.step!==4)return;
  const delta={ArrowUp:[0,-10],ArrowDown:[0,10],ArrowLeft:[-10,0],ArrowRight:[10,0]}[e.key];
  if(!delta&&!['Enter','Delete','Backspace',' '].includes(e.key))return;
  e.preventDefault();
  if(state.active!==s){choose(s);el.focus()}
  if(delta)constrain(s,s.x+delta[0],s.y+delta[1]);
  else if(['Delete','Backspace'].includes(e.key))removeSticker(s);
  else rotate(s);
 });
}
placed.addEventListener('click',e=>{
 if(e.target!==placed||!state.active)return;
 const b=paper.getBoundingClientRect();
 constrain(state.active,(e.clientX-b.left)*letterWidth/b.width,(e.clientY-b.top)*letterHeight/b.height);
 choose(null);
});
document.addEventListener('pointerdown',e=>{
 if(!placed.contains(e.target)&&state.active)choose(null);
});
// Keep a floating copy out of the letter until the user drops it on the paper.
function cancelPickup(){
 if(!drag?.source)return;
 drag.preview?.remove();
 drag=null;
}
function movePickup(e){
 const pickup=drag;
 if(!pickup?.source||pickup.id!==e.pointerId)return;
 if(!pickup.preview){
  if(Math.hypot(e.clientX-pickup.x,e.clientY-pickup.y)<7)return;
  const preview=tiles[pickup.type].cloneNode();
  preview.className='pickup';preview.alt='';
  document.body.appendChild(preview);
  pickup.preview=preview;
 }
 const b=paper.getBoundingClientRect(), size=sizes[pickup.type];
 const x=(e.clientX-b.left)*letterWidth/b.width, y=(e.clientY-b.top)*letterHeight/b.height;
 const over=x>=0&&x<=letterWidth&&y>=0&&y<=letterHeight;
 pickup.drop=over?stickerPosition(size,0,x,y):null;
 const [px,py]=pickup.drop||[x,y];
 const style=pickup.preview.style;
 style.width=size*b.width/letterWidth+'px';
 style.left=b.left+px*b.width/letterWidth+'px';
 style.top=b.top+py*b.height/letterHeight+'px';
 style.opacity=over?'1':'.8';
}
function enablePickup(button,type){
 button.addEventListener('pointerdown',e=>{
  if(state.step!==4||e.button!==0||!e.isPrimary||drag)return;
  button.setPointerCapture(e.pointerId);
  drag={id:e.pointerId,source:button,type,x:e.clientX,y:e.clientY};
 });
 button.addEventListener('pointermove',movePickup);
 button.addEventListener('pointerup',e=>{
  if(drag?.source!==button||drag.id!==e.pointerId)return;
  movePickup(e);
  const {drop,preview}=drag;
  cancelPickup();
  if(!preview)feedback(button);
  if(!preview||drop)addSticker(type,drop);
 });
 for(const event of ['pointercancel','lostpointercapture']){
  button.addEventListener(event,e=>{
   if(drag?.id===e.pointerId&&drag.source===button)cancelPickup();
  });
 }
 // Pointer taps are handled on release. Keep keyboard and assistive activation.
 button.onclick=e=>{if(!e.detail){feedback(button);addSticker(type)}};
}
window.addEventListener('blur',cancelPickup);
tiles.forEach((img,i)=>{
 const button=document.createElement('button');button.type='button';
 button.style.setProperty('--tilt',[-7,6,-4,8,-6,9,-8,5,-5,3,-2,4,-3][i]+'deg');
 button.style.setProperty('--lift',[-1,2,-2,2,-2,2,-1,1,-1,0,-1,1,0][i]+'px');
 button.setAttribute('aria-label',stickerNames[i]);img.alt=stickerNames[i];img.draggable=false;
 button.appendChild(img);enablePickup(button,i);$('tray').appendChild(button);
});

// A pen stroke can suppress the next compatibility click on touch browsers.
// End a stationary, single-finger button tap directly, leaving swipes to the browser.
let press=null;
document.addEventListener('touchstart',event=>{
 const target=event.target.closest('#tray')?null:event.target.closest('button:not(.handle)');
 const point=event.touches[0];
 press=target&&event.touches.length===1&&!target.disabled?
   {target,x:point.clientX,y:point.clientY}:null;
},{passive:true});
document.addEventListener('touchcancel',()=>{press=null});
document.addEventListener('touchmove',event=>{
 const point=event.touches[0];
 if(press&&Math.hypot(point.clientX-press.x,point.clientY-press.y)>10)press=null;
},{passive:true});
document.addEventListener('touchend',event=>{
 const tap=press;press=null;
 if(!tap||!event.cancelable||event.touches.length)return;
 const point=event.changedTouches[0];
 if(!tap.target.contains(document.elementFromPoint(point.clientX,point.clientY)))return;
 event.preventDefault();
 tap.target.click();
},{passive:false});

function show(step) {
 finishInk(); cancelPickup();choose(null);drag=lastTap=null;
 state.step=step;
 stage.dataset.step=String(step);
 $('identity').hidden=step!==2;
 $('sign').hidden=step!==3;
 $('decor').hidden=step!==4;
 $('download').hidden=step!==5;
 prev.hidden=step===1;
 placed.inert=step!==4;
 $('verb').textContent=labels[step];
 next.disabled=step===2&&!guest();
 notice.classList.remove('show');
 drawLetter();
 if(step===3)renderPad();
 window.scrollTo(0,0);
 if(step>1&&!motion.matches&&Element.prototype.animate)stage.querySelector('.controls').animate(
  [{transform:'translateY(7px)',opacity:.4},{transform:'none',opacity:1}],{duration:210});
}
nameField.oninput=()=>{ next.disabled=!guest();drawLetter() };
$('identity').onsubmit=e=>{e.preventDefault();if(!next.disabled)next.click()};
navigation.set(prev,()=>{if(state.step>1&&!state.sending)show(state.step-1)});
navigation.set(next,()=>{
 if(state.sending)return;
 if(state.step===2){if(!guest())return;nameField.blur()}
 if(state.step===3){
  finishInk();
  if(!state.strokes.length)return toast('请先在雪地上签名哦');
 }
 if(state.step===5)return send();
 show(state.step+1);
});

// The same rendered base and source sprites are used for the PNG and envelope contents.
function compose() {
 const out=document.createElement('canvas');out.width=card.width;out.height=card.height;
 const c=out.getContext('2d');c.drawImage(card,0,0);
 c.scale(out.width/letterWidth,out.height/letterHeight);
 for(const s of state.stickers){
  c.save();c.translate(s.x,s.y);c.rotate(s.angle*Math.PI/180);
  const img=tiles[s.type], fit=s.size/Math.max(img.naturalWidth,img.naturalHeight);
  const w=img.naturalWidth*fit,h=img.naturalHeight*fit;
  c.drawImage(img,-w/2,-h/2,w,h);c.restore();
 }
 return out;
}
const dialog=$('saveDialog'), link=$('saveLink');
let savedUrl;
function releaseUrl() {
 if(savedUrl)URL.revokeObjectURL(savedUrl);
 savedUrl=null;link.removeAttribute('href');$('toSave').removeAttribute('src');
}
dialog.onclose=releaseUrl;
$('download').onclick=()=>{
 const picture=compose();
 const needsPreview=/iPhone|iPad|iPod|MicroMessenger/i.test(navigator.userAgent)||
  (navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)||!('download' in link);
 const save=blob=>{
  const url=blob?URL.createObjectURL(blob):picture.toDataURL('image/png');
  link.href=url;
  if(needsPreview){
   savedUrl=url;$('toSave').src=url;
   if(dialog.showModal)dialog.showModal();else dialog.setAttribute('open','');
  }else{
   link.click();
   if(blob)setTimeout(()=>URL.revokeObjectURL(url),60000);
  }
 };
 picture.toBlob(save,'image/png');
};


const animate=(node,frames,duration,options={})=>node.animate(frames,{
 duration,fill:'forwards',easing:'cubic-bezier(.34,.04,.25,1)',...options
}).finished;
async function delivery() {
 const parcel=$('parcel'), flap=$('flap'), mini=$('mini'), box=$('box'), seal=$('seal');
 const start=preview.getBoundingClientRect();
 mini.getContext('2d').drawImage(compose(),0,0,mini.width,mini.height);
 $('mailing').hidden=false;
 const rect=mini.getBoundingClientRect();
 const dx=start.left+start.width/2-(rect.left+rect.width/2),dy=start.bottom-rect.bottom;
 const scale=start.width/rect.width;
 stage.style.visibility='hidden';
 parcel.style.opacity=1;
 const center='translate(-50%, -50%)';
 mini.style.zIndex=1;
 await animate(mini,[
  {transform:'translate('+dx+'px,'+dy+'px) scale('+scale+')'},
  {transform:'translateY(-88%) scale(.92) rotate(-5deg)'}
 ],620);
 mini.style.zIndex='auto';
 await animate(mini,[{transform:'translateY(-88%) scale(.92) rotate(-5deg)'},{transform:'translateY(-3%) scale(.6)'}],420);
 flap.style.zIndex=2;
 await animate(flap,[{transform:'rotateX(180deg)'},{transform:'rotateX(0deg)'}],360);
 await animate(seal,[{opacity:0,transform:'scale(1.7)'},{opacity:1,transform:'scale(1)'}],195);
 const slot=box.getBoundingClientRect();
 const slotY=slot.top+slot.height*.38-innerHeight/2;
 const letterSize=slot.width*.46/parcel.offsetWidth;
 const atSlot='translate(-50%, calc(-50% + '+slotY+'px))';
 await Promise.all([
  animate(box,[{opacity:0,transform:'translate(-50%,40vh)'},{opacity:1,transform:'translate(-50%,1vh)'}],520),
  animate(parcel,[
   {transform:center},{transform:'translate(-84%,calc(-50% - 22vh)) rotate(-15deg) scale(.83)',offset:.37},
   {transform:'translate(-17%,calc(-50% - 26vh)) rotate(16deg) scale(.61)',offset:.6},
   {transform:atSlot+' rotate(0deg) scale('+letterSize+')'}
  ],1370,{easing:'ease-in-out'})
 ]);
 await animate(parcel,[
  {transform:atSlot+' scale('+letterSize+')',opacity:1},
  {transform:atSlot+' scale(.06,.014)',opacity:0}
 ],290);
 await animate(box,[{scale:'1'},{scale:'1.06 .94',offset:.35},{scale:'1'}],290);
 await animate($('mailing'),[{opacity:1},{opacity:0}],320);
}
async function send() {
 if(state.sending)return;
 state.sending=true;
 stage.inert=true;
 try{
  if(!motion.matches&&Element.prototype.animate)await delivery();
 } finally {
  $('mailing').hidden=true;
  for(const a of $('mailing').getAnimations?.({subtree:true})||[])a.cancel();
  $('parcel').style.opacity='';$('flap').style.zIndex='';
  stage.hidden=true;stage.style.visibility='';
  $('ending').hidden=false;$('ending').querySelector('h2').focus({preventScroll:true});
  window.scrollTo(0,0);
  if(!motion.matches&&Element.prototype.animate){
   $('window').animate([{opacity:0,transform:'translateY(28px) scale(.9)'},{opacity:1,transform:'none'}],{duration:680,easing:'ease-out'});
   $('ending').querySelector('h2').animate([{opacity:0},{opacity:1}],{delay:380,duration:500,fill:'backwards'});
  }
 }
}
navigation.set($('view'),()=>{
 $('ending').hidden=true;state.sending=false;stage.hidden=false;stage.inert=false;show(5);
});
for(let i=0;i<Math.min(86,Math.ceil(innerWidth/12));i++){
 const dot=document.createElement('i');
 dot.style.cssText='left:'+Math.random()*100+'%;opacity:'+(.46+Math.random()*.45)+
  ';--size:'+(2+Math.random()*5)+'px;--sway:'+(Math.random()*104-52)+
  'px;--time:'+(7+Math.random()*11)+'s;--delay:-'+Math.random()*17+'s';
 $('snow').appendChild(dot);
}
Promise.all([base,...tiles,$('box'),$('window')].map(img=>img.decode())
 .concat(document.fonts.load('48px Round','亲爱的大朋友').catch(()=>[])))
 .then(()=>{show(1);document.body.dataset.ready='true'})
 .catch(()=>toast('插画加载失败，请重新打开请柬'));
})();
