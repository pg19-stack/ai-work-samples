// Banking 2030: engine and scenes. Words live in index.html (STORY). Needs three.js r160.
const $=i=>document.getElementById(i), calm=matchMedia('(prefers-reduced-motion: reduce)').matches;
// still = no motion. Follows the system setting until the viewer presses the Motion button.
let still=calm;try{const m=localStorage.getItem('motion');if(m)still=m==='off'}catch(e){}
const setMotion=v=>{still=!v;document.documentElement.classList.toggle('mo',v);$('mo').setAttribute('aria-pressed',v);$('mo').textContent=v?'Motion on':'Motion off'};setMotion(!still);
const flatFallback=()=>{ // no WebGL: the whole story as readable text
  $('flat').innerHTML='';const h=document.createElement('h1');h.textContent='Banking 2030';$('flat').append(h);
  for(const s of STORY)for(const b of s.beats)if(b.t){const p=document.createElement('p');const x=document.createElement('strong');x.textContent=b.t+' ';p.append(x,(b.s||'')+' '+(b.src?'('+b.src+')':''));$('flat').append(p)}
  const u=document.createElement('ul');for(const d of PLAIN.decide){const l=document.createElement('li');l.textContent=d;u.append(l)}$('flat').append(u);$('foot').hidden=true};
let T,Bloom;
try{T=await import('three');({UnrealBloomPass:Bloom}=await import('three/addons/postprocessing/UnrealBloomPass.js'))}catch(e){flatFallback();throw e}
const {RoundedBoxGeometry}=await import('three/addons/geometries/RoundedBoxGeometry.js');
let R;try{R=new T.WebGLRenderer({canvas:$('gl'),antialias:false,powerPreference:'high-performance'})}catch(e){flatFallback();throw e}
R.shadowMap.enabled=true;R.shadowMap.type=T.PCFSoftShadowMap;R.toneMapping=T.NoToneMapping;

/* ---------- helpers ---------- */
const V=(x,y,z)=>new T.Vector3(x,y,z),C=h=>new T.Color(h),cl=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
const mix=(a,b,t)=>a+(b-a)*t,sm=t=>t*t*(3-2*t),io=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2,out=t=>1-Math.pow(1-t,3);
const seg=(p,a,b)=>cl((p-a)/(b-a));
const rng=s=>()=>((s=Math.imul(s^s>>>15,2246822519)+0x9e3779b9|0)>>>0)/4294967296;
const std=(c,r=.7,m=0,o={})=>new T.MeshStandardMaterial({color:c,roughness:r,metalness:m,...o});
const mesh=(g,m,p,sh=true)=>{const x=new T.Mesh(g,m);if(p)x.position.set(...p);x.castShadow=x.receiveShadow=sh;return x};
const NOISE=`float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+1.),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}`;
const SKYF=`uniform vec3 top,hor,sunC,sunD;uniform float clouds,stars;${NOISE}
vec3 sky(vec3 d){float y=max(d.y,0.);vec3 c=mix(hor,top,pow(y,.55));float s=max(dot(d,sunD),0.);c+=sunC*(pow(s,6.)*.22+pow(s,60.)*.5+smoothstep(.9994,.9997,s)*9.);
if(clouds>0.){vec2 q=d.xz/(y+.12);float k=smoothstep(.48,.85,fbm(q*.9+vec2(0,3.)))*smoothstep(0.,.2,d.y);c=mix(c,hor*1.15+sunC*.16*pow(s,3.),k*clouds);}
if(stars>0.){vec2 g=vec2(atan(d.z,d.x)*90.,d.y*130.);float r=h21(floor(g));vec2 f=fract(g)-.5;c+=stars*step(.985,r)*smoothstep(.22,.0,length(f))*smoothstep(.05,.4,d.y)*vec3(.8,.9,1.);}return c;}`;
const skyU=o=>({top:{value:C(o.top)},hor:{value:C(o.hor)},sunC:{value:C(o.sun||'#000').multiplyScalar(o.sunI??1)},sunD:{value:V(...(o.dir||[0,1,0])).normalize()},clouds:{value:o.clouds||0},stars:{value:o.stars||0}});
const pm=new T.PMREMGenerator(R);
function world(o){const s=new T.Scene(),u=skyU(o);
  const dome=new T.Mesh(new T.SphereGeometry(400,48,24),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:u,vertexShader:'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`varying vec3 d;${SKYF}void main(){gl_FragColor=vec4(sky(normalize(d)),1.);}`}));
  const e=new T.Scene();e.add(dome.clone());s.environment=pm.fromScene(e,.02,1,1000).texture;s.add(dome);dome.frustumCulled=false;
  if(o.fog)s.fog=new T.FogExp2(C(o.fogC||o.hor),o.fog);
  const l=new T.DirectionalLight(o.key||'#fff',o.keyI??3);l.position.copy(V(...(o.light||o.dir||[4,8,4])).normalize().multiplyScalar(60));l.castShadow=true;l.shadow.mapSize.set(2048,2048);
  const z=o.box||22;Object.assign(l.shadow.camera,{left:-z,right:z,top:z,bottom:-z,near:1,far:140});l.shadow.bias=-.0004;l.shadow.normalBias=.04;s.add(l,l.target);
  if(o.amb)s.add(new T.HemisphereLight(o.top,o.hor,o.amb));
  return {s,u,l,dome}}
const cam=(fov=36)=>{const c=new T.PerspectiveCamera(fov,1,.1,900);c.base=fov;return c};
// camera poses, one per beat: [px,py,pz, lx,ly,lz]
function pose(c,list,b,t,sway=1){const q=list[0].slice();for(let i=1;i<list.length;i++){const k=io(b[i]);for(let j=0;j<6;j++)q[j]=mix(q[j],list[i][j],k)}
  const m=still?0:sway;c.position.set(q[0]+Math.sin(t*.21)*.12*m+ptr.x*.35*m,q[1]+Math.sin(t*.17+1)*.08*m-ptr.y*.2*m,q[2]);c.lookAt(q[3],q[4],q[5])}
const ptr={x:0,y:0,tx:0,ty:0};addEventListener('pointermove',e=>{ptr.tx=e.clientX/innerWidth*2-1;ptr.ty=e.clientY/innerHeight*2-1});
const paint=(w,h,f)=>{const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t};
const M4=new T.Matrix4,Q=new T.Quaternion,E=new T.Euler,P=V(0,0,0),S=V(1,1,1);

/* ---------- models used more than once ---------- */
function column(h,r){const g=new T.CylinderGeometry(r*.84,r,h,80,1),a=g.attributes.position;
  for(let i=0;i<a.count;i++){const x=a.getX(i),z=a.getZ(i),l=Math.hypot(x,z);if(l<r*.5)continue;const k=1-.075*Math.abs(Math.sin(Math.atan2(z,x)*10));a.setX(i,x*k);a.setZ(i,z*k)}g.computeVertexNormals();return g}
function temple(stone,dark){const g=new T.Group();
  for(let i=0;i<5;i++)g.add(mesh(new T.BoxGeometry(17+(5-i)*1.1,.36,9+(5-i)*1.1),stone,[0,.18+i*.36,0]));
  const cg=column(6.2,.62),cap=new RoundedBoxGeometry(1.7,.34,1.7,2,.06),bs=new T.CylinderGeometry(.8,.86,.3,40);
  for(let i=0;i<6;i++)for(const z of[3.5]){const x=-7+i*2.8;g.add(mesh(cg,stone,[x,5.1,z]),mesh(cap,stone,[x,8.35,z]),mesh(bs,stone,[x,1.95,z]))}
  g.add(mesh(new T.BoxGeometry(16.4,.75,8.6),stone,[0,8.9,0]),mesh(new T.BoxGeometry(17,.3,9.2),stone,[0,9.4,0]));
  const sh=new T.Shape([new T.Vector2(-8.6,0),new T.Vector2(8.6,0),new T.Vector2(0,2.9)]);const inn=new T.Path([new T.Vector2(-6.9,.35),new T.Vector2(0,2.35),new T.Vector2(6.9,.35)]);sh.holes.push(inn);
  const pg=new T.ExtrudeGeometry(sh,{depth:9.2,bevelEnabled:false});const pd=mesh(pg,stone,[0,9.55,-4.6]);g.add(pd);
  const back=new T.Shape([new T.Vector2(-7.4,.2),new T.Vector2(7.4,.2),new T.Vector2(0,2.6)]);g.add(mesh(new T.ShapeGeometry(back),stone,[0,9.55,4.1]));
  const w=new T.Shape([new T.Vector2(-7.4,0),new T.Vector2(7.4,0),new T.Vector2(7.4,6.8),new T.Vector2(-7.4,6.8)]);w.holes.push(new T.Path([new T.Vector2(-1.7,0),new T.Vector2(-1.7,5),new T.Vector2(1.7,5),new T.Vector2(1.7,0)]));
  g.add(mesh(new T.ExtrudeGeometry(w,{depth:.6,bevelEnabled:false}),stone,[0,1.8,.4]));
  g.add(mesh(new T.PlaneGeometry(3.4,5),dark,[0,4.3,.3],false));return g}
const coinG=(()=>{const p=[[0,.09],[.4,.09],[.42,.06],[.5,.06],[.52,.1],[.6,.1],[.62,.07],[.62,-.07],[.6,-.1],[.52,-.1],[.5,-.06],[.42,-.06],[.4,-.09],[0,-.09]].map(a=>new T.Vector2(a[0],a[1])).reverse();const g=new T.LatheGeometry(p,22);return g})();
const pawnG=new T.LatheGeometry([[0,0],[.36,0],[.37,.08],[.3,.16],[.24,.2],[.15,.42],[.12,.62],[.2,.68],[.2,.72],[.11,.75],[.19,.84],[.215,.95],[.19,1.07],[.1,1.15],[0,1.17]].map(a=>new T.Vector2(...a)),40);
function vaultDoor(steel,brass,face){const g=new T.Group(),spin=[];
  const cyl=(r,d,z,m,parent=g)=>{const x=mesh(new T.CylinderGeometry(r,r,d,96),m,[0,0,z]);x.rotation.x=Math.PI/2;parent.add(x);return x};
  cyl(4.6,.9,0,steel);cyl(4.25,.3,.55,steel);
  const dial=mesh(new T.RingGeometry(2.75,4.1,128),face||steel,[0,0,.71]);g.add(dial);
  const tr=(r,q,z,m)=>{const x=mesh(new T.TorusGeometry(r,q,20,128),m,[0,0,z]);g.add(x);return x};tr(4.18,.09,.7,brass);tr(2.7,.1,.72,brass);
  const mid=new T.Group();mid.position.z=.6;cyl(2.6,.5,0,steel,mid);for(let i=0;i<10;i++){const a=i/10*Math.PI*2;const b=mesh(new T.CylinderGeometry(.15,.15,.2,20),brass,[Math.cos(a)*2.15,Math.sin(a)*2.15,.3]);b.rotation.x=Math.PI/2;mid.add(b)}g.add(mid);
  const hub=new T.Group();hub.position.z=1.1;const hc=mesh(new T.SphereGeometry(.42,32,20),brass);hub.add(hc);const wheel=mesh(new T.TorusGeometry(1.5,.12,20,96),brass);hub.add(wheel);
  for(let i=0;i<5;i++){const s=mesh(new T.CylinderGeometry(.09,.12,1.5,16),brass);const a=i/5*Math.PI*2;s.position.set(Math.cos(a)*.75,Math.sin(a)*.75,0);s.rotation.z=a+Math.PI/2;hub.add(s);hub.add(mesh(new T.SphereGeometry(.2,20,14),brass,[Math.cos(a)*1.5,Math.sin(a)*1.5,0]))}
  const st=mesh(new T.CylinderGeometry(.3,.3,.8,24),steel,[0,0,-.4]);st.rotation.x=Math.PI/2;hub.add(st);g.add(hub);
  const bolts=[];for(let i=0;i<16;i++){const a=i/16*Math.PI*2,b=new T.Group();b.rotation.z=a;const m=mesh(new T.CylinderGeometry(.24,.24,1.5,24),brass,[4.4,0,0]);m.rotation.z=Math.PI/2;b.add(m);g.add(b);bolts.push(m)}
  return {g,mid,hub,bolts,dial}}
function archG(w,h,d){const s=new T.Shape(),r=w*.36,y=h-r-h*.075;s.moveTo(-w/2,0);s.lineTo(-r,0);s.lineTo(-r,y);s.absarc(0,y,r,Math.PI,0,true);s.lineTo(r,0);s.lineTo(w/2,0);s.lineTo(w/2,h);s.lineTo(-w/2,h);s.closePath();const g=new T.ExtrudeGeometry(s,{depth:d,bevelEnabled:false,curveSegments:24});g.translate(0,0,-d/2);return g}

/* ---------- the plain slide, drawn on a canvas so that it can fall over ---------- */
function sheet(){const cv=document.createElement('canvas'),x=cv.getContext('2d'),tx=new T.CanvasTexture(cv);tx.colorSpace=T.SRGBColorSpace;tx.anisotropy=16;
  const m=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:tx,side:T.DoubleSide,fog:false}));const o={m,key:''};
  o.size=()=>{const a=innerWidth/innerHeight;cv.width=a>1?2048:1100;cv.height=Math.round(cv.width/a);tx.dispose();o.w=9*a;m.scale.set(9*a,9,1);o.key=''};
  o.draw=(title,caret,items,n,num)=>{const k=[title,caret,n].join('|');if(k===o.key)return;o.key=k;const W=cv.width,H=cv.height,tall=H>W,u=tall?W/22:Math.min(W/44,H/24);
    x.fillStyle='#fff';x.fillRect(0,0,W,H);x.fillStyle='#4472c4';x.fillRect(0,H-u*.45,W,u*.45);x.fillStyle='#111';x.textBaseline='alphabetic';
    let fs=u*(tall?1.7:2.1);x.font=`${fs}px Arial`;const L=W*.06,y=H*(tall?.13:.15);x.fillText(title,L,y);const tw=x.measureText(title).width;
    if(caret){x.fillRect(L+tw+u*.12,y-fs*.82,u*.09,fs);x.strokeStyle='#4472c4';x.lineWidth=u*.06;const bx=L-u*.5,by=y-fs*1.1,bw=Math.max(tw,u)+u*1.2,bh=fs*1.6;x.strokeRect(bx,by,bw,bh);x.fillStyle='#fff';for(const[a,b]of[[0,0],[.5,0],[1,0],[0,.5],[1,.5],[0,1],[.5,1],[1,1]]){x.beginPath();x.arc(bx+a*bw,by+b*bh,u*.17,0,7);x.fill();x.stroke()}}
    x.fillStyle='#222';fs=u*(items===PLAIN.decide?(tall?.92:1.18):1.2);x.font=`${fs}px Arial`;let yy=H*(tall?.24:.31);const max=W*(items===PLAIN.decide||tall?.86:.45);let left=n;
    for(const it of items){if(left<=0)break;const s=it.slice(0,left);left-=it.length;x.beginPath();x.arc(L+u*.3,yy-fs*.32,u*.14,0,7);x.fill();
      let line='';for(const w of s.split(' ')){if(x.measureText(line+w).width>max-u*1.2&&line){x.fillText(line,L+u*1.1,yy);yy+=fs*1.25;line=''}line+=w+' '}x.fillText(line,L+u*1.1,yy);yy+=fs*(tall?1.9:2.05)}
    if(items===PLAIN.items&&!tall){const X=W*.56,Y=H*.32,w=W*.36,h=H*.42;x.font=`${u*.8}px Arial`;x.textAlign='center';x.fillText('Impact by trend',X+w/2,Y-u*.5);x.strokeStyle='#d5d5d5';x.lineWidth=u*.04;for(let i=0;i<5;i++){x.beginPath();x.moveTo(X,Y+h*i/4);x.lineTo(X+w,Y+h*i/4);x.stroke()}
      x.fillStyle='#4472c4';for(let i=0;i<5;i++)x.fillRect(X+w*(.05+i*.19),Y+h*.25,w*.12,h*.75);x.fillStyle='#666';x.font=`${u*.6}px Arial`;x.fillText('■ Series 1',X+w/2,Y+h+u*1.4);x.textAlign='left'}
    tx.needsUpdate=true};
  o.size();return o}
const fit=c=>4.5/Math.tan(c.fov*Math.PI/360);

/* ---------- scenes ---------- */
const BUILD={
bank(){const W=world({top:'#4b78a8',hor:'#f3b48c',sun:'#ffb070',sunI:1.6,dir:[-.75,.24,-.6],light:[-.55,.62,.75],key:'#ffd9b0',keyI:3.4,clouds:.8,fog:.0065,fogC:'#eeb795',box:24}),s=W.s,c=cam(36);
  const stone=std('#efe0cf',.78),dark=new T.MeshBasicMaterial({map:paint(64,128,(x,w,h)=>{const q=x.createLinearGradient(0,0,0,h);q.addColorStop(0,'#4a1d08');q.addColorStop(.55,'#c9641c');q.addColorStop(1,'#ffc46b');x.fillStyle=q;x.fillRect(0,0,w,h)})});
  const ground=mesh(new T.CircleGeometry(300,64),std('#d9a988',.95));ground.rotation.x=-Math.PI/2;s.add(ground);
  const te=temple(stone,dark);te.position.set(5.5,0,-21);te.rotation.y=-.16;s.add(te);
  const r0=rng(5);for(let i=0;i<26;i++){const h=mix(5,24,r0()*r0()),a=mix(-1.1,1.1,r0()),d=mix(80,130,r0());s.add(mesh(new T.BoxGeometry(mix(5,11,r0()),h,8),std('#d59c86',1),[Math.sin(a)*d,h/2,-Math.cos(a)*d],false))}
  const sh=sheet();s.add(sh.m);
  const N=1100,gold=std('#ffc24a',.24,1),co=new T.InstancedMesh(coinG,gold,N);co.castShadow=co.receiveShadow=true;co.frustumCulled=false;s.add(co);
  const r=rng(11),D=[];for(let i=0;i<N;i++){const pile=i%5,cx=[-6.4,-3.4,3.2,6.3,9][pile],R0=1.9*Math.sqrt(r()),a=r()*6.283,h=Math.max(0,1.55*(1-R0/2))*r();
    D.push({rest:V(5+cx-1.2+Math.cos(a)*R0,.1+h,-10.6+(pile%2)*.9+Math.sin(a)*R0*.8),e:[(r()-.5)*.7,r()*6,(r()-.5)*.7],o:r(),d:r(),q:[r(),r(),r()],sp:mix(.6,1.3,r())})}
  const A=V(),B=V();
  return {s,c,exp:1.02,bloom:.35,resize:()=>sh.size(),update(t,b){
    const f=b[2],drop=io(seg(f,0,.42)),p=b[1];
    const full=PLAIN.title,so=PLAIN.so;let ti=full;if(p>0){const del=seg(p,.12,.5),ty=seg(p,.62,.92);ti=ty>0?so.slice(0,Math.ceil(ty*so.length)):full.slice(0,Math.round((1-del)*full.length))}
    sh.draw(ti,p>0&&p<.999||p>=.999&&f===0&&Math.sin(t*6)>0||false,PLAIN.items,999,'1');
    const d=fit(c),end=[-3.2,2.6,14.5,.6,7.2,-21];const go=io(seg(f,.18,1));
    const L=b[3];c.position.set(mix(0,end[0],go)+ptr.x*.4*go,mix(4.5,mix(end[1],1.9,io(L)),go),mix(d,mix(end[2],12,io(L)),go));c.lookAt(mix(0,end[3],go),mix(4.5,mix(end[4],8.4,io(L)),go),mix(0,end[5],go));
    sh.m.rotation.x=-drop*Math.PI/2;sh.m.position.set(0,4.5*Math.cos(drop*Math.PI/2)+.03,-4.5*Math.sin(drop*Math.PI/2));
    sh.m.material.color.setScalar(mix(1,.86,drop));this.tone=seg(f,.1,.5);
    for(let i=0;i<N;i++){const q=D[i],l=sm(seg(L,q.d*.7,q.d*.7+.3));let x=q.rest.x,y=q.rest.y,z=q.rest.z,sc=1;
      if(l>0){const u=(q.o+(still?0:t)*.045*q.sp)%1,w=u*u;const side=q.q[0]*1.25-.22;
        A.set(5.2+side*1.4+w*3+side*w*30+Math.sin(u*9+q.o*6)*1.1,3+Math.sin(u*2.6)*9*(.45+q.q[1]*.8)+w*7,-17+u*33);
        const bl=l;x=mix(x,A.x,bl);y=mix(y,A.y,bl)+Math.sin(bl*Math.PI)*2;z=mix(z,A.z,bl);sc=mix(1,.75*sm(seg(u,0,.06))*(1-seg(u,.93,1)),bl)}
      const sp=(still?0:t)*q.sp*l*1.6;E.set(q.e[0]+sp,q.e[1]+sp*.7,q.e[2]);Q.setFromEuler(E);M4.compose(P.set(x,y,z),Q,S.setScalar(sc*.62));co.setMatrixAt(i,M4)}
    co.instanceMatrix.needsUpdate=true}}},

work(){const W=world({top:'#ff6a4d',hor:'#ff5a3c',light:[-.6,1,.45],key:'#fff1e0',keyI:3.6,box:9,amb:.5}),s=W.s,c=cam(30);W.dome.visible=false;s.background=C('#f0452a');s.environmentIntensity=1;
  const g=mesh(new T.PlaneGeometry(200,200),std('#f4502f',.9));g.rotation.x=-Math.PI/2;s.add(g);
  const board=mesh(new RoundedBoxGeometry(11.2,.35,11.2,4,.12),std('#ff7a55',.6),[0,.12,0]);s.add(board);
  const N=100,pw=new T.InstancedMesh(pawnG,std('#fff6ea',.38),N),ob=new T.InstancedMesh(new T.SphereGeometry(.23,32,20),new T.MeshPhysicalMaterial({color:'#1238e8',roughness:.16,clearcoat:.6,envMapIntensity:.3}),N);
  for(const m of[pw,ob]){m.castShadow=m.receiveShadow=true;m.frustumCulled=false;s.add(m)}
  const r=rng(3),id=[...Array(N).keys()];const ai=new Set(id.filter(i=>i%10>=5&&Math.floor(i/10)<5)),dl=id.map(()=>r());
  return {s,c,exp:.95,bloom:.05,tone:1,update(t,b){pose(c,[[8.5,13.5,18,-1.6,.9,-1.6],[8,11,19.5,-2.2,2.1,-1.2]],b,t);
    for(let i=0;i<N;i++){const x=(i%10-4.5)*1.05,z=(Math.floor(i/10)-4.5)*1.05,i0=out(seg(b[0],dl[i]*.5,dl[i]*.5+.5)),k=seg(b[1],dl[i]*.45,dl[i]*.45+.45),a=ai.has(i),e=io(k),y=.3+(1-i0)*6;
      Q.identity();M4.compose(P.set(x-(a?0:.12*e),y-(a?1.4*e:0),z),Q,S.setScalar(a?Math.max(.001,1-e):1));pw.setMatrixAt(i,M4);
      const bob=still?0:Math.sin(t*1.6+i)*.04;M4.compose(P.set(x+(a?0:.24),.3+(a?.36:1.02)+(1-e)*5+bob*e,z+(a?0:.12)),Q,S.setScalar(k>0?(a?1.5:.86)*sm(seg(k,0,.3)):.0001));ob.setMatrixAt(i,M4)}
    pw.instanceMatrix.needsUpdate=ob.instanceMatrix.needsUpdate=true}}},

rail(){const W=world({top:'#050b26',hor:'#3b4a86',sun:'#a9b6ff',sunI:.22,dir:[.85,.33,-1],light:[.5,.55,-.35],key:'#a9b9ff',keyI:1.7,stars:1.6,fog:.0085,fogC:'#2a3358',box:60}),s=W.s,c=cam(40);
  const pts=[[26,0,40],[10,0,18],[-6,0,-8],[-2,0,-38],[18,0,-66],[22,0,-100],[0,0,-140],[-30,0,-190]].map(p=>V(p[0],15,p[2])),cu=new T.CatmullRomCurve3(pts),len=cu.getLength(),n=Math.floor(len/6);
  const am=new T.InstancedMesh(archG(6.15,15,3.4),std('#c9b9ae',.9),n),dk=new T.InstancedMesh(new T.BoxGeometry(6.4,.5,4.3),std('#a4a7c4',.8),n);for(let i=0;i<n;i++){const u=(i+.5)/n,p=cu.getPointAt(u),g=cu.getTangentAt(u);E.set(0,Math.atan2(-g.z,g.x),0);Q.setFromEuler(E);M4.compose(P.set(p.x,0,p.z),Q,S.setScalar(1));am.setMatrixAt(i,M4);M4.compose(P.set(p.x,15.1,p.z),Q,S.setScalar(1));dk.setMatrixAt(i,M4)}
  for(const m of[am,dk]){m.castShadow=m.receiveShadow=true;m.frustumCulled=false;s.add(m)}
  const nz=(x,z)=>Math.sin(x*.05+1)*Math.cos(z*.043)*3+Math.sin(x*.11+z*.07)*1.4+Math.sin(x*.23-z*.19)*.5;
  const tg=new T.PlaneGeometry(420,420,150,150);tg.rotateX(-Math.PI/2);tg.translate(0,0,-90);{const a=tg.attributes.position;for(let i=0;i<a.count;i++){const x=a.getX(i),z=a.getZ(i),d=Math.max(0,Math.abs(x-5)-38);a.setY(i,nz(x,z)*(.4+d*.03)-1+Math.pow(d,1.25)*.17)}tg.computeVertexNormals()}
  s.add(mesh(tg,std('#33405a',1)));
  const r=rng(8),tr=1500;const tm=new T.InstancedMesh(new T.ConeGeometry(.9,3.6,7),std('#16244a',1),tr);for(let i=0;i<tr;i++){const x=(r()-.5)*170,z=60-r()*210,d=Math.max(0,Math.abs(x-5)-38),k=mix(.6,1.7,r());Q.identity();M4.compose(P.set(x,nz(x,z)*(.4+d*.03)-1+Math.pow(d,1.25)*.17+1.5*k,z),Q,S.setScalar(k));tm.setMatrixAt(i,M4)}s.add(tm);
  const N=9500,LT=2048,lp=new Float32Array((LT+1)*3),ls=new Float32Array((LT+1)*2);for(let i=0;i<=LT;i++){const u=i/LT,p=cu.getPointAt(u),g=cu.getTangentAt(u);lp.set([p.x,p.y,p.z],i*3);ls.set([-g.z,g.x],i*2)}
  const pos=new Float32Array(N*3),col=new Float32Array(N*3),q=[];const pal=['#ffd27a','#fff1cf','#ff9d5c','#8fd0ff'].map(C);for(let i=0;i<N;i++){const k=pal[r()<.55?0:r()<.5?1:r()<.6?2:3];col.set([k.r,k.g,k.b],i*3);const side=r()<.5?-1:1;q.push([r(),side*(.35+r()*1.35),.45+Math.pow(r(),2.2)*2.2,side*mix(.5,1.25,r()),r()])}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('color',new T.BufferAttribute(col,3));
  const pmt=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,vertexColors:true,uniforms:{h:{value:800}},vertexShader:'uniform float h;varying vec3 k;varying float f;void main(){k=color;vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=clamp(h*.17/-m.z,1.6,22.);f=exp(m.z*.006);}',fragmentShader:'varying vec3 k;varying float f;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(k*2.6*f,smoothstep(.5,.05,d));}'});
  const px=new T.Points(g,pmt);px.frustumCulled=false;s.add(px);let run=0,lt=0;
  return {s,c,exp:1.25,bloom:.6,tone:1,resize:h=>pmt.uniforms.h.value=h,update(t,b){pose(c,[[3,19.6,29,-3.5,18.6,-14],[-24,15,16,-3,17,-34],[-46,27,4,-4,21,-46]],b,t,2);
    const dt=cl(t-lt,0,.1);lt=t;run+=dt*mix(.004,.03,sm(b[1]))*(still?0:1);
    for(let i=0;i<N;i++){const a=q[i],u=((a[0]+run*a[3])%1+1)%1,j=u*LT|0;pos[i*3]=lp[j*3]+ls[j*2]*a[1];pos[i*3+1]=15.2+a[2];pos[i*3+2]=lp[j*3+2]+ls[j*2+1]*a[1]}
    g.attributes.position.needsUpdate=true;pmt.opacity=1}}},

vault(){const W=world({top:'#2a3a4c',hor:'#0a1118',sun:'#cfe6ff',sunI:1.2,dir:[-.5,.8,.6],light:[-.5,.75,.9],key:'#d9e8ff',keyI:2.6,box:14}),s=W.s,c=cam(34);W.dome.visible=false;s.background=C('#0a1118');
  // softboxes give the steel something to reflect
  const es=new T.Scene();es.background=C('#0c141c');for(const[x,y,z,w,h,k]of[[-9,6,8,5,9,9],[9,4,8,2,10,5],[0,12,4,14,3,5],[2,-8,8,14,2,1.2]]){const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color:C('#dcecff').multiplyScalar(k),side:T.DoubleSide}));m.position.set(x,y,z);m.lookAt(0,0,0);es.add(m)}s.environment=pm.fromScene(es,.03).texture;
  const steel=std('#a9b6c2',.32,1),brass=std('#d8a75a',.25,1),wall=std('#46535f',.55,.75);
  const yrs=[...Array(10)].map((_,i)=>2026+i),ang=i=>Math.PI*(1.17-i/9*1.34); // 2026 left, over the top, 2035 right
  const tex=hot=>paint(2048,2048,(x,w)=>{x.fillStyle='#1a242d';x.fillRect(0,0,w,w);x.translate(w/2,w/2);const k=w/2/4.1;
    if(hot){x.strokeStyle='#ff5b45';x.lineWidth=k*1.3;x.beginPath();x.arc(0,0,k*3.42,-ang(3.55),-ang(6.45));x.stroke()}
    x.textAlign='center';x.textBaseline='middle';x.font=`600 ${k*.42}px Archivo,Arial`;yrs.forEach((y,i)=>{x.save();x.rotate(Math.PI/2-ang(i));x.fillStyle=hot&&i>3&&i<7?'#fff':'#cdd8e2';x.fillText(y,0,-k*3.35);x.fillRect(-k*.02,-k*4.02,k*.04,k*.22);x.restore()});
    x.fillStyle='#8696a4';for(let i=0;i<=108;i++){x.save();x.rotate(Math.PI/2-ang(i/12));x.fillRect(-k*.01,-k*4.02,k*.02,k*.11);x.restore()}});
  const face=std('#fff',.5,.2,{map:tex(false),emissive:'#fff',emissiveIntensity:.12}),hot=std('#fff',.5,.1,{map:tex(true),transparent:true,opacity:0,emissive:'#fff',emissiveIntensity:.4});hot.emissiveMap=hot.map;face.emissiveMap=face.map;
  const v=vaultDoor(steel,brass,face),hinge=new T.Group();hinge.position.set(7.2,0,0);v.g.position.set(-4.9,0,.2);hinge.add(v.g);s.add(hinge);const h2=mesh(new T.RingGeometry(2.8,4.06,128),hot,[0,0,.725],false);v.g.add(h2);
  const ws=new T.Shape([new T.Vector2(-40,-25),new T.Vector2(40,-25),new T.Vector2(40,25),new T.Vector2(-40,25)]);ws.holes.push(new T.Path().absarc(2.3,0,4.75,0,Math.PI*2));const wl=mesh(new T.ExtrudeGeometry(ws,{depth:1.2,bevelEnabled:false,curveSegments:96}),wall,[0,0,-1.1]);s.add(wl);
  s.add(mesh(new T.TorusGeometry(5.05,.3,24,128),steel,[2.3,0,.15]));for(let i=0;i<24;i++){const a=i/24*6.2832,b=mesh(new T.SphereGeometry(.16,16,12),steel,[2.3+Math.cos(a)*5.9,Math.sin(a)*5.9,.1]);s.add(b)}
  for(let i=-6;i<7;i++)s.add(mesh(new T.BoxGeometry(.06,60,.05),std('#18222b',.8,.4),[i*6.3-.8,0,.1],false));
  const glow=new T.MeshBasicMaterial({color:C('#bfe4ff')}),bk=new T.Mesh(new T.CircleGeometry(5,64),glow);bk.position.set(2.3,0,-2);s.add(bk);const pl=new T.PointLight('#a8dcff',0,40,1.4);pl.position.set(.5,0,1.6);s.add(pl);
  return {s,c,exp:1.05,bloom:.5,tone:1,update(t,b){pose(c,[[-4.4,-1.2,23,-2.9,1.2,0],[-7.8,-.4,22,-2.9,1.3,0],[-2.6,0,22.5,-3.2,1.2,0]],b,t);
    const o=b[1]*(1-io(seg(b[2],0,.55))),a=io(seg(o,0,.55)),sw=io(seg(o,.5,1));v.mid.rotation.z=a*2.2;v.hub.rotation.z=-a*5.5+(still?0:Math.sin(t*.4)*.03);v.bolts.forEach(m=>m.position.x=4.4-a*.75);hinge.rotation.y=sw*.62;glow.color.set('#bfe4ff').multiplyScalar(.02+sw*2.6);pl.intensity=sw*160;hot.opacity=sm(seg(b[2],.45,.9));h2.visible=hot.opacity>.01}}},

sea(){const W=world({top:'#0d3b56',hor:'#d9744f',sun:'#ff9a55',sunI:.75,dir:[.5,.09,-1],light:[.75,.5,.5],key:'#ffdcb0',keyI:3,clouds:.75,fog:.0042,fogC:'#c9704f',box:26}),s=W.s,c=cam(38);
  const u={...W.u,t:{value:0}},wm=new T.ShaderMaterial({uniforms:u,vertexShader:'varying vec3 w;uniform float t;void main(){vec4 p=modelMatrix*vec4(position,1.);p.y+=sin(p.x*.32+t*.8)*.14+sin(p.z*.41-t*.7+p.x*.15)*.14;w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader:`varying vec3 w;uniform float t;${SKYF}
    float H(vec2 p){return fbm(p*.45+vec2(t*.09,t*.05))+.55*fbm(p*1.3-vec2(t*.13,-t*.08));}
    void main(){vec3 v=normalize(w-cameraPosition);float D=length(w-cameraPosition);float e=.06+D*.004;float h=H(w.xz);vec3 n=normalize(vec3(-(H(w.xz+vec2(e,0))-h)/e,2.4+D*.03,-(H(w.xz+vec2(0,e))-h)/e));
    vec3 r=reflect(v,n);r.y=abs(r.y);float f=.03+.97*pow(1.-max(dot(-v,n),0.),5.);vec3 c=mix(vec3(.004,.085,.11)+vec3(.0,.07,.065)*h,sky(r),f);
    float s=max(dot(r,sunD),0.);c+=sunC*pow(s,350.)*5.;c=mix(c,hor*.95,1.-exp(-D*D*.000022));gl_FragColor=vec4(c,1.);}`});
  const wg=new T.PlaneGeometry(700,700,220,220);wg.rotateX(-Math.PI/2);const wt=new T.Mesh(wg,wm);wt.position.z=-150;s.add(wt);
  const K=[[-7.6,.283],[-2.2,.9],[3.6,1.9],[10.2,4]],U=4.15,ch=.2,gold=std('#ffc653',.26,1),all=[];const big=coinG.clone();big.scale(2.15,1.05,2.15);
  const r=rng(4);for(const[x,v]of K){const n=Math.round(v*U/ch),m=new T.InstancedMesh(big,gold,n+14);m.castShadow=m.receiveShadow=true;m.frustumCulled=false;for(let i=0;i<n+14;i++){E.set(0,r()*6,0);Q.setFromEuler(E);M4.compose(P.set((r()-.5)*.1,(i-13.5)*ch,(r()-.5)*.1),Q,S.setScalar(1));m.setMatrixAt(i,M4)}m.position.set(x,0,-6);s.add(m);all.push([m,v*U])}
  const lab=(i,h,sub,b)=>({b,html:[h,sub],p:()=>V(all[i][0].position.x,all[i][0].position.y+all[i][1]+1.05,-6)});
  return {s,c,exp:.95,bloom:.3,tone:1,labels:[lab(0,'US$0.28T','Today',0),lab(1,'US$0.9T','Bear case',1),lab(2,'US$1.9T','Base case',1),lab(3,'US$4.0T','Bull case',1)],update(t,b){u.t.value=still?3:t;pose(c,[[-10.5,2.6,10,-5.6,4.4,-6],[-2.4,3.6,31,-1.6,8.9,-6],[-3.2,2.4,30,-1.8,9.4,-6]],b,t);
    all.forEach(([m,h],i)=>{const k=i?io(seg(b[1],.18+i*.12,.6+i*.13)):1;m.position.y=mix(-h-.8,0,k)+(still?0:Math.sin(t*.7+i)*.04)})}}},

table(){const W=world({top:'#ffffff',hor:'#e9edf0',light:[-.6,1,.55],key:'#fff7ea',keyI:3.1,box:16}),s=W.s,c=cam(30);W.dome.visible=false;s.background=C('#eef1f2');s.fog=new T.Fog('#eef1f2',26,48);
  const f=mesh(new T.PlaneGeometry(300,300),std('#e6ebee',.85));f.rotation.x=-Math.PI/2;s.add(f);
  const st=std('#f7ecdf',.7),gold=std('#ffbe42',.25,1),steel=std('#a7b4c0',.35,.95),brass=std('#d8a75a',.3,1),blue=new T.MeshPhysicalMaterial({color:'#1238e8',roughness:.12,clearcoat:1});
  const H=[3.6,3.6,3.6,2.1,.7],cols=['#e2553a','#e2553a','#e2553a','#24407f','#0f6d78'],PL=[],top=[];
  const it=[()=>{const g=temple(st,new T.MeshBasicMaterial({color:'#e89a35'}));g.scale.setScalar(.125);return g},
   ()=>{const g=new T.Group();const p=mesh(pawnG,std('#fff',.4));p.scale.setScalar(1.5);p.position.x=-.3;g.add(p,mesh(new T.SphereGeometry(.42,40,24),blue,[.55,.42,.3]));return g},
   ()=>{const g=new T.Group(),v=vaultDoor(steel,brass,std('#26323c',.5,.4));v.g.scale.setScalar(.2);v.g.position.y=1.02;g.add(v.g);return g},
   ()=>{const g=new T.Group(),a=archG(.8,1.35,.7),m=std('#8f94b8',.8);for(let i=0;i<3;i++)g.add(mesh(a,m,[(i-1)*.8,0,0]));g.add(mesh(new T.BoxGeometry(2.5,.08,.86),m,[0,1.38,0]));const l=new T.MeshBasicMaterial({color:C('#ffb347').multiplyScalar(1.6)});for(let i=0;i<9;i++)g.add(mesh(new T.SphereGeometry(.055,12,8),l,[-1.05+i*.26,1.49,(i%2)*.3-.15],false));return g},
   ()=>{const g=new T.Group();for(let i=0;i<8;i++)g.add(mesh(coinG,gold,[Math.sin(i*3)*.04,.1+i*.19,Math.cos(i*5)*.04]));return g}];
  it.forEach((fn,i)=>{const x=(i-2)*3.35;const p=mesh(new RoundedBoxGeometry(2.55,4,2.55,4,.06),std(cols[i],.6),[x,0,0]);const o=fn();o.rotation.y=-.22+.0*i;o.position.x=x;s.add(p,o);PL.push(p);top.push(o)});
  const L=['AI agents','AI-built software','Quantum security','Instant payments','Stablecoins'],A=['Fund','Fund','Fund','Hit date','Hold'];
  return {s,c,exp:.86,bloom:0,tone:1,labels:L.map((l,i)=>({b:0,floor:1,html:['',l],late:A[i],p:()=>V((i-2)*3.35,0,1.9)})),update(t,b){pose(c,[[2.5,6.8,23,0,3.1,0],[-1.6,5.4,23.5,0,3.5,0]],b,t);
    PL.forEach((p,i)=>{const k=io(seg(b[1],i*.09,.6+i*.09)),h=mix(1.7,H[i],k)*out(seg(b[0],i*.08,.5+i*.1));p.position.y=h-2;top[i].position.y=h})}}},

end(){const s=new T.Scene(),c=cam(36),sh=sheet();s.background=C('#fff');s.add(sh.m);const tot=PLAIN.decide.join('').length;
  return {s,c,exp:1,bloom:0,tone:0,resize:()=>sh.size(),update(t,b){c.position.set(0,0,fit(c));c.lookAt(0,0,0);const k=seg(b[0],.12,.24),n=seg(b[0],.26,1);sh.draw(PLAIN.end.slice(0,Math.ceil(k*PLAIN.end.length)),b[0]<.26,PLAIN.decide,Math.ceil(n*tot),'7')}}}
};

/* ---------- compositor: two scenes, one transition, bloom, film curve ---------- */
const VS='varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',tri=new T.PlaneGeometry(2,2),oc=new T.OrthographicCamera(-1,1,1,-1,0,1),qs=new T.Scene(),qm=new T.Mesh(tri);qm.frustumCulled=false;qs.add(qm);
const rt=n=>new T.WebGLRenderTarget(4,4,{type:T.HalfFloatType,samples:n}),RA=rt(4),RB=rt(4),RM=rt(0);
const film='uniform float eA,eB,tA,tB;vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}';
const MX=new T.ShaderMaterial({depthTest:false,uniforms:{a:{value:RA.texture},b:{value:RB.texture},p:{value:0},k:{value:0},asp:{value:1}},vertexShader:VS,fragmentShader:`varying vec2 v;uniform sampler2D a,b;uniform float p,k,asp;
 void main(){vec4 A,B;float m;if(p<=0.){gl_FragColor=texture2D(b,v);return;}
 if(k<.5){float i=floor(v.x*14.);float q=clamp((p*1.7-i/14.*.7),0.,1.);q=q*q*(3.-2.*q);m=step(1.-q,mod(i,2.)<.5?v.y:1.-v.y);gl_FragColor=mix(texture2D(a,v),texture2D(b,v),m);}
 else if(k<1.5){float d=length((v-.5)*vec2(asp,1.));float r=p*p*(3.-2.*p)*(length(vec2(asp,1.))*.5+.05);m=smoothstep(r,r-.012,d);gl_FragColor=mix(texture2D(a,(v-.5)*(1.-p*.25)+.5),texture2D(b,(v-.5)*(1.15-.15*p)+.5),m);}
 else {float q=p*p*(3.-2.*p);gl_FragColor=mix(texture2D(a,(v-.5)*(1.-q*.12)+.5),texture2D(b,(v-.5)*(1.12-.12*q)+.5),smoothstep(.25,.75,q));}}`});
const FN=new T.ShaderMaterial({depthTest:false,uniforms:{m:{value:RM.texture},e:{value:1},tn:{value:1},t:{value:0}},vertexShader:VS,fragmentShader:`varying vec2 v;uniform sampler2D m;uniform float e,tn,t;${film.replace('uniform float eA,eB,tA,tB;','')}
 float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
 void main(){vec3 c=texture2D(m,v).rgb;vec3 f=aces(c*e*.82);c=mix(clamp(c,0.,1.),f,tn);c=mix(c*12.92,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,c));float d=length(v-.5);c*=1.-tn*.28*smoothstep(.45,.95,d);c+=(h(v*900.+fract(t))-.5)*.022*tn;gl_FragColor=vec4(c,1.);}`});
const bloom=new Bloom(new T.Vector2(4,4),.4,.55,1.05);

/* ---------- running order ---------- */
const FLAT=[];STORY.forEach((s,i)=>s.beats.forEach((b,j)=>FLAT.push({i,j,b,s})));
const SC=STORY.map(()=>null),prog=STORY.map(s=>s.beats.map(()=>0));let at=0,prev=-1,tp=0,kind=0,auto=false,hold=0,scale=1,ratio,W,H;
const get=i=>{if(!SC[i]){SC[i]=BUILD[STORY[i].id]();size1(SC[i])}return SC[i]};
function size1(o){const a=innerWidth/innerHeight;o.c.aspect=a;o.c.fov=2*Math.atan(Math.tan(o.c.base*Math.PI/360)*Math.max(1,1.5/a))*180/Math.PI;if(o.sheetless)o.c.fov=o.c.base;o.c.updateProjectionMatrix();o.resize&&o.resize(H)}
function size(){ratio=scale*Math.min(devicePixelRatio||1,1.5,Math.sqrt(1.5e6/(innerWidth*innerHeight)));W=Math.max(2,Math.round(innerWidth*ratio));H=Math.max(2,Math.round(innerHeight*ratio));R.setPixelRatio(1);R.setSize(W,H,false);for(const r of[RA,RB,RM])r.setSize(W,H);bloom.setSize(W,H);MX.uniforms.asp.value=W/H;SC.forEach(o=>o&&size1(o))}
function caption(){const{b,i,j}=FLAT[at],c=$('cap'),st=document.documentElement.style;st.setProperty('--c',b.ink);st.setProperty('--sc',!b.t?'transparent':b.ink==='#fff'?'rgb(4 10 24/.5)':'rgb(255 240 225/.55)');c.style.maxWidth=b.w?b.w+'em':'';c.textContent='';
  const lead=j===0&&i>0?500:STORY[i].id==='bank'&&j===2?1500:0;c.style.setProperty('--d',lead+'ms');
  if(b.t){const w=b.t.split(' ');w.forEach((x,k)=>{const e=document.createElement('span');e.textContent=x;e.style.setProperty('--i',k);c.append(e,' ')});if(b.s){const e=document.createElement('small');e.textContent=b.s;e.style.setProperty('--n',w.length);c.append(e)}}
  else{const e=document.createElement('span');e.textContent=i?PLAIN.end+': '+PLAIN.decide.join('; '):j?PLAIN.so:PLAIN.title;e.style.cssText='position:absolute;clip-path:inset(50%);width:1px;height:1px;overflow:hidden';c.append(e)}
  $('src').textContent=b.src?'Source: '+b.src:at===0?(still?'Motion is off, to match your system setting. Use the Motion button to see the deck move.':'Press → or tap to continue'):'';if(STORY[i].id==='table'&&b.src)$('src').textContent=b.src;
  $('nt').textContent=b.n;$('prev').disabled=!at;$('labels').textContent='';const o=get(i);(o.labels||[]).forEach(l=>{const e=document.createElement('div'),h=document.createElement('b');l.h=h;h.textContent=l.html[0];if(l.late&&j)h.textContent=l.late;e.append(h,l.html[1]);e.style.opacity=0;l.el=e;$('labels').append(e)})}
function go(n,fast){n=cl(n,0,FLAT.length-1);if(n===at&&!fast)return;const a=FLAT[at],b=FLAT[n];
  if(a.i!==b.i){prev=a.i;tp=fast||still?1:0;kind=[2,0,1,1,0,2,2][b.i];if(!fast)prog[b.i]=prog[b.i].map((_,j)=>j<b.j?1:0);if(n<at&&!fast)prog[b.i]=prog[b.i].map((_,j)=>j<=b.j?1:0)}
  at=n;hold=0;if(fast||still)prog[b.i]=prog[b.i].map((_,j)=>j<=b.j?1:0);caption();history.replaceState(null,'','#'+b.s.id+'-'+(b.j+1))}
const rd=b=>b.b.t?3.2+((b.b.t+(b.b.s||'')).split(' ').length)*.33:2.6;
let last=0,slow=0,cnt=0;const v3=V();
function frame(now){requestAnimationFrame(frame);let dt=(now-last)/1000;last=now;if(dt>1)dt=.016;tick(now/1000,Math.min(dt,.05));
  if(cnt<240){cnt++;if(dt>.045)slow++;if(slow>50&&scale>.55){scale*=.75;slow=0;cnt=0;size()}}}
function tick(t,dt){const F=FLAT[at],i=F.i;ptr.x+=(ptr.tx-ptr.x)*Math.min(1,dt*2.5);ptr.y+=(ptr.ty-ptr.y)*Math.min(1,dt*2.5);
  STORY[i].beats.forEach((b,j)=>{const p=prog[i];if(j<=F.j){if(j===0||p[j-1]>.55)p[j]=Math.min(1,p[j]+dt/b.d*(j<F.j?2.5:1))}else p[j]=Math.max(0,p[j]-dt/b.d*2.2)});
  const o=get(i);o.update(t,prog[i]);
  const tr=prev>=0&&tp<1;if(tr){tp=Math.min(1,tp+dt/1.25);const q=SC[prev];q.update(t,prog[prev]);R.setRenderTarget(RA);R.render(q.s,q.c)}if(tp>=1)prev=-1;
  R.setRenderTarget(RB);R.render(o.s,o.c);
  const k=tr?sm(tp):1,q=tr?SC[FLAT.findIndex(f=>f.i===prev)>=0?prev:i]:o,A=q||o;
  MX.uniforms.p.value=tr?tp:0;MX.uniforms.k.value=kind;qm.material=MX;R.setRenderTarget(RM);R.render(qs,oc);
  bloom.strength=mix(A.bloom,o.bloom,k);if(bloom.strength>.02)bloom.render(R,null,RM,dt,false);
  FN.uniforms.e.value=mix(A.exp,o.exp,k);FN.uniforms.tn.value=mix(A.tone??1,o.tone??1,k);FN.uniforms.t.value=t%10;qm.material=FN;R.setRenderTarget(null);R.render(qs,oc);
  (o.labels||[]).forEach(l=>{if(!l.el)return;const on=F.j>=l.b&&prog[i][l.b]>.75;v3.copy(l.p()).project(o.c);l.el.style.opacity=on?1:0;l.el.style.transform=`translate(${(v3.x+1)/2*innerWidth}px,${(1-v3.y)/2*innerHeight}px) translate(-50%,${l.floor?'0':'-100%'})`});
  if(auto&&prog[i][F.j]>=1){hold+=dt;if(hold>rd(F)){if(at<FLAT.length-1)go(at+1);else setAuto(false)}}}
const setAuto=v=>{auto=v;hold=0;$('auto').textContent=v?'Pause':'Play';$('auto').setAttribute('aria-pressed',v)};
const notes=v=>{$('notes').hidden=!v;if(v)$('nx').focus()};
const full=()=>{const d=document;(d.fullscreenElement?d.exitFullscreen():d.documentElement.requestFullscreen?.())?.catch?.(()=>{})};
$('next').onclick=()=>go(at+1);$('prev').onclick=()=>go(at-1);$('auto').onclick=()=>{if(!auto&&at===FLAT.length-1)go(0);setAuto(!auto)};$('nb').onclick=()=>notes($('notes').hidden);$('nx').onclick=()=>notes(false);$('fs').onclick=full;$('mo').onclick=()=>{setMotion(still);try{localStorage.setItem('motion',still?'off':'on')}catch(e){}if(!at)caption()};if(!document.fullscreenEnabled)$('fs').hidden=true;
for(const[n,u]of SOURCES){const l=document.createElement('li'),a=document.createElement('a');a.href=u;a.textContent=n;l.append(a);$('sl').append(l)}
addEventListener('keydown',e=>{if(e.ctrlKey||e.metaKey||e.altKey)return;const k=e.key.toLowerCase();
  if(k==='arrowright'||k==='pagedown'||k===' '&&e.target.tagName!=='BUTTON'){e.preventDefault();go(at+1)}else if(k==='arrowleft'||k==='pageup')go(at-1);else if(k==='a')$('auto').click();else if(k==='n')notes($('notes').hidden);else if(k==='f')full();else if(k==='home')go(0);else if(k==='escape')notes(false)});
let dx=null;$('gl').addEventListener('pointerdown',e=>dx=e.clientX);$('gl').addEventListener('pointerup',e=>{if(dx===null)return;const d=e.clientX-dx;dx=null;go(at+(d>40?-1:d<-40?1:e.clientX<innerWidth*.25?-1:1))});
const route=()=>{const n=FLAT.findIndex(f=>'#'+f.s.id+'-'+(f.j+1)===location.hash);if(n>=0&&n!==at)go(n,true)};addEventListener('hashchange',route);
size();addEventListener('resize',size);await Promise.race([document.fonts.load('600 40px Archivo'),new Promise(r=>setTimeout(r,2500))]).catch(()=>{});
caption();route();$('gl').hidden=false;tick(0,.016);$('flat').hidden=true;requestAnimationFrame(t=>{last=t;requestAnimationFrame(frame)});
// build later scenes in the gaps so that no step waits
(async()=>{for(let i=0;i<STORY.length;i++){await new Promise(r=>setTimeout(r,250));if(!SC[i]){const o=get(i);R.setRenderTarget(RB);R.compile(o.s,o.c);R.setRenderTarget(null)}}})();
window.deck={go,tick,FLAT}; // for testing: deck.go(n,true)
// If the graphics card drops the page, reload on the same step; if it happens twice in a minute, show the text version.
$('gl').addEventListener('webglcontextlost',e=>{e.preventDefault();let t=0;try{t=+sessionStorage.getItem('lost')||0;sessionStorage.setItem('lost',Date.now())}catch(x){t=Date.now()}
  if(Date.now()-t<6e4){$('gl').hidden=true;$('flat').hidden=false;$('cap').hidden=$('labels').hidden=true;flatFallback()}else setTimeout(()=>location.reload(),600)});
