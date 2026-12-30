import * as T from './three.js';
import {frames} from './motion.js';
export const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),rad=Math.PI/180,clamp=(a,b,c)=>Math.min(c,Math.max(a,b));
const plus=(a,b,k=1)=>a.clone().addScaledVector(b,k),mix=(a,b,t)=>a.clone().lerp(b,t), cross=(a,b)=>V().crossVectors(a,b).normalize(), up=V(0,1,0);
function twoLink(a,b,pole,l1,l2){
 const delta=plus(b,a,-1),len=clamp(delta.length(),.015,l1+l2-.0001),axis=delta.normalize();
 const ortho=plus(pole,axis,-pole.dot(axis)).normalize();
 const along=(l1*l1-l2*l2+len*len)/(2*len);
 return plus(plus(a,axis,along),ortho,Math.sqrt(Math.max(0,l1*l1-along*along)));
}
export const motion=frames.map(([angle,extend,h,dir,twist])=>{
 const edge=angle*rad, yaw=-dir*rad,front=clamp(angle/65,0,1),back=clamp(-angle/65,0,1),tilt=front+back;
 const ca=Math.cos(edge),sa=Math.sin(edge);
 const board=V(0,.147*Math.abs(sa)+.014,0);
 const base=plus(board,V(0,.125*ca+.025*sa,.125*sa-.025*ca));
 const legLen=.635+.151*extend+.068*tilt;
 const shift=front*(.596+.095*extend)-back*(.726+.043*extend)-.085*(1-tilt);
 const rise=.070*(1-tilt*tilt)+Math.sqrt(Math.max(.035,legLen*legLen-shift*shift))*(1-.22*front-.74*back);
 const weight=(1-tilt)*back*4*Math.max(0,twist)*.13;
 const hip=plus(base,V(.025-.11*front-.065*back+.02*twist+weight,rise-.22*weight,shift));
 hip.y=Math.max(hip.y,.215);
 const pelvisAngle=(12+11*back-8*front+2*twist)*rad;
 const L=V(Math.cos(pelvisAngle),.04*front,-Math.sin(pelvisAngle)).normalize();
 const upBody=V(.14+.24*back+.17*front+.035*twist,1-.56*front-.12*back,.21+.72*front-.24*back).normalize();
 const ang=(22+19*back+5*front+4*twist)*rad;
 const target=V(Math.sin(ang),0,Math.cos(ang));
 const left=cross(upBody,target), face=cross(left,upBody);
 const chest=plus(hip,upBody,.514);
 const neck=plus(chest,upBody,.073);
 const head=plus(plus(neck,mix(upBody,up,.6).normalize(),.138),face,.032);
 const legs=[],arms=[];
 for(const side of [1,-1]){
  const legHip=plus(hip,L,.106*side),ankle=plus(base,V(.276*side,0,0));
  const pole=V(side>0?.48:.05-.13*(1-front)+weight*2.4,.13*back,1);
  const knee=twoLink(ankle,legHip,pole,.434,.444);
  legs.push({ankle,knee,legHip});
  const shoulder=plus(chest,left,.191*side);
  const reach=side===1?back:front, free=side===1?front:back;
  const drop=clamp(h*reach*1.27,0,1);
  const def=plus(plus(shoulder,left,side*(.23+.18*back)),face,.20-.21*free*front+.04*twist);
  def.y-=.535-.27*free;
  let goal=mix(def,plus(hip,V(.3*side,.095,-.085)),side===1?front*.87:0);
  if(side<0)goal=mix(goal,plus(shoulder,V(-.29,-.24,.5)),back*.82);
  const touch=plus(shoulder,V(side===1?.12:-.02,0,side===1?-.405:.28));
  touch.y=.09;
  goal.lerp(touch,drop);
  if(drop>0){const d=plus(goal,shoulder,-1);const s=Math.min(1,Math.sqrt(Math.max(.003,.695**2-d.y**2))/Math.hypot(d.x,d.z));const w=1-(1-s)*drop**4;goal.x=shoulder.x+d.x*w;goal.z=shoulder.z+d.z*w;}
  const delta=plus(goal,shoulder,-1).clampLength(.265,.694);
  const hand=plus(shoulder,delta);
  hand.y=Math.max(.05,hand.y);
  const out=plus(plus(V(0,-.48,0),left,.92*side),face,-.77);
  const elbow=twoLink(shoulder,hand,out,.318,.38);
  const wrist=mix(elbow,hand,.79);
  arms.push({shoulder,elbow,wrist,hand});
 }
 const center=mix(hip,chest,.375);
 return {angle,extend,h,yaw,edge,front,back,tilt,board,hip,left,face,upBody,chest,neck,head,legs,arms,center};
});
// Preserve two-segment arm lengths after smoothing small shifts at reach limits.
const wrists=motion.map(p=>p.arms.map(a=>a.hand.clone()));
motion.forEach((p,i)=>{
 p.arms.forEach((arm,k)=>{
  const target=V();let weight=0;
  for(let j=Math.max(0,i-5);j<=Math.min(motion.length-1,i+5);j++){
   const w=Math.exp(-.5*((j-i)/2)**2);target.addScaledVector(wrists[j][k],w);weight+=w;
  }
  target.divideScalar(weight);
  const {shoulder}=arm;
  arm.hand=plus(shoulder,plus(target,shoulder,-1).clampLength(.265,.694));
  arm.elbow=twoLink(shoulder,arm.hand,plus(plus(V(0,-.48,0),p.left,k===0?.92:-.92),p.face,-.77),.318,.38);
  arm.wrist=mix(arm.elbow,arm.hand,.79);
 });
});
let loc=V();
motion.forEach((p,i)=>{
 const a=-(p.yaw+(motion[i-1]?.yaw??p.yaw))*.5;
 if(i)loc.add(V(Math.cos(a),0,Math.sin(a)).multiplyScalar(.125));
 p.pos=loc.clone();
 p.track=plus(loc,V(0,0,.14*Math.cos(p.edge)*Math.tanh(4*p.edge)).applyAxisAngle(up,p.yaw));
});
export function getBones(p){
 const lines=[[p.hip,p.chest],[p.chest,p.head],[p.arms[0].shoulder,p.arms[1].shoulder],[p.legs[0].legHip,p.legs[1].legHip]];
 for(let i=0;i<2;i++){
 const {ankle,knee,legHip}=p.legs[i],{shoulder,elbow,hand}=p.arms[i];
 lines.push([legHip,knee],[knee,ankle],[shoulder,elbow],[elbow,hand]);
 }
 return lines;
}
