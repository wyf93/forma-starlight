(() => {
'use strict';
const $ = q=>document.querySelector(q);
const scenes = [
 ['星海鲸歌','Whale Song','鲸游过深蓝，星光在它身后醒来。','#a2d1ff','#152f65',[44,120,246],[103,75,226]],
 ['浮光蝶梦','Amber Wings','蝶翼轻颤，抖落一身琥珀色的光。','#ffd797','#592c11',[234,123,24],[235,53,48]],
 ['深海之息','Ocean Breath','一呼一吸，深海亮起一盏青灯。','#88f4da','#084140',[8,189,144],[10,143,222]],
 ['绯夜花开','Night Bloom','夜色最深处，一朵莲正悄悄盛开。','#ffc1d4','#621e39',[238,66,128],[211,94,49]],
 ['银河回旋','Spiral Galaxy','星河缓缓转身，时间也有了形状。','#d0c4ff','#282059',[111,95,235],[215,117,187]]
];
const stage=$('#stage'), sky=$('#space'), gallery=$('#gallery'), panel=$('#panel'), body=document.body;
const sceneText=[
  ['Deep blue','A whale leaves a trail of stars.'],
  ['Golden hour','A flutter of wings scatters amber light.'],
  ['Underwater','A jellyfish pulses in the dark.'],
  ['After dusk','A lotus opens in the still of night.'],
  ['Deep space','A galaxy turns, tracing the shape of time.']
];
const copy={
  zh:{
    brand:'粒子剧场',meta:document.querySelector('meta[name="description"]').content,
    nav:'播放与保存',language:'Switch to English',soundOn:'开启声音',soundOff:'关闭声音',
    save:'保存画面',saveHint:'保存无界面高清图 (S)',full:'沉浸模式',exit:'退出沉浸模式',
    pause:'暂停动画',play:'播放动画',space:' (空格)',current:'当前作品',tune:'调节粒子',
    speed:'流动速度',density:'粒子密度',spread:'扩散程度',hue:'色相偏移',close:'关闭调节面板',
    reset:'恢复默认',done:'完成',hint:'按住拖动，拨散星尘',short:'拖动交互',drag:'，按住并拖动可拨散粒子',
    choose:'选择作品',prev:'上一幅',next:'下一幅',loading:'正在汇聚粒子',saved:'已生成高清画面　',
    loadError:'画面加载失败，请重新选择作品',audioError:'当前环境无法播放声音',
    failed:'保存失败，请重试',unsupported:'当前浏览器无法保存画面'
  },
  en:{
    brand:'Particle Theater',meta:'Move through five interactive scenes of light and sound. Drag to scatter the stars, change their colors and save your favorite moment in Forma.',
    nav:'Playback and image controls',language:'Switch to Chinese',soundOn:'Enable sound',soundOff:'Mute sound',
    save:'Save image',saveHint:'Save a high-resolution image without controls (S)',full:'Immersive view',exit:'Exit immersive view',
    pause:'Pause animation',play:'Play animation',space:' (Space)',current:'Current artwork',tune:'Adjust particles',
    speed:'Motion speed',density:'Particle density',spread:'Spread',hue:'Hue shift',close:'Close particle settings',
    reset:'Reset',done:'Done',hint:'Drag to scatter stardust',short:'Drag to play',drag:'. Drag to scatter the particles.',
    choose:'Choose an artwork',prev:'Previous artwork',next:'Next artwork',loading:'Gathering particles',saved:'Image ready · ',
    loadError:'Could not load the artwork. Please try again.',audioError:'Audio is unavailable in this browser.',
    failed:'Could not save the image. Please try again.',unsupported:'This browser cannot save images.'
  }
};
let lang=document.documentElement.lang==='en'?'en':'zh',words=copy[lang];
const sceneTitle=i=>scenes[i][lang==='en'?1:0];
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const state={w:innerWidth,h:innerHeight,dpr:1,cx:0,cy:0,size:0,t:0,mouseX:-1e4,mouseY:-1e4,force:0,hue:0,density:1,spread:0,transition:1,tiltX:0,tiltY:0};
let canvas=$('#art'), art, index=-1, wanted=0, ticket=0, enabled=false, immersive=false;
let playing=!reduced, speed=1, holding=false, last=0, needsFrame=true, noticeId, hideId, resizeId, pointerId=-1;
let mouseX=-1e4,mouseY=-1e4,tiltX=0,tiltY=0, locked=false;
const images=[], buttons=[], audio=window.FormaAudio, scaleBy=[1,.92,.97,.88,.95];
const mobile=()=>matchMedia('(max-aspect-ratio:10/11)').matches;
function notify(key,suffix='') {
  const el=$('#notice');
  el.dataset.key=key;el.dataset.suffix=suffix;
  el.textContent=words[key]+suffix;
  el.classList.add('shown');
  clearTimeout(noticeId);
  noticeId=setTimeout(()=>el.classList.remove('shown'),2300);
}
function setIcon(id,name,text,key=''){
  const btn=$(id);
  btn.setAttribute('aria-label',text);
  btn.title=text+key;
  btn.querySelector('use').setAttribute('href','#'+name);
}
// Render the atmosphere once per palette or viewport. Offscreen glows and a
// stratified dust stream keep the animation independent from background cost.
function atmosphere() {
  const {w,h,dpr,cx,cy,size} = state;
  const ctx=sky.getContext('2d',{alpha:false});
  const [cold,warm] = scenes[Math.max(0,index)].slice(5);
  let seed=29281;
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223|0)>>>0)/4294967296;
  const gauss=()=>rand()+rand()+rand()+rand()-2;
  const color=(rgb,k)=>'rgba('+rgb.join(',')+','+k+')';
  const {sin,cos,PI,pow}=Math;
  ctx.setTransform(dpr,0,0,dpr,0,0);
  ctx.globalCompositeOperation='source-over';
  ctx.fillStyle='#02040c';
  ctx.fillRect(0,0,w,h);
  ctx.globalCompositeOperation='lighter';
  function halo(x,y,rx,ry,c,level,angle=0) {
    ctx.save();
    ctx.translate(x,y);ctx.rotate(angle);ctx.scale(rx,ry);
    const fade=ctx.createRadialGradient(0,0,0,0,0,1);
    fade.addColorStop(0,color(c,level));
    fade.addColorStop(.45,color(c,level*.47));
    fade.addColorStop(1,color(c,0));
    ctx.fillStyle=fade;ctx.fillRect(-1,-1,2,2);ctx.restore();
  }
  const short=Math.min(w,h);
  halo(cx,cy,w*.69,h*.72,cold,.085);
  halo(cx+.14*size,cy-.09*size,size*.57,size*.255,cold,.136,-.54);
  halo(cx-.28*size,cy+.177*size,size*.4,size*.214,warm,.075,-.57);
  halo(.19*w,.99*h,.54*w,.29*h,cold,.06);
  halo(.005*w,.08*h,.47*w,.65*h,cold,.048);
  halo(.999*w,.02*h,.34*w,.58*h,cold,.068);
  for(let n=0;n<26;n++){
    const u=rand();
    halo(cx+(u-.55)*size,cy+(.26-.55*u+gauss()*.105)*size,size*(.14+rand()*.16),size*(.022+rand()*.09),n%4?cold:warm,rand()*.029,-.59+rand()*.4);
  }
  const count=Math.min(5200,Math.round(w*h*.00225+450));
  for(let i=0;i<count;i++){
    const x=rand()*w,y=rand()*h,d=rand(),k=rand();
    const c=k<.12?warm:k<.53?cold:[170,206,255];
    const r= (.19+pow(d,5)*.78)*Math.min(1,short/560+.4);
    const a=(.13+pow(rand(),2.4)*.75)*(x<w*.37?.71:1);
    ctx.fillStyle=color(c,a);
    ctx.beginPath();ctx.arc(x,y,r,0,PI*2);ctx.fill();
    if(d>.983){
      halo(x,y,r*6,r*6,c,.14);
      if(a>.46){
        ctx.fillStyle=color([225,242,255],a);
        ctx.fillRect(x-.85,y-.85,1.7,1.7);
      }
    }
  }
  // Unbroken curved filaments of light span the edges of the viewport.
  const flow=(u,z)=>mobile() ? (.456+.061*cos(u*5.45+z*.7)+z*.055)*h :
    h*(.715+.103*cos(u*4.6+z*.62-.25)+.077*sin(u*7.47+z*.82-1.37)+.049*z);
  const side=mobile()?.34:1;
  for(let j=0;j<35;j++){
    const u=j/34;
    halo(w*u,flow(u,0),short*.18,short*.061,u>.4?warm:cold,.012*side,.36*cos(u*6.15));
  }
  for(let k=0;k<38;k++){
    const z=gauss()*.62;
    ctx.beginPath();
    for(let i=0;i<=120;i++){
      let u=i/120;ctx.lineTo(w*u,flow(u,z)+sin(7*u+z)*(1-u)*9);
    }
    ctx.lineWidth=.48+rand()*.75;
    const grad=ctx.createLinearGradient(0,0,w,0);
    for(const u of [0,.24,.5,.74,1])grad.addColorStop(u,color(k%4?cold:warm,(.003+.021*rand())*side));
    ctx.strokeStyle=grad;
    ctx.stroke();
  }
  for(let k=0;k<Math.min(18600,w*12);k++){
    const u=rand(),z=gauss()*(.05+rand()*1.16);
    const y=flow(u,z)+gauss()*(4+rand()*11),x=u*w;
    const c=k%6===0?[190,221,255]:k%4===0?warm:cold;
    const a=(.065+pow(rand(),4)*.61)*side*(.57+Math.abs(u-.23)*.75);
    const r=.25+pow(rand(),3)*1.25;
    ctx.fillStyle=color(c,a);
    ctx.fillRect(x,y,r,r);
    if(k%113===0)halo(x,y,r*8,r*8,c,.072*side);
  }
  for(let k=0;k<35;k++){
    const x=w*rand(),y=h*rand(),r=rand()*2.5+.5;
    halo(x,y,r*4,r*4,cold,.11);halo(x,y,r,r,[155,198,252],.44);
  }
  ctx.globalCompositeOperation='source-over';
}
function layout(){
  const s=state,w=s.w,h=s.h,portrait=mobile(),i=Math.max(index,0);
  let size,cx,cy;
  if(immersive){size=Math.min(.88*w,1.28*h);cx=w*.5;cy=h*.5}
  else if(portrait){
    size=Math.min(w*.965,h*.68);
    cx=w*.5;cy=h*(h<=770?.342:.36);
    if(!panel.hidden){
      const bottom=panel.getBoundingClientRect().top,top=$('header').getBoundingClientRect().bottom;
      size=Math.min(size,(bottom-top)*1.29);
      cy=Math.min(cy,top+(bottom-top)/2);
    }
  } else {
    const compact=h<510;
    size=Math.min(w*.605,h*(compact?.874:1.015));
    cx=w*(w<765?.682:.66);cy=h*(compact?.49:.465);
    if(!panel.hidden){
      const left=panel.getBoundingClientRect().right;
      size=Math.min(size,(w-left)*.89);
      cx=Math.max(cx,(w+left)*.5);
    }
  }
  s.cx=cx+(i===3?.028:0)*size;
  s.cy=cy+(i===4?.023:0)*size;
  s.size=size*scaleBy[i];
}
function resize(){
  const s=state;
  s.w=stage.clientWidth;s.h=stage.clientHeight;
  s.dpr=Math.min(devicePixelRatio||1,2,Math.sqrt(3600000/(s.w*s.h)));
  layout();
  for(const c of [canvas,sky]){
    c.width=Math.round(s.w*s.dpr);c.height=Math.round(s.h*s.dpr);
  }
  atmosphere();needsFrame=true;
}
function software(){
  const fresh=canvas.cloneNode(false);
  canvas.replaceWith(fresh);canvas=fresh;
  art=createCanvasArt(canvas);
  if(index>=0){art.setScene(index,images[index]);state.transition=1;needsFrame=true}
}
try { art=createParticles(canvas); }
catch(e){console.warn(e.message)}
if(!art)software();
else canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();software()},{once:true});
function tick(ms){
  const dt=Math.min(.07,(ms-last)*.001||.016);
  last=ms;
  requestAnimationFrame(tick);
  if(index<0||document.hidden||locked)return;
  const s=state;
  if(playing)s.t+=dt*speed;
  const f=1-Math.exp(-dt*11);
  const active=holding||s.force>.001||Math.abs(s.tiltX-tiltX)+Math.abs(s.tiltY-tiltY)>.00001;
  if(!playing&&!needsFrame&&!active&&s.transition===1)return;
  s.force+=((holding?1:0)-s.force)*f;
  s.tiltX+=(tiltX-s.tiltX)*f;
  s.tiltY+=(tiltY-s.tiltY)*f;
  if(mouseX>-100&&s.mouseX>-100){
    s.mouseX+=(mouseX-s.mouseX)*Math.min(1,f*2.5);
    s.mouseY+=(mouseY-s.mouseY)*Math.min(1,f*2.5);
  }else if(holding||mouseX>-100||s.force<.015){s.mouseX=mouseX;s.mouseY=mouseY}
  s.transition=Math.min(1,s.transition+dt*.83);
  art.draw(s);
  needsFrame=false;
}
function updateText(i,animate){
  const [,en,poem,accent]=scenes[i],title=sceneTitle(i);
  document.documentElement.style.setProperty('--cool',accent);
  document.title='Forma '+words.brand+' · '+title;
  $('h1').textContent=title;
  $('#english').textContent=lang==='en'?sceneText[i][0]:en;
  $('#poem').textContent=lang==='en'?sceneText[i][1]:poem;
  stage.setAttribute('aria-label',title+words.drag);
  $('.counter b').textContent='0'+(i+1);
  buttons.forEach((b,j)=>b.setAttribute('aria-pressed',i===j));
  if(!reduced&&animate){
    $('.words').animate([{opacity:.12,transform:'translateY(9px)'},{opacity:1,transform:'translateY(0)'}],{duration:560,easing:'ease-out'});
    sky.animate([{opacity:.5},{opacity:1}],{duration:800,easing:'ease-out'});
  }
}
async function select(i){
  wanted=(i+scenes.length)%scenes.length;
  const req=++ticket, next=wanted, image=images[next];
  if(next===index)return;
  try{
    if(!image.complete || !image.naturalWidth) await image.decode();
    if(req!==ticket)return;
    const first=index<0;
    art.setScene(next,image);
    index=next;
    state.transition=first||reduced?1:0;
    audio.scene(index);
    layout();
    updateText(index,!first);
    atmosphere();
    $('#loading').hidden=true;needsFrame=true;
  }catch(err){console.warn(err.message);$('#loading').hidden=true;notify('loadError')}
}
for(let i=0;i<scenes.length;i++){
  const btn=document.createElement('button');
  btn.className='thumb';
  btn.setAttribute('aria-label',sceneTitle(i));
  btn.setAttribute('aria-pressed',i===0);
  btn.style.setProperty('--ink',scenes[i][4]);
  const img=new Image();
  img.draggable=false;img.alt='';img.fetchPriority=i?'auto':'high';
  img.src='scene'+i+'.webp';
  images.push(img);buttons.push(btn);
  btn.append(img);gallery.appendChild(btn);
  btn.addEventListener('click',()=>select(i));
}
$('#prev').onclick=()=>select(wanted-1);
$('#nextScene').onclick=()=>select(wanted+1);
function applyPlayback(){
  setIcon('#playback',playing?'pause':'play',playing?words.pause:words.play,words.space);
  needsFrame=true;
}
$('#playback').onclick=()=>{playing=!playing;applyPlayback()};
$('#audio').onclick=async()=>{
  enabled=!enabled;
  if(enabled){
    try{await audio.enable()}catch{enabled=false;notify('audioError')}
  }else audio.disable();
  applyAudio();
};
function applyAudio(){
  const btn=$('#audio');
  btn.setAttribute('aria-pressed',enabled);
  const label=enabled?words.soundOff:words.soundOn;
  btn.setAttribute('aria-label',label);btn.title=label+' (M)';$('#audioText').textContent=label;
}
function applyFull(){
  setIcon('#full',immersive?'collapse':'expand',immersive?words.exit:words.full,' (F)');
}
function localize(){
  words=copy[lang];
  const root=document.documentElement;
  root.lang=lang==='zh'?'zh-CN':'en';
  $('meta[name="description"]').content=words.meta;
  const labels={
    '.brand span':'brand','#capture span':'save','#tune span':'tune','#ptitle':'tune',
    '#reset span':'reset','#ok':'done','.hint span':'hint'
  };
  for(const [selector,key] of Object.entries(labels))$(selector).textContent=words[key];
  for(const el of panel.querySelectorAll('label'))el.textContent=words[el.htmlFor];
  $('.hint').dataset.short=words.short;
  const aria={
    'nav':'nav','#language':'language','#capture':'save','.info':'current','#loading':'loading',
    '#gallery':'choose','#prev':'prev','#nextScene':'next','#dismiss':'close'
  };
  for(const [selector,key] of Object.entries(aria)){
    const el=$(selector);el.setAttribute('aria-label',words[key]);
    if(el.tagName==='BUTTON')el.title=words[key];
  }
  $('#capture').title=words.saveHint;
  $('#language span').textContent=lang==='zh'?'EN':'ZH';
  buttons.forEach((btn,i)=>btn.setAttribute('aria-label',sceneTitle(i)));
  const toast=$('#notice');
  if(toast.dataset.key)toast.textContent=words[toast.dataset.key]+toast.dataset.suffix;
  updateText(Math.max(index,0),false);applyPlayback();applyAudio();applyFull();
  root.classList.remove('translating');
}
$('#language').onclick=()=>{
  lang=lang==='zh'?'en':'zh';
  localize();
  try{localStorage.setItem('forma.language',lang)}catch{}
  try{
    const url=new URL(location.href);
    url.searchParams.set('lang',lang);
    history.replaceState(history.state,'',url.href);
  }catch{}
  if(!panel.hidden){layout();atmosphere()}
};
function edit(visible){
  panel.hidden=!visible;
  body.classList.toggle('editing',visible);
  $('#tune').setAttribute('aria-expanded',visible);
  if(visible)$('#dismiss').focus({preventScroll:true});
  else $('#tune').focus({preventScroll:true});
  layout();atmosphere();
  needsFrame=true;
}
$('#tune').onclick=()=>edit(true);
$('#dismiss').onclick=$('#ok').onclick=()=>edit(false);
function updateField(input){
  const key=input.id,num=+input.value;
  const value=input.closest('.field').querySelector('output');
  input.style.setProperty('--pct',(num-input.min)/(input.max-input.min)*100+'%');
  if(key==='speed'){
    speed=num; value.value=num.toFixed(2)+' ×'; audio.speed(speed);
  }else if(key==='hue'){state.hue=num;value.value=(num>0?'+':'')+num+'°'}
  else{state[key]=num/100;value.value=num+'%'}
  input.setAttribute('aria-valuetext',value.value);
  needsFrame=true;
}
const ranges=[...panel.querySelectorAll('input')];
for(const el of ranges){el.addEventListener('input',()=>updateField(el));updateField(el)}
$('#reset').onclick=()=>ranges.forEach(el=>{el.value=el.defaultValue;updateField(el)});
function awaken(){
  body.classList.remove('sleep');clearTimeout(hideId);
  if(immersive)hideId=setTimeout(()=>body.classList.add('sleep'),2600);
}
function mode(on){
  if(!panel.hidden)edit(false);
  immersive=on;body.classList.toggle('immersive',on);
  applyFull();
  awaken();resize();
}
$('#full').onclick=()=>{
  if(immersive){
    if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});
    mode(false);
  }else{
    mode(true);
    if(document.fullscreenEnabled)document.documentElement.requestFullscreen().catch(()=>{});
  }
};
document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement&&immersive)mode(false)});
function position(ev) {
  awaken();
  mouseX=ev.clientX;mouseY=ev.clientY;
  if(!reduced || holding){
    tiltX=(mouseX/state.w-.56)*(holding?.32:.066);
    tiltY=(mouseY/state.h-.50)*(holding?.32:.066);
  }
  if(holding)audio.touch(mouseX/state.w,mouseY/state.h);
  needsFrame=true;
}
stage.addEventListener('pointerdown',e=>{
  if(e.button!==0||pointerId!==-1)return;
  body.classList.add('explored');
  pointerId=e.pointerId;holding=true;
  stage.setPointerCapture(e.pointerId);
  stage.classList.add('pressed');position(e);
});
stage.addEventListener('pointermove',e=>{
  if(e.pointerType==='touch'&&!holding)return;
  if(pointerId===-1||e.pointerId===pointerId)position(e);
});
function release(){
  pointerId=-1;holding=false;mouseX=-1e4;mouseY=-1e4;tiltX=tiltY=0;
  stage.classList.remove('pressed');needsFrame=true;
}
stage.addEventListener('lostpointercapture',release);
stage.addEventListener('pointerleave',()=>{if(!holding)release()});
window.addEventListener('blur',release);
document.addEventListener('visibilitychange',()=>{last=0;needsFrame=true;if(document.hidden)release()});
window.addEventListener('resize',()=>{clearTimeout(resizeId);resizeId=setTimeout(resize,55)});
// Rerender at wallpaper resolution and composite just the two scene layers.
$('#capture').onclick=()=>{
  if(index<0||locked)return;
  const render=document.createElement('canvas'),ctx=render.getContext('2d',{alpha:false});
  const {w,h,dpr}=state;
  const ratio=Math.min(4,Math.max(dpr,2560/Math.max(w,h)));
  locked=true;
  try{
    render.width=canvas.width=Math.round(w*ratio);
    render.height=canvas.height=Math.round(h*ratio);
    art.draw({...state,dpr:ratio});
    ctx.drawImage(sky,0,0,render.width,render.height);
    ctx.globalCompositeOperation='screen';ctx.drawImage(canvas,0,0);
    const name='Forma-'+sceneTitle(index).replaceAll(' ','-')+'.png';
    render.toBlob(blob=>{
      if(!blob){notify('failed');return}
      const url=URL.createObjectURL(blob);
      const link=document.createElement('a');link.href=url;link.download=name;link.click();
      setTimeout(()=>URL.revokeObjectURL(url),30000);
      notify('saved',render.width+' × '+render.height);
    },'image/png');
  }catch(e){notify('unsupported')}
  finally{
    canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
    art.draw(state);locked=false;needsFrame=true;
  }
};
document.addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey||e.isComposing)return;
  if(e.key==='Escape'){
    if(!panel.hidden)edit(false);else if(immersive)$('#full').click();
    return;
  }
  if(e.target.tagName==='INPUT')return;
  if(e.code==='Space'&&e.target.tagName==='BUTTON'&&e.target.matches(':focus-visible'))return;
  const cmd={ArrowRight:'#nextScene',ArrowLeft:'#prev',KeyM:'#audio',KeyF:'#full',KeyS:'#capture',Space:'#playback'}[e.code];
  if(cmd){e.preventDefault();$(cmd).click()}
  else if(/^[1-5]$/.test(e.key))select(+e.key-1);
});
localize();
resize();applyPlayback();select(0);requestAnimationFrame(tick);
})();
