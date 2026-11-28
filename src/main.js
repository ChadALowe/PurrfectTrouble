import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
const V=(x,y,z)=>new THREE.Vector3(x,y,z);
// ---------- skeleton (rest pose, +Z forward) ----------
const B=[],P={},I={};
function bone(n,par,x,y,z){const b=new THREE.Bone();b.name=n;P[n]=V(x,y,z);I[n]=B.length;
 if(par){b.position.copy(P[n]).sub(P[par]);B[I[par]].add(b)}else b.position.copy(P[n]);B.push(b);return b}
bone('hips',null,0,.78,-.42);bone('spine','hips',0,.80,-.08);bone('chest','spine',0,.82,.27);
bone('neck','chest',0,.94,.46);bone('head','neck',0,1.16,.61);
for(const [s,x] of [['L',1],['R',-1]]){
 bone('ear'+s,'head',x*.13,1.34,.60);
 bone('frontUpper'+s,'chest',x*.15,.76,.35);bone('frontLower'+s,'frontUpper'+s,x*.155,.42,.32);bone('frontPaw'+s,'frontLower'+s,x*.155,.10,.36);
 bone('hindUpper'+s,'hips',x*.17,.74,-.46);bone('hindLower'+s,'hindUpper'+s,x*.19,.46,-.30);bone('hindHock'+s,'hindLower'+s,x*.18,.27,-.57);bone('hindPaw'+s,'hindHock'+s,x*.18,.08,-.48);}
const tailPts=[[0,.86,-.63],[0,.87,-.82],[0,.91,-1.0],[0,1.0,-1.15],[0,1.13,-1.25],[0,1.28,-1.28],[0,1.42,-1.24]];
for(let i=0;i<6;i++)bone('tail'+i,i?'tail'+(i-1):'hips',...tailPts[i]);
// ---------- body shapes: tapered capsules, smooth blended into one surface ----------
const S=[];
function cap(bn,a,b,r1,r2,k=.05){const A=V(...a),C=V(...b),d=C.clone().sub(A);S.push({bn:I[bn],a:A,d,l:d.lengthSq()||1e-9,r1,r2,k})}
cap('hips',[0,.76,-.46],[0,.76,-.25],.25,.245,.09);
cap('spine',[0,.76,-.25],[0,.76,.12],.245,.25,.09);
cap('chest',[0,.76,.12],[0,.78,.33],.25,.235,.09);
cap('neck',[0,.86,.40],[0,1.13,.59],.17,.135,.08);
cap('head',[0,1.19,.64],[0,1.19,.66],.205,.205,.05);
for(const x of [1,-1]){const s=x>0?'L':'R';
 cap('head',[x*.085,1.135,.69],[x*.085,1.135,.70],.12,.12,.06);
 cap('head',[x*.042,1.115,.815],[x*.042,1.115,.82],.065,.065,.04);
 // ears: flattened cones made of a row of thinning capsules
 for(const o of [-.045,0,.045])cap('ear'+s,[x*(.125+o),1.31,.61-Math.abs(o)*.2],[x*(.175+o*.12),1.54-Math.abs(o)*.5,.59],.04,.008,.025);
 cap('frontUpper'+s,[x*.14,.74,.34],[x*.155,.42,.32],.13,.07,.055);
 cap('frontLower'+s,[x*.155,.42,.32],[x*.155,.11,.36],.07,.054,.025);
 cap('frontPaw'+s,[x*.155,.065,.37],[x*.155,.06,.45],.068,.062,.03);
 cap('hindUpper'+s,[x*.15,.70,-.44],[x*.18,.48,-.32],.18,.10,.06);
 cap('hindLower'+s,[x*.19,.46,-.31],[x*.18,.27,-.57],.095,.056,.03);
 cap('hindHock'+s,[x*.18,.27,-.57],[x*.18,.09,-.50],.056,.05,.02);
 cap('hindPaw'+s,[x*.18,.065,-.49],[x*.18,.06,-.39],.068,.062,.03);}
cap('head',[0,1.075,.755],[0,1.075,.765],.075,.075,.04);
for(let i=0;i<6;i++)cap('tail'+i,tailPts[i],tailPts[i+1],.085-i*.006,.079-i*.006,.035);
const tmp=V();
function sd(s,p){tmp.copy(p).sub(s.a);const t=Math.min(1,Math.max(0,tmp.dot(s.d)/s.l));return tmp.addScaledVector(s.d,-t).length()-(s.r1+(s.r2-s.r1)*t)}
function field(p){let f=9;for(const s of S){const d=sd(s,p),k=s.k,h=Math.max(k-Math.abs(f-d),0)/k;f=Math.min(f,d)-h*h*k*.25}return f}
// ---------- surface nets: one watertight mesh ----------
function mesh(cell){
 const lo=V(-.48,-.04,-1.42),hi=V(.48,1.62,.96);
 const nx=Math.ceil((hi.x-lo.x)/cell)+1,ny=Math.ceil((hi.y-lo.y)/cell)+1,nz=Math.ceil((hi.z-lo.z)/cell)+1;
 const g=new Float32Array(nx*ny*nz),id=(i,j,k)=>i+nx*(j+ny*k),p=V();
 for(let k=0;k<nz;k++)for(let j=0;j<ny;j++)for(let i=0;i<nx;i++)g[id(i,j,k)]=field(p.set(lo.x+i*cell,lo.y+j*cell,lo.z+k*cell));
 const vid=new Int32Array(nx*ny*nz).fill(-1),pos=[],idx=[];
 for(let k=0;k<nz-1;k++)for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){
  let sx=0,sy=0,sz=0,n=0;
  for(let a=0;a<3;a++)for(let u=0;u<2;u++)for(let v=0;v<2;v++){
   const c=[0,0,0],o=[(a+1)%3,(a+2)%3];c[o[0]]=u;c[o[1]]=v;const e=c.slice();e[a]=1;
   const x=g[id(i+c[0],j+c[1],k+c[2])],y=g[id(i+e[0],j+e[1],k+e[2])];
   if((x<0)!==(y<0)){const t=x/(x-y);sx+=c[0]+(e[0]-c[0])*t;sy+=c[1]+(e[1]-c[1])*t;sz+=c[2]+(e[2]-c[2])*t;n++}}
  if(n){vid[id(i,j,k)]=pos.length/3;pos.push(lo.x+(i+sx/n)*cell,lo.y+(j+sy/n)*cell,lo.z+(k+sz/n)*cell)}}
 for(let k=1;k<nz-1;k++)for(let j=1;j<ny-1;j++)for(let i=1;i<nx-1;i++)for(let a=0;a<3;a++){
  const c=[i,j,k],e=c.slice();e[a]++;if(e[a]>=[nx,ny,nz][a])continue;
  const x=g[id(...c)],y=g[id(...e)];if((x<0)===(y<0))continue;
  const u=(a+1)%3,v=(a+2)%3,q=[[1,1],[0,1],[0,0],[1,0]].map(([du,dv])=>{const w=c.slice();w[u]-=du;w[v]-=dv;return vid[id(...w)]});
  if(x>=0)q.reverse();
  // quad -> two triangles, outward winding
  idx.push(q[0],q[1],q[2],q[0],q[2],q[3]);}
 return {pos,idx};
}
// ---------- calico coat ----------
const hash=(x,y,z)=>{const s=Math.sin(x*127.1+y*311.7+z*74.7)*43758.5453;return s-Math.floor(s)};
function noise(x,y,z){const i=Math.floor(x),j=Math.floor(y),k=Math.floor(z),f=t=>t*t*(3-2*t),u=f(x-i),v=f(y-j),w=f(z-k),L=THREE.MathUtils.lerp;
 const c=(a,b,d)=>hash(i+a,j+b,k+d);
 return L(L(L(c(0,0,0),c(1,0,0),u),L(c(0,1,0),c(1,1,0),u),v),L(L(c(0,0,1),c(1,0,1),u),L(c(0,1,1),c(1,1,1),u),v),w)}
const C=h=>new THREE.Color(h);
const black=C('#17110e'),brown=C('#4a2f1e'),ginger=C('#b06a2e'),white=C('#e9e3d9'),pink=C('#d59a94'),dark=C('#2a1713'),inner=C('#9a7262');
const ss=(a,b,x)=>THREE.MathUtils.smoothstep(x,a,b);
const blob=(p,c,r,n)=>1-ss(.8,1.15,Math.hypot((p.x-c[0])/r[0],(p.y-c[1])/r[1],(p.z-c[2])/r[2])+n);
function coat(p,bn){
 const {x,y,z}=p,n=noise(x*13,y*13,z*13)-.5,m=noise(x*6+9,y*6,z*6),fine=noise(x*55,y*55,z*55);
 const c=black.clone();
 // tortoiseshell mottling with broken tabby stripes
 const stripe=.5+.5*Math.sin(z*48+y*14+n*7);
 c.lerp(brown,ss(.40,.60,m+n*.45));
 c.lerp(ginger,ss(.54,.68,noise(x*8+3,y*10+5,z*8)+n*.3)*(.45+.55*stripe));
 const name=B[bn].name;
 if(name.startsWith('tail'))c.lerp(black,.7);
 if(name==='head'||name.startsWith('ear')){
  // ginger cheeks and eye surrounds, black cap on cat's left
  const cheek=Math.max(blob(p,[.13,1.14,.76],[.12,.09,.14],n*.7),blob(p,[-.13,1.15,.76],[.13,.11,.15],n*.7));
  c.lerp(ginger,cheek*(.72+.28*ss(.2,.7,fine)));
  c.lerp(black,blob(p,[.12,1.31,.76],[.13,.10,.18],n*.6));
  c.lerp(ginger,blob(p,[-.01,1.32,.82],[.032,.085,.1],n*1.1));
  if(name==='earL')c.lerp(black,.9); if(name==='earR')c.lerp(brown,.55);
  if(name.startsWith('ear')){const ex=Math.sign(x)*(.13+(y-1.31)*.18);
   c.lerp(inner,(1-ss(.025,.055,Math.abs(Math.abs(x)-Math.abs(ex))))*ss(.60,.625,z)*ss(1.35,1.39,y)*(1-ss(1.47,1.52,y)));}
 }
 if(name==='head'){const st=ss(.62,.9,Math.sin(y*150+Math.abs(x)*60+n*9)*.5+.5);c.lerp(brown,st*.55*ss(.7,.76,z));c.lerp(black,ss(.6,.9,noise(x*45,y*18,z*30))*.35)}
 const W=a=>c.lerp(white,a);
 // blaze, muzzle and chin
 if(z>.68){const w=y>1.145?.012+Math.max(0,1.25-y)*.2:.0;if(y>1.12&&y<1.30)W(1-ss(w,w+.012,Math.abs(x+.004)+n*.012));
  W(blob(p,[0,1.085,.83],[.092,.055,.11],n*.25));W(blob(p,[0,1.04,.75],[.12,.055,.12],n*.3));}
 // bib, chest and belly
 if(!/Lower|Hock|Paw/.test(name))W(blob(p,[-.01,.83,.55],[.17,.28,.22],n*.35));
 W(blob(p,[0,.99,.60],[.15,.09,.15],n*.4));
 W((1-ss(.57,.65,y+n*.09+Math.abs(x)*.12))*ss(-.40,-.28,z)*(1-ss(.30,.45,z))*(Math.abs(x)<.2?1:0)*(/Upper|Lower|Hock|Paw/.test(name)?0:1));
 W(blob(p,[0,.54,-.30],[.27,.13,.2],n*.4));
 // paws
 if(/Paw|Lower|Hock/.test(name))W(1-ss(.115,.14,y+n*.035));
 // nose and mouth
 if(z>.82){
  
}
 c.multiplyScalar(.86+.28*fine);
 if(name==='head')c.lerp(black,.8*blob(p,[.10,1.30,.76],[.095,.085,.16],n*.5));
 return c;
}
// ---------- build skinned mesh ----------
const {pos,idx}=mesh(.0155);
const nv=pos.length/3,col=new Float32Array(nv*3),si=new Uint16Array(nv*4),sw=new Float32Array(nv*4),p=V();
for(let v=0;v<nv;v++){
 p.fromArray(pos,v*3);
 const d={};for(const s of S){const q=sd(s,p);if(d[s.bn]===undefined||q<d[s.bn])d[s.bn]=q}
 const min=Math.min(...Object.values(d));
 const best=Object.entries(d).map(([b,q])=>[+b,Math.exp(-(q-min)/.028)]).sort((a,b)=>b[1]-a[1]).slice(0,4);
 const tot=best.reduce((a,b)=>a+b[1],0);
 best.forEach(([b,w],i)=>{si[v*4+i]=b;sw[v*4+i]=w/tot});
 coat(p,best[0][0]).toArray(col,v*3);
}
const geo=new THREE.BufferGeometry();
geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
geo.setAttribute('color',new THREE.BufferAttribute(col,3));
geo.setAttribute('skinIndex',new THREE.BufferAttribute(si,4));
geo.setAttribute('skinWeight',new THREE.BufferAttribute(sw,4));
geo.setIndex(idx);geo.computeVertexNormals();
const cat=new THREE.SkinnedMesh(geo,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.92}));
cat.name='Cat';cat.frustumCulled=false;
const root=new THREE.Group();root.name='CatRig';root.add(B[0],cat);root.updateMatrixWorld(true);
cat.bind(new THREE.Skeleton(B));
// eyes and whiskers, attached to the head bone
const head=B[I.head],local=v=>v.clone().sub(P.head);
function surfZ(x,y){let z=1.0;while(z>.5&&field(V(x,y,z))>0)z-=.002;return z}
const std=(c,r=.2)=>new THREE.MeshStandardMaterial({color:c,roughness:r});
for(const x of [1,-1]){
 const ex=x*.082,ey=1.206,z=surfZ(ex,ey),eye=new THREE.Group();eye.name='Eye'+(x>0?'L':'R');
 eye.position.copy(local(V(ex,ey,z-.008)));eye.rotation.set(0,x*.28,x*.12);
 const disc=(r,sx,sy,sz,z,m)=>{const o=new THREE.Mesh(new THREE.SphereGeometry(r,24,16),m);o.scale.set(sx,sy,sz);o.position.z=z;eye.add(o);return o};
 disc(.044,1.08,.84,.42,0,std('#140c08',.6));
 disc(.038,1.08,.82,.46,.003,std('#8a8a3e',.15));
 disc(.022,.72,1.05,.35,.0185,std('#050505',.1));
 disc(.006,1,1,.5,.027,new THREE.MeshBasicMaterial({color:'#ffffff'})).position.set(.012,.012,.026);
 head.add(eye);
}
{const sh=new THREE.Shape();sh.moveTo(-.029,.012);sh.quadraticCurveTo(0,.022,.029,.012);sh.quadraticCurveTo(.018,-.01,0,-.019);sh.quadraticCurveTo(-.018,-.01,-.029,.012);
 const g=new THREE.ExtrudeGeometry(sh,{depth:.006,bevelEnabled:true,bevelSize:.004,bevelThickness:.006,bevelSegments:3});
 const o=new THREE.Mesh(g,std('#c98a86',.55));o.name='Nose';o.position.copy(local(V(0,1.137,surfZ(0,1.137)-.007)));head.add(o)}
const lm=new THREE.LineBasicMaterial({color:'#f2eee8',transparent:true,opacity:.55});
function hairline(a,b,c){const l=new THREE.Line(new THREE.BufferGeometry().setFromPoints(new THREE.QuadraticBezierCurve3(a,b,c).getPoints(14).map(local)),lm);l.name='Whisker';head.add(l)}
for(const x of [1,-1]){
 for(let i=0;i<5;i++){const a=V(x*.06,1.12-i*.011,.865);hairline(a,V(x*.2,1.14-i*.022,.88),V(x*(.33-i*.012),1.13-i*.045,.79))}
 for(let i=0;i<3;i++){const a=V(x*(.055+i*.018),1.255,surfZ(x*(.055+i*.018),1.255)-.004);hairline(a,a.clone().add(V(x*.03,.04,.035)),a.clone().add(V(x*(.07+i*.015),.05-i*.008,.025)))}
}
{const mm=new THREE.LineBasicMaterial({color:'#3a201b'});
 const front=(x,y)=>V(x,y,surfZ(x,y)+.004);
 for(const x of [1,-1]){const q=[[0,1.12],[0,1.098],[x*.016,1.088],[x*.032,1.088],[x*.047,1.096]].map(a=>local(front(...a)));
  const l=new THREE.Line(new THREE.BufferGeometry().setFromPoints(q),mm);l.name='Mouth';head.add(l)}}
export {THREE,OrbitControls,root,cat,B,I,P,nv,idx};
