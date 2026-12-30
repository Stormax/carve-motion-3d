// Z-buffer fallback for mobile webviews where WebGL is disabled.
import * as T from './three.js';
export function software(canvas,root){
 const c=canvas.getContext('2d'),vp=new T.Matrix4(),m=new T.Matrix4(),n=new T.Matrix3(),v=new T.Vector3();
 const sun=new T.Vector3(-4,7,4).normalize(),rim=new T.Vector3(4,3,-4).normalize();
 let buffer,pix,z,w,h,screen=new Float32Array(1800);
 function raster(a,b,d,r,g,u){
  let x=screen[a],y=screen[a+1],x1=screen[b],y1=screen[b+1],x2=screen[d],y2=screen[d+1];
  const A=x1-x,B=y1-y,C=x2-x,D=y2-y,k=A*D-C*B;
  if(Math.abs(k)<.001)return;
  const l=Math.max(0,Math.floor(Math.min(x,x1,x2))),t=Math.max(0,Math.floor(Math.min(y,y1,y2)));
  const ri=Math.min(w-1,Math.ceil(Math.max(x,x1,x2))),bo=Math.min(h-1,Math.ceil(Math.max(y,y1,y2)));
  const z0=screen[a+2],z1=screen[b+2]-z0,z2=screen[d+2]-z0;
  const L0=screen[a+3],L1=screen[b+3]-L0,L2=screen[d+3]-L0;
  const ax=D/k,ay=-C/k,bx=-B/k,by=A/k;
  for(let j=t;j<=bo;j++){
   let I=(l-x)*ax+(j-y)*ay,J=(l-x)*bx+(j-y)*by;
   for(let i=l,index=j*w+l;i<=ri;i++,index++,I+=ax,J+=bx){
    if(I<-.0001||J<-.0001||I+J>1.0001)continue;
    const dep=z0+I*z1+J*z2;if(dep>=z[index])continue;
    z[index]=dep;const light=L0+I*L1+J*L2,o=index*4;
    pix[o]=light*r;pix[o+1]=light*g;pix[o+2]=light*u;pix[o+3]=255;
   }
  }
 }
 return {setSize(W,H){const r=Math.min(1,1300/W,1200/H);w=canvas.width=Math.round(W*r);h=canvas.height=Math.round(H*r);buffer=c.createImageData(w,h);pix=buffer.data;z=new Float32Array(w*h)},
 render(scene,cam){
  pix.fill(0);z.fill(2);vp.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);
  root.traverse(a=>{
   if(!a.isMesh)return;
   const geo=a.geometry,pts=geo.attributes.position,norm=geo.attributes.normal,idx=geo.index.array;
   m.multiplyMatrices(vp,a.matrixWorld);n.getNormalMatrix(a.matrixWorld);
   for(let i=0;i<pts.count;i++){
    v.fromBufferAttribute(pts,i).applyMatrix4(m);
    screen[4*i]=(v.x+1)*w*.5;screen[4*i+1]=(1-v.y)*h*.5;screen[4*i+2]=v.z;
    v.fromBufferAttribute(norm,i).applyNormalMatrix(n);
    screen[4*i+3]=.74+.39*Math.max(0,v.dot(sun))+.27*Math.max(0,v.dot(rim))+.085*v.y;
   }
   const col=a.material.color.getHex(),r=col>>16,g=col>>8&255,b=col&255;
   for(let j=0;j<idx.length;j+=3)raster(idx[j]*4,idx[j+1]*4,idx[j+2]*4,r,g,b);
  });
  c.putImageData(buffer,0,0);
 }};
}
