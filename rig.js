import {motion,V} from './pose.js';
import {joints} from './joints.js';
import {fittedLegs,kneePass} from './leg-tracks.js';

export const hipFrames={"1":68,"2":153,"3":282,"4":398,"5":546};
export const reviewFrames={"2":146,"4":393,"5":565};
export const inCorrection=i=>Object.hasOwn(kneePass,i);
export const names=['骨盆','胸口','头部','左肩','左肘','左手','右肩','右肘','右手','左髋','左膝','左踝','右髋','右膝','右踝'];
const legIndices=[0,9,10,12,13];

const mix=(a,b,t)=>a.clone().lerp(b,t);
function bind(p){
 const q=p.points,b=motion[p.i];
 const hip=q[0],chest=q[1],head=q[2];
 const upBody=chest.clone().sub(hip).normalize();
 const left=q[3].clone().sub(q[6]);
 left.addScaledVector(upBody,-left.dot(upBody));
 if(left.lengthSq()<.0001)left.copy(b.left);
 left.normalize();const face=V().crossVectors(left,upBody).normalize();
 const arms=[3,6].map(j=>({shoulder:q[j],elbow:q[j+1],hand:q[j+2],wrist:mix(q[j+1],q[j+2],.79)}));
 const legs=[9,12].map(j=>({legHip:q[j],knee:q[j+1],ankle:q[j+2]}));
 return {...b,hip,chest,head,arms,legs,left,face,upBody,neck:mix(chest,head,.35),center:mix(hip,chest,.375)};
}

// All versions share the upper body and both boot positions. The optional
// lower-body track changes only the pelvis and the two hip/knee pairs.
export function replayPose(i,previous=false,preKnee=false){
 const points=names.map((_,j)=>V().fromArray(joints[i],3*j));
 const legs=preKnee?null:previous?kneePass[i]:fittedLegs[i];
 if(legs)legIndices.forEach((joint,k)=>points[joint].fromArray(legs,3*k));
 const rig=bind({i,points});
 rig.flexWaist=!previous&&!preKnee;
 return {i,points,rig};
}
