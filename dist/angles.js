// The replay is sampled at the recorded 60 Hz. The position track is an
// integrated heading model, so it cannot recover a separate sideslip angle.
import {motion} from './pose.js';
import {replayPose} from './rig.js';
export const hz=60;
export const middle=[2.42,4.50,6.28,8.44,10.36].map(t=>Math.round((t-1.5)*hz));
export const pivots=[1.73,3.38,5.32,7.33,9.40,11.31];
export const last=motion.length-1;
const first=[0,...pivots.slice(1,-1).map(t=>Math.ceil((t-1.5)*hz-1e-7))];
export const intervals=first.map((start,k)=>[start,first[k+1]!==undefined?first[k+1]-1:last]);
export function turnAt(i){return intervals.findIndex(([a,b])=>i>=a&&i<=b)}
export function wrap(degrees){return ((degrees+180)%360+360)%360-180}
const deg=180/Math.PI;
export function trajectoryHeading(path,i){
 const a=path[Math.max(0,i-1)].pos,b=path[Math.min(path.length-1,i+1)].pos;
 const dx=b.x-a.x,dz=b.z-a.z;
 return Math.hypot(dx,dz)<1e-8?path[i].yaw:Math.atan2(-dz,dx);
}
// Horizontal angle of the directed right-to-left segment. Rotate the
// local axis into the world frame exactly once before removing travel yaw.
export function readAngles(pts,yaw,heading){
 function axis(l,r){
  const x=pts[l].x-pts[r].x,z=pts[l].z-pts[r].z;
  if(Math.hypot(x,z)<1e-7)return NaN;
  return wrap((Math.atan2(-z,x)+yaw-heading)*deg);
 }
 const hip=axis(9,12),shoulder=axis(3,6);
 return [hip,shoulder,wrap(shoulder-hip)];
}
const cache=new Map();
export function angleSeries(version=0){
 if(!cache.has(version))cache.set(version,motion.map((p,i)=>{
  const {points}=replayPose(i,version>0,version===2);
  return readAngles(points,p.yaw,trajectoryHeading(motion,i));
 }));
 return cache.get(version);
}
export function peakFrames(data,[start,end]){
 return [0,1,2].map(j=>{
  let best=start;
  for(let i=start+1;i<=end;i++)if(data[i][j]>data[best][j])best=i;
  return best;
 });
}
export function changes(data,a,b){return data[b].map((value,j)=>wrap(value-data[a][j]))}
