import {angleSeries,changes,intervals,turnAt,peakFrames,hz,last} from './angles.js';
import {clamp} from './pose.js';

const colors=['#ffca56','#69d9ff','#ff90bd'],labels=['髋角','肩角','肩−髋'];
const el=id=>document.getElementById(id);
const fmt=v=>(Math.abs(v)<.05?'0.0':v.toFixed(1).replace('-','−'))+'°';
const changeText=v=>(v>=.05?'+':'')+fmt(v);
const when=i=>(i/hz).toFixed(2);
const pressed=(e,value)=>e.setAttribute('aria-pressed',String(value));
const dot=(ctx,x,y,r,fill,stroke,lineWidth=1.6)=>{
 ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill();
 ctx.lineWidth=lineWidth;ctx.strokeStyle=stroke;ctx.stroke();
};
function segment(g,x,y,x1,y1,color,width=1){
 g.beginPath();g.moveTo(x,y);g.lineTo(x1,y1);g.strokeStyle=color;g.lineWidth=width;g.stroke();
}
export function makeCurves({state,seek,play,request}){
 const player=el('player'),graph=el('graph'),legend=[...el('legendRows').children];
 const peakButtons=[...el('peakRow').querySelectorAll('button')];
 const deltaLabels=[...el('measureRow').querySelectorAll('b')];
 const guide=el('curveGuide'),trace=el('traces'),cursor=el('cursor');
 const visible=[true,true,true],g=trace.getContext('2d'),c=cursor.getContext('2d');
 let single=false,pin=null,drag=null,plot=null,stamp=null,active=true;
 const invalidate=()=>{stamp=null;request()};
 const pauseAt=i=>{play(false);seek(i)};
 function expand(on){
  active=on;player.classList.toggle('chartOpen',on);
  for(const a of [el('chartTitle'),el('foldChart')])a.setAttribute('aria-expanded',String(on));
  el('foldChart').setAttribute('aria-label',on?'收起曲线':'展开曲线');
  invalidate();
 }
 function scope(local){
  single=local;
  pressed(el('rangeAll'),!single);pressed(el('rangeTurn'),single);
  if(local&&pin!==null&&turnAt(pin)!==turnAt(state.i))clearPin();
  invalidate();
 }
 function clearPin(){pin=null;pressed(el('measure'),false);el('measure').lastElementChild.textContent='设起点';invalidate()}
 el('chartTitle').onclick=el('foldChart').onclick=()=>expand(!active);
 el('curveHelp').onclick=()=>{play(false);guide.showModal()};
 el('closeGuide').onclick=()=>guide.close();
 guide.onclick=e=>{if(e.target===guide){const r=guide.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)guide.close()}};
 el('rangeAll').onclick=()=>scope(false);
 el('rangeTurn').onclick=()=>scope(true);
 el('measure').onclick=()=>{
  if(pin!==null){clearPin();return}
  play(false);pin=state.i;
  pressed(el('measure'),true);el('measure').lastElementChild.textContent='清除';invalidate();
 };
 el('returnPin').onclick=()=>{if(pin!==null)pauseAt(pin)};
 function updateLegend(){
  legend.forEach((btn,j)=>pressed(btn,visible[j]));invalidate();
 }
 legend.forEach((btn,j)=>btn.onclick=()=>{
  visible[j]=!visible[j];if(!visible.some(Boolean))visible.fill(true);updateLegend();
 });
 peakButtons.forEach((btn,j)=>btn.onclick=()=>{
  if(!plot)return;
  visible[j]=true;updateLegend();pauseAt(plot.peaks[j]);
 });
 function drawBase(data,l,r,turn){
  const width=graph.clientWidth,height=graph.clientHeight;
  if(width<1||height<1)return null;
  const scale=Math.min(3,window.devicePixelRatio||1);
  for(const layer of [trace,cursor]){
   layer.width=Math.round(width*scale);layer.height=Math.round(height*scale);
   layer.getContext('2d').setTransform(layer.width/width,0,0,layer.height/height,0,0);
  }
  const small=width<470,left=small?31:37,right=width-(small?10:15);
  const top=10,base=height-(small?23:26),heightPx=base-top;
  // Keep zero and scale fixed during a press-and-hold version comparison.
  const maxY=60,minY=-10;
  const X=i=>left+(i-l)*(right-left)/(r-l),Y=v=>base-heightPx*(v-minY)/(maxY-minY);
  const peaks=peakFrames(data,[l,r]);
  g.font=(small?'12':'13')+'px system-ui, sans-serif';g.textBaseline='middle';
  if(!single){
   for(const [k,[a,b]] of intervals.entries()){
    const u=X(Math.max(0,a-.5)),v=X(Math.min(last,b+.5));
    g.fillStyle=k===turn?'#93bde315':k%2?'#90b6ea09':'#90b6ea01';
    g.fillRect(u,top,v-u,heightPx);
    if(k){g.setLineDash([3,4]);segment(g,u,top,u,base,'#405064');g.setLineDash([])}
   }
  }
  g.textAlign='right';g.fillStyle='#a8bbd0';
  for(const t of heightPx>113?[60,40,20,0,-10]:[60,40,20,0]){
   const y=Y(t);segment(g,left,y,right,y,t===0?'#5a6c82':'#344152');
   g.fillText(t+'°',left-6,y);
  }
  const span=(r-l)/hz,step=single?(width>630?.25:.5):(width>690?1:2);
  const times=[l/hz];
  for(let t=Math.ceil((l/hz+.001)/step)*step;t<r/hz;t+=step){
   const d=(right-left)/span;
   if((t-l/hz)*d>44&&(r/hz-t)*d>49)times.push(t);
  }
  times.push(r/hz);
  g.fillStyle='#a8bbd0';
  for(const t of times){
   g.textAlign=t===l/hz?'left':t===r/hz?'right':'center';
   const text=t===l/hz||t===r/hz?Number(t.toFixed(2)):t;
   g.fillText(text+'s',X(t*hz),height-10);
  }
  g.lineJoin='round';g.lineCap='round';
  for(const j of [1,0,2]){
   if(!visible[j])continue;
   g.beginPath();
   for(let i=l;i<=r;i++){
    const point=[X(i),Y(data[i][j])];
    if(i===l||Math.abs(data[i][j]-data[i-1][j])>180)g.moveTo(...point);
    else g.lineTo(...point);
   }
   g.setLineDash(j===2?[5,3]:[]);g.strokeStyle=colors[j];g.lineWidth=small?2.1:2.5;g.stroke();g.setLineDash([]);
   if(single)dot(g,X(peaks[j]),Y(data[peaks[j]][j]),3.5,'#16202d',colors[j],2);
  }
  if(single){
   peakButtons.forEach((btn,j)=>{
    btn.textContent=['髋','肩','差'][j]+' '+when(peaks[j])+'s';
    btn.setAttribute('aria-label',labels[j]+'峰值 '+fmt(data[peaks[j]][j])+'，跳到 '+when(peaks[j])+' 秒');
   });
  }
  graph.setAttribute('aria-valuemin',l);graph.setAttribute('aria-valuemax',r);
  return {X,Y,l,r,peaks,left,right,top,base,width,height};
 }
 function render(){
  if(!active||player.classList.contains('cinema'))return;
  const data=angleSeries(state.angleVersion),i=state.i,turn=turnAt(i);
  const [l,r]=single?intervals[turn]:[0,last];
  if(single&&pin!==null&&(pin<l||pin>r))clearPin();
  const key=[state.angleVersion,turn,single,visible.join(''),pin,graph.clientWidth,graph.clientHeight,devicePixelRatio].join(':');
  if(stamp!==key||!plot){
   el('peakRow').hidden=!single||pin!==null;el('measureRow').hidden=pin===null;
   plot=drawBase(data,l,r,turn);stamp=key;
  }
  if(!plot)return;
  const {X,Y,top,base,width,height,peaks}=plot;
  const x=X(i),values=data[i];
  c.clearRect(0,0,width,height);
  if(pin!==null){
   const u=X(pin);
   c.fillStyle='#d6ff8f14';c.fillRect(Math.min(u,x),top,Math.abs(x-u),base-top);
   c.setLineDash([4,3]);segment(c,u,top-3,u,base,'#f4f7ff',1.6);c.setLineDash([]);
   const dir=u>width-22?-1:1;
   c.beginPath();c.moveTo(u,top-4);c.lineTo(u+dir*10,top);c.lineTo(u,top+4);c.closePath();c.fillStyle='#fff';c.fill();
   el('returnPin').textContent=when(pin)+'s';
   el('returnPin').setAttribute('aria-label','回到起点 '+when(pin)+' 秒');
   el('timeGap').textContent=(i===pin?'':i>pin?'+':'−')+when(Math.abs(i-pin))+'s';
   const delta=changes(data,pin,i);
   deltaLabels.forEach((label,j)=>label.textContent=changeText(delta[j]));
  }
  segment(c,x,top-3,x,base+2,'#c0fa63',1.65);
  dot(c,x,top-3,2.7,'#c0fa63','#c0fa63',1);
  legend.forEach((btn,j)=>{
   btn.lastElementChild.textContent=fmt(values[j]);
   if(visible[j])dot(c,x,Y(values[j]),4.3,colors[j],'#10161f',1.65);
   if(single)peakButtons[j].classList.toggle('present',i===peaks[j]);
  });
  graph.setAttribute('aria-valuenow',i);
  graph.setAttribute('aria-valuetext',when(i)+' 秒，'+values.map((v,j)=>labels[j]+fmt(v)).join('，'));
 }
 const seekGraph=e=>{
  if(!drag||drag.id!==e.pointerId)return;
  const {l,r,left,right}=drag.plot;
  const f=clamp((e.clientX-graph.getBoundingClientRect().left-left)/(right-left),0,1);
  seek(Math.round(l+f*(r-l)));
 };
 graph.onpointerdown=e=>{
  if(e.button!==0||!plot||drag)return;
  play(false);drag={id:e.pointerId,plot,x:e.clientX,y:e.clientY};graph.setPointerCapture(e.pointerId);seekGraph(e);
 };
 graph.onpointermove=e=>{
  if(drag?.id!==e.pointerId)return;
  if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>5)drag.moved=true;
  seekGraph(e);
 };
 graph.onpointerup=e=>{
  if(drag?.id!==e.pointerId)return;
  seekGraph(e);
  // A tap near a peak is precise even with the measurement strip open.
  if(single&&!drag.moved&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<=5){
   const {X,Y,peaks}=drag.plot,{left,top}=graph.getBoundingClientRect();
   const data=angleSeries(state.angleVersion);
   let distance=12,hit=null;
   peaks.forEach((frame,j)=>{
    if(!visible[j])return;
    const d=Math.hypot(e.clientX-left-X(frame),e.clientY-top-Y(data[frame][j]));
    if(d<distance){distance=d;hit=frame}
   });
   if(hit!==null)seek(hit);
  }
  drag=null;
 };
 graph.onlostpointercapture=graph.onpointercancel=e=>{if(drag?.id===e.pointerId)drag=null};
 graph.onkeydown=e=>{
  if(!plot)return;
  const delta=e.shiftKey?6:1;
  const dest=({ArrowLeft:state.i-delta,ArrowRight:state.i+delta,ArrowDown:state.i-delta,ArrowUp:state.i+delta,Home:plot.l,End:plot.r})[e.key];
  if(dest===undefined)return;
  e.preventDefault();e.stopPropagation();pauseAt(clamp(dest,plot.l,plot.r));
 };
 new ResizeObserver(invalidate).observe(graph);
 return {render,focus(k){
  expand(true);scope(true);clearPin();visible.fill(true);updateLegend();
  pauseAt(peakFrames(angleSeries(),intervals[k-1])[2]);
 }};
}
