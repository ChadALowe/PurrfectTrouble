import * as THREE from 'three';
export const scene=new THREE.Scene();
export const solids=[];   // boxes the cat can collide with / stand on
export const BX=15,BZ=11; // fence centre lines
const mats={};
export const mat=(c,o={})=>mats[c+JSON.stringify(o)]??=new THREE.MeshStandardMaterial({color:c,roughness:.9,...o});
export function mesh(geo,c,x,y,z,parent=scene,o){const m=new THREE.Mesh(geo,mat(c,o));m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;parent.add(m);return m}
export const box=(w,h,d,c,x,y,z,p)=>mesh(new THREE.BoxGeometry(w,h,d),c,x,y,z,p);
export const cyl=(r1,r2,h,c,x,y,z,p,n=16)=>mesh(new THREE.CylinderGeometry(r1,r2,h,n),c,x,y,z,p);
export const ball=(r,c,x,y,z,p,n=12)=>mesh(new THREE.SphereGeometry(r,n,Math.max(6,n*.7|0)),c,x,y,z,p);
// register a collider: centre x,z; width, depth; top and bottom heights
export function solid(x,z,w,d,top,bot=0,name='',o={}){const s={x0:x-w/2,x1:x+w/2,z0:z-d/2,z1:z+d/2,top,bot,name,...o};solids.push(s);return s}
function block(x,z,w,d,top,c,name,bot=0,o){box(w,top-bot,d,c,x,(top+bot)/2,z);return solid(x,z,w,d,top,bot,name,o)}
let seed=7;export const rnd=(a=0,b=1)=>a+(b-a)*((seed=(seed*16807)%2147483647)/2147483647);
// ---------- sky, light, ground ----------
scene.background=new THREE.Color('#a9d4ef');scene.fog=new THREE.Fog('#a9d4ef',32,70);
scene.add(new THREE.HemisphereLight('#eaf6ff','#6c7a4a',1.7));
export const sun=new THREE.DirectionalLight('#fff0d8',2.2);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);
Object.assign(sun.shadow.camera,{left:-9,right:9,top:9,bottom:-9,far:40});sun.shadow.bias=-.0004;sun.shadow.normalBias=.03;scene.add(sun,sun.target);
const ground=mesh(new THREE.PlaneGeometry(90,90),'#6f9a45',0,0,0);ground.rotation.x=-Math.PI/2;ground.castShadow=false;
const flat=(w,d,c,x,z,y=.005)=>{const m=mesh(new THREE.PlaneGeometry(w,d),c,x,y,z);m.rotation.x=-Math.PI/2;m.castShadow=false;return m};
// patio slabs and stepping stones
for(let i=0;i<11;i++)for(let j=0;j<4;j++)flat(1.14,1.14,(i+j)%2?'#b9b2a6':'#aaa398',-6+i*1.2,-8.9+j*1.2,.012);
for(let i=0;i<9;i++){const s=cyl(.42,.42,.03,'#aaa398',.5+Math.sin(i)*.7,.015,-3.4+i*1.25)}
// ---------- fences (walk along the tops) ----------
export const FENCE=1.7;
export function fence(x,z,len,alongX){
 const w=alongX?len:.26,d=alongX?.26:len;
 solid(x,z,w,d,FENCE,0,'fence',{narrow:alongX?'x':'z'});
 box(alongX?len:.28,.07,alongX?.28:len,'#a97c4f',x,FENCE-.035,z);
 const n=Math.round(len/.34);
 for(let i=0;i<n;i++){const o=-len/2+(i+.5)*len/n;box(alongX?len/n-.035:.1,FENCE-.1,alongX?.1:len/n-.035,i%3?'#8d6440':'#835b3a',x+(alongX?o:0),(FENCE-.1)/2,z+(alongX?0:o))}
 for(let o=-len/2;o<=len/2+.01;o+=len/Math.round(len/2.5))box(.2,FENCE-.06,.2,'#6e4a2e',x+(alongX?o:0),(FENCE-.06)/2,z+(alongX?0:o));
}
fence(0,BZ,BX*2+.26,true);fence(-BX,0,BZ*2,false);fence(BX,0,BZ*2,false);
// ---------- house along the back ----------
block(0,-12,30.3,2,5.2,'#b4654a','house');
for(let y=.35;y<5.2;y+=.35)box(30.32,.025,.02,'#d8b9a4',0,y,-10.99);
box(31,.35,2.8,'#4d4a52',0,5.35,-12);
for(const x of [-9,-4,5,10]){box(1.9,1.3,.08,'#f2efe8',x,2.05,-10.98);box(1.7,1.1,.1,'#6f95ad',x,2.05,-10.97);box(.07,1.1,.12,'#f2efe8',x,2.05,-10.96);
 block(x,-10.78,2.1,.46,1.38,'#e6e0d4','window sill',1.26)}
box(1.5,2.4,.12,'#2f5d62',.6,1.2,-10.97);ball(.07,'#e0b84a',1.1,1.2,-10.87);
box(.62,.62,.13,'#222',.6,.32,-10.96);
export const flapOut=new THREE.Group();flapOut.position.set(.6,.57,-10.87);scene.add(flapOut);box(.5,.48,.03,'#cfd8dc',0,-.24,0,flapOut);
block(.6,-10.45,3.5,1.1,2.9,'#4d4a52','porch roof',2.72);
// ---------- patio furniture ----------
function table(x,z){block(x,z,2,1.3,1.05,'#c9a06c','table',.95);for(const a of [-.85,.85])for(const b of [-.52,.52])box(.1,.95,.1,'#8d6440',x+a,.475,z+b)}
table(-3,-7);
function chair(x,z,dir){block(x,z,.75,.75,.6,'#c9a06c','chair',.5);for(const a of [-.3,.3])for(const b of [-.3,.3])box(.08,.5,.08,'#8d6440',x+a,.25,z+b);block(x+dir*.34,z,.1,.75,1.3,'#c9a06c','chair back',.6,{noland:true})}
chair(-4.7,-7,-1);chair(-1.3,-7,1);
// bins against the house
for(const [x,c] of [[-13,'#3d5a47'],[-11.9,'#43474f']]){block(x,-10.35,.95,.95,1.35,c,'wheelie bin');box(1.02,.1,1.02,'#2c3036',x,1.36,-10.35)}
block(-10.6,-10.4,.8,.8,.7,'#b98a52','crate');
// ---------- shed with a crate staircase ----------
block(11,-5.8,4,3.2,2.55,'#7d8c78','shed');box(4.35,.14,3.55,'#565b63',11,2.52,-5.8);
box(1.1,1.9,.06,'#5d4a36',10.3,.95,-4.17);box(.8,.65,.06,'#a8c6d6',12,1.5,-4.17);
function crate(x,z,top,s=1){block(x,z,s,s,top,'#b98a52','crate');for(let y=.12;y<top;y+=.35)box(s+.03,.05,s+.03,'#8d6440',x,y,z)}
crate(8.45,-4.9,.75);crate(8.45,-6,1.65);
// wood pile steps up to the east fence
for(let i=0;i<3;i++){const h=.35*(i+1);for(let r=0;r<=i;r++)for(let k=0;k<4;k++){const l=cyl(.175,.175,1.4,k%2?'#8a603b':'#795232',12.5+i*.75+(k%2)*.35-.17,.175+r*.35,1+0,undefined,8);l.rotation.x=Math.PI/2}
 solid(12.5+i*.75,1,.75,1.4,h,0,'log pile')}
// barrel, bench, wheelbarrow, planter wall
function barrel(x,z){cyl(.5,.5,1.1,'#7a4f30',x,.55,z);for(const y of [.2,.9])cyl(.52,.52,.07,'#44474c',x,y,z);solid(x,z,.85,.85,1.1,0,'water barrel')}
barrel(-13.9,7.6);
block(-9.5,10.1,2.8,.8,.62,'#a0714a','bench',.5);for(const a of [-1.25,1.25])box(.12,.5,.7,'#44474c',-9.5+a,.25,10.1);
block(-6.5,9.9,1.1,1.1,1.15,'#9c5f45','brick planter');
block(7.5,8.6,1.7,1,.78,'#4f7f9c','wheelbarrow',.4);cyl(.26,.26,.2,'#222',8.45,.26,8.6).rotation.x=Math.PI/2;for(const b of [-.4,.4])box(.08,.4,.08,'#444',6.8,.2,8.6+b);
block(4,-3.8,3.2,.5,.55,'#b4654a','low wall',0,{narrow:'x'});
// trellis shelves on the west fence
for(const [z,y] of [[-3,.75],[-1.9,1.25]])block(-14.6,z,.55,1,y,'#a97c4f','trellis shelf',y-.1);
// ---------- climbing tree ----------
export const TREE={x:-9.5,z:2.5,r:.48,top:4.35};
cyl(.4,.55,5,'#6b4a30',TREE.x,2.5,TREE.z);solid(TREE.x,TREE.z,.82,.82,5,0,'trunk',{noland:true});
function branch(x0,z0,x1,z1,y){const w=Math.abs(x1-x0)||.38,d=Math.abs(z1-z0)||.38,x=(x0+x1)/2,z=(z0+z1)/2;
 box(w,.22,d,'#74513a',x,y-.11,z);return solid(x,z,w,d,y,y-.22,'branch',{narrow:w>d?'x':'z'})}
export const branches=[branch(-9.1,2.5,-6.3,2.5,2.3),branch(-9.5,2.9,-9.5,5.4,3.25),branch(-12.6,2.5,-9.9,2.5,4.25)];
block(-6.2,2.5,.8,.8,2.3,'#74513a','branch fork',2.12);
const leafy=(x,y,z,r,c)=>{const m=mesh(new THREE.IcosahedronGeometry(r,1),c,x,y,z,scene,{flatShading:true});m.receiveShadow=false;return m};
export const canopy=[[0,6,0,2],[1.4,5.6,.6,1.3],[-1.5,5.9,-.6,1.4],[.2,6.9,.2,1.3],[-.4,5.5,1.5,1.2]].map(([x,y,z,r],i)=>leafy(TREE.x+x,y,TREE.z+z,r,i%2?'#4f7f33':'#5c8f3a'));
// ---------- pond ----------
export const POND={x:8,z:3,r:2.3};
const water=mesh(new THREE.CircleGeometry(POND.r,40),'#3f7f8f',POND.x,.03,POND.z,scene,{roughness:.15,transparent:true,opacity:.82});water.rotation.x=-Math.PI/2;
for(let a=0;a<6.28;a+=.28)ball(rnd(.2,.32),a%2<1?'#8e8b84':'#a29e95',POND.x+Math.cos(a)*(POND.r+.15),.05,POND.z+Math.sin(a)*(POND.r+.15),undefined,8).scale.y=.55;
for(let i=0;i<5;i++){const l=mesh(new THREE.CircleGeometry(rnd(.18,.3),12,0,5.6),'#4d8a3d',POND.x+rnd(-1.4,1.4),.045,POND.z+rnd(-1.4,1.4));l.rotation.x=-Math.PI/2}
// ---------- plants ----------
export const tallGrass=[{x:-3,z:6.5,r:2.2},{x:12,z:8.2,r:2.1},{x:-12.5,z:-3.8,r:1.5}];
{const g=new THREE.ConeGeometry(.035,.75,4);g.translate(0,.37,0);const n=760,im=new THREE.InstancedMesh(g,mat('#8cab4c'),n),d=new THREE.Object3D();
 for(let i=0;i<n;i++){const p=tallGrass[i%3],a=rnd(0,6.28),r=Math.sqrt(rnd())*p.r;d.position.set(p.x+Math.cos(a)*r,0,p.z+Math.sin(a)*r);d.rotation.set(rnd(-.25,.25),rnd(0,3),rnd(-.25,.25));d.scale.setScalar(rnd(.6,1.15));d.updateMatrix();im.setMatrixAt(i,d.matrix)}
 im.receiveShadow=true;scene.add(im)}
export const flowers=[];
function bed(x,z,w,d){flat(w,d,'#5a3d29',x,z,.02);for(let i=0;i<w*d*3;i++){const fx=x+rnd(-w/2,w/2)*.9,fz=z+rnd(-d/2,d/2)*.9,h=rnd(.2,.45);
 cyl(.015,.015,h,'#47702f',fx,h/2,fz,undefined,4).castShadow=false;ball(.075,['#e85d75','#f2c14e','#9b6bd3','#ffffff','#ef7d32'][i%5],fx,h,fz,undefined,6).castShadow=false;flowers.push({x:fx,y:h,z:fz})}}
bed(4,8.8,3,1.6);bed(-13.4,-7,1.6,3);bed(3,-1.6,3,1.2);bed(12.8,-1.8,2.2,1.4);
export const bushes=[{x:-13.2,z:9.2,r:1},{x:2,z:3.6,r:.85},{x:13.4,z:-9.4,r:1.1},{x:5.3,z:-8.2,r:.8}];
for(const b of bushes)for(let i=0;i<7;i++)leafy(b.x+rnd(-.6,.6)*b.r,rnd(.25,.7)*b.r,b.z+rnd(-.6,.6)*b.r,rnd(.4,.62)*b.r,i%2?'#44702f':'#548338');
// neighbouring trees and rooftops beyond the fence
for(let i=0;i<14;i++){const side=i%3,x=side===0?rnd(-22,22):side===1?-rnd(18,24):rnd(32,38),z=side===0?rnd(15,22):rnd(-10,14);cyl(.2,.3,2,'#6b4a30',x,1,z);leafy(x,3,z,rnd(1.2,2),'#4f7f33')}
// bird feeder and bird bath
cyl(.09,.12,1.5,'#9a968d',3,.75,5.6);cyl(.55,.35,.18,'#b5b1a8',3,1.55,5.6);cyl(.45,.45,.02,'#6fb6c9',3,1.65,5.6);solid(3,5.6,.9,.9,1.65,1.45,'bird bath');
// ---------- cat things ----------
export const POST={x:-6,z:-8.8};
box(.8,.1,.8,'#b49b7a',POST.x,.05,POST.z);cyl(.16,.16,1.2,'#cdb083',POST.x,.65,POST.z);for(let y=.2;y<1.2;y+=.09)cyl(.17,.17,.035,'#b3935f',POST.x,y,POST.z);
block(POST.x,POST.z,.75,.75,1.36,'#8a5a7a','scratch post top',1.24);solid(POST.x,POST.z,.34,.34,1.24,0,'post',{noland:true});
export const BOWL={x:3.2,z:-9.4};cyl(.34,.26,.16,'#d4574e',BOWL.x,.08,BOWL.z);cyl(.27,.27,.02,'#7fc4d8',BOWL.x,.165,BOWL.z);
export const BED={x:-1,z:-9.6};cyl(.75,.8,.14,'#7b4f8f',BED.x,.07,BED.z,undefined,24);const rim=mesh(new THREE.TorusGeometry(.68,.14,10,28),'#9a6aae',BED.x,.17,BED.z);rim.rotation.x=Math.PI/2;
flat(2.2,2.2,'#e9d58a',BED.x,BED.z,.014);
export const CARTON={x:5.2,z:-6.3};
for(const [a,b,w,d] of [[0,-.45,.98,.07],[-.45,0,.07,.9],[.45,0,.07,.9]])box(w,.5,d,'#bf9763',CARTON.x+a,.25,CARTON.z+b);
box(.98,.22,.07,'#bf9763',CARTON.x,.11,CARTON.z+.45);box(.9,.02,.9,'#a67f4f',CARTON.x,.02,CARTON.z);
for(const a of [-.68,.68])box(.4,.04,.9,'#cda872',CARTON.x+a,.5,CARTON.z).rotation.z=a<0?.25:-.25;
export const SPRINKLER={x:-2.5,z:-.8};cyl(.09,.14,.2,'#2f6f4f',SPRINKLER.x,.1,SPRINKLER.z);ball(.08,'#d8b13a',SPRINKLER.x,.23,SPRINKLER.z);
// washing line posts; socks are added by the game
for(const x of [-.5,5])cyl(.07,.07,2.2,'#8f9499',x+6.2-1,1.1,6.6);
box(5.5,.025,.025,'#e8e8e8',7.45,1.75,6.6);
