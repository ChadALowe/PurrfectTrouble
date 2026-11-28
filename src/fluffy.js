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
cap('hips',[0,.77,-.47],[0,.77,-.25],.285,.285,.09);
cap('spine',[0,.77,-.25],[0,.77,.12],.285,.29,.09);
cap('chest',[0,.77,.12],[0,.79,.33],.29,.27,.09);
cap('neck',[0,.86,.40],[0,1.12,.58],.215,.17,.08);
cap('head',[0,1.19,.64],[0,1.19,.66],.205,.205,.05);
for(const x of [1,-1]){const s=x>0?'L':'R';
 cap('head',[x*.085,1.135,.69],[x*.085,1.135,.70],.12,.12,.06);
 cap('head',[x*.042,1.115,.815],[x*.042,1.115,.82],.065,.065,.04);
 // ears: flattened cones made of a row of thinning capsules
 for(const o of [-.045,0,.045])cap('ear'+s,[x*(.125+o),1.31,.61-Math.abs(o)*.2],[x*(.175+o*.12),1.54-Math.abs(o)*.5,.59],.042,.008,.028);
 cap('frontUpper'+s,[x*.14,.74,.34],[x*.155,.42,.32],.145,.085,.06);
 cap('frontLower'+s,[x*.155,.42,.32],[x*.155,.11,.36],.085,.07,.03);
 cap('frontPaw'+s,[x*.155,.065,.37],[x*.155,.06,.45],.084,.078,.035);
 cap('hindUpper'+s,[x*.15,.70,-.44],[x*.18,.48,-.32],.205,.12,.065);
 cap('hindLower'+s,[x*.19,.46,-.31],[x*.18,.27,-.57],.11,.07,.035);
 cap('hindHock'+s,[x*.18,.27,-.57],[x*.18,.09,-.50],.07,.064,.025);
 cap('hindPaw'+s,[x*.18,.065,-.49],[x*.18,.06,-.39],.068,.062,.03);}
for(const x of [1,-1]){cap('head',[x*.11,1.13,.66],[x*.215,1.065,.63],.1,.04,.06);}
cap('neck',[0,.98,.54],[0,.78,.56],.15,.12,.09);
cap('head',[0,1.075,.755],[0,1.075,.765],.075,.075,.04);
for(let i=0;i<6;i++)cap('tail'+i,tailPts[i],tailPts[i+1],.125-i*.003,.122-i*.005,.05);
const tmp=V();
function sd(s,p){tmp.copy(p).sub(s.a);const t=Math.min(1,Math.max(0,tmp.dot(s.d)/s.l));return tmp.addScaledVector(s.d,-t).length()-(s.r1+(s.r2-s.r1)*t)}
function field(p){let f=9;for(const s of S){const d=sd(s,p),k=s.k,h=Math.max(k-Math.abs(f-d),0)/k;f=Math.min(f,d)-h*h*k*.25}return f}
// ---------- surface nets: one watertight mesh ----------
function mesh(cell){
 const lo=V(-.54,-.05,-1.5),hi=V(.54,1.66,.98);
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
 const {x,y,z}=p,n=noise(x*14,y*14,z*14)-.5,fine=noise(x*50,y*50,z*50),name=B[bn].name;
 const c=C('#141114');c.lerp(C('#241b18'),ss(.5,.8,noise(x*5,y*5,z*5))*.6);
 if(name.startsWith('ear'))c.lerp(C('#4a3533'),(1-ss(.012,.04,Math.abs(Math.abs(x)-(.13+(y-1.31)*.18))))*ss(.605,.63,z)*ss(1.35,1.39,y)*(1-ss(1.45,1.51,y)));
 const W=a=>c.lerp(white,a);
 if(z>.7){ // narrow blaze widening into a white muzzle
  if(y>1.11&&y<1.275){const w=.008+Math.max(0,1.255-y)*.27;W(1-ss(w,w+.014,Math.abs(x+.004)+n*.014))}
  W(blob(p,[0,1.085,.83],[.088,.058,.11],n*.3));}
 W(blob(p,[0,1.01,.74],[.085,.04,.1],n*.5));
 // big white bib
 if(!/Lower|Hock|Paw/.test(name)){W(blob(p,[-.01,.93,.62],[.20,.14,.18],n*.65));W(blob(p,[-.03,.76,.58],[.10,.20,.2],n*.75));}
 W(blob(p,[0,.47,-.02],[.09,.08,.17],n*.7));
 if(/Paw|Lower|Hock/.test(name))W(1-ss(.115,.14,y+n*.04));
 c.multiplyScalar(.85+.3*fine);
 return c;
}
// how long the fur is at each point
function furLen(p,bn){const name=B[bn].name;
 if(/Paw/.test(name))return .018;
 if(name.startsWith('ear'))return .02;
 if(name==='head'){const face=blob(p,[0,1.16,.86],[.17,.13,.14],0);return (.075*(1-face)+.01*face)*(1-.92*blob(p,[0,1.135,.89],[.07,.05,.08],0))}
 if(name.startsWith('tail'))return .15;
 if(name==='neck')return .12;
 if(/Lower|Hock/.test(name))return .03;
 if(/frontUpper|hindUpper/.test(name))return p.y<.55?.05:.08;
 return .085}
// ---------- build skinned mesh ----------
const {pos,idx}=mesh(.025);
const nv=pos.length/3,col=new Float32Array(nv*3),si=new Uint16Array(nv*4),sw=new Float32Array(nv*4),fl=new Float32Array(nv),p=V();
for(let v=0;v<nv;v++){
 p.fromArray(pos,v*3);
 const d={};for(const s of S){const q=sd(s,p);if(d[s.bn]===undefined||q<d[s.bn])d[s.bn]=q}
 const min=Math.min(...Object.values(d));
 const best=Object.entries(d).map(([b,q])=>[+b,Math.exp(-(q-min)/.028)]).sort((a,b)=>b[1]-a[1]).slice(0,4);
 const tot=best.reduce((a,b)=>a+b[1],0);
 best.forEach(([b,w],i)=>{si[v*4+i]=b;sw[v*4+i]=w/tot});
 coat(p,best[0][0]).toArray(col,v*3);
 let L=0;for(const [b,w] of best)L+=furLen(p,b)*w/tot;fl[v]=L;
}
const geo=new THREE.BufferGeometry();
geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
geo.setAttribute('color',new THREE.BufferAttribute(col,3));
geo.setAttribute('skinIndex',new THREE.BufferAttribute(si,4));
geo.setAttribute('skinWeight',new THREE.BufferAttribute(sw,4));
geo.setAttribute('flen',new THREE.BufferAttribute(fl,1));geo.setIndex(idx);geo.computeVertexNormals();
const cat=new THREE.SkinnedMesh(geo,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.92}));
cat.name='Cat';cat.frustumCulled=false;
const root=new THREE.Group();root.name='CatRig';root.add(B[0],cat);root.updateMatrixWorld(true);
cat.bind(new THREE.Skeleton(B));
const SHELLS=8;
for(let s=1;s<=SHELLS;s++){const h=s/SHELLS;
 const m=new THREE.MeshStandardMaterial({vertexColors:true,roughness:1});
 const hu={value:h};m.userData.h=hu;m.onBeforeCompile=sh=>{sh.uniforms.h=hu;
  sh.vertexShader='uniform float h;attribute float flen;varying vec3 vRest;\n'+sh.vertexShader.replace('#include <begin_vertex>',
   '#include <begin_vertex>\n vRest=position+vec3(0.,.55,.75)*flen*h*h*.7; transformed+=normalize(normal)*flen*h*.85+vec3(0.,-.3,-.65)*flen*h*h*.6;');
  sh.fragmentShader='uniform float h;varying vec3 vRest;\nfloat hsh(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}\n'+sh.fragmentShader.replace('#include <color_fragment>',
   '#include <color_fragment>\n vec3 g=vRest*105.;vec3 id=floor(g);float len=hsh(id);if(len<h*.92||length(fract(g)-.5)>.82*(1.-h*.55))discard;diffuseColor.rgb*=.72+.55*h;')};
 m.customProgramCacheKey=()=>'fur';
 const f=new THREE.SkinnedMesh(geo,m);f.name='Fur'+s;f.frustumCulled=false;root.add(f);f.bind(cat.skeleton,cat.matrixWorld)}
// eyes and whiskers, attached to the head bone
const head=B[I.head],local=v=>v.clone().sub(P.head);
function surfZ(x,y){let z=1.0;while(z>.5&&field(V(x,y,z))>0)z-=.002;return z}
const std=(c,r=.2)=>new THREE.MeshStandardMaterial({color:c,roughness:r});
for(const x of [1,-1]){
 const ex=x*.082,ey=1.206,z=surfZ(ex,ey)+.008,eye=new THREE.Group();eye.name='Eye'+(x>0?'L':'R');
 eye.position.copy(local(V(ex,ey,z-.008)));eye.rotation.set(0,x*.28,x*.12);
 const disc=(r,sx,sy,sz,z,m)=>{const o=new THREE.Mesh(new THREE.SphereGeometry(r,24,16),m);o.scale.set(sx,sy,sz);o.position.z=z;eye.add(o);return o};
 disc(.044,1.08,.84,.42,0,std('#140c08',.6));
 disc(.038,1.08,.82,.46,.003,std('#a8962f',.15));
 disc(.022,.72,1.05,.35,.0185,std('#050505',.1));
 disc(.006,1,1,.5,.027,new THREE.MeshBasicMaterial({color:'#ffffff'})).position.set(.012,.012,.026);
 head.add(eye);
}
{const sh=new THREE.Shape();sh.moveTo(-.029,.012);sh.quadraticCurveTo(0,.022,.029,.012);sh.quadraticCurveTo(.018,-.01,0,-.019);sh.quadraticCurveTo(-.018,-.01,-.029,.012);
 const g=new THREE.ExtrudeGeometry(sh,{depth:.006,bevelEnabled:true,bevelSize:.004,bevelThickness:.006,bevelSegments:3});
 const o=new THREE.Mesh(g,std('#c47f7c',.55));o.name='Nose';o.position.copy(local(V(0,1.137,surfZ(0,1.137)+.003)));head.add(o)}
const lm=new THREE.LineBasicMaterial({color:'#f2eee8',transparent:true,opacity:.55});
function hairline(a,b,c){const l=new THREE.Line(new THREE.BufferGeometry().setFromPoints(new THREE.QuadraticBezierCurve3(a,b,c).getPoints(14).map(local)),lm);l.name='Whisker';head.add(l)}
for(const x of [1,-1]){
 for(let i=0;i<9;i++){const a=V(x*(.045+(i%3)*.012),1.125-i*.007,.875);hairline(a,V(x*.27,1.17-i*.025,.93),V(x*(.5-(i%4)*.03),1.12-i*.046,.76))}
 for(let i=0;i<3;i++){const a=V(x*(.055+i*.018),1.255,surfZ(x*(.055+i*.018),1.255)-.004);hairline(a,a.clone().add(V(x*.03,.04,.035)),a.clone().add(V(x*(.07+i*.015),.05-i*.008,.025)))}
}
{const mm=new THREE.LineBasicMaterial({color:'#3a201b'});
 const front=(x,y)=>V(x,y,surfZ(x,y)+.004);
 for(const x of [1,-1]){const q=[[0,1.12],[0,1.098],[x*.016,1.088],[x*.032,1.088],[x*.047,1.096]].map(a=>local(front(...a)));
  const l=new THREE.Line(new THREE.BufferGeometry().setFromPoints(q),mm);l.name='Mouth';head.add(l)}}
export {THREE,OrbitControls,root,cat,B,I,P,nv,idx};
