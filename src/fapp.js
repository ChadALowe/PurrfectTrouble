import {THREE,OrbitControls,root,cat,B,I,nv,idx} from './fluffy.js';
// ---------- animation clips (baked keyframes, usable in a game engine) ----------
const TAU=Math.PI*2;
function bake(name,dur,fn){
 const N=48,times=[],data={},hy=[];
 for(let f=0;f<=N;f++){const t=f/N;times.push(t*dur);const r={},o={y:0};fn(t,(n,x=0,y=0,z=0)=>r[n]=[x,y,z],o);
  for(const b of B){const e=r[b.name]||[0,0,0];(data[b.name]??=[]).push(...new THREE.Quaternion().setFromEuler(new THREE.Euler(...e)).toArray())}
  hy.push(B[0].userData.rest.x,B[0].userData.rest.y+o.y,B[0].userData.rest.z)}
 const tr=B.map(b=>new THREE.QuaternionKeyframeTrack(b.name+'.quaternion',times,data[b.name]));
 tr.push(new THREE.VectorKeyframeTrack('hips.position',times,hy));
 return new THREE.AnimationClip(name,dur,tr);
}
B[0].userData.rest=B[0].position.clone();
const sin=Math.sin,cos=Math.cos;
function tail(r,t,amp,speed=1,lift=0){for(let i=0;i<6;i++)r('tail'+i,lift*(i?.2:1),sin(TAU*t*speed-i*.55)*amp,0)}
function gait(stride,lift,bob,phases,lean){return (t,r,o)=>{
 for(const [leg,ph] of Object.entries(phases)){
  const u=(t+ph)%1,front=leg.startsWith('front'),s=leg.slice(-1),a=TAU*u;
  const swing=-cos(a)*stride, up=Math.max(0,sin(a-Math.PI))*lift; // forward swing during second half
  const sw=u<.5? stride*(-1+4*u) : stride*cos((u-.5)*TAU);
  if(front){r('frontUpper'+s,sw-up*.25);r('frontLower'+s,-up*.15+0);r('frontPaw'+s,up*1.1)}
  else{r('hindUpper'+s,sw-up*.35);r('hindLower'+s,up*.7);r('hindHock'+s,-up*.6);r('hindPaw'+s,up*.5)}
 }
 o.y=bob*sin(TAU*t*2);r('spine',0,sin(TAU*t)*.035,0);r('chest',lean*sin(TAU*t*2),-sin(TAU*t)*.035,0);
 r('neck',.04*sin(TAU*t*2+1));r('head',-.04*sin(TAU*t*2+1));tail(r,t,.12,1,.15);
}}
const clips=[
 bake('Idle',4,(t,r,o)=>{o.y=.006*sin(TAU*t*2);r('chest',.018*sin(TAU*t*2));
  r('neck',.02*sin(TAU*t));r('head',.03*sin(TAU*t*2),.35*sin(TAU*t),.06*sin(TAU*t));
  const tw=Math.max(0,sin(TAU*t*3))**12;r('earL',0,0,-.22*tw);tail(r,t,.2,1)}),
 bake('Walk',1.15,gait(.34,.8,.012,{hindL:0,frontL:.75,hindR:.5,frontR:.25},.015)),
 bake('Trot',.65,gait(.43,1.05,.025,{hindL:0,frontR:0,hindR:.5,frontL:.5},.03)),
];
// ---------- viewer ----------
const ren=new THREE.WebGLRenderer({antialias:true,canvas:document.getElementById('c')});
ren.setPixelRatio(Math.min(devicePixelRatio,1.25));ren.shadowMap.enabled=true;
const scene=new THREE.Scene();scene.background=new THREE.Color('#aab4bb');
const cam=new THREE.PerspectiveCamera(35,1,.05,50);
const ctl=new OrbitControls(cam,ren.domElement);ctl.target.set(0,.75,0);ctl.enableDamping=true;ctl.minDistance=1;ctl.maxDistance=9;
scene.add(new THREE.HemisphereLight('#f4f8ff','#776655',2.3));const rim=new THREE.DirectionalLight('#cfe0ff',1.6);rim.position.set(-3,2,-3);scene.add(rim);
const sun=new THREE.DirectionalLight('#fff4e6',2);sun.position.set(2,4,3);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);
Object.assign(sun.shadow.camera,{left:-2,right:2,top:2,bottom:-2});sun.shadow.normalBias=.03;scene.add(sun);
const floor=new THREE.Mesh(new THREE.CircleGeometry(2.6,64),new THREE.MeshStandardMaterial({color:'#d9d6cf',roughness:1}));
floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor,root);cat.castShadow=true;
const helper=new THREE.SkeletonHelper(root);helper.visible=false;helper.material.depthTest=false;scene.add(helper);
const mixer=new THREE.AnimationMixer(root);let cur;
function play(n){const a=mixer.clipAction(clips.find(c=>c.name===n));if(a===cur)return;a.reset().play();if(cur)a.crossFadeFrom(cur,.35,false);cur=a;
 document.querySelectorAll('[data-a]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.a===n))}
document.querySelectorAll('[data-a]').forEach(b=>b.onclick=()=>play(b.dataset.a));
function view(x,y,z){const k=innerWidth<innerHeight?1.35:1;cam.position.set(x*k,(y-.75)*k+.75,z*k);ctl.target.set(0,.75,0)}
document.getElementById('bones').onclick=e=>{helper.visible=!helper.visible;e.target.setAttribute('aria-pressed',helper.visible)};
document.getElementById('wire').onclick=e=>{cat.material.wireframe=!cat.material.wireframe;root.children.forEach(o=>{if(o.name.startsWith('Fur'))o.visible=o.userData.on&&!cat.material.wireframe});e.target.setAttribute('aria-pressed',cat.material.wireframe)};
document.getElementById('front').onclick=()=>view(0,1.2,4);
document.getElementById('side').onclick=()=>view(4.2,1.1,0);
function size(){ren.setSize(innerWidth,innerHeight,false);cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()}
addEventListener('resize',size);size();view(2.5,1.7,3.1);play('Idle');
document.getElementById('info').textContent=`${nv.toLocaleString()} body vertices · ${B.length} bones`;
const fur=root.children.filter(o=>o.name.startsWith('Fur'));
const LEVELS=[['Fur: high',8],['Fur: low',4],['Fur: off',0]];let level=0,chosen=false;
function setFur(i){level=i;const n=LEVELS[i][1];fur.forEach((o,k)=>{o.userData.on=k<n;o.visible=k<n&&!cat.material.wireframe;if(k<n)o.material.userData.h.value=(k+1)/n});document.getElementById('fur').textContent=LEVELS[i][0]}
document.getElementById('fur').onclick=()=>{chosen=true;setFur((level+1)%3)};setFur(0);
// drop the fur level automatically if the device can't keep up
let frames=0,since=performance.now();
function watch(){frames++;const now=performance.now();if(now-since>2500){if(!chosen&&!document.hidden&&frames/(now-since)*1000<28&&level<2)setFur(level+1);frames=0;since=now}}
const clock=new THREE.Clock();
ren.setAnimationLoop(()=>{watch();mixer.update(Math.min(clock.getDelta(),.05));ctl.update();ren.render(scene,cam)});
window.dbg={view,play,mixer,helper,clips,scene,freeze(t){ren.setAnimationLoop(()=>{ctl.update();ren.render(scene,cam)});mixer.setTime(t)}};
