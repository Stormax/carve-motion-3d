import * as T from './three.js';
import {motion,V,rad,clamp,getBones} from './pose.js';
import {createRider} from './rider.js';
import {software} from './soft.js';
const Y=V(0,1,0),TAU=Math.PI*2;
function patch(c,v,w,h){c.width=w;c.height=h;v.setTransform(w/c.clientWidth,0,0,h/c.clientHeight,0,0)}
export function stage(redraw){
 const get=s=>document.getElementById(s),world=get('world'),front=get('front'),avatar=get('avatar');
 const g=world.getContext('2d',{alpha:false}),o=front.getContext('2d');
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(32,1,.05,200),rider=createRider(scene);
 const sun=new T.DirectionalLight(0xfff3e2,2.17);
 sun.position.set(-4,7,4);scene.add(sun);
 const rim=new T.DirectionalLight(0xd5edff,2.28);rim.position.set(4,3,-4);scene.add(rim);
 scene.add(new T.HemisphereLight(0xfffdff,0xc1ddff,1.82));
 const alps=new Image();alps.onload=redraw;alps.src='alps.webp';
 let renderer;
 try{
  if(!(window.WebGL2RenderingContext||window.WebGLRenderingContext))throw Error();
  renderer=new T.WebGLRenderer({canvas:avatar,alpha:true,antialias:true,powerPreference:'low-power'});
  renderer.setClearColor(0xffffff,0);
 }catch(e){renderer=software(avatar,rider.root)}
 let w=0,h=0,d=1,cx,cy,F,mat=new T.Matrix4(),yaw,pitch,shift,point,scale;
 const v=V(),q=V();
 const project=a=>{q.copy(a).applyMatrix4(mat);return [(q.x+1)*cx,(1-q.y)*h*.5]};
 const local=a=>project(v.copy(a).applyAxisAngle(Y,yaw));
 const line=(c,a,b,color,width)=>{c.beginPath();c.moveTo(...a);c.lineTo(...b);c.strokeStyle=color;c.lineWidth=width;c.stroke()};
 function background(y,theta){
  const s=Math.max(w/1480,h/695,.36);
  g.fillStyle='#e8f3fb';g.fillRect(0,0,w,h);
  if(alps.naturalWidth&&y+564*s>0){
   const b=4096*s,offset=cx-365*s+(theta-.45)/TAU*b;
   g.fillStyle='#72b2e4';g.fillRect(0,0,w,Math.max(0,y+1));
   for(let x=((offset%b+b)%b)-b;x<w;x+=b)g.drawImage(alps,x,y,b+.5,640*s);
  }
  const grad=g.createLinearGradient(0,Math.max(y+526*s,0),0,h);
  grad.addColorStop(0,'rgba(232,243,251,0)');grad.addColorStop(.28,'#e4f0fa');grad.addColorStop(1,'#c5d9ee');
  g.fillStyle=grad;g.fillRect(0,Math.max(y+526*s,0),w,h);
 }
 function floor(p,i,theta,show){
  const horizon=cy-F*Math.tan(pitch),bottom=horizon+h*.12;
  background(bottom-Math.max(w/1480,h/695,.36)*548,theta);
  g.save();g.beginPath();g.rect(0,Math.max(horizon+2,0),w,h);g.clip();
  // A local ground grid is clipped against the camera plane before projection.
  const faded=g.createLinearGradient(0,Math.max(0,bottom-h*.03),0,Math.max(h*.35,bottom+h*.48));
  faded.addColorStop(0,'rgba(93,142,175,0)');faded.addColorStop(.55,'rgba(96,139,180,.18)');faded.addColorStop(1,'rgba(96,139,180,.27)');
  const sn=Math.sin(theta),cs=Math.cos(theta),dist=cam.position.x*sn+cam.position.z*cs+cam.position.y*Math.tan(pitch);
  function gridLine(x,z,X,Z){
   let a=dist-x*sn-z*cs,b=dist-X*sn-Z*cs;
   if(a<.2&&b<.2)return;
   if(a<.2){const t=(.2-a)/(b-a);x+=t*(X-x);z+=t*(Z-z)}
   if(b<.2){const t=(.2-b)/(a-b);X+=t*(x-X);Z+=t*(z-Z)}
   g.moveTo(...project(v.set(x,0,z)));g.lineTo(...project(v.set(X,0,Z)));
  }
  g.beginPath();for(let k=-28;k<=28;k++){
   const x=k*.75-p.pos.x%.75,z=k*.75-p.pos.z%.75;
   gridLine(x,-22,x,22);gridLine(-22,z,22,z);
  }
  g.strokeStyle=faded;g.lineWidth=.85;g.stroke();
  if(show){
   const ribbon=(bias,color,thick,shadow)=>{
    g.beginPath();let previous=false;
    let begin=Math.max(0,i-160);
    for(let k=begin;k<=i;k++){
     const r=motion[k],dx=r.track.x-p.pos.x+Math.sin(r.yaw)*bias,dz=r.track.z-p.pos.z+Math.cos(r.yaw)*bias;
     if(dist-dx*sn-dz*cs<.18){previous=false;continue}
     const a=project(v.set(dx,0,dz));
     if(previous)g.lineTo(...a);else g.moveTo(...a);previous=true;
    }
    g.strokeStyle=color;g.lineWidth=thick;g.lineCap='round';g.shadowColor=shadow||'transparent';g.shadowBlur=4;g.stroke();g.shadowBlur=0;
   };
   ribbon(0,'rgba(255,255,255,.75)',6,'#91b3d0');ribbon(0,'#579dc2',1.8);
  }
  g.restore();
 }
 function shadow(p){
  const sh=a=>{let r=v.copy(a).applyAxisAngle(Y,yaw);r.z-=r.y*.39;r.x+=r.y*.68;r.y=.001;return project(r)};
  g.save();g.lineCap='round';g.strokeStyle='#52759d';g.globalAlpha=.18;
  g.beginPath();
  for(let [a,b] of getBones(p)){g.moveTo(...sh(a));g.lineTo(...sh(b))}
  g.lineWidth=scale*.154;g.stroke();
  g.globalAlpha=.12;line(g,sh(p.chest),sh(p.hip),'#44658f',scale*.32);
  const [u1,v1]=local(V(-.74,0,0)),[u2,v2]=local(V(.74,0,0));
  g.translate((u1+u2)/2,(v1+v2)/2);g.rotate(Math.atan2(v2-v1,u2-u1));g.scale(Math.hypot(u2-u1,v2-v1)*.69+.08*scale,scale*(.095+.31*Math.sin(pitch)));
  const gr=g.createRadialGradient(0,0,0,0,0,1);
  gr.addColorStop(0,'#1a4267');gr.addColorStop(1,'rgba(49,82,110,0)');g.globalAlpha=.55;g.fillStyle=gr;
  g.fillRect(-1,-1,2,2);g.restore();
 }
 function skeleton(p,state){
  let links=getBones(p),points=new Set(links.flat());
  o.lineCap='round';o.lineJoin='round';
  for(const [a,b] of links)line(o,local(a),local(b),'#091c38cc',5);
  let j=0;
  for(const [a,b] of links){line(o,local(a),local(b),j<4?'white':j<8?'#c3ff54':'#5ee9ff',2.6);j++}
  {
   const focus=state.hipGuide;
   const [a,b]=p.legs.map(leg=>local(leg.legHip)),h=local(p.hip);
   if(focus){
    const ground=local(V(p.hip.x,.003,p.hip.z));
    o.save();o.setLineDash([4,5]);
    line(o,h,ground,'#17263ac9',3.6);
    line(o,h,ground,'#ffd267',1.65);o.restore();
    o.beginPath();o.ellipse(...ground,6,4,0,0,TAU);
    o.strokeStyle='#283249';o.lineWidth=1.6;o.fillStyle='#ffcb51';o.fill();o.stroke();
   }
   line(o,a,b,'#33230c',focus?8:6.3);line(o,a,b,'#ffc239',focus?5.4:3.7);
  }
  points.delete(p.hip);points.add(p.hip);
  for(const a of points){const [x,y]=local(a);o.beginPath();o.arc(x,y,clamp(scale*.023,3.5,6)+(a===p.hip?1.1:0),0,TAU);o.fillStyle=a===p.hip?'#ffc239':'#fff';o.strokeStyle='#132537';o.lineWidth=1.6;o.fill();o.stroke()}
 }
 function powder(p,i){
  const ratio=clamp((p.tilt-.21)*1.23,0,1);
  for(let j=1;j<105*ratio;j++){
   const a=(Math.abs(Math.sin(j*32.97)*878.23)+i*.044)%1,b=(Math.sin(j*728.915)*.5+.5);
   const z=-Math.sign(p.edge)*(b*.29+.04)*a;
   const [x,y]=local(V(-.42-a*(.42+b),Math.sin(a*3.1415)*b*.17*ratio,z));
   g.beginPath();g.fillStyle='rgba(255,255,255,'+((1-a)*.87)+')';g.arc(x,y,Math.max(.5,scale*(.004+b*.012)),0,TAU);g.fill()
  }
 }
 function size(){
  w=world.clientWidth;h=world.clientHeight;if(!w||!h)return;
  d=clamp(devicePixelRatio,1,2);
  patch(world,g,Math.floor(w*d),Math.floor(h*d));patch(front,o,Math.floor(w*d),Math.floor(h*d));
  renderer.setSize(Math.floor(w*d),Math.floor(h*d),false);
  cam.aspect=w/h;cx=w/2;shift=w<h?-.008:(h<420?-.041:-.024);cy=h*(.5+shift);
  cam.setViewOffset(w,h,0,-shift*h,w,h);
  F=h*.5/Math.tan(cam.fov*rad*.5);cam.updateProjectionMatrix()
 }
 function draw(state){
  if(w!==world.clientWidth||h!==world.clientHeight)size();
  if(!w||!h)return;
  const i=state.i,p=state.pose||motion[i];yaw=p.yaw;
  const theta=state.theta+(state.locked?yaw:0);pitch=state.pitch;
  const radius=(Math.max(h<390?2.84:2.53,2.43*h/w,(w<h?1.99*h/Math.max(180,h-208):0))*F/h)/state.zoom;
  const framing=state.framing||p;
  point=framing.center.clone().multiplyScalar(.58+p.tilt*.095+Math.sin(pitch)*.10);point.y=(.5*framing.head.y+.065)*(1-Math.sin(pitch)**3);
  point.applyAxisAngle(Y,yaw);
  cam.position.set(Math.sin(theta)*Math.cos(pitch),Math.sin(pitch),Math.cos(theta)*Math.cos(pitch)).multiplyScalar(radius).add(point);
  cam.lookAt(point);cam.updateMatrixWorld();scale=F/radius;
  mat.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);
  rider.update(p);floor(p,i,theta,state.trail);shadow(p);o.clearRect(0,0,w,h);
  renderer.render(scene,cam);powder(p,i);if(state.bones)skeleton(p,state);
 }
 return {draw};
}
