// The inside of the house. It sits well away from the garden and is only drawn while you are indoors.
import * as THREE from 'three';
import {scene,solid,solids} from './world.js';
export const house=new THREE.Group();scene.add(house);house.visible=false;
export const IN={x0:-11.7,x1:11.7,z0:-71.7,z1:-50.3};
export const DOOR={x:3,z:-50.55};
export const faders=[];   // things that turn see-through when they block the view
function mk(geo,c,x,y,z,p=house,o={}){const m=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color:c,roughness:.9,...o}));m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;p.add(m);return m}
const box=(w,h,d,c,x,y,z,p,o)=>mk(new THREE.BoxGeometry(w,h,d),c,x,y,z,p,o);
const cyl=(r1,r2,h,c,x,y,z,p,n=16)=>mk(new THREE.CylinderGeometry(r1,r2,h,n),c,x,y,z,p);
const ball=(r,c,x,y,z,p)=>mk(new THREE.SphereGeometry(r,10,8),c,x,y,z,p);
const plane=(w,d,c,x,z,y=.01)=>{const m=mk(new THREE.PlaneGeometry(w,d),c,x,y,z);m.rotation.x=-Math.PI/2;m.castShadow=false;return m};
function fader(x0,x1,y0,y1,z0,z1){const g=new THREE.Group();house.add(g);faders.push({g,x0,x1,y0,y1,z0,z1,a:1});return g}
// a collider with a matching box
function block(x,z,w,d,top,c,name,bot=0,p=house,o){box(w,top-bot,d,c,x,(top+bot)/2,z,p);return solid(x,z,w,d,top,bot,name,{indoor:true,...o})}
const legs=(x,z,w,d,h,c,p=house)=>{for(const a of [-1,1])for(const b of [-1,1])box(.12,h,.12,c,x+a*(w/2-.1),h/2,z+b*(d/2-.1),p)};
// ---------- floors ----------
plane(30,28,'#3b312b',0,-61,-.01);
plane(12,11,'#b98f63',-6,-55.5);plane(12,11,'#d9d4c7',6,-55.5);plane(12,11,'#a98a9c',-6,-66.5);plane(12,11,'#9fc3c9',6,-66.5);
for(let i=0;i<12;i++)for(let j=0;j<11;j++)if((i+j)%2){plane(1,1,'#c4bcab',.5+i,-60.5+j,.015);plane(1,1,'#8db4bb',.5+i,-71.5+j,.015)}
for(let i=0;i<22;i++)plane(.03,11,'#9c764f',-11.7+i*.55,-55.5,.016);
// ---------- walls with doorways ----------
function wall(x0,x1,z0,z1,c,h=3.4){
 const g=fader(x0,x1,0,h,z0,z1),w=x1-x0,d=z1-z0;box(w,h,d,c,(x0+x1)/2,h/2,(z0+z1)/2,g).castShadow=false;
 box(w+.04,.18,d+.04,'#f1ece2',(x0+x1)/2,.09,(z0+z1)/2,g);solid((x0+x1)/2,(z0+z1)/2,w,d,9,0,'wall',{indoor:true,noland:true});return g}
const south1=wall(-12.3,0,-50,-49.7,'#d9b48f'),south2=wall(0,12.3,-50,-49.7,'#e9d9a8');
wall(-12.3,0,-72.3,-72,'#b9a4c9');wall(0,12.3,-72.3,-72,'#b7d6d2');
wall(-12.3,-12,-72,-61,'#b9a4c9');wall(-12.3,-12,-61,-50,'#d9b48f');wall(12,12.3,-72,-61,'#b7d6d2');wall(12,12.3,-61,-50,'#e9d9a8');
// inner walls (3-wide doorways)
wall(-12,-4.5,-61.12,-60.88,'#cbb3ad');wall(-1.5,3,-61.12,-60.88,'#cbb3ad');wall(6,12,-61.12,-60.88,'#cbc8ad');
wall(-.12,.12,-72,-68,'#c6bfcd');wall(-.12,.12,-65,-61,'#c6bfcd');wall(-.12,.12,-61,-57.5,'#d6c4a0');wall(-.12,.12,-54.5,-50,'#d6c4a0');
// back door and cat flap
box(1.7,2.5,.1,'#2f5d62',DOOR.x,1.25,-50.04,south2);box(.62,.62,.04,'#222',DOOR.x,.32,-50.11,south2);
export const flapIn=new THREE.Group();flapIn.position.set(DOOR.x,.57,-50.15);south2.add(flapIn);box(.5,.48,.03,'#cfd8dc',0,-.24,0,flapIn);
plane(1.7,.9,'#7a6a4f',DOOR.x,-50.65,.03);
function windowOn(x,z,g,side=1){box(2.2,1.3,.06,'#f2efe8',x,2.1,z,g);box(2,1.1,.08,'#a9d4ef',x,2.1,z,g,{emissive:'#6f9cbc',emissiveIntensity:.35});box(.07,1.1,.1,'#f2efe8',x,2.1,z,g)}
windowOn(-7.5,-50.02,south1);windowOn(8,-50.02,south2);
// ---------- living room ----------
export const SOFA={x:-6.2,z:-54.2};
{const {x,z}=SOFA;block(x,z,3.4,1.4,.95,'#4f7f8a','sofa',.62);legs(x,z,3.4,1.4,.62,'#3a2a1c');
 block(x,z+.84,3.4,.3,1.55,'#416d77','sofa back',.62);for(const s of [-1,1])block(x+s*1.87,z+.12,.34,1.74,1.3,'#416d77','sofa arm',.2);
 for(const s of [-1,1])box(1.5,.1,1.15,'#5c919c',x+s*.8,.98,z-.05)}
plane(4.2,2.8,'#a8473f',-6.2,-56.6,.025);
block(-6.2,-56.6,1.9,.95,.62,'#8a5a38','coffee table',.52);legs(-6.2,-56.6,1.9,.95,.52,'#6e452a');
{const g=fader(-12,-11.1,0,1.9,-58.2,-55);block(-11.5,-56.6,.9,3.2,1.75,'#8f8a85','mantel',1.55,g);for(const s of [-1,1])block(-11.55,-56.6+s*1.25,.8,.6,1.55,'#9b5a45','fireplace',0,g,{noland:true});box(.15,1.3,1.9,'#201512',-11.9,.65,-56.6,g)}
export const fire=[0,1,2].map(i=>{const m=mk(new THREE.ConeGeometry(.2-i*.03,.6,7),['#ff8a2b','#ffc23a','#ff5a1f'][i],-11.55,.4,-56.9+i*.3,house,{emissive:['#ff6a00','#ffaa00','#ff3a00'][i],emissiveIntensity:1.2});return m});
export const FIRESIDE={x:-9.9,z:-56.6};cyl(.85,.85,.05,'#e3cfa8',FIRESIDE.x,.04,FIRESIDE.z,house,28);
// bookcase staircase
{const g=fader(-12,-10.2,0,2.6,-54,-50.2);
 block(-10.9,-53.3,1.1,1,.75,'#7a5133','low cabinet',0,g);block(-11.25,-52.2,1,1.1,1.65,'#86593a','bookshelf',0,g);block(-11.25,-50.95,1,1.3,2.5,'#7a5133','bookcase',0,g);
 for(let i=0;i<14;i++)box(.07,.45,.1,['#c0504d','#4f81bd','#9bbb59','#f2b134'][i%4],-10.73,[.45,1.25,2.05][i%3],-51.5+((i/3|0)-2)*.2,g)}
block(-7.4,-60.4,2.2,.85,.65,'#5a3d29','tv stand');box(1.8,1.05,.1,'#15171b',-7.4,1.28,-60.6);box(1.65,.9,.02,'#2b4a63',-7.4,1.28,-60.54,house,{emissive:'#1d3a55'});
{block(-3,-52.4,1.2,1.1,.72,'#b9863f','armchair');block(-3,-51.75,1.2,.25,1.55,'#a37536','armchair back',.3)}
// curtain you can climb, leading to the pole and bookcase
export const CURTAIN={x:-9.25,z:-50.42,yaw:0,top:2.75};
{const g=fader(-9.9,-8.6,0,3,-50.4,-50.05);for(let i=0;i<5;i++)box(.2,2.75,.14+(i%2)*.1,i%2?'#a83f55':'#bf4c63',-9.65+i*.2,1.5,-50.14,g)}
box(5,.1,.1,'#caa94f',-8.1,2.86,-50.2,south1);
export const rail=block(-8.5,-50.34,3.4,.38,2.9,'#caa94f','curtain pole',2.8,south1,{narrow:'x'});
// ---------- kitchen ----------
{const g=fader(10.4,12,0,1.45,-58.5,-52.6);block(11.2,-55.4,1.5,5.6,1.35,'#e8e2d4','counter',0,g);box(1.6,.08,5.7,'#6b5a4c',11.18,1.34,-55.4,g);
 for(let i=0;i<5;i++)box(.04,.85,.9,'#d3cbb8',10.43,.55,-57.6+i*1.1,g);box(.9,.03,1,'#9aa6ad',11.2,1.39,-54,g);box(1,.02,1.2,'#222',11.2,1.39,-56.6,g)}
block(11.2,-52,1.1,.95,.8,'#c99a5b','stool',.68);legs(11.2,-52,1.1,.95,.68,'#8d6440');
{const g=fader(10.4,12,0,2.9,-60.4,-58.6);block(11.15,-59.5,1.6,1.6,2.85,'#dfe6ea','fridge',0,g);box(.05,1.5,.07,'#8b969c',10.33,1.9,-59,g);box(.03,.04,1.55,'#8b969c',10.34,1.05,-59.5,g)}
{const x=5.6,z=-55.8;block(x,z,2.8,1.7,1.15,'#c9a06c','kitchen table',1.04);legs(x,z,2.8,1.7,1.04,'#8d6440');
 for(const [dx,s] of [[-1.95,-1],[1.95,1]]){block(x+dx,z,.8,.8,.65,'#b88a55','kitchen chair',.55);legs(x+dx,z,.8,.8,.55,'#8d6440');block(x+dx+s*.36,z,.1,.8,1.4,'#b88a55','chair back',.65,house,{noland:true})}}
export const LAPTOP={x:5.2,z:-55.8,y:1.15};box(.85,.05,.6,'#555d66',LAPTOP.x,1.175,LAPTOP.z);box(.85,.55,.05,'#444b53',LAPTOP.x,1.45,LAPTOP.z-.33).rotation.x=-.25;box(.72,.42,.02,'#8fc5ff',LAPTOP.x,1.455,LAPTOP.z-.3,house,{emissive:'#4a83bd'}).rotation.x=-.25;
for(let i=0;i<5;i++)for(let j=0;j<3;j++)box(.1,.02,.08,'#222',LAPTOP.x-.28+i*.14,1.205,LAPTOP.z-.1+j*.14);
export const TREATS={x:1.3,z:-59.9};block(TREATS.x,-60.35,1.6,.8,1.4,'#7fa07a','treat cupboard');export const cupDoor=box(.7,1.1,.05,'#93b38d',TREATS.x-.36,.65,-59.93);box(.7,1.1,.05,'#93b38d',TREATS.x+.36,.65,-59.93);ball(.07,'#e0b84a',TREATS.x,1.55,-60.35);
cyl(.3,.24,.14,'#4f78c4',8.6,.07,-51);cyl(.23,.23,.02,'#8a5a33',8.6,.145,-51);
// ---------- bedroom ----------
export const BEDROOM={x:-8.4,z:-68.6};
{const {x,z}=BEDROOM;block(x,z,3.6,4,1.05,'#e8e0f0','bed',.64);legs(x,z,3.6,4,.64,'#5a3d29');box(3.66,.18,2.6,'#8a6fb0',x,1.0,z+.7);for(const s of [-1,1])box(1.3,.2,.8,'#fff',x+s*.8,1.14,z-1.45);block(x,z-2.12,3.8,.2,1.9,'#5a3d29','headboard',.2,house,{noland:true})}
block(-11.3,-69.8,1,1,.85,'#7a5133','nightstand');
{const g=fader(-12,-10.5,0,1.65,-65,-62.8);block(-11.3,-63.9,1.2,2,1.6,'#9a6b45','dresser',0,g);for(const y of [.35,.85,1.35])box(.05,.35,1.75,'#b07e54',-10.68,y,-63.9,g)}
{const g=fader(-12,-10.4,0,2.8,-62.8,-61.1);block(-11.25,-61.95,1.35,1.6,2.75,'#855a39','wardrobe',0,g);box(.04,2.4,.04,'#5a3d29',-10.56,1.3,-61.95,g)}
export const BASKET={x:-2,z:-70.3};
for(const [a,b,w,d] of [[0,-.46,1,.1],[-.46,0,.1,.92],[.46,0,.1,.92]])box(w,.62,d,'#c9a15f',BASKET.x+a,.31,BASKET.z+b);box(1,.26,.1,'#c9a15f',BASKET.x,.13,BASKET.z+.46);
for(let i=0;i<5;i++)ball(.2,['#e8e8ef','#7fa4d8','#e59ab0'][i%3],BASKET.x+Math.sin(i*2.5)*.22,.1,BASKET.z+Math.cos(i*2.5)*.22).scale.y=.35;
plane(3,2.4,'#e6d7ec',-4.4,-65.6,.025);
// ---------- bathroom ----------
export const TUB={x0:7.4,x1:11.6,z0:-71.8,z1:-69};
for(const [x,z,w,d,n] of [[9.5,-69.15,4.2,.34,'x'],[9.5,-71.65,4.2,.3,'x'],[7.56,-70.4,.34,2.2,'z'],[11.45,-70.4,.3,2.2,'z']])block(x,z,w,d,.95,'#f4f6f7','bath rim',0,house,{narrow:n});
{const m=plane(3.6,2.2,'#5fb6d0',9.5,-70.4,.42);m.material.transparent=true;m.material.opacity=.85}
box(.3,.12,.12,'#b9c2c8',11.3,1.25,-70.4);cyl(.12,.14,.2,'#f4d13a',8.8,.5,-70.6);ball(.09,'#f4d13a',8.86,.66,-70.5);
block(10.9,-64.2,1.1,.9,.8,'#f4f6f7','toilet');box(.35,.8,.9,'#e9edef',11.65,1.2,-64.2);
block(10.95,-62.2,1.5,1.5,1.45,'#cdb89a','bathroom cabinet');cyl(.42,.32,.16,'#f4f6f7',10.95,1.5,-62.2);box(.05,1.1,1.1,'#cfe8f2',11.96,2.45,-62.2,house,{metalness:.4,roughness:.2});
export const ROLL={x:11.55,y:1.05,z:-65.7};box(.4,.06,.06,'#b9c2c8',11.8,ROLL.y,ROLL.z);
export const roll=cyl(.19,.19,.3,'#ffffff',ROLL.x,ROLL.y,ROLL.z);roll.rotation.x=Math.PI/2;
export const paper=box(.03,1,.26,'#ffffff',ROLL.x-.2,ROLL.y,ROLL.z);paper.visible=false;
export const paperPile=new THREE.Group();house.add(paperPile);paperPile.visible=false;for(let i=0;i<14;i++)box(.5,.02,.26,i%2?'#fff':'#eef0f2',ROLL.x-.5-i*.17+Math.sin(i*2)*.15,.04+(i%3)*.012,ROLL.z+Math.sin(i*1.4)*.5,paperPile).rotation.y=Math.sin(i*3);
export const RADIATOR={x:3.4,z:-71.35};block(RADIATOR.x,RADIATOR.z,2.2,.6,.55,'#e9e5da','radiator shelf',.42);for(let i=0;i<12;i++)box(.1,.42,.4,'#d8d3c6',RADIATOR.x-.99+i*.18,.21,RADIATOR.z);box(2.2,.08,.65,'#e59a6a',RADIATOR.x,.57,RADIATOR.z);
plane(2,1.3,'#6aa4b0',6.4,-68.2,.025);
// ---------- things to knock off [x, y, z, kind] ----------
export const knockSpots=[[11,1.38,-53.2,'mug'],[11,1.38,-55.2,'jar'],[10.9,1.38,-57.6,'mug'],[6.5,1.15,-55.3,'mug'],[4.6,1.15,-56.3,'vase'],[-6.8,.62,-56.5,'mug'],[-11.3,1.75,-57.4,'vase'],[-11.3,1.75,-55.8,'frame'],[-11.2,1.65,-52.5,'vase'],[-11.4,.85,-69.6,'lamp'],[-11.2,1.6,-63.4,'frame'],[11,1.45,-62.7,'jar']];
export function knockable(kind){const g=new THREE.Group();house.add(g);
 if(kind==='mug'){cyl(.11,.1,.22,'#e06b52',0,.11,0,g);const t=mk(new THREE.TorusGeometry(.07,.02,6,14),'#e06b52',.12,.11,0,g)}
 else if(kind==='vase'){cyl(.07,.13,.34,'#4f78c4',0,.17,0,g);cyl(.01,.01,.25,'#47702f',0,.42,0,g,5);ball(.07,'#f2c14e',0,.56,0,g)}
 else if(kind==='jar'){cyl(.13,.13,.26,'#bfe0d8',0,.13,0,g);cyl(.14,.14,.05,'#a9744a',0,.285,0,g)}
 else if(kind==='lamp'){cyl(.12,.14,.04,'#555',0,.02,0,g);cyl(.02,.02,.35,'#555',0,.2,0,g,6);cyl(.12,.22,.24,'#f6e3a6',0,.44,0,g)}
 else{box(.07,.36,.3,'#caa94f',0,.18,0,g);box(.08,.27,.21,'#8fc5ff',0,.18,0,g)}
 return g}
// ---------- a cartoon grown-up in slippers ----------
export const human=new THREE.Group();house.add(human);human.visible=false;
export const humanLegs=[-1,1].map(s=>{const g=new THREE.Group();g.position.set(s*.34,1.9,0);human.add(g);cyl(.24,.2,1.75,'#45607f',0,-.9,0,g);box(.46,.24,.8,'#d9798f',0,-1.78,.18,g);ball(.12,'#fff',0,-1.64,.52,g);return g});
cyl(.52,.62,1.7,'#e3b04b',0,2.7,0,human);ball(.42,'#e8b796',0,3.95,0,human);ball(.45,'#6b4a30',0,4.12,-.08,human);for(const s of [-1,1]){ball(.05,'#222',s*.15,3.98,.39,human);const a=cyl(.13,.11,1.4,'#e3b04b',s*.68,2.7,0,human);a.rotation.z=s*.2}
// turn blocking scenery see-through
export function updateFaders(from,to,under,dt){
 for(const f of faders){let t0=0,t1=1,hit=true;
  for(const [k,lo,hi] of [['x',f.x0,f.x1],['y',f.y0,f.y1],['z',f.z0,f.z1]]){const d=to[k]-from[k];if(Math.abs(d)<1e-6){if(from[k]<lo||from[k]>hi)hit=false}else{let a=(lo-.15-from[k])/d,b=(hi+.15-from[k])/d;if(a>b)[a,b]=[b,a];t0=Math.max(t0,a);t1=Math.min(t1,b)}}
  const want=hit&&t0<t1&&t0<.97?.16:1;if(Math.abs(want-f.a)<.01)continue;f.a+=(want-f.a)*Math.min(1,dt*12);if(Math.abs(want-f.a)<.02)f.a=want;
  f.g.traverse(o=>{if(o.material){o.material.transparent=f.a<1;o.material.opacity=f.a;o.material.depthWrite=f.a>.6}})}
}
// everything above the floor that the cat is hiding beneath also fades
export const covers=[];
for(const s of solids)if(s.indoor&&['sofa','bed'].includes(s.name))covers.push(s);
export function fadeCovers(p){for(const s of covers){const under=p.y<.3&&p.x>s.x0&&p.x<s.x1&&p.z>s.z0&&p.z<s.z1;if(under===!!s.under)continue;s.under=under;
 house.children.forEach(o=>{if(o.isMesh&&o.position.y>.55&&o.position.x>s.x0-.1&&o.position.x<s.x1+.1&&o.position.z>s.z0-.1&&o.position.z<s.z1+.1){o.material.transparent=under;o.material.opacity=under?.28:1;o.material.depthWrite=!under}})}}
