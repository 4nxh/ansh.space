document.getElementById('loaderSceneBlur').src=document.getElementById('loaderSceneImg').src;

(function(){
"use strict";
/* ---------- scene constants (source art: 2576 x 1449) ---------- */
var W=2576,H=1449;
var SCREEN=[[1642,322],[2146,306],[2106,846],[1616,750]]; /* CRT glass quad TL TR BR BL */
var CPU_LED={x:2366,y:986}, MON_LED={x:2108,y:887}, PWR_LED={x:2328,y:1066};
var BULB={x:1372,y:414};
var DURATION=4200;

var cv=document.getElementById('loaderCanvas'), ctx=cv.getContext('2d');
var fillEl=document.getElementById('loaderFill'), pctEl=document.getElementById('loaderPct'),
    statusEl=document.getElementById('loaderStatus'), barEl=document.getElementById('loaderBar'),
    liveEl=document.getElementById('loaderLive');
var reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function mk(w,h){var c=document.createElement('canvas');c.width=w;c.height=h;return c;}
function clamp(v,a,b){return v<a?a:(v>b?b:v);}
function lerp(a,b,t){return a+(b-a)*t;}
function easeOut(t){return 1-Math.pow(1-t,3);}
/* deterministic pseudo-random from an integer seed */
function rnd(n){var x=Math.sin(n*127.1+311.7)*43758.5453;return x-Math.floor(x);}

/* ---------- pre-rendered light layers (half res, blurred once) ---------- */
function lightLayer(draw){
  var s=0.5, c=mk(Math.round(W*s),Math.round(H*s)), g=c.getContext('2d');
  g.scale(s,s);
  try{ g.filter='blur(26px)'; }catch(e){}
  draw(g);
  return c;
}
function radial(g,x,y,r,stops,sy){
  g.save(); g.translate(x,y); if(sy)g.scale(1,sy);
  var gr=g.createRadialGradient(0,0,0,0,0,r);
  for(var i=0;i<stops.length;i++)gr.addColorStop(stops[i][0],stops[i][1]);
  g.fillStyle=gr; g.fillRect(-r,-r,r*2,r*2); g.restore();
}
/* Built lazily on the first canvas frame: blurring these three layers
   during script parse blocked the scene image's first paint. */
var lampLayer=null,moonLayer=null,crtLayer=null;
function ensureLightLayers(){
  if(lampLayer)return;
/* warm lamp: bulb halo + cone falling down-left onto bed/desk + pool of light */
lampLayer=lightLayer(function(g){
  g.globalCompositeOperation='screen';
  var cone=g.createLinearGradient(BULB.x,BULB.y,1240,860);
  cone.addColorStop(0,'rgba(255,196,96,0.34)');
  cone.addColorStop(0.55,'rgba(255,176,80,0.16)');
  cone.addColorStop(1,'rgba(255,160,64,0)');
  g.fillStyle=cone;
  g.beginPath();
  g.moveTo(1278,386); g.lineTo(1472,458); g.lineTo(1606,872); g.lineTo(1108,724);
  g.closePath(); g.fill();
  radial(g,BULB.x,BULB.y,330,[[0,'rgba(255,224,150,0.55)'],[0.35,'rgba(255,196,96,0.22)'],[1,'rgba(255,180,80,0)']]);
  radial(g,1330,820,520,[[0,'rgba(255,190,100,0.20)'],[1,'rgba(255,170,80,0)']],0.42);
  radial(g,1180,560,300,[[0,'rgba(255,200,110,0.13)'],[1,'rgba(255,180,90,0)']]);
});
/* cool moonlight spilling from the window */
moonLayer=lightLayer(function(g){
  g.globalCompositeOperation='screen';
  var beam=g.createLinearGradient(600,300,1150,900);
  beam.addColorStop(0,'rgba(120,170,255,0.20)');
  beam.addColorStop(1,'rgba(120,170,255,0)');
  g.fillStyle=beam;
  g.beginPath();
  g.moveTo(470,96); g.lineTo(772,96); g.lineTo(1180,940); g.lineTo(560,940);
  g.closePath(); g.fill();
  radial(g,615,315,430,[[0,'rgba(130,180,255,0.20)'],[1,'rgba(130,180,255,0)']]);
});
/* teal CRT spill: desk pool, face side, wall wash. Kept off the lamp. */
crtLayer=lightLayer(function(g){
  g.globalCompositeOperation='screen';
  radial(g,1880,575,560,[[0,'rgba(64,220,205,0.26)'],[0.6,'rgba(64,220,205,0.10)'],[1,'rgba(64,220,205,0)']]);
  radial(g,1620,985,620,[[0,'rgba(70,225,210,0.30)'],[1,'rgba(70,225,210,0)']],0.36);
  radial(g,1120,520,250,[[0,'rgba(90,225,215,0.16)'],[1,'rgba(90,225,215,0)']],1.25);
});
}

/* ---------- CRT screen content (redrawn only when % / band changes) ---------- */
var scr=mk(1280,835), sg=scr.getContext('2d'), lastScrKey='';
function drawScreen(p,done,band,site,t){
  var key=Math.round(p*100)+'|'+(done?1:0)+'|'+band+'|'+Math.round((site||0)*40)+'|'+(site>0?Math.floor((t||0)*8):0);
  if(key===lastScrKey)return; lastScrKey=key;
  var g=sg;
  g.setTransform(1280/920,0,0,835/600,0,0);
  g.fillStyle='#17808a'; g.fillRect(0,0,920,600);
  var vg=g.createRadialGradient(460,300,120,460,300,640);
  vg.addColorStop(0,'rgba(255,255,255,0.10)'); vg.addColorStop(1,'rgba(0,40,48,0.28)');
  g.fillStyle=vg; g.fillRect(0,0,920,600);
  /* desktop icons */
  g.textAlign='center';
  var icons=[['#e8d77a',54,86],['#e8d77a',54,196],['#cfe8e4',54,306]];
  for(var i=0;i<icons.length;i++){
    g.fillStyle=icons[i][0]; g.fillRect(icons[i][1]-26,icons[i][2]-20,52,40);
    g.fillStyle='rgba(0,0,0,0.25)'; g.fillRect(icons[i][1]-26,icons[i][2]+12,52,8);
    g.fillStyle='rgba(255,255,255,0.85)'; g.fillRect(icons[i][1]-30,icons[i][2]+30,60,7);
  }
  /* window */
  g.fillStyle='#0d2b33'; g.fillRect(158,108,660,402);
  g.fillStyle='#eef6ee'; g.fillRect(150,100,660,402);
  var tg=g.createLinearGradient(150,100,810,100);
  tg.addColorStop(0,'#23408f'); tg.addColorStop(1,'#1a9a94');
  g.fillStyle=tg; g.fillRect(150,100,660,52);
  g.fillStyle='#fff'; g.textAlign='left'; g.font='bold 26px ui-monospace,monospace';
  g.fillText('ansh.space',172,136);
  g.textAlign='right'; g.font='bold 24px ui-monospace,monospace';
  g.fillText('_  □  ×',792,136);
  g.textAlign='center'; g.fillStyle='#17666a';
  g.font='bold 74px ui-monospace,monospace';
  g.fillText(done?'READY':'LOADING...',480,268);
  /* segmented bar */
  g.strokeStyle='#17666a'; g.lineWidth=6; g.strokeRect(250,306,460,64);
  var segs=14, lit=Math.round(p*segs);
  for(var s2=0;s2<lit;s2++){
    g.fillStyle=s2%2?'#4fb865':'#5fd97a';
    g.fillRect(260+s2*32,316,24,44);
  }
  g.fillStyle='#17666a'; g.font='bold 66px ui-monospace,monospace';
  g.fillText(Math.floor(p*100)+'%',480,452);
  /* taskbar */
  g.fillStyle='#c4c8c8'; g.fillRect(0,548,920,52);
  g.fillStyle='#9aa3a3'; g.fillRect(0,548,920,4);
  g.fillStyle='#17666a'; g.font='bold 24px ui-monospace,monospace'; g.textAlign='left';
  g.fillText('▣ Start',22,584);
  g.textAlign='right'; g.fillText(done?'done':'working…',896,584);
  if(site>0){g.fillStyle='rgba(6,13,9,'+Math.min(1,site*2.2).toFixed(2)+')';g.fillRect(0,0,920,600);}
  /* scanlines + rolling refresh band */
  g.fillStyle='rgba(0,30,40,0.13)';
  for(var y=0;y<600;y+=6)g.fillRect(0,y,920,2);
  if(band>=0){
    var bg=g.createLinearGradient(0,band-70,0,band+70);
    bg.addColorStop(0,'rgba(255,255,255,0)');
    bg.addColorStop(0.5,'rgba(255,255,255,0.13)');
    bg.addColorStop(1,'rgba(255,255,255,0)');
    g.fillStyle=bg; g.fillRect(0,band-70,920,140);
  }
}
/* warp the screen canvas into the CRT quad (6x6 mesh, cheap) */
function quad(img,q){
  var n=6;
  function at(u,v){
    return [lerp(lerp(q[0][0],q[1][0],u),lerp(q[3][0],q[2][0],u),v),
            lerp(lerp(q[0][1],q[1][1],u),lerp(q[3][1],q[2][1],u),v)];
  }
  function tri(s,d){
    var a=s[0][0],b=s[0][1],c=s[1][0],e=s[1][1],f=s[2][0],h=s[2][1];
    var D=(c-a)*(h-b)-(f-a)*(e-b); if(!D)return;
    var A=((d[1][0]-d[0][0])*(h-b)-(d[2][0]-d[0][0])*(e-b))/D;
    var B=((d[1][1]-d[0][1])*(h-b)-(d[2][1]-d[0][1])*(e-b))/D;
    var C=((d[2][0]-d[0][0])*(c-a)-(d[1][0]-d[0][0])*(f-a))/D;
    var E=((d[2][1]-d[0][1])*(c-a)-(d[1][1]-d[0][1])*(f-a))/D;
    var cx=(d[0][0]+d[1][0]+d[2][0])/3, cy=(d[0][1]+d[1][1]+d[2][1])/3;
    ctx.save(); ctx.beginPath();
    for(var i=0;i<3;i++){
      var px=d[i][0],py=d[i][1],L=Math.hypot(px-cx,py-cy)||1;
      ctx.lineTo(px+(px-cx)/L*1.2, py+(py-cy)/L*1.2);
    }
    ctx.clip();
    ctx.transform(A,B,C,E,d[0][0]-A*a-C*b,d[0][1]-B*a-E*b);
    ctx.drawImage(img,0,0);
    ctx.restore();
  }
  for(var r=0;r<n;r++)for(var c2=0;c2<n;c2++){
    var U=[c2/n,(c2+1)/n],V=[r/n,(r+1)/n];
    var P=function(i,j){return [U[i]*img.width,V[j]*img.height];};
    var Q=function(i,j){return at(U[i],V[j]);};
    tri([P(0,0),P(1,0),P(1,1)],[Q(0,0),Q(1,0),Q(1,1)]);
    tri([P(0,0),P(1,1),P(0,1)],[Q(0,0),Q(1,1),Q(0,1)]);
  }
}

/* ---------- stars, dust, keys ---------- */
var STARS=[];
(function(){
  var panes=[[478,102,578,292],[622,102,758,292],[478,342,578,528],[622,342,700,528]];
  for(var i=0;i<34;i++){
    var p=panes[i%4];
    STARS.push({x:lerp(p[0],p[2],rnd(i*3+1)),y:lerp(p[1],p[3],rnd(i*3+2)),
                r:2.2+rnd(i*3+3)*2.6,ph:rnd(i*7)*6.28,sp:0.7+rnd(i*11)*1.6});
  }
})();
var DUST=[];
for(var di=0;di<38;di++){
  DUST.push({u:rnd(di*5+1),v:rnd(di*5+2),s:1.4+rnd(di*5+3)*2.4,ph:rnd(di*13)*6.28});
}
/* Fingertip patches, verbatim from the uploaded ansh-loader.html:
   two far-hand fingertips, then the three near (right) hand fingers.
   These polygons are cut straight out of the artwork itself, so the
   fingers keep their exact pixel edges and colours. Nothing about
   the hands is redrawn with shapes; only these patches move. */
var FINGER_PATCHES=[
  [[1423,904],[1468,909],[1471,954],[1438,941]],
  [[1386,923],[1423,929],[1423,961],[1392,957]],
  [[1509,995],[1557,1023],[1561,1052],[1517,1037]],
  [[1488,1026],[1543,1054],[1548,1075],[1495,1060]],
  [[1454,1043],[1507,1071],[1500,1094],[1457,1075]]
];
/* typing order: the uploaded file's beat pattern, alternating hands */
var TYPE_SEQ=[0,3,1,4,2,0,3,1];

/* ---------- layout ---------- */
var vw=0,vh=0,dpr=1,rect=null,backdrop=null,portrait=false,isPhone=false;
function layout(){
  vw=window.innerWidth; vh=window.innerHeight;
  /* phones: cap the canvas backing store harder. The art is pixel style,
     so 1.5x stays crisp while cutting per-frame fill cost by ~26%. */
  isPhone=Math.min(vw,vh)<700&&window.matchMedia('(pointer:coarse)').matches;
  dpr=clamp(window.devicePixelRatio||1,1,isPhone?1.25:1.5);
  cv.width=Math.round(vw*dpr); cv.height=Math.round(vh*dpr);
  portrait=vw/vh<1.05;
  var k,dw,dh;
  if(portrait){
    /* Focal crop spans the hair and left headphone (x~560) through the lamp
       and keyboard to past the loading window (right edge x~2191), so none
       of them clip. The scene is drawn taller than a plain fit-width band
       (separate x/y scales, stretch capped) so it fills most of the phone
       height instead of leaving dark quarters above and below. */
    var cropL=535,cropR=2320;
    var kx=vw/(cropR-cropL);
    var dh2=Math.min(vh*0.72,H*kx*1.75);
    var ky=dh2/H;
    rect={x:0,y:(vh-dh2)/2-8,w:vw,h:dh2,k:kx,kx:kx,ky:ky,focal:(cropL+cropR)/2};
  }else{
    k=Math.max(vw/W,vh/H)*1.035; /* slight overscan so parallax never shows an edge */
    dw=W*k; dh=H*k;
    rect={x:(vw-dw)/2,y:(vh-dh)/2,w:dw,h:dh,k:k,kx:k,ky:k};
  }
  backdrop=null;
  sizeWhoosh();
  if(portrait&&art){
    /* Blurred extension of the same focal crop, stretched over the full
       screen so its colours line up with the scene band and the remaining
       top/bottom space reads as part of the room, not letterbox bars. */
    backdrop=mk(Math.max(2,Math.round(vw/6)),Math.max(2,Math.round(vh/6)));
    var g=backdrop.getContext('2d');
    g.imageSmoothingEnabled=true;
    g.drawImage(art,535,0,2320-535,H,0,0,backdrop.width,backdrop.height);
    var bg=g.createLinearGradient(0,0,0,backdrop.height);
    bg.addColorStop(0,'rgba(6,9,17,0.72)');
    bg.addColorStop(0.5,'rgba(6,9,17,0.52)');
    bg.addColorStop(1,'rgba(6,9,17,0.74)');
    g.fillStyle=bg; g.fillRect(0,0,backdrop.width,backdrop.height);
  }
}
var resizeTimer=0;
function relayout(){
  clearTimeout(resizeTimer);
  resizeTimer=setTimeout(function(){
    if(window.innerWidth===vw&&window.innerHeight===vh)return;
    layout(); if(reduced||finished)draw(performance.now());
  },80);
}
window.addEventListener('resize',relayout);
window.addEventListener('orientationchange',relayout);

/* ---------- parallax (pointer + gyro if already available) ---------- */
var par={x:0,y:0,tx:0,ty:0};
if(!reduced){
  window.addEventListener('pointermove',function(e){
    if(e.pointerType==='touch')return; /* finger drags are not parallax */
    par.tx=(e.clientX/vw-0.5)*2; par.ty=(e.clientY/vh-0.5)*2;
  },{passive:true});
  window.addEventListener('deviceorientation',function(e){
    if(e.gamma==null||e.beta==null)return;
    par.tx=clamp(e.gamma/28,-1,1); par.ty=clamp((e.beta-42)/28,-1,1);
  },{passive:true});
}

/* ---------- state ---------- */
var art=null,finished=false,elapsed=0,lastNow=0,raf=0,running=false,startStamp=0;
var finishStamp=0,zoomDone=false,lastDraw=0,phaseTime=0;
var siteFull=document.getElementById('loaderRealSite'),dockEl=document.getElementById('loaderDock');
function easeInOut(t){return t<0.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;}
/* Whoosh: long accelerating rush (ease-in cubed) covering most of the
   distance, then a short smooth settle. Velocity peaks at the join. */
function whooshEase(t){
  if(t<=0)return 0; if(t>=1)return 1;
  if(t<0.72){var u=t/0.72;return 0.88*u*u*u;}
  var v=(t-0.72)/0.28; return 0.88+0.12*(1-Math.pow(1-v,3));
}
function whooshVel(t){ /* 0..1, peak at the rush/settle join */
  var d=(whooshEase(Math.min(1,t+0.012))-whooshEase(Math.max(0,t-0.012)))/0.024;
  return clamp(d/3.67,0,1);
}
var whooshCv=document.getElementById('loaderWhoosh'), wg=whooshCv.getContext('2d');
var proj={cx:0,cy:0,w:0,h:0}; /* projected CRT glass, screen space */
function sizeWhoosh(){
  whooshCv.width=Math.round(vw*dpr); whooshCv.height=Math.round(vh*dpr);
}
function drawWhoosh(raw,vel,t){
  wg.setTransform(dpr,0,0,dpr,0,0);
  wg.clearRect(0,0,vw,vh);
  if(raw<=0||raw>=1||vel<0.02)return;
  var cx=proj.cx, cy=proj.cy;
  /* screen edges rushing past the camera: trailing bezel echoes that
     expand beyond the viewport and fade as they pass */
  for(var e=2;e>=0;e--){
    var sc=1-e*0.055*(0.4+vel);
    var bw=proj.w*sc, bh=proj.h*sc;
    if(bw>vw*1.9||bh>vh*1.9)continue;
    var fade=clamp(1.5-Math.max(bw/vw,bh/vh),0,1);
    var alpha=(0.55-e*0.16)*vel*fade;
    if(alpha<0.02)continue;
    wg.save();
    wg.beginPath();
    var rr=Math.min(46,26*sc+8);
    if(wg.roundRect)wg.roundRect(cx-bw/2,cy-bh/2,bw,bh,rr); else wg.rect(cx-bw/2,cy-bh/2,bw,bh);
    wg.strokeStyle='rgba(16,34,27,'+alpha.toFixed(3)+')';
    wg.lineWidth=Math.max(3,Math.min(30,proj.w*0.045))* (1-e*0.22);
    wg.stroke();
    wg.strokeStyle='rgba(120,255,205,'+(alpha*0.55).toFixed(3)+')';
    wg.lineWidth=2;
    wg.stroke();
    wg.restore();
  }
  /* radial motion streaks flying outward from the glass centre */
  var maxR=Math.hypot(vw,vh)*0.62;
  var cols=['140,255,205','90,230,220','255,255,255','255,205,140','200,225,210'];
  wg.save(); wg.lineCap='round';
  var streaks=isPhone?72:120;
  for(var i=0;i<streaks;i++){
    var ang=rnd(i*3+1)*6.283;
    var phase=(rnd(i*5+2)+raw*(1.6+rnd(i*7+3)*1.5))%1;
    var r0=Math.pow(phase,1.5)*maxR;
    var len=(26+230*vel)*(0.35+phase)*(0.5+rnd(i*11+4));
    var al=vel*(1-phase)*0.75*(0.35+rnd(i*13+5)*0.65);
    if(al<0.02)continue;
    var dx=Math.cos(ang), dy=Math.sin(ang);
    wg.strokeStyle='rgba('+cols[i%cols.length]+','+al.toFixed(3)+')';
    wg.lineWidth=0.8+2.6*phase*vel;
    wg.beginPath();
    wg.moveTo(cx+dx*r0,cy+dy*r0);
    wg.lineTo(cx+dx*(r0+len),cy+dy*(r0+len));
    wg.stroke();
  }
  wg.restore();
  /* tunnel vignette at peak speed */
  var vg=wg.createRadialGradient(cx,cy,Math.min(vw,vh)*0.24,cx,cy,Math.max(vw,vh)*0.72);
  vg.addColorStop(0,'rgba(3,8,6,0)');
  vg.addColorStop(1,'rgba(3,8,6,'+(0.42*vel).toFixed(3)+')');
  wg.fillStyle=vg; wg.fillRect(0,0,vw,vh);
  /* pass-through flash as the glass plane crosses the camera */
  if(raw>0.76&&raw<0.99){
    var fl=Math.sin((raw-0.76)/0.23*Math.PI)*0.20;
    var fg=wg.createRadialGradient(cx,cy,0,cx,cy,Math.max(vw,vh)*0.62);
    fg.addColorStop(0,'rgba(225,255,240,'+fl.toFixed(3)+')');
    fg.addColorStop(1,'rgba(225,255,240,0)');
    wg.fillStyle=fg; wg.fillRect(0,0,vw,vh);
  }
}
var shownPct=-1;
function setProgress(p,done){
  var pct=Math.floor(p*100);
  if(pct!==shownPct){
    shownPct=pct;
    pctEl.textContent=pct+'%';
    fillEl.style.width=pct+'%';
    barEl.setAttribute('aria-valuenow',pct);
  }
  var label=done?'Ready':(p<0.35?'Warming up':(p<0.75?'Loading':'Almost there'));
  if(statusEl.textContent!==label)statusEl.textContent=label;
}
function finish(){
  if(finished)return;
  finished=true; elapsed=DURATION; finishStamp=performance.now();
  setProgress(1,true);
  liveEl.textContent='Loading complete. Opening ansh.space.';
  /* failsafe: even if rAF stalls at the last frame, the real site
     must be revealed and interactive right after the whoosh ends */
  setTimeout(cleanupLoader,reduced?2300:3450);
  if(!running)startLoop();
}

var hiddenAt=0;
document.addEventListener('visibilitychange',function(){
  if(document.hidden){
    hiddenAt=performance.now(); running=false; cancelAnimationFrame(raf);
  }else{
    var shift=performance.now()-hiddenAt;
    startStamp+=shift; if(finishStamp)finishStamp+=shift;
    lastNow=performance.now(); startLoop();
  }
});

/* ---------- drawing helpers (scene coordinates) ---------- */
function led(x,y,r,color,alpha,halo){
  if(alpha<=0.01)return;
  ctx.save(); ctx.globalCompositeOperation='screen';
  var g=ctx.createRadialGradient(x,y,0,x,y,halo);
  g.addColorStop(0,color.replace('A',String(0.55*alpha)));
  g.addColorStop(1,color.replace('A','0'));
  ctx.fillStyle=g; ctx.fillRect(x-halo,y-halo,halo*2,halo*2);
  ctx.restore();
  ctx.save(); ctx.globalAlpha=alpha; ctx.fillStyle=color.replace('A','1');
  ctx.fillRect(x-r,y-r*1.5,r*2,r*3); ctx.restore();
}
function blinkAmount(t){
  /* irregular blink: mostly open, ~140ms close every few seconds */
  var cycle=3.6+Math.floor(t/3.6)%3*0.7, ph=t%cycle;
  if(ph<cycle-0.16)return 0;
  var u=(ph-(cycle-0.16))/0.16;
  return Math.sin(u*Math.PI);
}
function drawLid(x0,x1,yTop,yBot,a){
  if(a<=0.02)return;
  ctx.save(); ctx.globalCompositeOperation='source-over';
  var yb=lerp(yTop,yBot,a), m=(x0+x1)/2;
  var g=ctx.createLinearGradient(0,yTop-16,0,yb+10);
  g.addColorStop(0,'#eaa87c'); g.addColorStop(1,'#f4ba8d');
  ctx.fillStyle=g;
  ctx.beginPath();
  ctx.moveTo(x0,yTop+12);
  ctx.quadraticCurveTo(m,yTop-16,x1,yTop+8);
  ctx.lineTo(x1,yb-4);
  ctx.quadraticCurveTo(m,yb+10,x0,yb-4);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle='rgba(38,22,18,0.9)'; ctx.lineWidth=5; ctx.lineCap='round';
  ctx.beginPath();
  ctx.moveTo(x0+3,yb-5);
  ctx.quadraticCurveTo(m,yb+8,x1-3,yb-5);
  ctx.stroke();
  ctx.restore();
}
/* Cut each fingertip patch out of the artwork exactly as the uploaded
   file does: clip to the polygon, copy the pixels, no colour keying,
   no feathering, no reshaping. At rest a patch sits at offset 0 and is
   pixel-identical to the painting underneath. */
var fingerSprites=null;
function buildFingerSprites(){
  fingerSprites=FINGER_PATCHES.map(function(pts){
    var xs=pts.map(function(a){return a[0];}), ys=pts.map(function(a){return a[1];});
    var bx=Math.min.apply(null,xs), by=Math.min.apply(null,ys);
    var c=mk(Math.max.apply(null,xs)-bx,Math.max.apply(null,ys)-by);
    var g=c.getContext('2d');
    g.beginPath();
    pts.forEach(function(a){ g.lineTo(a[0]-bx,a[1]-by); });
    g.closePath(); g.clip();
    g.drawImage(art,-bx,-by,W,H);
    return {c:c,x:bx,y:by};
  });
}
function fingerPress(i,t,typing){
  if(!typing)return 0;
  var step=0.16, slot=Math.floor(t/step);
  var cur=TYPE_SEQ[slot%TYPE_SEQ.length];
  var prev=TYPE_SEQ[(slot-1+TYPE_SEQ.length)%TYPE_SEQ.length];
  var u=(t%step)/step, press=0;
  if(i===cur)press=Math.sin(Math.min(u*1.3,1)*Math.PI*0.5);          /* strike down */
  if(i===prev)press=Math.max(press,Math.cos(Math.min(u*1.5,1)*Math.PI*0.5)); /* lift off */
  return press;
}
function drawHands(t,typing){
  if(!fingerSprites||!typing)return;
  ctx.save();
  ctx.globalCompositeOperation='source-over';
  ctx.globalAlpha=1;
  for(var i=0;i<fingerSprites.length;i++){
    var s=fingerSprites[i], press=fingerPress(i,t,typing);
    if(press<=0)continue;
    /* Press travel in hard 3px steps, the old pixel-video cadence:
       the real fingertip patch dips onto its key and comes back,
       exactly the uploaded file's move, just deep enough to read. */
    var dy=Math.round(press*9/3)*3;
    if(dy>0)ctx.drawImage(s.c,s.x,s.y+dy);
  }
  ctx.restore();
}
function drawGlasses(t){
  /* black spectacles in the same pixel form, seated on the eyes;
     drawn in scene space so they ride the head bob and parallax */
  ctx.save();
  ctx.globalCompositeOperation='source-over';
  var lenses=[[886,418,118,92],[1036,424,100,88]];
  /* temple arm back to the headphone */
  ctx.strokeStyle='#16110e'; ctx.lineWidth=12; ctx.lineCap='round';
  ctx.beginPath(); ctx.moveTo(890,448); ctx.quadraticCurveTo(838,442,806,462); ctx.stroke();
  ctx.strokeStyle='rgba(255,235,210,0.28)'; ctx.lineWidth=3;
  ctx.beginPath(); ctx.moveTo(888,443); ctx.quadraticCurveTo(838,437,808,457); ctx.stroke();
  for(var i=0;i<2;i++){
    var L=lenses[i];
    ctx.beginPath();
    if(ctx.roundRect)ctx.roundRect(L[0],L[1],L[2],L[3],30); else ctx.rect(L[0],L[1],L[2],L[3]);
    ctx.fillStyle='rgba(175,218,255,0.08)'; ctx.fill();
    ctx.save(); ctx.clip();
    if(!reduced){ /* slow glint travelling across the glass */
      var gx=L[0]-30+((t*26+i*70)%190);
      var gg=ctx.createLinearGradient(gx,L[1],gx+44,L[1]+L[3]);
      gg.addColorStop(0,'rgba(255,255,255,0)');
      gg.addColorStop(0.5,'rgba(255,255,255,0.16)');
      gg.addColorStop(1,'rgba(255,255,255,0)');
      ctx.fillStyle=gg; ctx.fillRect(L[0],L[1],L[2],L[3]);
    }
    ctx.restore();
    ctx.beginPath();
    if(ctx.roundRect)ctx.roundRect(L[0],L[1],L[2],L[3],30); else ctx.rect(L[0],L[1],L[2],L[3]);
    ctx.strokeStyle='#16110e'; ctx.lineWidth=12; ctx.stroke();
    ctx.strokeStyle='rgba(255,235,210,0.30)'; ctx.lineWidth=3;
    ctx.beginPath();
    if(ctx.roundRect)ctx.roundRect(L[0]+5,L[1]+5,L[2]-10,L[3]-10,25); else ctx.rect(L[0]+5,L[1]+5,L[2]-10,L[3]-10);
    ctx.stroke();
  }
  /* bridge + nose pads */
  ctx.strokeStyle='#16110e'; ctx.lineWidth=11;
  ctx.beginPath(); ctx.moveTo(1002,452); ctx.quadraticCurveTo(1019,438,1038,454); ctx.stroke();
  ctx.lineWidth=7;
  ctx.beginPath(); ctx.moveTo(998,486); ctx.lineTo(1012,500); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(1042,490); ctx.lineTo(1030,502); ctx.stroke();
  ctx.restore();
}
function drawAmbient(t){
  if(reduced)return;
  var step=Math.floor(t*8)/8;             /* old pixel-video cadence */
  ctx.save();
  ctx.globalCompositeOperation='screen';
  /* city windows in the night panes, toggling on and off */
  var wins=[[520,470],[548,492],[660,452],[688,500],[505,520],[640,520]];
  for(var i=0;i<wins.length;i++){
    var on=rnd(Math.floor(step*0.5)*13+i*7)>0.45;
    if(on){ ctx.fillStyle='rgba(255,205,120,0.55)'; ctx.fillRect(wins[i][0],wins[i][1],9,12); }
  }
  /* occasional shooting star across the top panes */
  var sq=(t%9.5)/1.1;
  if(sq<1){
    var sx=500+sq*230, sy=130+sq*95;
    var sg3=ctx.createLinearGradient(sx-64,sy-26,sx,sy);
    sg3.addColorStop(0,'rgba(220,238,255,0)'); sg3.addColorStop(1,'rgba(220,238,255,0.8)');
    ctx.strokeStyle=sg3; ctx.lineWidth=3.5; ctx.lineCap='round';
    ctx.beginPath(); ctx.moveTo(sx-64,sy-26); ctx.lineTo(sx,sy); ctx.stroke();
  }
  /* lamp shade glint + coffee surface shimmer + book spines catching light */
  ctx.fillStyle='rgba(255,226,170,'+(0.10+0.06*Math.sin(step*2.2)).toFixed(3)+')';
  ctx.beginPath(); ctx.ellipse(1338,352,52,15,-0.5,0,6.29); ctx.fill();
  ctx.fillStyle='rgba(255,214,160,'+(0.12+0.08*Math.sin(step*3.1)).toFixed(3)+')';
  ctx.beginPath(); ctx.ellipse(1368,752,34,7,0,0,6.29); ctx.fill();
  ctx.fillStyle='rgba(200,220,255,'+(0.05+0.04*Math.sin(step*1.7+2)).toFixed(3)+')';
  ctx.fillRect(96,430,120,120);
  /* blanket breathing shadow on the bed */
  ctx.globalCompositeOperation='multiply';
  ctx.fillStyle='rgba(90,64,54,'+(0.10+0.05*Math.sin(step*1.15)).toFixed(3)+')';
  ctx.beginPath(); ctx.ellipse(1130,700,190,52,-0.18,0,6.29); ctx.fill();
  ctx.restore();
  /* shelf clock second hand, ticking in steps */
  ctx.save();
  ctx.globalCompositeOperation='source-over';
  ctx.strokeStyle='rgba(40,30,28,0.85)'; ctx.lineWidth=3.5; ctx.lineCap='round';
  var ang=(Math.floor(t)%60)/60*6.283-1.571;
  ctx.beginPath(); ctx.moveTo(262,330);
  ctx.lineTo(262+Math.cos(ang)*17,330+Math.sin(ang)*17); ctx.stroke();
  ctx.restore();
}
function drawSteam(t){
  ctx.save(); ctx.lineCap='round';
  for(var i=0;i<3;i++){
    var speed=0.16+i*0.035, q=(t*speed+i/3)%1;
    var baseX=1352+i*26, rise=q*215;
    var sway=Math.sin(q*7+i*2.1+t*0.7)*20*q;
    var alpha=Math.sin(q*Math.PI)*0.30;
    ctx.strokeStyle='rgba(240,244,246,'+alpha.toFixed(3)+')';
    ctx.lineWidth=7+q*13;
    ctx.beginPath();
    ctx.moveTo(baseX,752);
    ctx.bezierCurveTo(baseX-16+sway*0.3,752-rise*0.35,
                      baseX+22+sway*0.7,752-rise*0.7,
                      baseX+sway,752-rise);
    ctx.stroke();
  }
  ctx.restore();
}

/* ---------- real ansh.space inside the CRT ----------
   Clone the actual masthead + hero DOM (same nodes, same CSS, no replica
   drawing), scale that live clone into the projected CRT glass, whoosh it
   to full screen, then remove the loader to reveal the real page beneath
   in the identical position. */
var loaderRoot=document.getElementById('anshLoader');
var realSite=document.getElementById('loaderRealSite');
var loaderDone=false;
function buildRealSiteClone(){
  try{
    var mast=document.querySelector('body > .masthead');
    var hero=document.getElementById('hero');
    if(!mast||!hero)return;
    var m=mast.cloneNode(true), main=document.createElement('main');
    var h=hero.cloneNode(true);
    [m,h].forEach(function(n){
      n.removeAttribute('id');
      n.querySelectorAll('[id]').forEach(function(x){x.removeAttribute('id');});
      n.querySelectorAll('a,button').forEach(function(x){x.setAttribute('tabindex','-1');});
    });
    var fit=document.createElement('img'); fit.className='loader-fit'; fit.src='data:image/webp;base64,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'; fit.alt=''; fit.style.objectFit='contain';fit.style.background='#060d09'; realSite.appendChild(fit);
    var bg=getComputedStyle(document.body).backgroundColor;
    if(bg&&bg!=='rgba(0, 0, 0, 0)')realSite.style.background=bg;
  }catch(e){}
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',buildRealSiteClone);else buildRealSiteClone();
function cleanupLoader(){
  if(loaderDone)return; loaderDone=true;
  running=false; cancelAnimationFrame(raf);
  document.documentElement.classList.remove('ansh-loading');
  document.documentElement.style.filter='';document.body.style.filter='';
  document.documentElement.style.opacity='';document.body.style.opacity='';
  if(loaderRoot&&loaderRoot.parentNode)loaderRoot.parentNode.removeChild(loaderRoot);
  /* always open at the intro: no anchor/scroll-restoration jump */
  try{history.replaceState(null,'',location.pathname+location.search);}catch(e){}
  if('scrollRestoration' in history)history.scrollRestoration='manual';
  window.scrollTo(0,0);
  requestAnimationFrame(function(){window.scrollTo(0,0);});
  setTimeout(function(){window.scrollTo(0,0);window.dispatchEvent(new Event('resize'));},60);
}

/* Projective map of clone rect (0,0)-(cw,ch) onto CRT glass quad,
   as CSS matrix3d: seats the site inside monitor perspective. */
function homography(cw,ch,q){
  var src=[[0,0],[cw,0],[cw,ch],[0,ch]],A=[],b=[],i,r,c;
  for(i=0;i<4;i++){var x=src[i][0],y=src[i][1],X=q[i][0],Y=q[i][1];
    A.push([x,y,1,0,0,0,-x*X,-y*X]);b.push(X);
    A.push([0,0,0,x,y,1,-x*Y,-y*Y]);b.push(Y);}
  for(c=0;c<8;c++){var piv=c;
    for(r=c+1;r<8;r++)if(Math.abs(A[r][c])>Math.abs(A[piv][c]))piv=r;
    if(Math.abs(A[piv][c])<1e-12)return 'none';
    var ta=A[c];A[c]=A[piv];A[piv]=ta;var tb=b[c];b[c]=b[piv];b[piv]=tb;
    for(r=0;r<8;r++){if(r===c)continue;var f=A[r][c]/A[c][c];
      for(i=c;i<8;i++)A[r][i]-=f*A[c][i];b[r]-=f*b[c];}}
  var s=[];for(i=0;i<8;i++)s[i]=b[i]/A[i][i];
  return 'matrix3d('+[s[0],s[3],0,s[6],s[1],s[4],0,s[7],0,0,1,0,s[2],s[5],0,1]
    .map(function(v){return v.toFixed(6);}).join(',')+')';
}
function updateRealSite(site,zoom,zoomRaw,full,zt){
  if(loaderDone)return;
  if(site>0&&!realSite.firstChild)buildRealSiteClone();
  if(reduced){
    realSite.style.display=site>0?'block':'none';
    realSite.style.opacity=String(site);
    realSite.style.transform='none';
    if(finished&&zt>2.2)cleanupLoader();
    return;
  }
  if(site<=0){realSite.style.opacity='0';realSite.style.display='none';realSite.style.visibility='hidden';return;}
  /* projected CRT glass from the previous frame's scene transform;
     before zoom starts proj holds the monitor rect, during the whoosh
     it expands past the viewport exactly with the canvas camera. */
  /* Perspective-fit inside the CRT: the clone is laid out at the
     screen's own aspect ratio (so content reflows like a real window
     on that monitor, never stretched), then mapped corner-to-corner
     onto the projected glass quad with a homography. During the
     whoosh the quad expands and the clone width grows to the real
     viewport, so perspective flattens naturally into full screen. */
  var open=easeOut(site);
  var shrink=lerp(0.72,1,open);
  var flat=easeOut(clamp((zoomRaw-0.5)/0.5,0,1)); /* stay seated in glass while camera rushes, flatten late */
  var quad=proj.quad||[[proj.cx-proj.w/2,proj.cy-proj.h/2],[proj.cx+proj.w/2,proj.cy-proj.h/2],[proj.cx+proj.w/2,proj.cy+proj.h/2],[proj.cx-proj.w/2,proj.cy+proj.h/2]];
  /* inset inside the bezel, relaxing as it flattens */
  var cen=[(quad[0][0]+quad[2][0])/2,(quad[0][1]+quad[2][1])/2];
  var inset=lerp(0.035,0,flat);
  quad=quad.map(function(pt){return [lerp(pt[0],cen[0],inset),lerp(pt[1],cen[1],inset)];});
  /* opening grow from the loading window */
  quad=quad.map(function(pt){return [lerp(cen[0],pt[0],shrink),lerp(cen[1],pt[1],shrink)];});
  var view=[[0,0],[vw,0],[vw,vh],[0,vh]];
  /* Fit the WHOLE hero viewport inside the glass: clone stays laid
     out at the real viewport size (nav, heading, profile, buttons all
     visible, nothing cropped), scaled down uniformly to fit within
     the quad with margins, letterboxed on the screen background.
     Corners are bilinear points on the quad so perspective matches
     the monitor angle; whoosh flattens to exact full screen. */
  /* Fill the glass edge to edge: clone canvas matches glass aspect,
     hero fitted complete inside it on the site background (no green
     margins, no floating screenshot), morphing to exact viewport
     aspect as it flattens so the final frame is undistorted. */
  var target=quad.map(function(pt,i){return [lerp(pt[0],view[i][0],flat),lerp(pt[1],view[i][1],flat)];});
  var cw=Math.round(lerp(1000,vw,flat)), ch=Math.round(lerp(1063,vh,flat));
  realSite.style.width=cw+'px';realSite.style.height=ch+'px';
  var fitEl=realSite.firstChild;
  if(fitEl){var fs=1;
    fitEl.style.width=cw+'px';fitEl.style.height=ch+'px';
    fitEl.style.transform='translate(-50%,-50%) scale('+fs.toFixed(4)+')';}
  realSite.style.display='block';realSite.style.visibility='visible';
  realSite.style.opacity=String(Math.min(1,site*1.8));
  realSite.style.clipPath='none';
  realSite.style.boxShadow='inset 0 0 '+(70*(1-flat)).toFixed(0)+'px rgba(0,0,0,'+(0.55*(1-flat)).toFixed(2)+'), inset 0 0 10px rgba(120,255,220,'+(0.30*(1-flat)).toFixed(2)+')';
  realSite.style.transform=homography(cw,ch,target);
  realSite.style.setProperty('--scan',String(Math.max(0,1-flat)));
  realSite.style.filter=''; /* crisp, no dull fade */
  if(full>=1)cleanupLoader();
}
/* never trap the visitor: hard timeout + artwork failure reveal */
var watchdogLast=-1,watchdogStuck=0;
var watchdog=setInterval(function(){
  if(loaderDone){clearInterval(watchdog);return;}
  if(shownPct===watchdogLast)watchdogStuck+=500;else{watchdogStuck=0;watchdogLast=shownPct;}
  if(watchdogStuck>=20000){clearInterval(watchdog);cleanupLoader();}
},500);

function draw(now){
  if(!art||!rect)return;
  ensureLightLayers();
  var t=now/1000;
  var p=clamp(elapsed/DURATION,0,1);
  var pe=p<1?(0.25*p+0.75*easeOut(p)):1;      /* lively start, honest finish */
  if(finished)pe=1;
  setProgress(pe,finished);
  /* after 100%: READY hold, ansh.space opens in the monitor, camera zooms in */
  var zt=finished?phaseTime:0; /* accumulated frame time: lag can never skip preview/zoom */
  var site=finished?easeOut(clamp((zt-0.55)/0.8,0,1)):0;
  /* whoosh into the computer: brief anticipation, then a 1.5s accelerating
     rush through the glass, settling smooth into full screen */
  var zoomRaw=(finished&&!reduced)?clamp((zt-1.8)/1.5,0,1):0;
  var zoom=whooshEase(zoomRaw);
  var zoomVel=whooshVel(zoomRaw);
  var full=reduced?clamp((zt-1.5)/0.6,0,1):clamp((zoomRaw-0.8)/0.2,0,1);
  if(finished&&full>=1&&!zoomDone){
    zoomDone=true;
    liveEl.textContent='ansh.space, full screen.';
  }
  updateRealSite(site,zoom,zoomRaw,full,zt);
  cv.style.filter=''; /* no full-screen blur: it was the zoom lag */
  var chrome=clamp(1-Math.max(zoomRaw,full)*1.6,0,1);
  dockEl.style.opacity=String(chrome);
  dockEl.style.pointerEvents=chrome<0.4?'none':'';
  if(finished&&site>0&&statusEl.textContent!=='Opening ansh.space')
    statusEl.textContent='Opening ansh.space';

  par.x=lerp(par.x,par.tx,0.045); par.y=lerp(par.y,par.ty,0.045);
  var px=reduced?0:par.x, py=reduced?0:par.y;
  var intro=1; /* no fade-in: the loader opens on the full scene at 0% */
  var breathe=reduced?0:Math.sin(t*1.15)*0.0016;         /* subtle breathing scale */
  var bob=reduced?0:Math.round(Math.sin(t*1.9)*3.2)/2;                  /* headphone-beat bob, scene level */

  ctx.setTransform(dpr,0,0,dpr,0,0);
  ctx.fillStyle='#070a12'; ctx.fillRect(0,0,vw,vh);
  if(backdrop){
    ctx.imageSmoothingEnabled=true;
    ctx.drawImage(backdrop,0,0,vw,vh);
  }
  /* scene transform (portrait uses separate x/y scales, see layout) */
  var grow=(0.992+0.008*intro)*(1+breathe);
  var kx=rect.kx*grow, ky=rect.ky*grow;
  var ox=rect.x+(rect.w-W*kx)/2-px*9, oy=rect.y+(rect.h-H*ky)/2-py*6+bob*rect.ky;
  if(portrait){
    /* fixed focal centre: the crop already holds headphones and window,
       so only a whisper of parallax, never enough to clip either side */
    ox=vw/2-rect.focal*kx-px*2;
    oy=rect.y+(rect.h-H*ky)/2-py*4+bob*rect.ky;
  }
  if(finished&&!reduced&&zt>1.58&&zoomRaw===0){
    /* anticipation: the camera pulls back a breath before the rush */
    var pull=1-0.014*Math.sin(clamp((zt-1.58)/0.22,0,1)*Math.PI);
    var pcx=ox+1880*kx, pcy=oy+575*ky;
    kx*=pull; ky*=pull; ox=pcx-1880*kx; oy=pcy-575*ky;
  }
  if(zoomRaw>0){
    /* camera rushes into the CRT glass (centre ~1880,575) and through it:
       scale grows exponentially (log space) so the room accelerates past,
       FOV stretches at peak speed, then everything settles full screen */
    var kt=Math.max(vw/505,vh/535)*1.05;
    var cx0=ox+1880*kx, cy0=oy+575*ky;
    kx=Math.exp(lerp(Math.log(kx),Math.log(kt),zoom));
    ky=Math.exp(lerp(Math.log(ky),Math.log(kt),zoom));
    var settle=zoomRaw>0.72?1+0.016*Math.sin((zoomRaw-0.72)/0.28*Math.PI)*(1-zoomRaw):1;
    kx*=settle; ky*=settle;   /* uniform scale: no stretch */
    var ccx2=lerp(cx0,vw/2,zoom), ccy2=lerp(cy0,vh/2,zoom);
    ox=ccx2-1880*kx; oy=ccy2-575*ky;
  }
  proj.cx=ox+1880*kx; proj.cy=oy+575*ky; proj.w=505*kx; proj.h=535*ky;
  proj.quad=SCREEN.map(function(pt){return [ox+pt[0]*kx,oy+pt[1]*ky];});
  ctx.save();
  ctx.globalAlpha=0.25+0.75*intro;
  if(portrait&&zoomRaw===0){ ctx.beginPath(); ctx.rect(0,rect.y,vw,rect.h); ctx.clip(); }
  ctx.setTransform(dpr*kx,0,0,dpr*ky,dpr*ox,dpr*oy);
  ctx.imageSmoothingEnabled=kx<0.9;               /* crisp pixels when near 1:1, smooth when shrunk */
  ctx.imageSmoothingQuality='high';
  ctx.drawImage(art,0,0,W,H);
  ctx.shadowBlur=0; ctx.shadowOffsetY=0;
  /* Typing patches go down with the painting, before the lamp and CRT
     light layers, so the moving fingertips are lit exactly like the
     rest of the hands instead of sitting on top of the light. */
  drawHands(t,!reduced&&zoomRaw<0.2);

  var flick=reduced?1:(0.972+0.018*Math.sin(t*11.3)+0.010*Math.sin(t*29.7+1.7));
  var crtPulse=reduced?1:(0.94+0.06*Math.sin(t*7.1)+0.03*Math.sin(t*23.3));

  /* moonlight + stars (behind lamp warmth) */
  ctx.globalCompositeOperation='screen';
  ctx.globalAlpha=(0.85+0.15*Math.sin(t*0.4))*intro;
  ctx.drawImage(moonLayer,px*14,py*9,W,H);
  ctx.globalAlpha=1;
  for(var i=0;i<STARS.length;i++){
    var s=STARS[i];
    var tw=reduced?0.75:(0.35+0.65*Math.pow(0.5+0.5*Math.sin(t*s.sp*2.2+s.ph),2));
    ctx.fillStyle='rgba(225,238,255,'+(0.62*tw).toFixed(3)+')';
    ctx.fillRect(s.x-s.r/2,s.y-s.r/2,s.r,s.r);
    if(tw>0.92){ /* tiny cross sparkle at peak */
      ctx.fillRect(s.x-s.r*1.7,s.y-1,s.r*3.4,2);
      ctx.fillRect(s.x-1,s.y-s.r*1.7,2,s.r*3.4);
    }
  }
  /* curtain sway: a soft shadow band drifting across the left curtain */
  if(!reduced){
    ctx.globalCompositeOperation='multiply';
    var sway=Math.sin(t*0.55)*16;
    var cg=ctx.createLinearGradient(340+sway,0,470+sway,0);
    cg.addColorStop(0,'rgba(70,50,60,0)');
    cg.addColorStop(0.5,'rgba(70,50,60,0.28)');
    cg.addColorStop(1,'rgba(70,50,60,0)');
    ctx.fillStyle=cg; ctx.fillRect(330,60,160,590);
    ctx.globalCompositeOperation='screen';
  }

  /* CRT content + glass */
  var band=reduced?-1:Math.round(((t*130)%760)-80);
  drawScreen(pe,finished,band,site,t);
  ctx.globalCompositeOperation='source-over';
  ctx.imageSmoothingEnabled=true;
  quad(scr,SCREEN);
  /* glass glint sweeping slowly */
  ctx.save();
  ctx.beginPath();
  SCREEN.forEach(function(pt,j){ if(j===0)ctx.moveTo(pt[0],pt[1]); else ctx.lineTo(pt[0],pt[1]); });
  ctx.closePath(); ctx.clip();
  var gx=reduced?1750:(1550+((t*46)%980));
  var gg=ctx.createLinearGradient(gx-190,300,gx+190,860);
  gg.addColorStop(0,'rgba(255,255,255,0)');
  gg.addColorStop(0.5,'rgba(255,255,255,0.10)');
  gg.addColorStop(1,'rgba(255,255,255,0)');
  ctx.fillStyle=gg; ctx.fillRect(1580,280,620,600);
  ctx.restore();

  /* light spill layers, parallaxed a touch more than the art */
  ctx.globalCompositeOperation='screen';
  ctx.globalAlpha=clamp(crtPulse,0,1)*intro;
  ctx.drawImage(crtLayer,px*20,py*12,W,H);
  ctx.globalAlpha=clamp(flick,0,1)*intro;
  ctx.drawImage(lampLayer,px*16+(reduced?0:Math.sin(Math.floor(t*8)/8*0.9)*3),py*10,W,H);
  ctx.globalAlpha=1;

  /* dust motes drifting in the lamp cone */
  if(!reduced){
    for(var d=0;d<DUST.length;d++){
      var m=DUST[d];
      var v=(m.v+t*0.018)%1;
      var cx=lerp(BULB.x,1300,v)+ (m.u-0.5)*(120+v*430)+Math.sin(t*0.6+m.ph)*14;
      var cy=lerp(BULB.y+30,850,v);
      var a=Math.sin(v*Math.PI)*0.5*flick;
      ctx.fillStyle='rgba(255,226,170,'+a.toFixed(3)+')';
      ctx.fillRect(cx,cy,m.s,m.s);
    }
  }

  if(zoomRaw<0.35)drawAmbient(t);
  led(1768,1032,4,'rgba(120,255,150,A)',reduced?0.7:(0.45+0.4*Math.sin(t*2.4)),26);

  /* steam, blink, headphone glint */
  if(!reduced)drawSteam(t);
  var ba=reduced?0:blinkAmount(t);
  drawLid(902,988,432,490,ba);
  drawLid(1052,1114,438,494,ba);
  drawGlasses(t);
  if(!reduced){
    ctx.save(); ctx.globalCompositeOperation='screen';
    ctx.strokeStyle='rgba(255,214,150,'+(0.10+0.08*Math.sin(t*1.9)).toFixed(3)+')';
    ctx.lineWidth=7; ctx.lineCap='round';
    ctx.beginPath(); ctx.arc(798,468,86,-1.15,-0.25); ctx.stroke();
    ctx.restore();
  }
  /* photo / clock glint, once in a while */
  if(!reduced){
    var gq=(t%7.5)/1.1;
    if(gq<1){
      ctx.save(); ctx.beginPath(); ctx.rect(78,208,190,150); ctx.clip();
      ctx.globalCompositeOperation='screen';
      var pg=ctx.createLinearGradient(60+gq*260,200,150+gq*260,370);
      pg.addColorStop(0,'rgba(255,255,255,0)');
      pg.addColorStop(0.5,'rgba(255,255,255,0.16)');
      pg.addColorStop(1,'rgba(255,255,255,0)');
      ctx.fillStyle=pg; ctx.fillRect(60,200,280,180);
      ctx.restore();
    }
  }

  /* LEDs: CPU blips irregularly like disk activity; monitor + power steady */
  var cpuA;
  if(reduced){ cpuA=0.8; }
  else{
    var slot2=Math.floor(t*9), on=rnd(slot2*17+4)>0.42;
    var burst=rnd(Math.floor(t*1.4)*31+2)>0.25;
    cpuA=(on&&burst)?1:0.08;
  }
  led(CPU_LED.x,CPU_LED.y,6,'rgba(110,255,140,A)',cpuA,58);
  led(MON_LED.x,MON_LED.y,5,'rgba(150,255,120,A)',reduced?0.85:(0.78+0.14*Math.sin(t*3.1)),40);
  led(PWR_LED.x,PWR_LED.y,4,'rgba(255,205,110,A)',0.55,30);

  ctx.restore();

  /* vignette + finish warmth, screen space */
  ctx.setTransform(dpr,0,0,dpr,0,0);
  if(portrait&&zoomRaw===0){
    /* feather the band edges into the blurred extension, no hard bars */
    var feather=42, fg;
    fg=ctx.createLinearGradient(0,rect.y,0,rect.y+feather);
    fg.addColorStop(0,'rgba(7,10,18,0.55)'); fg.addColorStop(1,'rgba(7,10,18,0)');
    ctx.fillStyle=fg; ctx.fillRect(0,rect.y,vw,feather);
    fg=ctx.createLinearGradient(0,rect.y+rect.h-feather,0,rect.y+rect.h);
    fg.addColorStop(0,'rgba(7,10,18,0)'); fg.addColorStop(1,'rgba(7,10,18,0.55)');
    ctx.fillStyle=fg; ctx.fillRect(0,rect.y+rect.h-feather,vw,feather);
  }
  var vg2=ctx.createRadialGradient(vw/2,vh/2,Math.min(vw,vh)*0.42,vw/2,vh/2,Math.max(vw,vh)*0.78);
  vg2.addColorStop(0,'rgba(4,6,12,0)');
  vg2.addColorStop(1,'rgba(4,6,12,'+(0.42*(1-zoomRaw)).toFixed(3)+')');
  ctx.fillStyle=vg2; ctx.fillRect(0,0,vw,vh);
  if(finished){
    ctx.fillStyle='rgba(255,196,110,0.05)'; ctx.fillRect(0,0,vw,vh);
  }
  drawWhoosh(zoomRaw,zoomVel,t);
}

function startLoop(){
  if(running)return;
  running=true; lastNow=performance.now();
  var step=function(now){
    if(!running)return;
    lastNow=now;
    if(!finished)elapsed=now-startStamp; else phaseTime=(now-finishStamp)/1000;
    if(elapsed>=DURATION&&!finished)finish();
    /* phones draw the loader at ~30fps (the pixel-video cadence hides it
       and it halves GPU/battery cost); the whoosh zoom stays full rate */
    var minGap=(zoomDone||(isPhone&&!finished))?33:0;
    if(now-lastDraw>=minGap){ draw(now); lastDraw=now; }
    raf=requestAnimationFrame(step);
  };
  raf=requestAnimationFrame(step);
}

/* ---------- boot ---------- */
/* Reuse the scene image already in the markup: it has been on screen
   since first paint, so the canvas takes over with no blank frame. */
var img=document.getElementById('loaderSceneImg');
function boot(){
  if(art)return;
  art=img; layout(); startStamp=performance.now();
  /* Finger sprites before the first canvas frame, so the hands are
     complete from the moment the canvas takes over the still image. */
  buildFingerSprites();
  draw(startStamp);
  img.style.display='none';
  document.getElementById('loaderSceneBlur').style.display='none';
  startLoop();
}
if(img.complete&&img.naturalWidth>0)boot();
else{
  img.onload=boot;
  img.onerror=function(){
    cleanupLoader();
    
  };
}
layout();
})();
