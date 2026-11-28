// The neighbour's garden, over the east fence, and the dog who sleeps there.
import * as THREE from 'three';
import {scene,solid,box,cyl,ball,mesh,fence,BZ} from './world.js';
export const EAST=29;
const flat=(w,d,c,x,z,y=.008)=>{const m=mesh(new THREE.PlaneGeometry(w,d),c,x,y,z);m.rotation.x=-Math.PI/2;m.castShadow=false;return m};
fence(22.07,BZ,13.9,true);fence(EAST,0,BZ*2,false);
// neighbour's house
box(14,4.6,2,'#c9b08a',22.15,2.3,-12);solid(22.15,-12,14,2,4.6,0,'house');box(14.4,.35,2.8,'#6a4b44',22.2,4.75,-12);
for(const x of [18.5,25.5]){box(1.9,1.3,.08,'#f2efe8',x,2,-10.98);box(1.7,1.1,.1,'#6f95ad',x,2,-10.97)}box(1.4,2.3,.12,'#7a3f4c',22,1.15,-10.97);
// deck, vegetable beds, picnic table, stepping crates
for(let i=0;i<12;i++)flat(.55,3.4,i%2?'#a57a52':'#976d47',18.9+i*.57,-9.2,.014);
for(const z of [4.6,6.4,8.2]){flat(4.2,1.1,'#5a3d29',25.6,z,.02);for(let i=0;i<8;i++){ball(.16,i%3?'#5f9440':'#7fab4a',23.9+i*.5,.12,z);if(z>6&&z<7)ball(.09,'#e8782f',23.9+i*.5,.24,z+.2)}}
function block(x,z,w,d,top,c,name,bot=0){box(w,top-bot,d,c,x,(top+bot)/2,z);solid(x,z,w,d,top,bot,name)}
block(19,7.4,2.2,1.2,.95,'#c9a06c','picnic table',.84);for(const a of [-.9,.9])box(.12,.85,1,'#8d6440',19+a,.43,7.4);
for(const s of [-1,1])block(19,7.4+s*1.05,2.2,.4,.55,'#b88a55','picnic bench',.46);
block(27.9,-4,1.2,2.4,.75,'#4f7f9c','toy chest');block(27.9,-6.2,1.2,1.4,1.4,'#7d8c78','tool store');
// kennel
export const KENNEL={x:24.5,z:-3.6};
{const {x,z}=KENNEL;box(1.8,1.2,1.5,'#b4654a',x,.6,z-.2);solid(x,z-.2,1.8,1.5,1.45,0,'kennel');for(const s of [-1,1]){const r=box(1.15,.12,1.75,'#4d4a52',x+s*.48,1.5,z-.2);r.rotation.z=-s*.6}box(.8,.8,.04,'#2a1a12',x,.4,z+.56)}
flat(2.6,1.9,'#c9b27c',KENNEL.x,KENNEL.z+1.65,.016);
cyl(.3,.24,.14,'#4f78c4',26.1,.07,-2.2);
export const gnomeSpots=[[27.4,.75,-4.4],[18.4,.95,7.3],[27.9,1.4,-6.2],[19.6,.95,7.6]];
export function gnome(){const g=new THREE.Group();scene.add(g);cyl(.09,.13,.24,'#3f6fa8',0,.12,0,g);ball(.09,'#e8b796',0,.31,0,g);ball(.08,'#f2f2f2',0,.26,.05,g);const h=mesh(new THREE.ConeGeometry(.1,.24,10),'#d94f4f',0,.48,0,g);return g}
// the squeaky toy the dog likes to nap beside
export const TOY={x:24.9,z:-1.15};
export const toy=new THREE.Group();scene.add(toy);{const c=cyl(.05,.05,.3,'#ffd23f',0,0,0,toy,8);c.rotation.z=Math.PI/2;for(const a of [-1,1])for(const b of [-1,1])ball(.075,'#ffd23f',a*.16,0,b*.055,toy)}
toy.position.set(TOY.x,.09,TOY.z);
// ---------- the dog (an original, floppy-eared friend made from simple shapes) ----------
export const dog=new THREE.Group();scene.add(dog);
export const dogBody=new THREE.Group();dog.add(dogBody);
const fur='#c68a4e',dark='#7a4c2c',pale='#ecd2ac';
ball(.5,fur,0,.72,-.25,dogBody).scale.set(.85,.85,1.35);ball(.45,fur,0,.78,.3,dogBody).scale.set(.9,.95,1);ball(.32,pale,0,.66,.55,dogBody);
export const dogHead=new THREE.Group();dogHead.position.set(0,1.08,.7);dogBody.add(dogHead);
ball(.33,fur,0,.1,.08,dogHead);ball(.19,pale,0,0,.38,dogHead).scale.set(1,.8,1.2);ball(.075,'#201510',0,.06,.61,dogHead);
for(const s of [-1,1]){const e=ball(.17,dark,s*.31,.08,0,dogHead);e.scale.set(.45,1.35,.8);e.rotation.z=s*.25}
export const dogEyes=[-1,1].map(s=>ball(.045,'#1b120c',s*.13,.19,.36,dogHead));
export const dogLegs=[[-.26,.45],[.26,.45],[-.26,-.6],[.26,-.6]].map(([x,z])=>{const g=new THREE.Group();g.position.set(x,.62,z);dogBody.add(g);cyl(.12,.095,.58,fur,0,-.29,0,g,10);ball(.13,pale,0,-.55,.05,g).scale.set(1,.55,1.3);return g});
export const dogTail=new THREE.Group();dogTail.position.set(0,.95,-.85);dogBody.add(dogTail);{const t=cyl(.05,.11,.65,fur,0,.2,-.22,dogTail,8);t.rotation.x=-.85}
export const dogCollar=mesh(new THREE.TorusGeometry(.25,.05,8,20),'#d94f4f',0,.98,.62,dogBody);dogCollar.rotation.x=1.1;
