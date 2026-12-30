import * as T from './three.js';
import {V,rad} from './pose.js';
const paint=new Map(),up=V(0,1,0);
function group(parent,x=0,y=0,z=0){let g=new T.Group();g.position.set(x,y,z);parent.add(g);return g}
function mesh(p,geo,c,x=0,y=0,z=0){
 if(!paint.has(c))paint.set(c,new T.MeshStandardMaterial({color:c,roughness:c==='#ff8530'?.23:.69,metalness:.04,flatShading:false,side:T.DoubleSide}));
 const m=new T.Mesh(geo,paint.get(c));m.position.set(x,y,z);p.add(m);return m;
}
const unitSphere=new T.SphereGeometry(1,18,12),unitBox=new T.BoxGeometry(1,1,1);
function ball(p,c,x,y,z,w,h,d){const m=mesh(p,unitSphere,c,x,y,z);m.scale.set(w,h,d);return m}
function box(p,c,x,y,z,w,h,d){const m=mesh(p,unitBox,c,x,y,z);m.scale.set(w,h,d);return m}
function patch(p,c,points,index){
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.setIndex(index);g.computeVertexNormals();return mesh(p,g,c);
}
// Cross sections run from the hem towards the collar along local y.
function shell(p,c,rings,n=16,wrinkle=0){
 const pts=[],idx=[];
 rings.forEach(([y,w,d,z=0],k)=>{
  for(let j=0;j<n;j++){
   let a=j*Math.PI*2/n, f=1+wrinkle*Math.sin(j*3.8+k*8)*Math.cos(j*5+k);
   pts.push(Math.sin(a)*w*f,y+wrinkle*.09*Math.sin(j*5+k*3),z+Math.cos(a)*d*f);
   let m=k*n+j,u=k*n+(j+1)%n;
   if(k)idx.push(m-n,u-n,m,m,u-n,u);
  }
 });
 for(let j=1;j<n-1;j++){let k=(rings.length-1)*n;idx.push(0,j+1,j,k,k+j,k+j+1)}
 return patch(p,c,pts,idx);
}
const ink='#10182a',dark='#1b263b',night='#070f1d',red='#ed1634',cherry='#bc0f28',lime='#c2ff38',white='#eef5ff',grey='#465773';
function boardBuild(root){
 let board=group(root),u=group(board);
 const profile=[[-.808,.015,.051],[-.803,.066,.05],[-.79,.113,.046],[-.75,.144,.034],[-.695,.152,.013],[-.61,.15,0],[-.43,.144,.002],[0,.132,.009],[.43,.144,.002],[.61,.15,0],[.696,.153,.014],[.757,.147,.038],[.792,.118,.055],[.81,.068,.063],[.813,.014,.065]];
 function strip(c,b,t,h,k=0,w=1){
   let pts=[],faces=[];
   for(let i=b;i<=t;i++){const [x,z,y]=profile[i];let j=(i-b)*2;
    pts.push(x,y+h,z*(k+w),x,y+h,z*(k-w));if(j)faces.push(j-2,j,j-1,j-1,j,j+1)}
   return patch(u,c,pts,faces);
 }
 strip('#192335',0,14,.012);strip('#101726',0,14,-.012);
 for(let s of [1,-1]){
  let pts=[],faces=[];
  profile.forEach(([x,z,y],i)=>{let j=2*i;pts.push(x,y+.011,s*z,x,y-.011,s*z);if(i)faces.push(j-2,j-1,j,j,j-1,j+1)});
  patch(u,'#627c94',pts,faces);strip('#9cadb9',0,14,.013,.985*s,.015);
 }
 strip(lime,11,12,.0133);strip('#415367',3,5,.0133);
 strip('#384665',6,8,.0132,.82,.035);strip('#384665',6,8,.0132,-.82,.035);
 for(let x of [-.588,-.555,-.522])box(u,white,x,.017,0,.012,.004,.215).rotation.y=-.43;
 for(let x of [.49,.52])box(u,lime,x,-.009,0,.012,.005,.22).rotation.y=.37;
 for(let x of [-.44,-.412,-.384,-.356])box(u,lime,x,-.008,0,.011,.005,.1).rotation.y=.45;
 for(let s of [1,-1]){
  let g=group(board,.276*s,.014,0);
  g.rotation.y=(s===1?21:-9)*rad;
  box(g,night,0,.018,0,.147,.027,.298);
  box(g,grey,0,.03,0,.151,.012,.295);
  box(g,night,0,.064,0,.13,.051,.275);
  ball(g,ink,0,.085,.039,.07,.067,.118);
  shell(g,ink,[[.037,.055,.076,-.052],[.1,.069,.083,-.035],[.23,.07,.084,-.023]],12);
  box(g,'#343f50',0,.155,-.117,.135,.22,.017).rotation.x=.18;
  box(g,night,0,.121,.085,.145,.031,.058).rotation.x=.35;
  box(g,grey,0,.167,.042,.15,.04,.025).rotation.x=.25;
  for(let side of [-1,1])box(g,lime,.075*side,.089,.039,.01,.032,.038);
 }
 return board;
}
function orient(g,v,x,y,z){
 g.position.copy(v);g.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z));
}
function fit(g,a,b){
 const q=b.clone().sub(a);g.scale.y=q.length();g.position.copy(a);g.quaternion.setFromUnitVectors(up,q.normalize());
}
function makeHead(root){
 const g=group(root);
 ball(g,night,0,-.025,0,.11,.136,.111);
 ball(g,'#152139',0,.038,-.01,.131,.124,.14);
 shell(g,'#19263d',[[.001,.136,.145,-.005],[.06,.13,.14,-.01],[.113,.103,.105,-.017],[.149,.06,.054,-.021],[.163,.008,.008,-.021]],24);
 ball(g,night,0,.029,.127,.118,.024,.05);
 for(let s of [-1,1]){
  ball(g,ink,.113*s,-.02,-.015,.027,.066,.047);
  box(g,'#445066',s*.126,.001,.022,.018,.043,.139).rotation.y=.06*s;
  box(g,white,s*.137,.005,.021,.003,.022,.034).rotation.y=.05*s;
  for(let j=0;j<3;j++)box(g,night,s*(.033+.02*j),.138-j*.007,-.011,.009,.013,.054).rotation.z=-s*.5;
 }
 // Curved mirrored lens with a broad sky reflection and raised frame.
 ball(g,night,0,-.007,.095,.134,.063,.056);
 const ranks=[[-.05,-.028,'#9b1530'],[-.028,-.004,'#dd3821'],[-.004,.019,'#ff8530'],[.019,.032,'#ffcc70']];
 for(let [y1,y2,c] of ranks){
  let pts=[],idx=[];
  for(let j=0;j<=16;j++){
   let t=(j-8)/8,x=t*.119,z=.173-.064*t*t,top=.009*t*t;
   for(let y of [y1,y2])pts.push(x,y*(1-.25*t*t)+top,z-.006*Math.abs(y)/.05);
   if(j){let i=j*2;idx.push(i-2,i,i-1,i-1,i,i+1)}
  }patch(g,c,pts,idx)
 }
 box(g,'#fff5bb',-.065,.014,.156,.016,.024,.004).rotation.y=-.53;
 box(g,'#ffe8b4',-.049,.014,.163,.004,.024,.003).rotation.y=-.45;
 return g;
}

// The upper rings follow the chest. At the waist use the fitted left/right
// hip axis and the spine projected perpendicular to it. Interpolate the local
// rotations, not the positions, to keep the jacket from thinning in a turn.
function articulateWaist(body){
 const skin=[],temp=V(),relative=new T.Quaternion(),blend=new T.Quaternion();
 const x=V(),y=V(),z=V(),basis=new T.Matrix4();
 for(const m of body.children){
  if(!m.isMesh || m.position.y>.5)continue;
  m.updateMatrix();
  const geo=m.geometry=m.geometry.clone().applyMatrix4(m.matrix);
  m.position.set(0,0,0);m.rotation.set(0,0,0);m.scale.setScalar(1);m.updateMatrix();
  const pos=geo.attributes.position,base=pos.array.slice();
  const groupByHeight=new Map();
  for(let j=0;j<pos.count;j++){
   const t=Math.max(0,Math.min(1,(.416-base[j*3+1])/.39));
   const weight=Math.round(120*t*t*(3-2*t))/120;
   if(!weight)continue;
   if(!groupByHeight.has(weight))groupByHeight.set(weight,[]);
   groupByHeight.get(weight).push(j);
  }
  if(groupByHeight.size)skin.push({geo,pos,base,groupByHeight});
 }
 let prev=null;
 return p=>{
  const moving=!!p.flexWaist;
  if(!moving&&prev===false)return;
  prev=moving;
  if(moving){
   x.copy(p.legs[0].legHip).sub(p.legs[1].legHip).normalize();
   z.crossVectors(x,p.upBody);
   if(z.lengthSq()<1e-8)z.copy(p.face);
   z.normalize();y.crossVectors(z,x).normalize();
   relative.setFromRotationMatrix(basis.makeBasis(x,y,z));
   relative.premultiply(blend.copy(body.quaternion).invert()).normalize();
  }
  for(const {geo,pos,base,groupByHeight} of skin){
   if(!moving)pos.array.set(base);
   else for(const [weight,vertices] of groupByHeight){
    blend.identity().slerp(relative,weight);
    for(const j of vertices){
     const k=j*3;
     temp.set(base[k],0,base[k+2]).applyQuaternion(blend);
     pos.setXYZ(j,temp.x,temp.y+base[k+1],temp.z);
    }
   }
   pos.needsUpdate=true;geo.computeVertexNormals();
  }
 };
}
export function createRider(scene){
 const root=group(scene),board=boardBuild(root),body=group(root),head=makeHead(root);
 ball(body,dark,0,.001,0,.188,.14,.148);
 shell(body,red,[[-.043,.184,.155],[.008,.208,.173],[.075,.195,.164],[.156,.201,.153],[.198,.193,.152],[.286,.207,.163],[.37,.221,.169],[.455,.23,.162],[.51,.213,.139],[.551,.155,.112],[.575,.105,.096]],20,.035);
 shell(body,cherry,[[-.045,.187,.158],[-.021,.198,.168]],18);
 ball(body,cherry,0,.462,-.123,.189,.155,.115).rotation.x=-.26;
 ball(body,red,0,.491,-.137,.184,.141,.11).rotation.x=-.26;
 shell(body,'#b20d27',[[.505,.131,.132],[.586,.147,.144],[.625,.127,.127]],16);
 shell(body,night,[[.55,.101,.108],[.678,.106,.101]],14);
 const zip=[[0,.175],[.12,.161],[.196,.157],[.37,.175],[.45,.167],[.527,.138],[.597,.15]];
 for(let i=1;i<zip.length;i++){
  const [y0,z0]=zip[i-1],[y1,z1]=zip[i];
  box(body,'#861529',0,(y0+y1)/2,(z0+z1)/2,.009,Math.hypot(y1-y0,z1-z0),.009).rotation.x=Math.atan2(z1-z0,y1-y0)
 }
 for(let s of [1,-1]){
   let m=box(body,'#a20f23',.134*s,.14,.118,.011,.13,.009);m.rotation.y=s*.65;m.rotation.z=-s*.4;
   box(body,white,.103*s,.412,.149,.034,.011,.003).rotation.y=s*.51;
 }
 const warp=articulateWaist(body);
 const legs=[],arms=[];
 for(let i=0;i<2;i++){
  let thigh=group(root),shin=group(root),knee=group(root);
  shell(thigh,dark,[[-.15,.082,.084],[.02,.12,.128],[.235,.114,.117],[.55,.115,.116],[.68,.108,.11],[.94,.102,.102],[1.06,.089,.087]],14,.05);
  ball(knee,dark,0,0,0,.105,.105,.106);
  shell(shin,'#182339',[[-.09,.084,.087],[.04,.107,.106],[.24,.112,.113],[.48,.105,.107],[.64,.105,.097],[.78,.116,.104],[.84,.111,.098]],14,.054);
  shell(shin,ink,[[.74,.116,.109],[.845,.111,.102]],14);
  let upper=group(root),sleeve=group(root),glove=group(root);
  ball(upper,red,0,0,0,.107,.299,.108);
  shell(upper,red,[[-.06,.099,.102],[.25,.108,.107],[.67,.096,.103],[.9,.093,.093],[1.09,.078,.082]],14,.05);
  ball(sleeve,red,0,0,0,.091,.305,.091);
  shell(sleeve,red,[[-.05,.082,.083],[.18,.096,.091],[.36,.092,.092],[.68,.079,.084],[.85,.08,.081],[.955,.073,.063]],14,.055);
  shell(sleeve,cherry,[[.88,.081,.077],[.96,.071,.065]],14);
  shell(sleeve,night,[[.96,.064,.064],[1.076,.055,.057]],14);
  ball(glove,ink,0,0,0,.06,.089,.058);
  ball(glove,night,.041,-.012,.024,.031,.05,.03);
  box(glove,grey,0,-.035,.046,.067,.021,.013);
  legs.push({thigh,shin,knee});arms.push({upper,sleeve,glove});
 }
 return {root,update(p){
  root.rotation.y=p.yaw;board.position.copy(p.board);board.rotation.x=p.edge;
  orient(body,p.hip,p.left,p.upBody,p.face);body.scale.y=p.hip.distanceTo(p.chest)/.514;
  warp(p);
  head.position.copy(p.head);head.rotation.set((10+7*p.front)*rad,(54+12*p.back+9*p.front)*rad,(-12*p.front+10*p.back)*rad,'YXZ');
  for(let i=0;i<2;i++){
   const {legHip,knee,ankle}=p.legs[i],{shoulder,elbow,hand,wrist}=p.arms[i],leg=legs[i],arm=arms[i];
   fit(leg.thigh,legHip,knee);fit(leg.shin,knee,ankle);leg.knee.position.copy(knee);
   fit(arm.upper,shoulder,elbow);fit(arm.sleeve,elbow,wrist);arm.glove.position.copy(hand);arm.glove.quaternion.copy(arm.sleeve.quaternion);
  }
  root.updateMatrixWorld();
 }};
}
