import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer } from 'ws';
import { CONFIG } from '../shared/config.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const app = express();
const server = http.createServer(app);
const wss = new WebSocketServer({ server });
app.use(express.static(path.join(__dirname, '..', 'public')));
app.use('/shared', express.static(path.join(__dirname, '..', 'shared')));

const players = new Map();
const projectiles = new Map();
const blocks = new Map();
let nextProjectileId = 1;
let brStartedAt = Date.now();
let brFightStarted = false;

function k(x,y,z){ return `${x},${y},${z}`; }
function dist(a,b){ const dx=a.x-b.x,dy=a.y-b.y,dz=a.z-b.z; return Math.hypot(dx,dy,dz); }
function spawn(mode='pvp'){
  const r = mode === 'br' ? 34 : 9;
  return { x: Math.random()*r*2-r, y: CONFIG.RESPAWN_Y, z: Math.random()*r*2-r };
}
function safe(p){ return { id:p.id, name:p.name, mode:p.mode, kit:p.kit, x:p.x,y:p.y,z:p.z,yaw:p.yaw,pitch:p.pitch,hp:p.hp,maxHp:p.maxHp,alive:p.alive,pvp:p.pvp,selected:p.selected,inventory:p.inventory,materials:p.materials, armor:p.armor }; }
function send(ws,obj){ if(ws.readyState===1) ws.send(JSON.stringify(obj)); }
function broadcast(obj, filter=()=>true){ const data=JSON.stringify(obj); for(const p of players.values()) if(filter(p)&&p.ws.readyState===1) p.ws.send(data); }
function sameRoom(a,b){ return a.mode === b.mode && (a.mode !== 'single'); }
function kitData(kit){ return CONFIG.KITS[kit] || CONFIG.KITS.warrior; }
function makePlayer(ws,id,mode='pvp',kit='warrior'){
  const kd=kitData(kit), sp=spawn(mode);
  return { id, ws, name:`P-${id.slice(0,4)}`, mode, kit, x:sp.x,y:sp.y,z:sp.z,yaw:0,pitch:0, hp:kd.hp, maxHp:kd.hp, armor:kd.armor, alive:true, pvp:true, selected:0, inventory:[...kd.items], materials:{wood:0,stone:0,leaf:0,crystal:0}, lastUse:0, lastMove:0, speedUntil:0 };
}
function resetForMode(p, mode, kit){ const np=makePlayer(p.ws,p.id,mode,kit); Object.assign(p, np); }
function itemAt(p){ return CONFIG.ITEMS[p.inventory[p.selected]] || CONFIG.ITEMS.fist; }
function applyDamage(attacker,target,amount,reason){
  if(!attacker||!target||!target.alive||attacker.id===target.id||!sameRoom(attacker,target)) return;
  if(attacker.mode==='br' && !brFightStarted) return;
  if(!attacker.pvp || !target.pvp) return;
  const reduced = Math.max(1, Math.round(amount * (100 / (100 + (target.armor||0)))));
  target.hp = Math.max(0, target.hp - reduced);
  if(target.hp<=0) target.alive=false;
  send(target.ws,{type:'damaged', amount:reduced, reason, hp:target.hp, alive:target.alive});
  send(attacker.ws,{type:'hit', targetId:target.id, amount:reduced, hp:target.hp});
  broadcast({type:'playerState', player:safe(target)}, p=>sameRoom(p,target));
}
function consume(p,itemId){ const i=p.inventory.indexOf(itemId); if(i>=0){ p.inventory.splice(i,1); if(p.selected>=p.inventory.length) p.selected=Math.max(0,p.inventory.length-1); return true;} return false; }
function canCraft(p,itemId){ const recipe=CONFIG.CRAFTS[itemId]; if(!recipe) return false; return Object.entries(recipe).every(([m,c])=>(p.materials[m]||0)>=c); }
function craft(p,itemId){ if(!canCraft(p,itemId)) return false; const recipe=CONFIG.CRAFTS[itemId]; for(const [m,c] of Object.entries(recipe)) p.materials[m]-=c; p.inventory.push(itemId); return true; }

wss.on('connection', ws=>{
  const id = crypto.randomUUID();
  const p = makePlayer(ws,id,'pvp','warrior');
  players.set(id,p);
  send(ws,{type:'welcome', id, config:CONFIG, brStartedAt, brFightStarted, players:[...players.values()].filter(q=>sameRoom(q,p)).map(safe), blocks:[...blocks.entries()]});
  broadcast({type:'joined', player:safe(p)}, q=>q.id!==id && sameRoom(q,p));

  ws.on('message', raw=>{
    let msg; try{ msg=JSON.parse(raw.toString()); }catch{return;}
    const me=players.get(id); if(!me) return;
    if(msg.type==='joinMode'){
      broadcast({type:'left', id:me.id}, q=>q.id!==me.id && sameRoom(q,me));
      resetForMode(me, msg.mode==='br'?'br':msg.mode==='parkour'?'single':'pvp', CONFIG.KITS[msg.kit]?msg.kit:'warrior');
      if(me.mode==='br' && Date.now()-brStartedAt > CONFIG.BR_PEACE_SECONDS*1000){ brStartedAt=Date.now(); brFightStarted=false; }
      send(ws,{type:'selfState', player:safe(me), brStartedAt, brFightStarted});
      send(ws,{type:'roomPlayers', players:[...players.values()].filter(q=>sameRoom(q,me)).map(safe)});
      broadcast({type:'joined', player:safe(me)}, q=>q.id!==me.id && sameRoom(q,me));
    }
    if(msg.type==='move'){
      me.x=Number(msg.x)||me.x; me.y=Number(msg.y)||me.y; me.z=Number(msg.z)||me.z; me.yaw=Number(msg.yaw)||0; me.pitch=Number(msg.pitch)||0; me.selected=Number.isInteger(msg.selected)?msg.selected:me.selected;
      broadcast({type:'moved', player:safe(me)}, q=>q.id!==me.id && sameRoom(q,me));
    }
    if(msg.type==='togglePvp'){ me.pvp=!!msg.pvp; broadcast({type:'playerState', player:safe(me)}, q=>sameRoom(q,me)); }
    if(msg.type==='useItem'){
      const now=Date.now(); const item=itemAt(me); if(now-me.lastUse < (item.cooldown||250) || !me.alive) return; me.lastUse=now;
      if(item.type==='heal'){ me.hp=Math.min(me.maxHp, me.hp+item.amount); consume(me, me.inventory[me.selected]); send(ws,{type:'selfState', player:safe(me)}); broadcast({type:'playerState', player:safe(me)}, q=>sameRoom(q,me)); }
      if(item.type==='buff'){ me.speedUntil=now+(item.seconds||5)*1000; consume(me, me.inventory[me.selected]); send(ws,{type:'selfState', player:safe(me)}); }
      if(item.type==='melee' || item.type==='shield'){
        const target=players.get(msg.targetId); if(target && dist(me,target) < (item.range||2.5)+0.9) applyDamage(me,target,item.damage||5,item.name);
      }
      if(item.type==='ranged' || item.type==='bomb'){
        const pr={ id:nextProjectileId++, ownerId:me.id, mode:me.mode, kind:item.type, damage:item.damage, x:me.x,y:me.y+1.45,z:me.z, vx:Number(msg.vx)||0, vy:Number(msg.vy)||0, vz:Number(msg.vz)||0, born:now };
        projectiles.set(pr.id,pr); broadcast({type:'projectileSpawn', projectile:pr}, q=>sameRoom(q,me));
      }
    }
    if(msg.type==='collect'){
      const mat = ['wood','stone','leaf','crystal'].includes(msg.material) ? msg.material : 'stone';
      me.materials[mat]=(me.materials[mat]||0)+1; send(ws,{type:'selfState', player:safe(me)});
    }
    if(msg.type==='craft'){
      if(craft(me,msg.item)) send(ws,{type:'selfState', player:safe(me)}); else send(ws,{type:'notice', text:'Not enough materials'});
    }
    if(msg.type==='blockEdit'){
      const x=msg.x|0,y=msg.y|0,z=msg.z|0,type=msg.block|0; const key=k(x,y,z);
      if(type===0) blocks.delete(key); else blocks.set(key,type);
      broadcast({type:'blockEdit', x,y,z,block:type}, q=>sameRoom(q,me));
    }
    if(msg.type==='respawn'){
      const kd=kitData(me.kit), sp=spawn(me.mode); me.x=sp.x; me.y=sp.y; me.z=sp.z; me.hp=kd.hp; me.maxHp=kd.hp; me.armor=kd.armor; me.alive=true; me.inventory=[...kd.items];
      send(ws,{type:'selfState', player:safe(me)}); broadcast({type:'playerState', player:safe(me)}, q=>sameRoom(q,me));
    }
  });
  ws.on('close',()=>{ const old=players.get(id); players.delete(id); if(old) broadcast({type:'left',id}, q=>sameRoom(q,old)); });
});

setInterval(()=>{
  const now=Date.now();
  if(!brFightStarted && now-brStartedAt > CONFIG.BR_PEACE_SECONDS*1000){ brFightStarted=true; broadcast({type:'brFight'}); }
  for(const [id,a] of projectiles){
    a.x+=a.vx*0.05; a.y+=a.vy*0.05; a.z+=a.vz*0.05; a.vy-=CONFIG.GRAVITY*0.05*(a.kind==='bomb'?0.65:0.18);
    const owner=players.get(a.ownerId);
    if(owner){ for(const t of players.values()) if(t.id!==owner.id && t.alive && sameRoom(owner,t) && dist(a,{x:t.x,y:t.y+1,z:t.z})<0.85){ applyDamage(owner,t,a.damage,a.kind); projectiles.delete(id); broadcast({type:'projectileRemove', id}, q=>sameRoom(q,owner)); break; } }
    if(now-a.born>4500 || a.y<-20){ projectiles.delete(id); if(owner) broadcast({type:'projectileRemove', id}, q=>sameRoom(q,owner)); }
  }
  broadcast({type:'projectiles', projectiles:[...projectiles.values()]});
}, CONFIG.TICK_MS);

server.listen(CONFIG.PORT,()=>console.log(`Voxel Dominion V2 running on ${CONFIG.PORT}`));
