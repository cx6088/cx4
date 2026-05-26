import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.164.1/build/three.module.js';
import { CONFIG } from '../shared/config.js';

const $=id=>document.getElementById(id);
const game=$('game'), menu=$('menu'), modeSel=$('modeSel'), kitSel=$('kitSel'), playBtn=$('playBtn');
const hpBar=$('hpBar'), hpText=$('hpText'), modeText=$('modeText'), playersText=$('playersText'), timerText=$('timerText'), kitText=$('kitText'), matText=$('matText'), hotbar=$('hotbar'), notice=$('notice'), craftPanel=$('craft'), craftList=$('craftList'), death=$('death');
Object.entries(CONFIG.KITS).forEach(([id,k])=>kitSel.add(new Option(k.name,id)));

const scene=new THREE.Scene(); scene.background=new THREE.Color(0x79b8ff); scene.fog=new THREE.Fog(0x79b8ff,45,145);
const camera=new THREE.PerspectiveCamera(76,innerWidth/innerHeight,.08,900);
const renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'}); renderer.setSize(innerWidth,innerHeight); renderer.setPixelRatio(Math.min(devicePixelRatio,1.5)); renderer.shadowMap.enabled=true; renderer.shadowMap.type=THREE.PCFSoftShadowMap; game.appendChild(renderer.domElement);
const hemi=new THREE.HemisphereLight(0xbfdfff,0x2b3b20,1.25); scene.add(hemi); const sun=new THREE.DirectionalLight(0xfff5df,2.1); sun.position.set(60,90,25); sun.castShadow=true; sun.shadow.mapSize.set(2048,2048); scene.add(sun);
const sky=new THREE.Mesh(new THREE.SphereGeometry(360,32,16),new THREE.MeshBasicMaterial({color:0x8fc9ff,side:THREE.BackSide})); scene.add(sky);

const mats={1:new THREE.MeshStandardMaterial({color:0x45b848,roughness:.85}),2:new THREE.MeshStandardMaterial({color:0x8b5a32,roughness:.9}),3:new THREE.MeshStandardMaterial({color:0x777b83,roughness:.82}),4:new THREE.MeshStandardMaterial({color:0x9b6333,roughness:.8}),5:new THREE.MeshStandardMaterial({color:0x228d43,roughness:.75,transparent:true,opacity:.94}),6:new THREE.MeshStandardMaterial({color:0xdac77b,roughness:.9}),7:new THREE.MeshStandardMaterial({color:0x7dd3fc,roughness:.22,metalness:.1,emissive:0x123344}),8:new THREE.MeshStandardMaterial({color:0x1f2937,roughness:.7}),9:new THREE.MeshStandardMaterial({color:0xf59e0b,roughness:.7}),10:new THREE.MeshStandardMaterial({color:0x22c55e,emissive:0x0d6b2c,roughness:.35})};
const cubeGeo=new THREE.BoxGeometry(1,1,1), playerGeo=new THREE.CapsuleGeometry(.36,1.05,5,10), arrowGeo=new THREE.ConeGeometry(.08,.55,10), bombGeo=new THREE.SphereGeometry(.18,12,8);
const terrain=new Map(), editMeshes=new Map(), instanced=[]; const dummy=new THREE.Object3D(); const raycaster=new THREE.Raycaster();
const remotes=new Map(), projectiles=new Map();
let ws=null,myId='local',mode='parkour',kit='warrior',brStartedAt=Date.now(),brFightStarted=false,pointer=false,lastSend=0,lastUse=0,selected=0;
const player={pos:new THREE.Vector3(0,CONFIG.RESPAWN_Y,0),vel:new THREE.Vector3(),yaw:0,pitch:0,grounded:false,hp:100,maxHp:100,alive:true,pvp:true,inventory:['wood_sword','heal_small','blocks_wood'],materials:{wood:0,stone:0,leaf:0,crystal:0},speedUntil:0};
const keys=new Set();
function key(x,y,z){return `${x},${y},${z}`} function parse(k){return k.split(',').map(Number)} function getB(x,y,z){return terrain.get(key(x,y,z))||0}
function h(x,z){return Math.floor(4+2.8*Math.sin(x*.13)+2.2*Math.cos(z*.17)+1.2*Math.sin((x-z)*.09))}
function setLocalBlock(x,y,z,t,edited=true){const kk=key(x,y,z); if(t===0){terrain.delete(kk); const m=editMeshes.get(kk); if(m){scene.remove(m);editMeshes.delete(kk)}; return;} terrain.set(kk,t); if(edited){let m=editMeshes.get(kk); if(!m){m=new THREE.Mesh(cubeGeo,mats[t]||mats[3]); m.castShadow=m.receiveShadow=true; m.userData.block={x,y,z}; scene.add(m); editMeshes.set(kk,m)} m.material=mats[t]||mats[3]; m.position.set(x+.5,y+.5,z+.5);}}
function buildTerrain(){ terrain.clear(); editMeshes.forEach(m=>scene.remove(m)); editMeshes.clear(); instanced.forEach(m=>scene.remove(m)); instanced.length=0; const buckets={}; const S= mode==='parkour'?16:CONFIG.WORLD_SIZE; for(let x=-S;x<=S;x++)for(let z=-S;z<=S;z++){const hh=h(x,z); for(let y=0;y<=hh;y++){let t=y===hh?1:y>hh-3?2:3; if(hh<4&&y===hh)t=6; terrain.set(key(x,y,z),t); (buckets[t]??=[]).push([x,y,z]);} if(Math.random()<.025&&hh>4&&mode!=='parkour') tree(x,hh+1,z,buckets); if(mode==='br'&&Math.random()<.018){terrain.set(key(x,hh+1,z),7); (buckets[7]??=[]).push([x,hh+1,z]);}}
  if(mode==='parkour') makeParkour(buckets);
  Object.entries(buckets).forEach(([t,arr])=>{const mesh=new THREE.InstancedMesh(cubeGeo,mats[t],arr.length); mesh.castShadow=mesh.receiveShadow=true; arr.forEach((p,i)=>{dummy.position.set(p[0]+.5,p[1]+.5,p[2]+.5); dummy.updateMatrix(); mesh.setMatrixAt(i,dummy.matrix);}); mesh.instanceMatrix.needsUpdate=true; scene.add(mesh); instanced.push(mesh);}); }
function tree(x,y,z,b){for(let i=0;i<4;i++){terrain.set(key(x,y+i,z),4);(b[4]??=[]).push([x,y+i,z])} for(let dx=-2;dx<=2;dx++)for(let dz=-2;dz<=2;dz++)for(let dy=2;dy<=4;dy++)if(Math.abs(dx)+Math.abs(dz)+Math.random()<4){terrain.set(key(x+dx,y+dy,z+dz),5);(b[5]??=[]).push([x+dx,y+dy,z+dz])}}
function makeParkour(b){ for(let i=0;i<65;i++){let x=Math.round(Math.sin(i*.72)*7+i*.55), z=Math.round(Math.cos(i*.61)*8), y=9+Math.floor(i/7); const t=i===64?10:9; terrain.set(key(x,y,z),t); (b[t]??=[]).push([x,y,z]); if(i%9===0){terrain.set(key(x,y+1,z),7);(b[7]??=[]).push([x,y+1,z]);}} player.pos.set(0,11,0); }
function rebuild(){ buildTerrain(); }

function connect(){try{ws=new WebSocket(`${location.protocol==='https:'?'wss':'ws'}://${location.host}`); ws.onopen=()=>{}; ws.onmessage=e=>handle(JSON.parse(e.data)); ws.onclose=()=>msg('Offline/singleplayer if server is sleeping.');}catch{msg('Offline mode');}}
connect();
function send(o){if(ws&&ws.readyState===1)ws.send(JSON.stringify(o));}
function handle(m){ if(m.type==='welcome'){myId=m.id;brStartedAt=m.brStartedAt;brFightStarted=m.brFightStarted;(m.blocks||[]).forEach(([kk,t])=>{const [x,y,z]=parse(kk); setLocalBlock(x,y,z,t,true)});} if(m.type==='selfState'){applySelf(m.player)} if(m.type==='roomPlayers'){remotes.forEach(r=>scene.remove(r.mesh));remotes.clear();m.players.forEach(upsert)} if(m.type==='joined'||m.type==='moved'||m.type==='playerState')upsert(m.player); if(m.type==='left')removeRemote(m.id); if(m.type==='damaged'){player.hp=m.hp;player.alive=m.alive;updateHud();} if(m.type==='projectileSpawn')proj(m.projectile); if(m.type==='projectiles')(m.projectiles||[]).forEach(proj); if(m.type==='projectileRemove')remProj(m.id); if(m.type==='blockEdit')setLocalBlock(m.x,m.y,m.z,m.block,true); if(m.type==='brFight'){brFightStarted=true; msg('Fight phase started!');} if(m.type==='notice')msg(m.text); }
function applySelf(p){Object.assign(player,{hp:p.hp,maxHp:p.maxHp,alive:p.alive,pvp:p.pvp,inventory:p.inventory,materials:p.materials}); kit=p.kit; player.pos.set(p.x,p.y,p.z); selected=Math.min(selected,player.inventory.length-1); updateHud();}
function upsert(p){ if(!p||p.id===myId)return; let r=remotes.get(p.id); if(!r){const mesh=new THREE.Mesh(playerGeo,new THREE.MeshStandardMaterial({color:p.mode==='br'?0xef4444:0x60a5fa,roughness:.55})); mesh.castShadow=true; scene.add(mesh); r={mesh,data:p}; remotes.set(p.id,r)} r.data=p; r.mesh.position.set(p.x,p.y+.9,p.z); r.mesh.rotation.y=p.yaw; r.mesh.visible=p.alive; updateHud();}
function removeRemote(id){const r=remotes.get(id); if(r)scene.remove(r.mesh); remotes.delete(id); updateHud();}
function proj(a){if(!a)return; let m=projectiles.get(a.id); if(!m){m=new THREE.Mesh(a.kind==='bomb'?bombGeo:arrowGeo,new THREE.MeshStandardMaterial({color:a.kind==='bomb'?0x111827:0x111111})); scene.add(m); projectiles.set(a.id,m)} m.position.set(a.x,a.y,a.z); m.lookAt(a.x+a.vx,a.y+a.vy,a.z+a.vz)} function remProj(id){const m=projectiles.get(id); if(m)scene.remove(m); projectiles.delete(id)}

function startGame(){
  try{
    mode=modeSel.value;
    kit=kitSel.value;
    menu.classList.add('hidden');
    death.classList.add('hidden');
    rebuild();
    send({type:'joinMode',mode,kit});
    if(mode==='parkour'){
      Object.assign(player,{hp:100,maxHp:100,alive:true,inventory:['wood_sword','heal_small','blocks_wood'],materials:{wood:0,stone:0,leaf:0,crystal:0}});
      player.pos.set(0,11,0);
    }
    updateHud();
    msg('Game started. Click the screen once to lock mouse.');
    renderer.domElement.focus?.();
  }catch(err){
    console.error('Start failed:', err);
    msg('Start failed: '+err.message);
    menu.classList.remove('hidden');
  }
}
playBtn.addEventListener('click', startGame);

$('respawnBtn').onclick=()=>send({type:'respawn'});
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth,innerHeight)});
renderer.domElement.onclick=()=>renderer.domElement.requestPointerLock?.().catch?.(()=>{});
document.addEventListener('pointerlockchange',()=>pointer=document.pointerLockElement===renderer.domElement);
document.addEventListener('mousemove',e=>{if(!pointer||!player.alive)return; player.yaw-=e.movementX*.002; player.pitch-=e.movementY*.002; player.pitch=Math.max(-1.52,Math.min(1.52,player.pitch));});
document.addEventListener('keydown',e=>{keys.add(e.code); if(e.code.startsWith('Digit')){const n=Number(e.code.slice(5))-1; if(n>=0&&n<9)selected=n;} if(e.code==='KeyC')craftPanel.classList.toggle('hidden'); if(e.code==='KeyR'&&!player.alive)send({type:'respawn'}); updateHud();}); document.addEventListener('keyup',e=>keys.delete(e.code)); document.addEventListener('contextmenu',e=>e.preventDefault()); document.addEventListener('mousedown',e=>{if(!pointer||!player.alive)return; if(e.button===0)useOrBreak(); if(e.button===2)placeBlock();});
function dir(){const d=new THREE.Vector3(0,0,-1); d.applyEuler(new THREE.Euler(player.pitch,player.yaw,0,'YXZ')); return d.normalize();}
function item(){return CONFIG.ITEMS[player.inventory[selected]]||CONFIG.ITEMS.fist}
function useOrBreak(){const it=item(); if(it.type==='block'){breakBlock(); return;} if(it.type==='heal'||it.type==='buff'){send({type:'useItem'}); if(it.type==='heal'){player.hp=Math.min(player.maxHp,player.hp+it.amount); player.inventory.splice(selected,1)} updateHud(); return;} if(it.type==='melee'||it.type==='shield'){let best=null,bd=99; remotes.forEach((r,id)=>{const d=r.mesh.position.distanceTo(camera.position); if(d<bd){bd=d;best=id}}); send({type:'useItem',targetId:best});} if(it.type==='ranged'||it.type==='bomb'){const v=dir().multiplyScalar(it.speed||18); send({type:'useItem',vx:v.x,vy:v.y,vz:v.z});} }
function blockHits(){raycaster.set(camera.position,dir()); return raycaster.intersectObjects([...instanced,...editMeshes.values()],false);}
function breakBlock(){const hit=blockHits()[0]; if(hit&&hit.distance<6){let p=hit.object.userData?.block; if(!p){const pos=new THREE.Vector3().copy(hit.point).add(hit.face.normal.clone().multiplyScalar(-.03)); p={x:Math.floor(pos.x),y:Math.floor(pos.y),z:Math.floor(pos.z)}} const t=getB(p.x,p.y,p.z); if(t===4)send({type:'collect',material:'wood'}); else if(t===5)send({type:'collect',material:'leaf'}); else if(t===7)send({type:'collect',material:'crystal'}); else if(t===3||t===8)send({type:'collect',material:'stone'}); setLocalBlock(p.x,p.y,p.z,0,true); send({type:'blockEdit',x:p.x,y:p.y,z:p.z,block:0}); updateHud();}}
function placeBlock(){const it=item(); if(it.type!=='block')return; const hit=blockHits()[0]; if(hit&&hit.distance<6){let p=hit.object.userData?.block; if(!p){const pos=new THREE.Vector3().copy(hit.point).add(hit.face.normal.clone().multiplyScalar(-.03)); p={x:Math.floor(pos.x),y:Math.floor(pos.y),z:Math.floor(pos.z)}} const n=hit.face.normal, x=p.x+Math.round(n.x), y=p.y+Math.round(n.y), z=p.z+Math.round(n.z); setLocalBlock(x,y,z,it.block,true); send({type:'blockEdit',x,y,z,block:it.block});}}
function collision(pos){const minX=Math.floor(pos.x-CONFIG.PLAYER_RADIUS),maxX=Math.floor(pos.x+CONFIG.PLAYER_RADIUS),minY=Math.floor(pos.y),maxY=Math.floor(pos.y+CONFIG.PLAYER_HEIGHT),minZ=Math.floor(pos.z-CONFIG.PLAYER_RADIUS),maxZ=Math.floor(pos.z+CONFIG.PLAYER_RADIUS); for(let x=minX;x<=maxX;x++)for(let y=minY;y<=maxY;y++)for(let z=minZ;z<=maxZ;z++)if(getB(x,y,z))return true; return false;}
function physics(dt){if(!player.alive)return; const kd=CONFIG.KITS[kit]||CONFIG.KITS.warrior; const boost=Date.now()<player.speedUntil?3:0; const sp=(keys.has('ShiftLeft')?CONFIG.SPRINT_SPEED:CONFIG.MOVE_SPEED)+(kd.speedBonus||0)+boost; const forward=new THREE.Vector3(-Math.sin(player.yaw),0,-Math.cos(player.yaw)); const right=new THREE.Vector3(Math.cos(player.yaw),0,-Math.sin(player.yaw)); const wish=new THREE.Vector3(); if(keys.has('KeyW'))wish.add(forward); if(keys.has('KeyS'))wish.sub(forward); if(keys.has('KeyD'))wish.add(right); if(keys.has('KeyA'))wish.sub(right); if(wish.lengthSq())wish.normalize().multiplyScalar(sp); player.vel.x=wish.x; player.vel.z=wish.z; player.vel.y-=CONFIG.GRAVITY*dt; if(keys.has('Space')&&player.grounded){player.vel.y=CONFIG.JUMP_FORCE; player.grounded=false} const tx=player.pos.clone(); tx.x+=player.vel.x*dt; if(!collision(tx))player.pos.x=tx.x; const tz=player.pos.clone(); tz.z+=player.vel.z*dt; if(!collision(tz))player.pos.z=tz.z; const ty=player.pos.clone(); ty.y+=player.vel.y*dt; if(!collision(ty)){player.pos.y=ty.y; player.grounded=false}else{player.grounded=player.vel.y<0; player.vel.y=0} if(player.pos.y<-30){player.hp=0;player.alive=false;updateHud()}}
function sync(){const now=performance.now(); if(now-lastSend<45)return; lastSend=now; send({type:'move',x:player.pos.x,y:player.pos.y,z:player.pos.z,yaw:player.yaw,pitch:player.pitch,selected});}
function updateHud(){hpBar.style.width=`${Math.max(0,100*player.hp/player.maxHp)}%`; hpText.textContent=`HP: ${player.hp}/${player.maxHp}`; modeText.textContent=`Mode: ${mode}`; playersText.textContent=`Players: ${mode==='parkour'?1:remotes.size+1}`; kitText.textContent=`Kit: ${(CONFIG.KITS[kit]||{}).name||kit} | Item: ${item().name}`; matText.textContent=`Materials: wood ${player.materials.wood||0}, stone ${player.materials.stone||0}, leaf ${player.materials.leaf||0}, crystal ${player.materials.crystal||0}`; hotbar.className='hotbar'; hotbar.innerHTML=''; player.inventory.slice(0,9).forEach((id,i)=>{const d=document.createElement('div');d.className='slot '+(i===selected?'active':'');d.textContent=`${i+1}\n${(CONFIG.ITEMS[id]||{}).name||id}`;hotbar.appendChild(d)}); death.classList.toggle('hidden',player.alive); renderCraft();}
function renderCraft(){craftList.innerHTML=''; Object.entries(CONFIG.CRAFTS).forEach(([id,rec])=>{const ok=Object.entries(rec).every(([m,c])=>(player.materials[m]||0)>=c); const b=document.createElement('button'); b.className='craftBtn '+(ok?'good':''); b.textContent=`${CONFIG.ITEMS[id].name}: `+Object.entries(rec).map(([m,c])=>`${m}×${c}`).join(', '); b.onclick=()=>send({type:'craft',item:id}); craftList.appendChild(b);});}
function msg(t){notice.textContent=t; setTimeout(()=>{if(notice.textContent===t)notice.textContent=''},3000)}
let last=performance.now(); function loop(now){const dt=Math.min(.05,(now-last)/1000); last=now; physics(dt); camera.position.set(player.pos.x,player.pos.y+1.62,player.pos.z); camera.rotation.order='YXZ'; camera.rotation.y=player.yaw; camera.rotation.x=player.pitch; sync(); if(mode==='br'){const left=Math.max(0,CONFIG.BR_PEACE_SECONDS-Math.floor((Date.now()-brStartedAt)/1000)); timerText.textContent=brFightStarted?'Fight phase!':`Peace: ${Math.floor(left/60)}:${String(left%60).padStart(2,'0')}`;}else timerText.textContent=''; renderer.render(scene,camera); requestAnimationFrame(loop)}
rebuild(); updateHud(); requestAnimationFrame(loop);
