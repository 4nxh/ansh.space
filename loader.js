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
    main.appendChild(h); var fit=document.createElement('div'); fit.className='loader-fit'; fit.appendChild(m); fit.appendChild(main); realSite.appendChild(fit);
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
  if(fitEl){var fs=Math.min(cw/vw,ch/vh);
    fitEl.style.width=vw+'px';fitEl.style.height=vh+'px';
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
