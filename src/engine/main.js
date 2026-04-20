
// ════════════════════════════════════════════════════
// CONFIG
// ════════════════════════════════════════════════════
const SERVER='http://localhost:3847';
let ws=null,agents=[],messages=[],tasks=[],logs=[];
let cfg={globalKeys:{},settings:{localUrl:'http://localhost:11434'}};
let selId=null,curTab='det',pendingImg=null;
let animTick=0,chars={},hoverId=null;
let dlgTimeout=null;

const PROV={
  claude:{label:'Anthropic Claude',models:['claude-opus-4-5-20251101','claude-sonnet-4-5-20251022','claude-haiku-4-5-20251001']},
  openai:{label:'OpenAI',models:['gpt-4o','gpt-4o-mini','gpt-4-turbo','o3-mini']},
  gemini:{label:'Google Gemini',models:['gemini-2.0-flash','gemini-1.5-pro','gemini-1.5-flash']},
  openclaw:{label:'OpenClaw (local)',models:['openclaw-pro','openclaw-fast','openclaw-mini']},
  hermes:{label:'Hermes (local)',models:['hermes-3','hermes-2.5','hermes-mini']},
  ollama:{label:'Ollama (local)',models:['llama3','mistral','phi3','qwen2','gemma2']},
};
const EMOJIS=['🤖','🦊','🐼','🐯','🦁','🐺','🐻','🦅','🦋','🐉','⭐','🔥','💎','🎯','⚡','🌙','🔮','🛡️','⚔️','🚀','👑','🧠','🔬','📡','🎨','🎵','📊','🔧','🌀','🏆'];
const ROLES=['Master','Coordinator','Developer','Analyst','Designer','Writer','Researcher','Security','DevOps','PM','QA','Data','Marketing','Support'];
// Departments
const DEPTS={
  management:{label:'Management',color:'#f5c842',bg:'rgba(245,200,66,.07)',border:'rgba(245,200,66,.3)'},
  engineering:{label:'Engineering',color:'#5a9cf5',bg:'rgba(90,156,245,.07)',border:'rgba(90,156,245,.3)'},
  creative:{label:'Creative',color:'#f57ab8',bg:'rgba(245,122,184,.07)',border:'rgba(245,122,184,.3)'},
  research:{label:'Research',color:'#3dd4c4',bg:'rgba(61,212,196,.07)',border:'rgba(61,212,196,.3)'},
  security:{label:'Security',color:'#52d68a',bg:'rgba(82,214,138,.07)',border:'rgba(82,214,138,.3)'},
  ops:{label:'Operations',color:'#f5925a',bg:'rgba(245,146,90,.07)',border:'rgba(245,146,90,.3)'},
};

// ── Default Agents ──────────────────────────────────
agents=[
  {id:'a1',name:'GOLDI',role:'Master',emoji:'👑',provider:'claude',model:'claude-haiku-4-5-20251001',apikey:'',status:'busy',level:'master',parentId:null,color:'#f5c842',dept:'management',desc:'總指揮，調度所有 Agent',history:[]},
  {id:'a2',name:'ROBO',role:'Developer',emoji:'🤖',provider:'claude',model:'claude-haiku-4-5-20251001',apikey:'',status:'busy',level:'sub',parentId:'a1',color:'#5a9cf5',dept:'engineering',desc:'自動化與系統開發',history:[]},
  {id:'a3',name:'WINDY',role:'Researcher',emoji:'🦅',provider:'openai',model:'gpt-4o-mini',apikey:'',status:'thinking',level:'sub',parentId:'a1',color:'#3dd4c4',dept:'research',desc:'市場調查與情報收集',history:[]},
  {id:'a4',name:'CHAI',role:'Writer',emoji:'🎨',provider:'claude',model:'claude-haiku-4-5-20251001',apikey:'',status:'idle',level:'sub',parentId:'a1',color:'#f57ab8',dept:'creative',desc:'內容創作與文案',history:[]},
  {id:'a5',name:'COLLIE',role:'Coordinator',emoji:'⭐',provider:'openclaw',model:'openclaw-pro',apikey:'',status:'busy',level:'sub',parentId:'a1',color:'#facc15',dept:'management',desc:'OpenClaw 隊協調',history:[]},
  {id:'a6',name:'DOBI',role:'Security',emoji:'🛡️',provider:'gemini',model:'gemini-2.0-flash',apikey:'',status:'idle',level:'sub',parentId:'a5',color:'#52d68a',dept:'security',desc:'資安稽核',history:[]},
  {id:'a7',name:'RIIRI',role:'DevOps',emoji:'🔧',provider:'hermes',model:'hermes-3',apikey:'',status:'idle',level:'sub',parentId:'a5',color:'#b87af5',dept:'engineering',desc:'CI/CD 與環境管理',history:[]},
];
tasks=[
  {id:'t1',agentId:'a1',name:'協調今日任務',status:'running',priority:'high'},
  {id:'t2',agentId:'a2',name:'執行備份腳本',status:'done',priority:'medium'},
  {id:'t3',agentId:'a3',name:'市場調查報告',status:'running',priority:'medium'},
  {id:'t4',agentId:'a4',name:'撰寫週報',status:'pending',priority:'low'},
];

// ════════════════════════════════════════════════════
// UTILS
// ════════════════════════════════════════════════════
const ga=id=>agents.find(a=>a.id===id);
const nowt=()=>new Date().toLocaleTimeString('zh-TW',{hour:'2-digit',minute:'2-digit',second:'2-digit'});
function uid(){return'a'+Date.now()+Math.random().toString(36).slice(2,5)}
function addLog(t,type='info'){logs.unshift({text:t,type,time:nowt()});if(logs.length>200)logs.pop();if(curTab==='log')renderLog()}
function stats(){
  document.getElementById('st1').textContent=agents.length;
  document.getElementById('st2').textContent=agents.filter(a=>['busy','thinking'].includes(a.status)).length;
  document.getElementById('st3').textContent=agents.filter(a=>a.status==='idle').length;
  document.getElementById('st4').textContent=messages.length;
}
function bdgClass(p){return{claude:'bdg-claude',openai:'bdg-openai',gemini:'bdg-gemini',openclaw:'bdg-openclaw',hermes:'bdg-hermes',ollama:'bdg-ollama'}[p]||'bdg-ollama'}
function pipClass(s){return{busy:'pip-busy',idle:'pip-idle',thinking:'pip-thinking',offline:'pip-offline'}[s]||'pip-offline'}
function esc(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')}
function shadeHex(c,a){let r=parseInt(c.slice(1,3),16),g=parseInt(c.slice(3,5),16),b=parseInt(c.slice(5,7),16);return`#`+[r,g,b].map(v=>Math.min(255,Math.max(0,v+a)).toString(16).padStart(2,'0')).join('')}

// ════════════════════════════════════════════════════
// WEBSOCKET (optional – graceful fallback)
// ════════════════════════════════════════════════════
function tryWS(){
  try{
    ws=new WebSocket('ws://localhost:3847');
    ws.onopen=()=>{document.getElementById('ws-dot').classList.add('on');document.getElementById('ws-txt').textContent='線上';addLog('本地伺服器已連接','ok')};
    ws.onclose=()=>{document.getElementById('ws-dot').classList.remove('on');document.getElementById('ws-txt').textContent='純前端模式';setTimeout(tryWS,5000)};
    ws.onerror=()=>ws.close();
    ws.onmessage=e=>{
      try{const m=JSON.parse(e.data),a=ga(m.agentId);if(!a)return;
        if(m.type==='agent_thinking'){a.status='thinking';renderSB()}
        else if(m.type==='agent_reply'){a.status='idle';renderSB()}
        else if(m.type==='agent_error')addLog(`[ERR] ${m.agentName}: ${m.error}`,'err');
      }catch(e){}
    };
  }catch(e){}
}

// ════════════════════════════════════════════════════
// TILE MAP  (32×22 tiles, each 32px)
// ════════════════════════════════════════════════════
const TW=32,TH=22,TS=32;
// Tile IDs
const T={floor:0,wall:1,desk:2,bookshelf:3,plant:4,server:5,sofa:6,rug:7,lamp:8,coffee:9,whiteboard:10,wallpic:11,corridor:12,deskchair:13,cabinet:14};

// Full map – warmer colors, more furniture
const MAP=[
//0  1  2  3  4  5  6  7  8  9  10 11 12 13 14 15 16 17 18 19 20 21 22 23 24 25 26 27 28 29 30 31
  [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],//0
  [1,12, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1],//1
  [1, 0, 2, 2,13, 0, 2, 2,13, 1, 0, 3, 3, 0, 0, 0, 1, 0, 2, 2,13, 0, 2, 2, 1, 4, 0, 0, 0, 0, 5, 1],//2
  [1, 0, 2, 2, 0, 0, 2, 2, 0, 1, 0, 3, 3, 0, 0, 0, 1, 0, 2, 2, 0, 0, 2, 2, 1, 0, 0, 0, 0, 0, 5, 1],//3
  [1, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 4, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 8, 0, 0, 0, 1],//4
  [1, 0, 2, 2,13, 0, 2, 2,13, 1, 0, 0, 0, 0, 0, 0, 1, 0, 2, 2,13, 0, 2, 2, 1, 0, 0, 0, 0, 0, 0, 1],//5
  [1, 0, 2, 2, 0, 0, 2, 2, 0, 1, 0,14,14, 0, 0, 0, 1, 0, 2, 2, 0, 0, 2, 2, 1, 0, 0, 0, 0, 0, 0, 1],//6
  [1, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0,14,14, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 6, 6, 0, 6, 6, 0, 1],//7
  [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0, 9, 0, 0, 4, 1],//8
  [1, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],//9
  [1, 0, 2, 2,13, 0, 2, 2,13, 1, 4, 0,10,10, 0, 0, 1, 0, 2, 2,13, 0, 2, 2, 0, 0, 0, 0, 0, 0, 0, 1],//10
  [1, 0, 2, 2, 0, 0, 2, 2, 0, 1, 0, 0,10,10, 0, 0, 1, 0, 2, 2, 0, 0, 2, 2, 0, 0, 0, 0, 0, 0, 0, 1],//11
  [1, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],//12
  [1, 0, 2, 2,13, 0, 2, 2,13, 1, 0, 3, 3, 0, 0, 0, 1, 0, 2, 2,13, 0, 2, 2, 0, 4, 0, 0, 0, 0, 0, 1],//13
  [1, 0, 2, 2, 0, 0, 2, 2, 0, 1, 0, 3, 3, 0, 0, 0, 1, 0, 2, 2, 0, 0, 2, 2, 0, 0, 0, 0, 0, 0, 0, 1],//14
  [1, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 4, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],//15
  [1, 3, 3, 0, 0, 0, 0, 3, 3, 1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 6, 6, 0, 6, 6, 0, 0, 1],//16
  [1, 3, 3, 0, 0, 0, 0, 3, 3, 1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 9, 0, 0, 0, 0, 1],//17
  [1, 0, 0, 0, 0, 8, 0, 0, 0, 1, 0, 5, 0, 0, 0, 5, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 4, 0, 1],//18
  [1, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 5, 0, 0, 0, 5, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],//19
  [1, 0, 7, 7, 7, 7, 7, 7, 0, 1, 0, 0, 0, 0, 0, 0, 1, 0, 7, 7, 7, 7, 7, 0, 0, 0, 0, 0, 0, 0, 0, 1],//20
  [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],//21
];

// Dept zones (tx1,ty1,tx2,ty2, deptId)
const ZONES=[
  {x1:1,y1:1,x2:8,y2:7,dept:'management',label:'Management'},
  {x1:10,y1:1,x2:15,y2:7,dept:'research',label:'Research'},
  {x1:17,y1:1,x2:23,y2:7,dept:'engineering',label:'Engineering'},
  {x1:1,y1:9,x2:8,y2:15,dept:'creative',label:'Creative'},
  {x1:10,y1:9,x2:15,y2:15,dept:'ops',label:'Operations'},
  {x1:17,y1:9,x2:23,y2:15,dept:'security',label:'Security'},
  {x1:25,y1:1,x2:31,y2:20,dept:'lounge',label:'Lounge'},
];

// Walkable check
function walkable(tx,ty){
  if(tx<0||ty<0||tx>=TW||ty>=TH)return false;
  const t=MAP[ty]?.[tx]??1;
  return t===0||t===12||t===7;
}

// Character seat assignments per dept
const SEAT_MAP={
  management:[{tx:2,ty:3},{tx:6,ty:3},{tx:2,ty:6},{tx:6,ty:6}],
  research:[{tx:11,ty:3},{tx:11,ty:6}],
  engineering:[{tx:18,ty:3},{tx:22,ty:3},{tx:18,ty:6},{tx:22,ty:6}],
  creative:[{tx:2,ty:11},{tx:6,ty:11},{tx:2,ty:14},{tx:6,ty:14}],
  security:[{tx:18,ty:11},{tx:22,ty:11}],
  ops:[{tx:11,ty:11},{tx:11,ty:14}],
};

function initChars(){
  const usedSeats={};
  agents.forEach(a=>{
    const dept=a.dept||'management';
    const seats=SEAT_MAP[dept]||SEAT_MAP.management;
    const idx=(usedSeats[dept]||0);
    usedSeats[dept]=(idx+1);
    const seat=seats[idx%seats.length];
    const wx=seat.tx,wy=seat.ty+1; // stand in front of desk
    chars[a.id]={
      x:wx*TS,y:wy*TS,
      tx:wx,ty:wy,
      seatTx:seat.tx,seatTy:seat.ty,
      dir:'down',state:'idle',
      moveTimer:30+Math.floor(Math.random()*120),
      anim:0,speechText:'',speechTimer:0,
      lastStatus:a.status,
    };
  });
}

function moveChars(){
  agents.forEach(a=>{
    const c=chars[a.id];if(!c)return;
    c.anim=(c.anim+1)%16;
    if(c.speechTimer>0)c.speechTimer--;

    // Status change => speech
    if(c.lastStatus!==a.status){
      const m={busy:['開始工作！','Got it!','執行中…'],thinking:['💭 思考中','分析資料…','嗯…'],idle:['休息一下~','Done!','閒置中'],offline:['下線了']};
      const pool=m[a.status]||m.idle;
      c.speechText=pool[Math.floor(Math.random()*pool.length)];c.speechTimer=90;
      c.lastStatus=a.status;
    }

    // Smooth move
    const tx=c.tx*TS,ty=c.ty*TS;
    const dx=tx-c.x,dy=ty-c.y,dist=Math.hypot(dx,dy);
    if(dist>1.5){
      const sp=2.2;c.x+=dx/dist*sp;c.y+=dy/dist*sp;c.state='walk';
      if(Math.abs(dx)>Math.abs(dy))c.dir=dx>0?'right':'left';else c.dir=dy>0?'down':'up';
    }else{c.x=tx;c.y=ty;c.state=a.status==='busy'||a.status==='thinking'?'type':'idle';}

    // Pick new target
    c.moveTimer--;
    if(c.moveTimer<=0){
      c.moveTimer=60+Math.floor(Math.random()*180);
      if(a.status==='offline')return;
      if(a.status==='busy'||a.status==='thinking'){
        c.tx=c.seatTx;c.ty=c.seatTy+1; // return to desk
      }else{
        // Wander in dept zone
        const zone=ZONES.find(z=>z.dept===a.dept);
        if(zone&&Math.random()<.6){
          for(let i=0;i<20;i++){
            const nx=zone.x1+Math.floor(Math.random()*(zone.x2-zone.x1+1));
            const ny=zone.y1+Math.floor(Math.random()*(zone.y2-zone.y1+1));
            if(walkable(nx,ny)){c.tx=nx;c.ty=ny;break;}
          }
        }else{
          // Stay near seat
          for(let i=0;i<20;i++){
            const nx=c.seatTx-1+Math.floor(Math.random()*3);
            const ny=c.seatTy+1+Math.floor(Math.random()*2);
            if(walkable(nx,ny)){c.tx=nx;c.ty=ny;break;}
          }
        }
      }
      // Random speech
      if(Math.random()<.12){
        const task=tasks.find(t=>t.agentId===a.id&&t.status==='running');
        c.speechText=task?task.name.slice(0,18)+'…':{busy:'忙碌中',idle:'Ready',thinking:'分析中'}[a.status]||'…';
        c.speechTimer=80;
      }
    }
  });
}

// ════════════════════════════════════════════════════
// TILE DRAWING – warm pixel art style
// ════════════════════════════════════════════════════
function drawFloor(ctx,x,y){
  // Warm cream tile
  const check=(Math.floor(x/TS)+Math.floor(y/TS))%2;
  ctx.fillStyle=check?'#e8dcc0':'#ddd0a8';
  ctx.fillRect(x,y,TS,TS);
  ctx.strokeStyle='rgba(180,150,90,.25)';ctx.lineWidth=.5;ctx.strokeRect(x+.5,y+.5,TS-1,TS-1);
}
function drawWall(ctx,x,y){
  // Warm beige brick wall
  ctx.fillStyle='#c8b890';ctx.fillRect(x,y,TS,TS);
  // Brick rows
  const row=Math.floor(y/TS)%2;
  for(let r=0;r<2;r++){
    const ry=y+r*16;
    const off=row!==r?0:16;
    for(let bx=x-off;bx<x+TS+16;bx+=32){
      ctx.strokeStyle='rgba(100,80,40,.35)';ctx.lineWidth=1;
      ctx.strokeRect(bx+.5,ry+.5,30,15);
    }
  }
  ctx.strokeStyle='rgba(100,80,40,.2)';ctx.lineWidth=.5;ctx.strokeRect(x,y,TS,TS);
}
function drawTile(ctx,tx,ty,type){
  const x=tx*TS,y=ty*TS;
  switch(type){
    case T.floor: drawFloor(ctx,x,y);break;
    case T.corridor: ctx.fillStyle='#d0c898';ctx.fillRect(x,y,TS,TS);ctx.strokeStyle='rgba(160,130,70,.3)';ctx.lineWidth=.5;ctx.strokeRect(x,y,TS,TS);break;
    case T.wall: drawWall(ctx,x,y);break;

    case T.desk:
      drawFloor(ctx,x,y);
      // Desk top – warm wood
      ctx.fillStyle='#8B6030';ctx.fillRect(x+1,y+2,TS-2,TS-6);
      ctx.fillStyle='#a07040';ctx.fillRect(x+2,y+3,TS-4,3);
      // Monitor
      ctx.fillStyle='#1a1a2e';ctx.fillRect(x+7,y-10,TS-14,12);
      ctx.fillStyle='#111';ctx.fillRect(x+9,y-8,TS-18,8);
      // Screen glow
      const mg=ctx.createLinearGradient(x+9,y-8,x+9+TS-18,y);
      mg.addColorStop(0,'#1e4080');mg.addColorStop(1,'#0a1a40');
      ctx.fillStyle=mg;ctx.fillRect(x+9,y-8,TS-18,8);
      // tiny pixels on screen
      ctx.fillStyle='rgba(100,180,255,.5)';ctx.fillRect(x+10,y-7,4,1);ctx.fillRect(x+15,y-7,6,1);ctx.fillRect(x+10,y-5,8,1);
      // Stand
      ctx.fillStyle='#555';ctx.fillRect(x+TS/2-2,y+2,4,3);
      // Keyboard
      ctx.fillStyle='#2a2a2a';ctx.fillRect(x+4,y+6,TS-8,5);
      ctx.fillStyle='#333';ctx.fillRect(x+5,y+7,TS-10,3);
      // Mouse
      ctx.fillStyle='#444';ctx.fillRect(x+TS-9,y+7,5,4);
      // Coffee mug
      ctx.fillStyle='#c84030';ctx.fillRect(x+2,y+5,5,6);ctx.fillStyle='#e06050';ctx.fillRect(x+3,y+6,3,2);
      break;

    case T.deskchair:
      drawFloor(ctx,x,y);
      ctx.fillStyle='#4a3060';ctx.fillRect(x+8,y+14,TS-16,12);
      ctx.fillStyle='#3a2050';ctx.fillRect(x+6,y+8,TS-12,8);
      ctx.fillStyle='#5a4080';ctx.fillRect(x+6,y+8,TS-12,4);
      ctx.fillStyle='#222';ctx.fillRect(x+TS/2-2,y+24,4,4);
      break;

    case T.bookshelf:
      drawFloor(ctx,x,y);
      ctx.fillStyle='#6a4020';ctx.fillRect(x+1,y+1,TS-2,TS-2);
      const bcs=['#c0392b','#2471a3','#1e8449','#d68910','#7d3c98','#c0392b','#2471a3'];
      for(let i=0;i<6;i++){ctx.fillStyle=bcs[i%bcs.length];ctx.fillRect(x+2+i*5,y+3,4,TS/2-4);}
      ctx.fillStyle='rgba(0,0,0,.3)';ctx.fillRect(x+1,y+TS/2-1,TS-2,2);
      for(let i=0;i<4;i++){ctx.fillStyle=bcs[(i+3)%bcs.length];ctx.fillRect(x+3+i*7,y+TS/2+2,6,TS/2-5);}
      break;

    case T.plant:
      drawFloor(ctx,x,y);
      ctx.fillStyle='#5a3810';ctx.fillRect(x+11,y+20,10,10);
      ctx.fillStyle='#2d7a2d';ctx.fillRect(x+7,y+10,18,12);
      ctx.fillStyle='#3a9a3a';ctx.fillRect(x+10,y+5,12,8);
      ctx.fillStyle='#4aba4a';ctx.fillRect(x+12,y+1,8,7);
      ctx.fillStyle='#5ad45a';ctx.fillRect(x+14,y-2,4,5);
      ctx.fillStyle='#1a5a1a';ctx.fillRect(x+10,y+12,4,6);ctx.fillRect(x+18,y+12,4,6);
      break;

    case T.server:
      drawFloor(ctx,x,y);
      ctx.fillStyle='#1a1a2e';ctx.fillRect(x+4,y+1,TS-8,TS-2);
      ctx.fillStyle='#0a0a1e';ctx.fillRect(x+6,y+3,TS-12,4);ctx.fillRect(x+6,y+9,TS-12,4);ctx.fillRect(x+6,y+15,TS-12,4);ctx.fillRect(x+6,y+21,TS-12,4);
      [0,1,2,3].forEach(i=>{ctx.fillStyle='#44ff88';ctx.beginPath();ctx.arc(x+TS-9,y+5+i*6,1.5,0,Math.PI*2);ctx.fill();});
      [0,1].forEach(i=>{ctx.fillStyle='#ff8844';ctx.beginPath();ctx.arc(x+TS-14,y+5+i*12,1,0,Math.PI*2);ctx.fill();});
      break;

    case T.sofa:
      drawFloor(ctx,x,y);
      ctx.fillStyle='#4a3560';ctx.fillRect(x+1,y+14,TS-2,TS-15);
      ctx.fillStyle='#5a4570';ctx.fillRect(x+1,y+8,TS-2,8);
      ctx.fillStyle='#3a2550';ctx.fillRect(x+1,y+8,8,TS-9);
      ctx.fillStyle='#3a2550';ctx.fillRect(x+TS-9,y+8,8,TS-9);
      ctx.fillStyle='#7a6590';ctx.fillRect(x+2,y+9,6,6);ctx.fillRect(x+TS-8,y+9,6,6);
      // Cushion
      ctx.fillStyle='#8a75a0';ctx.fillRect(x+9,y+9,TS-18,7);
      break;

    case T.rug:
      drawFloor(ctx,x,y);
      ctx.fillStyle='rgba(160,80,40,.3)';ctx.fillRect(x+2,y+2,TS-4,TS-4);
      ctx.strokeStyle='rgba(160,80,40,.5)';ctx.lineWidth=1;ctx.strokeRect(x+3,y+3,TS-6,TS-6);
      break;

    case T.lamp:
      drawFloor(ctx,x,y);
      ctx.fillStyle='#8a7050';ctx.fillRect(x+14,y+16,4,14);
      ctx.fillStyle='#c8a040';ctx.fillRect(x+10,y+8,12,10);
      ctx.fillStyle='rgba(255,220,120,.3)';ctx.beginPath();ctx.arc(x+16,y+14,10,0,Math.PI*2);ctx.fill();
      ctx.fillStyle='#ffe080';ctx.beginPath();ctx.arc(x+16,y+12,3,0,Math.PI*2);ctx.fill();
      break;

    case T.coffee:
      drawFloor(ctx,x,y);
      ctx.fillStyle='#5a3818';ctx.fillRect(x+6,y+8,TS-12,TS-10);
      ctx.fillStyle='#4a2808';ctx.fillRect(x+8,y+10,TS-16,TS-14);
      ctx.fillStyle='#6a4828';ctx.fillRect(x+6,y+8,TS-12,4);
      ctx.fillStyle='#c87820';ctx.fillRect(x+10,y+12,TS-20,6);
      break;

    case T.whiteboard:
      drawFloor(ctx,x,y);
      ctx.fillStyle='#f0ede0';ctx.fillRect(x+2,y+2,TS-4,TS-4);
      ctx.strokeStyle='#8a7a60';ctx.lineWidth=1;ctx.strokeRect(x+2,y+2,TS-4,TS-4);
      ctx.fillStyle='#4060c0';ctx.fillRect(x+5,y+8,12,1);ctx.fillRect(x+5,y+11,8,1);ctx.fillRect(x+5,y+14,14,1);
      ctx.fillStyle='#c04040';ctx.fillRect(x+20,y+8,3,3);
      break;

    case T.cabinet:
      drawFloor(ctx,x,y);
      ctx.fillStyle='#8a7040';ctx.fillRect(x+2,y+2,TS-4,TS-4);
      ctx.fillStyle='rgba(0,0,0,.2)';ctx.fillRect(x+2,y+2,TS-4,2);
      ctx.fillStyle='rgba(255,255,255,.1)';ctx.fillRect(x+4,y+4,TS-8,TS/2-6);ctx.fillRect(x+4,y+TS/2,TS-8,TS/2-6);
      ctx.fillStyle='#c8a860';ctx.beginPath();ctx.arc(x+TS/2,y+TS/2-2,3,0,Math.PI*2);ctx.fill();ctx.beginPath();ctx.arc(x+TS/2,y+TS/2+10,3,0,Math.PI*2);ctx.fill();
      break;

    case T.wallpic:
      drawWall(ctx,x,y);
      ctx.fillStyle='#f0e8d0';ctx.fillRect(x+5,y+5,TS-10,TS-10);
      ctx.strokeStyle='#8a6030';ctx.lineWidth=2;ctx.strokeRect(x+5,y+5,TS-10,TS-10);
      ctx.fillStyle='#4080c0';ctx.fillRect(x+8,y+8,10,8);
      ctx.fillStyle='#40a840';ctx.fillRect(x+18,y+12,6,6);
      break;
  }
}

// ════════════════════════════════════════════════════
// CHARACTER SPRITES – warm Pokemon DS style
// ════════════════════════════════════════════════════
function drawChar(ctx,x,y,col,dir,state,tick,ismaster){
  const S=3;
  const bob=state==='walk'?Math.sin(tick*.2)*1.8:state==='type'?Math.cos(tick*.3)*1:0;
  ctx.save();ctx.translate(Math.round(x+TS/2),Math.round(y+TS*.65+bob));

  function px(px,py,pw,ph,fill){ctx.fillStyle=fill;ctx.fillRect(Math.round(px*S*.5),Math.round(py*S*.5),Math.round(pw*S*.5)||1,Math.round(ph*S*.5)||1)}

  const dk=shadeHex(col,-50),lt=shadeHex(col,60);
  const skin='#f5c8a0',hair='#3a2010',hairlt='#6a4020';

  // Shadow
  ctx.fillStyle='rgba(0,0,0,.2)';ctx.beginPath();ctx.ellipse(0,8*S*.5,5*S*.5,1.5*S*.5,0,0,Math.PI*2);ctx.fill();

  // Legs
  const lg=state==='walk'?Math.sin(tick*.22)*3:0;
  px(-3,6,2.5,4,dk);px(0.5,6,2.5,4,dk);
  if(state==='walk'){px(-3,6+lg,2.5,2,dk);px(.5,6-lg,2.5,2,dk);}
  // Shoes
  px(-4,9,3.5,1.5,'#3a2510');px(.5,9,3.5,1.5,'#3a2510');

  // Body
  px(-3.5,0,7,6,col);
  // Collar / shirt detail
  px(-1,.5,2.5,3,lt);
  px(-1,.5,.7,2.5,'rgba(255,255,255,.25)');

  // Arms
  if(state==='type'){px(-5.5,.5,2,2.5,dk);px(3.5,.5,2,2.5,dk);}
  else{px(-5.5,1,2,4,dk);px(3.5,1,2,4,dk);}
  // Hands
  px(-5.5,4,2,2,skin);px(3.5,4,2,2,skin);

  // Head
  px(-3.5,-6,7,5.5,skin);
  // Hair
  px(-3.5,-7.5,7,2.5,hair);
  px(-4.5,-6.5,1.5,3,hair);px(3,-6.5,1.5,3,hair);
  px(-2.5,-7,1.5,1,hairlt);px(.5,-7,1.5,1,hairlt);

  // Crown / master hat
  if(ismaster){
    px(-3,-10,6,2.5,'#f5c842');
    px(-4,-11,2,1.5,'#f5c842');px(-.5,-11,2,1.5,'#f5c842');px(2,-11,2,1.5,'#f5c842');
    px(-3,-10,1.5,1,'#ff4444');px(.5,-10,1.5,1,'#ff8844');px(2.5,-10,1.5,1,'#ff4444');
  }

  // Face
  if(dir==='down'||dir==='left'||dir==='right'){
    px(-2,-5,1.5,1.5,'#3a2010');px(.5,-5,1.5,1.5,'#3a2010');
    if(state==='type'){px(-1,-3.5,2.5,.8,'#c06060');}// focused
    else{px(-1,-3,3,1,'#c06060');} // smile
  }

  // Status aura
  if(state==='type'){
    ctx.strokeStyle=col;ctx.lineWidth=1.5;
    ctx.globalAlpha=.2+Math.sin(tick*.12)*.15;
    ctx.beginPath();ctx.arc(0,0,10*S*.5,0,Math.PI*2);ctx.stroke();
    ctx.globalAlpha=1;
  }
  if(state==='walk'){
    ctx.fillStyle=col+'40';ctx.beginPath();
    ctx.ellipse(0,8*S*.5,4*S*.5,1*S*.5,0,0,Math.PI*2);ctx.fill();
  }
  ctx.restore();
}

// ════════════════════════════════════════════════════
// DRAW OFFICE
// ════════════════════════════════════════════════════
let canvasScale=1,canvasOffX=0,canvasOffY=0;

function drawOffice(){
  const canvas=document.getElementById('canvas');if(!canvas)return;
  const ctx=canvas.getContext('2d');
  const CW=canvas.width,CH=canvas.height;

  // ── Dept zone fills (before tiles) ──
  ZONES.forEach(z=>{
    if(z.dept==='lounge')return;
    const d=DEPTS[z.dept];if(!d)return;
    ctx.fillStyle=d.bg||'rgba(255,255,255,.02)';
    ctx.fillRect(z.x1*TS,z.y1*TS,(z.x2-z.x1+1)*TS,(z.y2-z.y1+1)*TS);
  });

  // ── Tiles ──
  for(let ty=0;ty<TH;ty++){for(let tx=0;tx<TW;tx++){drawTile(ctx,tx,ty,MAP[ty]?.[tx]??T.wall);}}

  // ── Dept border overlays ──
  ZONES.forEach(z=>{
    if(z.dept==='lounge')return;
    const d=DEPTS[z.dept];if(!d)return;
    ctx.strokeStyle=d.border||'rgba(255,255,255,.2)';ctx.lineWidth=1.5;ctx.setLineDash([4,4]);
    ctx.strokeRect(z.x1*TS+1,z.y1*TS+1,(z.x2-z.x1+1)*TS-2,(z.y2-z.y1+1)*TS-2);
    ctx.setLineDash([]);
    // Dept label
    ctx.font='bold 9px "Press Start 2P",monospace';ctx.fillStyle=(d.color||'#fff')+'aa';ctx.textAlign='left';
    ctx.fillText(z.label,z.x1*TS+4,(z.y1+1)*TS-4);
  });

  // ── Characters (Y-sorted) ──
  const sorted=[...agents].filter(a=>chars[a.id]&&a.status!=='offline').sort((a,b)=>chars[a.id].y-chars[b.id].y);
  sorted.forEach(a=>{
    const c=chars[a.id];if(!c)return;
    drawChar(ctx,c.x,c.y,a.color||'#888',c.dir,c.state,animTick,a.level==='master');
    // Name tag
    ctx.font='bold 8px "Noto Sans TC",sans-serif';ctx.textAlign='center';
    ctx.fillStyle='rgba(0,0,0,.55)';ctx.fillText(a.name,c.x+TS/2+1,c.y+TS*.95+1);
    ctx.fillStyle=a.id===hoverId?'#fff':a.color||'#eee';ctx.fillText(a.name,c.x+TS/2,c.y+TS*.95);
  });

  updateBubbles();
}

function updateBubbles(){
  const layer=document.getElementById('bubble-layer');layer.innerHTML='';
  agents.forEach(a=>{
    const c=chars[a.id];if(!c||c.speechTimer<=0)return;
    const b=document.createElement('div');
    b.className=`bubble${a.level==='master'?' master-bub':''}`;
    b.textContent=c.speechText;
    b.style.left=(c.x+TS/2+6)+'px';b.style.top=(c.y-14)+'px';
    layer.appendChild(b);
  });
}

// ── Mouse interactions ──────────────────────────────
function getAgentAt(mx,my){
  return agents.find(a=>{
    const c=chars[a.id];if(!c||a.status==='offline')return false;
    const cx=c.x+TS/2,cy=c.y+TS/2;
    return Math.abs(mx-cx)<18&&Math.abs(my-cy)<22;
  });
}

function initCanvas(){
  const canvas=document.getElementById('canvas');
  const office=document.getElementById('office');
  const W=TW*TS,H=TH*TS;
  canvas.width=W;canvas.height=H;
  const sx=office.clientWidth/W,sy=office.clientHeight/H;
  canvasScale=Math.min(sx,sy,2.2);
  canvasOffX=(office.clientWidth-W*canvasScale)/2;
  canvasOffY=(office.clientHeight-H*canvasScale)/2;
  canvas.style.cssText=`display:block;image-rendering:pixelated;position:absolute;width:${W*canvasScale}px;height:${H*canvasScale}px;left:${canvasOffX}px;top:${canvasOffY}px`;
  const bl=document.getElementById('bubble-layer');
  bl.style.cssText=`position:absolute;inset:0;pointer-events:none;transform:translate(${canvasOffX}px,${canvasOffY}px) scale(${canvasScale});transform-origin:0 0;width:${W}px;height:${H}px`;
  initChars();
}

document.getElementById('office').addEventListener('mousemove',e=>{
  const canvas=document.getElementById('canvas');
  const rect=canvas.getBoundingClientRect();
  const mx=(e.clientX-rect.left)/canvasScale,my=(e.clientY-rect.top)/canvasScale;
  const a=getAgentAt(mx,my);
  hoverId=a?a.id:null;
  const tip=document.getElementById('hover-tooltip');
  if(a){
    const c=chars[a.id];
    const statusLbl={busy:'🟠 忙碌中',idle:'🟢 待命',thinking:'🔵 思考中',offline:'⚫ 離線'}[a.status]||a.status;
    document.getElementById('ht-name').textContent=a.emoji+' '+a.name;
    document.getElementById('ht-role').textContent=a.role+' · '+a.provider;
    document.getElementById('ht-status').innerHTML=statusLbl;
    const bx=c.x*canvasScale+canvasOffX+TS*canvasScale+4;
    const by=c.y*canvasScale+canvasOffY;
    tip.style.left=bx+'px';tip.style.top=Math.max(0,by-20)+'px';tip.style.display='block';
    document.getElementById('canvas').style.cursor='pointer';
  }else{tip.style.display='none';document.getElementById('canvas').style.cursor='default';}
});
document.getElementById('office').addEventListener('mouseleave',()=>{document.getElementById('hover-tooltip').style.display='none';hoverId=null;});

document.getElementById('office').addEventListener('click',e=>{
  const canvas=document.getElementById('canvas');
  const rect=canvas.getBoundingClientRect();
  const mx=(e.clientX-rect.left)/canvasScale,my=(e.clientY-rect.top)/canvasScale;
  const a=getAgentAt(mx,my);
  if(!a)return;
  // Ripple
  const rip=document.createElement('div');
  rip.className='ripple';
  rip.style.left=(e.clientX-30)+'px';rip.style.top=(e.clientY-30)+'px';
  document.getElementById('office').appendChild(rip);
  setTimeout(()=>rip.remove(),600);
  // Select and show dialog
  selAgent(a.id);showDialog(a);
});

let dlgT=null;
function showDialog(a){
  document.getElementById('dlg-portrait').textContent=a.emoji;
  document.getElementById('dlg-name').textContent=a.name+' ('+a.role+')';
  const pools={
    busy:[`正在執行任務中，請稍候！`,`${a.role} 工作中，很忙喔。`,`讓我完成這個任務…`],
    thinking:[`正在思考，一個有趣的問題。`,`分析資料中，${a.name} 需要時間。`,`💭 讓我想想…`],
    idle:[`嗨！我是 ${a.name}，${a.role}。有什麼我能幫忙的嗎？`,`目前閒置，隨時可以接受指令！`,`Ready！請把任務交給我吧。`],
    offline:[`${a.name} 目前不在線。`,`已離線，請稍後再試。`],
  };
  const pool=pools[a.status]||pools.idle;
  document.getElementById('dlg-text').textContent=pool[Math.floor(Math.random()*pool.length)];
  document.getElementById('dialog-box').classList.add('open');
  clearTimeout(dlgT);dlgT=setTimeout(()=>document.getElementById('dialog-box').classList.remove('open'),3200);
}

// ════════════════════════════════════════════════════
// SIDEBAR
// ════════════════════════════════════════════════════
function renderSB(){
  document.getElementById('list-master').innerHTML=agents.filter(a=>a.level==='master').map(acHTML).join('');
  document.getElementById('list-sub').innerHTML=agents.filter(a=>a.level==='sub').map(acHTML).join('');
  renderTree();stats();
  const s=document.getElementById('ctgt');
  s.innerHTML='<option value="broadcast">📢 廣播所有 Agent</option>'+agents.map(a=>`<option value="${a.id}">${a.emoji} ${a.name}</option>`).join('');
}
function acHTML(a){
  const c=a.color||'#888';
  const d=DEPTS[a.dept];
  return`<div class="acard${a.level==='master'?' master-card':''} ${selId===a.id?'sel':''}" id="ac-${a.id}" onclick="selAgent('${a.id}')">
    <div class="ac-av" style="background:${c}20;border:1px solid ${c}40">${a.emoji}<div class="ac-pip ${pipClass(a.status)}"></div></div>
    <div class="ac-info"><div class="ac-name">${a.name}</div><div class="ac-role">${a.role}</div><div class="ac-mdl">${a.provider}</div></div>
    ${d?`<span class="dept-tag" style="background:${d.color}20;color:${d.color};border:1px solid ${d.color}40">${d.label.slice(0,4).toUpperCase()}</span>`:''}
  </div>`;
}
function renderTree(){
  function nd(a,d){const ch=agents.filter(x=>x.parentId===a.id);return`<div style="padding-left:${d*11}px"><div class="tree-node" onclick="selAgent('${a.id}')"><span class="tree-conn">${d?'└─':''}</span><span style="font-size:15px">${a.emoji}</span><span style="color:${a.color||'var(--text)'};font-size:11px;font-weight:600">${a.name}</span><span style="color:var(--text3);font-size:10px">${a.role}</span></div>${ch.map(c=>nd(c,d+1)).join('')}</div>`;}
  document.getElementById('tree').innerHTML=agents.filter(a=>a.level==='master').map(m=>nd(m,0)).join('');
}

// ════════════════════════════════════════════════════
// SELECT & DETAIL
// ════════════════════════════════════════════════════
function selAgent(id){
  selId=id;document.querySelectorAll('.acard').forEach(el=>el.classList.remove('sel'));
  const el=document.getElementById('ac-'+id);if(el)el.classList.add('sel');
  renderDet();if(curTab!=='det')setTab('det');
}
function renderDet(){
  const el=document.getElementById('pane-det');
  if(!selId){el.innerHTML='<div style="text-align:center;padding:40px 0;color:var(--text2);font-size:13px;line-height:2">👆 點擊辦公室角色<br>或側邊欄 Agent</div>';return;}
  const a=ga(selId);if(!a)return;
  const par=a.parentId?ga(a.parentId):null;
  const ch=agents.filter(x=>x.parentId===a.id);
  const at=tasks.filter(t=>t.agentId===a.id);
  const d=DEPTS[a.dept];
  el.innerHTML=`
    <div class="det-hero">
      <div class="det-av" style="background:${a.color}22;border:2px solid ${a.color}44">${a.emoji}</div>
      <div class="det-name">${a.name}</div>
      <div class="det-role">${a.role}${d?` · <span style="color:${d.color}">${d.label}</span>`:''}</div>
      <div class="det-bdg ${bdgClass(a.provider)}">${a.provider} / ${a.model.split('-').slice(0,3).join('-')}</div>
    </div>
    <div class="dbr">
      <button class="dbtn db-g" onclick="openM('edit','${a.id}')">✏ 編輯</button>
      <button class="dbtn db-b" onclick="openM('task','${a.id}')">📋 指派</button>
      <button class="dbtn db-n" onclick="quickCmd('${a.id}')">💬 指令</button>
      <button class="dbtn db-r" onclick="delAgent('${a.id}')">🗑</button>
    </div>
    <div class="iblock"><div class="ibtit">狀態</div>
      <div class="irow"><span class="ik">目前狀態</span>
        <select onchange="setStat('${a.id}',this.value)" style="background:var(--bg);border:1px solid var(--border2);color:var(--text);padding:4px 9px;border-radius:6px;font-size:11px;font-family:var(--ui)">
          ${['idle','busy','thinking','offline'].map(s=>`<option value="${s}" ${a.status===s?'selected':''}>${{idle:'🟢 閒置',busy:'🟠 忙碌',thinking:'🔵 思考',offline:'⚫ 離線'}[s]}</option>`).join('')}
        </select>
      </div>
      <div class="irow"><span class="ik">API Key</span><span class="iv">${a.apikey?'●●●●'+a.apikey.slice(-4):'(未設定)'}</span></div>
      <div class="irow"><span class="ik">部門</span><span class="iv" style="color:${d?.color||'var(--text)'}">${d?.label||'—'}</span></div>
    </div>
    ${par?`<div class="iblock"><div class="ibtit">上級</div><div class="subnode" onclick="selAgent('${par.id}')"><span class="sn-ava">${par.emoji}</span><div style="flex:1"><div class="sn-name" style="color:${par.color}">${par.name}</div><div class="sn-role">${par.role}</div></div></div></div>`:''}
    ${ch.length?`<div class="iblock"><div class="ibtit">下屬 (${ch.length})</div>${ch.map(c=>`<div class="subnode" onclick="selAgent('${c.id}')"><span class="sn-ava">${c.emoji}</span><div style="flex:1"><div class="sn-name" style="color:${c.color||'var(--text)'}">${c.name}</div><div class="sn-role">${c.role}</div></div><div class="ac-pip ${pipClass(c.status)}" style="position:static;border:none"></div></div>`).join('')}</div>`:''}
    ${at.length?`<div class="iblock"><div class="ibtit">任務 (${at.length})</div>${at.map(t=>`<div class="titem ${t.status}"><div style="flex:1"><div class="tn">${t.name}</div><div class="tm">${{running:'🔄 進行中',done:'✅ 完成',pending:'⏳ 待執行'}[t.status]}·${t.priority}</div></div><button class="tact" onclick="doneTask('${t.id}')">完成</button></div>`).join('')}</div>`:''}
    ${a.desc?`<div class="iblock"><div class="ibtit">職責</div><div style="font-size:12px;color:var(--text2);line-height:1.8">${a.desc}</div></div>`:''}
  `;
}
function setStat(id,s){
  const a=ga(id);if(!a)return;a.status=s;
  const c=chars[id];if(c){c.lastStatus='';} // force speech
  renderSB();renderDet();addLog(`[狀態] ${a.name} → ${s}`);
}

// ════════════════════════════════════════════════════
// REAL API CALL
// ════════════════════════════════════════════════════
async function callAPI(agent,text,imgUrl){
  const key=agent.apikey||cfg.globalKeys?.[agent.provider]||'';
  const needKey=!['hermes','openclaw','ollama'].includes(agent.provider);
  if(needKey&&!key)return`(${agent.name} 尚未設定 API Key)`;

  let content;
  if(imgUrl){
    if(agent.provider==='claude'){const b64=imgUrl.split(',')[1],mt=imgUrl.match(/data:(.*?);/)?.[1]||'image/jpeg';content=[{type:'image',source:{type:'base64',media_type:mt,data:b64}},{type:'text',text}];}
    else if(agent.provider==='openai')content=[{type:'image_url',image_url:{url:imgUrl}},{type:'text',text}];
    else content=text+'\n[附圖]';
  }else content=text;

  const hist=[...(agent.history||[]),{role:'user',content}];
  const sys=`你是 AI 助手 ${agent.name}，角色 ${agent.role}，${agent.desc||''}。用繁體中文回答，親切簡潔。`;
  agent.status='thinking';renderSB();
  const c=chars[agent.id];if(c){c.state='type';}

  try{
    const r=await fetch(`${SERVER}/api/chat`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({provider:agent.provider,model:agent.model,apiKey:key,messages:hist,systemPrompt:sys,agentId:agent.id,agentName:agent.name,baseUrl:cfg.settings?.localUrl||'http://localhost:11434'})});
    const d=await r.json();
    if(d.error)throw new Error(d.error);
    agent.history=[...hist,{role:'assistant',content:d.reply}];if(agent.history.length>20)agent.history=agent.history.slice(-20);
    agent.status='idle';renderSB();if(c){c.state='idle';c.speechText=d.reply.slice(0,18)+'…';c.speechTimer=100;}
    return d.reply;
  }catch(err){agent.status='idle';renderSB();if(c)c.state='idle';throw err;}
}

// ════════════════════════════════════════════════════
// CHAT
// ════════════════════════════════════════════════════
function renderChat(){
  const el=document.getElementById('chat-msgs');
  el.innerHTML=messages.map(m=>{const a=m.fromId?ga(m.fromId):null;const img=m.imageUrl?`<img class="cimg" src="${m.imageUrl}" alt="">`:'';
    return`<div class="cmsg ${m.type||'reply'}"><div class="ch"><span class="cf">${a?a.emoji+' ':''} ${m.from} → ${m.to}</span><span>${m.time}</span></div><div class="cb ${m.thi?'thi':''}">${esc(m.text)}</div>${img}</div>`;
  }).join('');el.scrollTop=el.scrollHeight;
}
async function sendChat(){
  const text=document.getElementById('ctxt').value.trim(),tid=document.getElementById('ctgt').value;
  if(!text&&!pendingImg)return;
  const sndr=selId?ga(selId):agents.find(a=>a.level==='master');
  const tname=tid==='broadcast'?'ALL':ga(tid)?.name||tid;
  const um={id:'m'+Date.now(),from:sndr?.name||'USER',fromId:sndr?.id||null,to:tname,text:text||'(附圖)',imageUrl:pendingImg?.dataUrl||null,time:nowt(),type:tid==='broadcast'?'broadcast':'command'};
  messages.push(um);stats();renderChat();addLog(`[訊息] ${um.from}→${tname}: ${text.slice(0,40)}`);
  const img=pendingImg?.dataUrl||null;document.getElementById('ctxt').value='';clrImg();
  const targets=tid==='broadcast'?agents:[ga(tid)].filter(Boolean);
  for(const ag of targets){
    if(ag.id===sndr?.id)continue;
    const tm={id:'m'+Date.now()+Math.random(),from:ag.name,fromId:ag.id,to:sndr?.name||'USER',text:'思考中…',time:nowt(),type:'reply',thi:true};
    messages.push(tm);renderChat();
    try{const r=await callAPI(ag,text||'請看圖',img);tm.text=r;tm.thi=false;renderChat();addLog(`[回覆] ${ag.name}: ${r.slice(0,50)}…`,'ok');}
    catch(err){tm.text=`[錯誤] ${err.message}`;tm.type='error';tm.thi=false;renderChat();addLog(`[錯誤] ${ag.name}: ${err.message}`,'err');}
  }
}
function chatKey(e){if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();sendChat();}}
function hdlImg(i){const f=i.files[0];if(!f)return;const r=new FileReader();r.onload=e=>{pendingImg={dataUrl:e.target.result};document.getElementById('ipv').src=e.target.result;document.getElementById('ipw').style.display='block';};r.readAsDataURL(f);i.value='';}
function clrImg(){pendingImg=null;document.getElementById('ipw').style.display='none';document.getElementById('ipv').src='';}
function quickCmd(id){document.getElementById('ctgt').value=id;setTab('cht');document.getElementById('ctxt').focus();}

// ════════════════════════════════════════════════════
// TASKS / LOG / TABS
// ════════════════════════════════════════════════════
function renderTasks(){
  const el=document.getElementById('tlist'),g={running:[],pending:[],done:[]};
  tasks.forEach(t=>(g[t.status]||g.pending).push(t));
  let h='';
  Object.entries(g).forEach(([s,list])=>{
    if(!list.length)return;
    h+=`<div class="ibtit" style="margin:${h?'12px 0 6px':'0 0 6px'}">${{running:'🔄 進行中',pending:'⏳ 待執行',done:'✅ 已完成'}[s]} (${list.length})</div>`;
    h+=list.map(t=>{const a=ga(t.agentId);return`<div class="titem ${t.status}"><div style="flex:1"><div class="tn">${t.name}</div><div class="tm">${a?a.emoji+' '+a.name:'?'}·${t.priority}</div></div><div style="display:flex;gap:4px">${s!=='done'?`<button class="tact" onclick="doneTask('${t.id}')">完成</button>`:''}<button class="tact" onclick="delTask('${t.id}')">✕</button></div></div>`;}).join('');
  });
  el.innerHTML=h||'<div style="text-align:center;padding:20px 0;color:var(--text2);font-size:13px">無任務</div>';
}
function doneTask(id){const t=tasks.find(x=>x.id===id);if(t){t.status='done';renderTasks();addLog(`[完成] ${t.name}`,'ok');}}
function delTask(id){tasks=tasks.filter(t=>t.id!==id);renderTasks();}
function renderLog(){document.getElementById('llist').innerHTML=logs.slice(0,80).map(l=>`<div class="lentry ${l.type==='err'?'err':l.type==='ok'?'ok':''}"><span class="lt">${l.time}</span><span class="lm">${esc(l.text)}</span></div>`).join('');}
function setTab(t){curTab=t;['det','cht','tsk','log'].forEach(x=>{document.getElementById('pane-'+x).classList.toggle('off',x!==t);document.getElementById('tab-'+x).classList.toggle('on',x===t);});document.getElementById('cia').classList.toggle('vis',t==='cht');if(t==='cht')renderChat();if(t==='tsk')renderTasks();if(t==='log')renderLog();}

// ════════════════════════════════════════════════════
// MODALS
// ════════════════════════════════════════════════════
function openM(type,arg){
  const box=document.getElementById('mbox');
  if(type==='add')box.innerHTML=aform(null,arg||'sub','saveNew()');
  else if(type==='edit'){const a=ga(arg);if(!a)return;box.innerHTML=aform(a,a.level,`saveEdit('${arg}')`);}
  else if(type==='task')box.innerHTML=tform(arg);
  else if(type==='cfg')box.innerHTML=cform();
  document.getElementById('moverlay').classList.add('open');
  const ps=document.getElementById('fp');if(ps)ps.onchange=()=>updM(ps.value);
}
function closeM(){document.getElementById('moverlay').classList.remove('open');}

function aform(a,dl,fn){
  const fv=(k,d)=>a?(a[k]||d):d,p=fv('provider','claude');
  return`<div class="mtit">${a?'編輯: '+a.name:'新增 Agent'}</div>
    <input type="hidden" id="fe" value="${fv('emoji','🤖')}">
    <div class="fg"><label>頭像</label><div class="emgrid">${EMOJIS.map(e=>`<div class="emopt ${fv('emoji','🤖')===e?'on':''}" onclick="pe(this,'${e}')">${e}</div>`).join('')}</div></div>
    <div class="frow"><div class="fg"><label>名稱</label><input class="fi" id="fn" value="${fv('name','')}" placeholder="AGENT NAME"></div><div class="fg"><label>角色</label><select class="fi" id="fr">${ROLES.map(r=>`<option ${fv('role','Developer')===r?'selected':''}>${r}</option>`).join('')}</select></div></div>
    <div class="frow"><div class="fg"><label>層級</label><select class="fi" id="fl"><option value="master" ${(a?a.level:dl)==='master'?'selected':''}>Master 主</option><option value="sub" ${(a?a.level:dl)==='sub'?'selected':''}>Sub 子</option></select></div><div class="fg"><label>上級</label><select class="fi" id="fpar"><option value="">— 無 —</option>${agents.filter(x=>x.id!==a?.id).map(x=>`<option value="${x.id}" ${a&&a.parentId===x.id?'selected':''}>${x.emoji} ${x.name}</option>`).join('')}</select></div></div>
    <div class="frow"><div class="fg"><label>部門</label><select class="fi" id="fdept">${Object.entries(DEPTS).map(([k,v])=>`<option value="${k}" ${fv('dept','management')===k?'selected':''}>${v.label}</option>`).join('')}</select></div><div class="fg"><label>顏色</label><input type="color" class="fi" id="fcol" value="${fv('color','#5a9cf5')}" style="height:38px;cursor:pointer"></div></div>
    <div class="frow"><div class="fg"><label>Provider</label><select class="fi" id="fp">${Object.entries(PROV).map(([k,v])=>`<option value="${k}" ${p===k?'selected':''}>${v.label}</option>`).join('')}</select></div><div class="fg"><label>模型</label><select class="fi" id="fm">${(PROV[p]?.models||[]).map(m=>`<option ${fv('model','')=== m?'selected':''}>${m}</option>`).join('')}</select></div></div>
    <div class="fg"><label>API Key</label><input class="fi" id="fk" type="password" value="${fv('apikey','')}" placeholder="sk-…"></div>
    <div class="fg"><label>職責描述</label><textarea class="fi" id="fd" rows="2" style="resize:vertical;font-size:12px">${fv('desc','')}</textarea></div>
    <div class="mbtns"><button class="mbtn mb-g" onclick="${fn}">✓ 確認</button><button class="mbtn mb-x" onclick="closeM()">取消</button></div>`;
}
function pe(el,e){document.querySelectorAll('.emopt').forEach(x=>x.classList.remove('on'));el.classList.add('on');document.getElementById('fe').value=e;}
function updM(p){const s=document.getElementById('fm');s.innerHTML=(PROV[p]?.models||[]).map(m=>`<option>${m}</option>`).join('');}
function saveNew(){
  const a={id:uid(),name:document.getElementById('fn').value.toUpperCase()||'AGENT',role:document.getElementById('fr').value,emoji:document.getElementById('fe').value,provider:document.getElementById('fp').value,model:document.getElementById('fm').value,apikey:document.getElementById('fk').value,color:document.getElementById('fcol').value,status:'idle',dept:document.getElementById('fdept').value,desc:document.getElementById('fd').value,level:document.getElementById('fl').value,parentId:document.getElementById('fpar').value||null,history:[]};
  agents.push(a);
  const seats=SEAT_MAP[a.dept]||SEAT_MAP.management;
  const used=agents.filter(x=>x.dept===a.dept).length-1;
  const seat=seats[used%seats.length];
  chars[a.id]={x:(seat.tx)*TS,y:(seat.ty+1)*TS,tx:seat.tx,ty:seat.ty+1,seatTx:seat.tx,seatTy:seat.ty,dir:'down',state:'idle',moveTimer:60,anim:0,speechText:'',speechTimer:0,lastStatus:'idle'};
  addLog(`[新增] ${a.name} (${a.provider}/${a.model})`,'ok');closeM();renderSB();
}
function saveEdit(id){
  const a=ga(id);if(!a)return;
  a.name=document.getElementById('fn').value.toUpperCase()||a.name;a.role=document.getElementById('fr').value;a.emoji=document.getElementById('fe').value;a.provider=document.getElementById('fp').value;a.model=document.getElementById('fm').value;a.apikey=document.getElementById('fk').value;a.color=document.getElementById('fcol').value;a.dept=document.getElementById('fdept').value;a.desc=document.getElementById('fd').value;a.level=document.getElementById('fl').value;a.parentId=document.getElementById('fpar').value||null;
  addLog(`[編輯] ${a.name} 已更新`,'ok');closeM();renderSB();if(selId===id)renderDet();
}
function delAgent(id){const a=ga(id);if(!a||!confirm(`確定刪除 ${a.name}？`))return;agents=agents.filter(x=>x.id!==id);agents.forEach(x=>{if(x.parentId===id)x.parentId=null;});delete chars[id];if(selId===id)selId=null;addLog(`[刪除] ${a.name}`);renderSB();renderDet();}

function tform(aid){return`<div class="mtit">📋 指派任務</div><div class="fg"><label>指派給</label><select class="fi" id="fta">${agents.map(a=>`<option value="${a.id}" ${a.id===aid?'selected':''}>${a.emoji} ${a.name}</option>`).join('')}</select></div><div class="fg"><label>任務名稱</label><input class="fi" id="ftn" placeholder="描述任務…"></div><div class="fg"><label>優先度</label><select class="fi" id="ftp"><option value="high">🔴 高</option><option value="medium" selected>🟡 中</option><option value="low">🟢 低</option></select></div><div class="mbtns"><button class="mbtn mb-g" onclick="saveTask()">✓ 指派</button><button class="mbtn mb-x" onclick="closeM()">取消</button></div>`;}
function saveTask(){const t={id:'t'+Date.now(),agentId:document.getElementById('fta').value,name:document.getElementById('ftn').value||'新任務',status:'pending',priority:document.getElementById('ftp').value};tasks.push(t);const a=ga(t.agentId);addLog(`[任務] 指派給 ${a?.name}: ${t.name}`,'ok');closeM();renderTasks();if(selId===t.agentId)renderDet();}

function cform(){return`<div class="mtit">⚙ 全局設定</div><div class="fg"><label>Claude API Key</label><input class="fi" id="sc1" type="password" value="${cfg.globalKeys?.claude||''}" placeholder="sk-ant-api03-…"></div><div class="fg"><label>OpenAI API Key</label><input class="fi" id="sc2" type="password" value="${cfg.globalKeys?.openai||''}" placeholder="sk-proj-…"></div><div class="fg"><label>Gemini API Key</label><input class="fi" id="sc3" type="password" value="${cfg.globalKeys?.gemini||''}" placeholder="AIzaSy…"></div><div class="fg"><label>本地 AI 端點 URL</label><input class="fi" id="sc4" value="${cfg.settings?.localUrl||'http://localhost:11434'}"></div><hr style="border-color:var(--border);margin:12px 0"><div class="fg"><label>匯出設定</label><button class="mbtn mb-g" style="width:100%;font-size:12px" onclick="expCfg()">⬇ 匯出 JSON</button></div><div class="fg"><label>匯入設定</label><input type="file" accept=".json" onchange="impCfg(this)" style="color:var(--text);font-size:12px;padding:4px 0"></div><div class="mbtns"><button class="mbtn mb-g" onclick="saveCfg()">✓ 儲存</button><button class="mbtn mb-x" onclick="closeM()">取消</button></div>`;}
function saveCfg(){cfg.globalKeys={claude:document.getElementById('sc1').value,openai:document.getElementById('sc2').value,gemini:document.getElementById('sc3').value};cfg.settings={localUrl:document.getElementById('sc4').value};pushCfg();addLog('[設定] 已儲存','ok');closeM();}
async function pushCfg(){try{await fetch(`${SERVER}/api/config`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...cfg,agents,tasks})});}catch(e){}}
async function loadCfg(){try{const r=await fetch(`${SERVER}/api/config`);const d=await r.json();if(d.agents?.length)agents=d.agents;if(d.tasks?.length)tasks=d.tasks;if(d.globalKeys)cfg.globalKeys=d.globalKeys;if(d.settings)cfg.settings=d.settings;renderSB();}catch(e){}}
function expCfg(){const b=new Blob([JSON.stringify({agents,tasks,globalKeys:cfg.globalKeys,settings:cfg.settings},null,2)],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='ai-team-config.json';a.click();}
function impCfg(inp){const f=inp.files[0];if(!f)return;const r=new FileReader();r.onload=e=>{try{const d=JSON.parse(e.target.result);if(d.agents)agents=d.agents;if(d.tasks)tasks=d.tasks;if(d.globalKeys)cfg.globalKeys=d.globalKeys;if(d.settings)cfg.settings=d.settings;renderSB();addLog('[匯入] 設定已載入','ok');closeM();}catch(e){alert('JSON 格式錯誤');}};r.readAsText(f);}

// ════════════════════════════════════════════════════
// ANIMATION LOOP
// ════════════════════════════════════════════════════
let lastFrame=0;
function loop(ts){
  animTick++;moveChars();
  if(ts-lastFrame>50){drawOffice();lastFrame=ts;}
  // Random status
  if(animTick%360===0){
    const pool=agents.filter(a=>a.status!=='offline');
    if(pool.length&&Math.random()<.25){const a=pool[Math.floor(Math.random()*pool.length)];a.status={busy:'idle',idle:'busy',thinking:'idle'}[a.status]||'idle';renderSB();stats();}
  }
  requestAnimationFrame(loop);
}

// ════════════════════════════════════════════════════
// INIT
// ════════════════════════════════════════════════════
window.addEventListener('resize',()=>{initCanvas();});
setInterval(()=>{const n=new Date();document.getElementById('clock').textContent=n.toLocaleTimeString('zh-TW');document.getElementById('cdate').textContent=n.toLocaleDateString('zh-TW',{weekday:'short',month:'short',day:'numeric'});},1000);

window.onload=async()=>{
  initCanvas();
  await loadCfg();
  initChars();renderSB();
  tryWS();
  requestAnimationFrame(loop);
  addLog('[啟動] AI Team HQ 初始化完成','ok');
  addLog(`[載入] ${agents.length} 個 Agent 就位`,'ok');
  setTimeout(()=>{if(agents[0])selAgent(agents[0].id);},500);
};
