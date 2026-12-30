import {middle as markers,pivots} from './angles.js';
import {makeCurves} from './curves.js';
import {replayPose,reviewFrames,hipFrames} from './rig.js';
import {stage} from './stage.js';
import {motion,clamp,rad} from './pose.js';
const $=s=>document.getElementById(s),frames=motion.length;
const state={i:0,playing:false,speed:.5,loop:true,bones:true,trail:true,angleVersion:0,kneeHistory:false,hipGuide:false,zoom:1,theta:.095,pitch:.117,locked:false,view:'follow'};
const model=$('model');
let frameId=0,clock=0,previous=0,drawNeeded=true,transition=null;
const request=()=>{drawNeeded=true;if(!frameId)frameId=requestAnimationFrame(tick)};
const window3D=stage(request);
const set=(item,val)=>item.setAttribute('aria-pressed',String(val));
const icon=(id,name)=>$(id).querySelector('use').setAttribute('href','#i-'+name);
function seek(i){state.i=Math.round(clamp(i,0,frames-1));clock=state.i;request()}
function play(val){
 if(val){$('hint').style.opacity='0';if(state.i>=frames-1)seek(0);}
 state.playing=val;previous=0;icon('play',val?'pause':'play');
 $('play').setAttribute('aria-label',val?'暂停':'播放');request();
}
markers.forEach((mark,i)=>{
 const e=document.createElement('button');e.textContent=i+1;e.setAttribute('aria-label','第'+(i+1)+'弯 '+(i%2?'后刃':'前刃'));e.title=e.getAttribute('aria-label');
 e.onclick=()=>{play(false);seek(mark)};$('jumps').append(e)
});
function showFrame(){
 const hipOn=state.hipGuide&&state.bones;
 $('hipReadout').hidden=!hipOn;
 if(hipOn){
  const [l,r]=state.pose.legs.map(a=>a.legHip);
  $('hipAngle').textContent=Math.round(Math.atan2(r.z-l.z,l.x-r.x)/rad)+'°';
 }
 const i=state.i,t=i/60,p=motion[i],turn=pivots.filter(v=>v<=t+1.5).length;
 const edge=Math.abs(p.angle)<10?'换刃':p.angle>0?'前刃':'后刃';
 let phase=turn===0?'出弯':turn===6?'入弯':Math.abs(i-markers[turn-1])<22?'弯中':i<markers[turn-1]?'入弯':'出弯';
 $('edge').textContent=edge;$('phase').textContent=edge==='换刃'?'过渡':phase;
 $('turn').textContent=turn===0?'滑入':turn===6?'滑出':'第 '+turn+' 弯';
 Array.from($('jumps').children).forEach((btn,j)=>set(btn,j+1===turn));
 $('timeline').value=i;$('scrub').style.setProperty('--progress',i/(frames-1)*100+'%');
 $('now').textContent='00:'+t.toFixed(2).padStart(5,'0');
 $('timeline').setAttribute('aria-valuetext',t.toFixed(2)+' 秒，第 '+(i+1)+' 帧');
}
function tick(time){
 frameId=0;
 if(state.playing&&previous){
  let next=clock+Math.min(.42,(time-previous)/1000)*60*state.speed;
  if(next>=frames){if(state.loop)next%=frames;else{next=frames-1;play(false)}}
  clock=next;
  if(Math.floor(clock)!==state.i){state.i=Math.floor(clock);drawNeeded=true}
 }
 previous=time;
 if(transition){
  let a=transition,r=Math.min(1,(time-a.start)/310);r=.5-.5*Math.cos(Math.PI*r);
  state.theta=a.from+(a.to-a.from)*r;state.pitch=a.p0+(a.p1-a.p0)*r;state.zoom=a.zoom+(1-a.zoom)*r;
  if(r>=1)transition=null;drawNeeded=true;
 }
 if(drawNeeded){drawNeeded=false;updateRig();if(model.clientWidth&&model.clientHeight)window3D.draw(state);showFrame();chart.render()}
 if(state.playing||transition){if(!frameId)frameId=requestAnimationFrame(tick)}else previous=0;
}
$('play').onclick=()=>play(!state.playing);
function step(dx){play(false);seek(state.i+dx)}
$('prev').onclick=()=>step(-1);$('next').onclick=()=>step(1);
$('timeline').oninput=e=>{play(false);seek(+e.target.value)};
$('repeat').onclick=()=>{state.loop=!state.loop;set($('repeat'),state.loop)};
function rates(open){$('rates').hidden=!open;$('speed').setAttribute('aria-expanded',String(open))}
$('speed').onclick=()=>rates($('rates').hidden);
for(const btn of $('rates').children)btn.onclick=()=>{
 state.speed=parseFloat(btn.textContent);$('speed').textContent=btn.textContent;
 for(const el of $('rates').children)set(el,el===btn);rates(false);
};
document.addEventListener('pointerdown',e=>{if(!e.target.closest('.speeds'))rates(false)});
for(const name of ['bones','trail'])$(name).onclick=()=>{state[name]=!state[name];set($(name),state[name]);request()};
const buttons=Array.from($('views').children);
function views(name){
 state.view=name;buttons.forEach(el=>set(el,el.dataset.v===name||name==='free'&&el===buttons[0]));
 $('view-name').textContent=name==='free'?'自由':'跟拍';
}
// Pick the side with the better waist view when entering the preset.
 // Keep that camera through subsequent edge changes and frame comparisons.
const hipView=()=>motion[state.i].angle>0 ? [-2.91,.72] : [.22,.92];
function select(name){
 state.kneeHistory=false;state.hipGuide=name==='hips';
 if(name==='hips'){state.bones=true;set($('bones'),true)}
 $('hint').style.opacity='0';
 const [T,P]=({follow:[.095,.117],face:[0,.115],side:[Math.PI/2,.16],top:[0,Math.PI/2-.002],hips:hipView()})[name];
 const locked=name!=='follow',current=state.theta+((state.locked?1:0)-(locked?1:0))*motion[state.i].yaw;
 state.theta=current;state.locked=locked;
 transition={from:current,to:current+Math.atan2(Math.sin(T-current),Math.cos(T-current)),p0:state.pitch,p1:P,zoom:state.zoom,start:performance.now()};
 views(name);request()
}
$('reset').onclick=()=>select('follow');
buttons.forEach(el=>el.onclick=()=>select(el.dataset.v));
const touch=new Map();let start=null,lastTap=0;
function distance(){let [a,b]=touch.values();return Math.hypot(a.x-b.x,a.y-b.y)}
function origin(){
 let a=touch.values().next().value;
 if(a)start={...a,theta:state.theta,pitch:state.pitch,z:state.zoom,d:touch.size>1?distance():0};
}
model.addEventListener('pointerdown',e=>{
 if(e.button!==0)return;model.setPointerCapture(e.pointerId);touch.set(e.pointerId,{x:e.clientX,y:e.clientY});transition=null;origin()
});
model.addEventListener('pointermove',e=>{
 if(!touch.has(e.pointerId)||!start)return;
 touch.set(e.pointerId,{x:e.clientX,y:e.clientY});
 if(touch.size===1){
  let dx=e.clientX-start.x,dy=e.clientY-start.y;
  if(Math.abs(dx)+Math.abs(dy)<3)return;
  state.theta=start.theta-dx*.011;state.pitch=clamp(start.pitch+dy*.008,.045,Math.PI/2-.002);
  views('free');
 }else state.zoom=clamp(start.z*distance()/Math.max(1,start.d),.54,2.8);
 $('hint').style.opacity='0';request()
});
function up(e){
 if(!touch.has(e.pointerId))return;
 if(touch.size===1&&Math.hypot(e.clientX-start.x,e.clientY-start.y)<5&&e.type==='pointerup'){
   if(performance.now()-lastTap<300)select('follow');lastTap=performance.now()
 }
 touch.delete(e.pointerId);origin()
}
model.onpointerup=up;model.onpointercancel=up;model.onlostpointercapture=up;
model.addEventListener('wheel',e=>{e.preventDefault();transition=null;state.zoom=clamp(state.zoom*Math.exp(-e.deltaY*.0014),.54,2.8);$('hint').style.opacity='0';request()},{passive:false});
if(matchMedia('(pointer:fine)').matches)$('pinch').textContent='滚轮缩放';
function fullscreen(on){
 $('player').classList.toggle('cinema',on);icon('enlarge',on?'min':'max');
 $('enlarge').setAttribute('aria-label',on?'退出全屏':'全屏查看');
 $('enlarge').title=on?'退出全屏':'全屏查看';request()
}
$('enlarge').onclick=async()=>{
 const player=$('player'),on=!player.classList.contains('cinema');fullscreen(on);
 try{
  if(on&&player.requestFullscreen)await player.requestFullscreen({navigationUI:'hide'});
  else if(!on&&document.fullscreenElement)await document.exitFullscreen()
 }catch{}
};
document.onfullscreenchange=()=>fullscreen(Boolean(document.fullscreenElement));
$('info').onclick=()=>{play(false);$('explain').showModal()};
$('close').onclick=()=>$('explain').close();
$('explain').onclick=e=>{if(e.target===$('explain')&&e.clientX<$('explain').getBoundingClientRect().left)$('explain').close()};
document.addEventListener('keydown',e=>{
 if($('curveGuide').open||$('explain').open)return;
 if(e.key==='Escape'){fullscreen(false);rates(false)}
 if(e.target.tagName==='INPUT')return;
 if(e.code==='Space'&&e.target.tagName!=='BUTTON'){e.preventDefault();play(!state.playing)}
 if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();step(e.key==='ArrowLeft'?-1:1)}
});
document.addEventListener('visibilitychange',()=>{previous=0;if(document.hidden)compare(false);else request()});
// Hold a comparison pose without moving the camera or the playback cursor.
const hold=$('versionHold');
let comparing=false;
function compare(on){
 if(on===comparing)return;
 comparing=on;
 set(hold,on);
 hold.lastElementChild.textContent=on?'松手看新版':'按住看旧版';
 request();
}
hold.onpointerdown=e=>{
 if(e.button!==0)return;
 e.preventDefault();hold.setPointerCapture(e.pointerId);compare(true);
};
for(const type of ['pointerup','pointercancel','lostpointercapture','blur'])
 hold.addEventListener(type,()=>compare(false));
hold.onkeydown=e=>{
 if(e.key===' '||e.key==='Enter'){e.preventDefault();compare(true)}
};
hold.onkeyup=()=>compare(false);
hold.oncontextmenu=e=>e.preventDefault();
window.addEventListener('blur',()=>compare(false));
function updateRig(){
 const i=state.i;
 state.angleVersion=comparing?(state.kneeHistory?2:1):0;
 state.pose=replayPose(i,comparing,comparing&&state.kneeHistory).rig;
 state.framing=comparing?replayPose(i).rig:state.pose;
 const label=comparing?(state.kneeHistory?'膝修正前':'髋修正前'):'髋部精调';
 if($('versionText').textContent!==label)$('versionText').textContent=label;
}
// Visual rhythm of edge changes when the angle chart is collapsed.
const rhythm=$('rhythm');
const ctx=rhythm.getContext('2d');
rhythm.width=frames;rhythm.height=48;
motion.forEach(({angle},i)=>{
 const h=clamp(Math.abs(angle)*.32,1,22);
 ctx.fillStyle=angle>0?'#7ecdf7':'#c0fa63';
 ctx.fillRect(i,angle>0?24-h:24,1,h);
});

const chart=makeCurves({state,request,play,seek});
// Use an elevated, board-relative view for comparing the rear leg.
// Keep the viewer paused, without shifting the camera on a version swap.
function kneeReview(k){
 const at=reviewFrames[k];
 if(!Number.isInteger(at))return;
 $('explain').close();
 compare(false);play(false);seek(at);transition=null;
 state.bones=true;set($('bones'),true);
 state.kneeHistory=true;state.hipGuide=false;state.locked=true;state.pitch=k===5 ? .54 : .78;
 state.theta=k===5 ? -2.80 : k===4 ? .42 : 0;
 state.zoom=k===4 ? 1.01 : 1.12;views('free');$('hint').style.opacity='0';request();
}
for(const btn of $('reviewStops').children)btn.onclick=()=>kneeReview(+btn.dataset.turn);
function hipReview(k){
 const at=hipFrames[k];if(!Number.isInteger(at))return;
 $('explain').close();compare(false);play(false);seek(at);transition=null;
 state.bones=true;set($('bones'),true);state.kneeHistory=false;state.locked=true;
 state.hipGuide=true;[state.theta,state.pitch]=hipView();
 state.zoom=1.04;views('hips');$('hint').style.opacity='0';request();
}
for(const btn of $('hipStops').children)btn.onclick=()=>hipReview(+btn.dataset.turn);
function openReview(){
 const entry=/^#rotation-([1-5])$/.exec(location.hash);
 if(entry){
  const k=Number(entry[1]);hipReview(k);chart.focus(k);return;
 }
 const hip=/^#hip-([1-5])$/.exec(location.hash);
 if(hip)return hipReview(+hip[1]);
 const stop=/^#knee-([245])$/.exec(location.hash);
 if(stop)kneeReview(+stop[1]);
}
window.addEventListener('hashchange',openReview);
openReview();
new ResizeObserver(request).observe(model);
request();
