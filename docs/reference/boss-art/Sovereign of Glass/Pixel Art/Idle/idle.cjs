// Sovereign of Glass | eight-second looping cutout rig
// NODE_PATH must include @napi-rs/canvas. FFMPEG may point at an alternate executable.
const {createCanvas,loadImage}=require('@napi-rs/canvas'), fs=require('fs'), {spawn}=require('child_process'), {once}=require('events')
const {PI, sin:S,cos:C,abs:A,pow:P,max,min,round:R,floor:F}=Math,T=2*PI
const canvas=(w,h)=>createCanvas(w,h),ctx=c=>c.getContext('2d')
function poly(g,v,fill,stroke,width=1) {
 g.beginPath();for(let i=0;i<v.length;i+=2)g.lineTo(v[i],v[i+1]);g.closePath()
 if(fill){g.fillStyle=fill;g.fill()} if(stroke){g.strokeStyle=stroke;g.lineWidth=width;g.stroke()}
}
function grad(g,x,y,w,h,...cols){
 let d=g.createLinearGradient(x,y,w,h);cols.forEach((c,i)=>d.addColorStop(i/(cols.length-1),c));return d
}
function haze(g,x,y,w,h,col,a=1){
 if(a<=0||w<=0)return
 g.save();g.translate(x,y);g.scale(w,h);g.globalAlpha*=min(1,a)
 let d=g.createRadialGradient(0,0,0,0,0,1)
 d.addColorStop(0,col);d.addColorStop(.33,col+'70');d.addColorStop(1,col+'00');g.fillStyle=d;g.fillRect(-1,-1,2,2);g.restore()
}
function glint(g,x,y,r,a=1,col='#ffbe49',tilt=0) {
 if(r<1||a<.01)return
 g.save();g.translate(x,y);g.rotate(tilt);g.globalCompositeOperation='lighter';g.globalAlpha*=min(1,a)
 haze(g,0,0,r*1.6,r*1.6,col,.48);haze(g,0,0,3*r,.09*r,col,.64)
 g.scale(r,r)
 poly(g,[-1.28,0,-.15,-.078,0,-1,.15,-.078,1.28,0,.15,.078,0,1,-.15,.078],'#fff4c4')
 g.restore()
}
let seed=475;function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
const specks=Array.from({length:235},()=>[rand()*2200-140,rand(),rand()*T,rand(),rand(),rand()])
const base=canvas(1536,1024),b=ctx(base)
function part(points,trim=true) {
 let l=1536,t=1024,r=0,d=0
 for(let i=0;i<points.length;i+=2){l=min(l,points[i]);t=min(t,points[i+1]);r=max(r,points[i]);d=max(d,points[i+1])}
 const img=canvas(r-l,d-t),g=ctx(img);g.translate(-l,-t)
 let snap=canvas(r-l,d-t);ctx(snap).putImageData(b.getImageData(l,t,r-l,d-t),0,0);g.save();poly(g,points);g.clip();g.drawImage(snap,l,t);g.restore()
 if(trim){b.save();b.globalCompositeOperation='destination-out';poly(b,points,'black','black',.8);b.restore()}
 return {img,l,t,r,d}
}
const rect=(x,y,w,h)=>[x,y,x+w,y,x+w,y+h,x,y+h]
const draw=(g,p)=>g.drawImage(p.img,p.l,p.t)
function pivot(g,x,y,theta,sx=1,sy=1){g.translate(x,y);g.rotate(theta);g.scale(sx,sy);g.translate(-x,-y)}
let tails,shards,head,halo,arms,wings,body,ribbon
async function setup(){
 let img=await loadImage('../Sovereign - Full Body.png')
 b.drawImage(img,0,0)
 let dat=b.getImageData(0,0,1536,1024)
 for(let i=3;i<dat.data.length;i+=4) dat.data[i]=min(255,max(0,(dat.data[i]-22)*1.21))
 b.putImageData(dat,0,0)
 shards=[[85,190,215,190,182,302,90,418],rect(113,398,33,57),rect(52,454,54,108),rect(32,651,41,95),rect(1386,180,42,71),[1322,270,1468,270,1468,497,1437,476,1370,368,1330,310],rect(1376,421,40,65),rect(1435,489,24,57),rect(684,805,32,75),rect(1006,274,40,52)].map(v=>part(v))
 // Put the hair and visor over a filled-in rose window.
 head=part([719,146,754,158,737,108,780,142,779,104,794,129,799,94,814,127,823,106,823,141,859,110,843,157,875,147,845,180,863,191,843,190,865,223,854,217,890,248,849,251,829,245,816,252,798,251,785,245,766,261,726,238,758,213,738,221,757,192,738,193,758,177])
 ribbon=part([565,328,581,294,721,235,721,249,670,277,641,292,609,331,612,302,595,308],false)
 halo=part([532,0,1070,0,1070,109,1021,115,1021,155,1064,171,1064,312,930,312,894,260,881,238,729,236,707,287,667,326,660,327,652,292,606,263,532,239])
 b.clearRect(571,273,70,55);const h=ctx(halo.img);h.globalCompositeOperation='destination-over';poly(h,[637,251,696,229,703,249,649,272],'#5b243e');poly(h,[636,257,659,249,670,269,648,276],'#a96230')
 for(let i=0;i<24;i++){
 let a=T*i/24-.065,k=a+T/24
 poly(h,[798,181,798+105*C(a),181+105*S(a),798+105*C(k),181+105*S(k)],['#ffa859','#ca2851','#fc607e','#97c6eb'][i%4],'#5b2249',2)
 }
 arms=[part([413,212,490,212,546,227,550,298,624,333,649,320,672,343,712,341,682,371,668,402,617,393,605,365,571,408,582,356,530,334,412,302]),
 part([936,361,955,357,969,342,983,357,997,353,1000,321,1030,333,1060,322,1081,286,1148,239,1211,276,1200,351,1090,374,1039,396,1025,435,1004,396,968,402,937,413,949,386])]
 tails=[part([454,455,474,385,549,332,571,335,515,407,504,454,489,424]),part([538,450,552,429,583,384,577,447,551,521])]
 wings=[part([0,44,545,44,545,210,413,205,404,302,534,334,552,335,555,416,576,404,649,390,611,480,573,527,489,563,401,607,318,660,233,742,82,967,0,1005]),
 part([1033,48,1536,48,1536,1024,1332,1024,1304,786,1216,709,1104,635,1011,521,980,425,961,397,1000,393,1024,434,1040,395,1186,353,1213,302,1216,238,1033,226])]
 for(let i=0;i<2;i++){
 let g=ctx(wings[i].img);g.save();g.globalCompositeOperation='destination-over'
 if(i===0)poly(g,[128,841,252,576,454,491,555,470,647,405,684,392,650,529,467,652,197,795],'#321741')
 else poly(g,[951,381,1070,471,1196,546,1364,762,1358,878,1175,729,1033,578],'#311538')
 g.restore()
 }
 // Tighten the silhouette around cut lines.
 body=part(rect(0,0,1536,1024),false)
}
function test(){
 let c=canvas(1536,1024),g=ctx(c);g.fillStyle='#192037';g.fillRect(0,0,1536,1024)
 for(let p of [halo,...wings,...arms,...tails,body,ribbon,head]){
 g.save();if(wings.includes(p))g.translate(0,-24);if(p===halo)pivot(g,798,181,.13);if(arms.includes(p))pivot(g,p===arms[0]?675:947,367,p===arms[0]?.09:-.09)
 draw(g,p);g.restore()}
 fs.writeFileSync('test.png',c.toBuffer('image/png'))
}
if(process.argv[2]==='test')setup().then(test)

function cathedral(){
 const c=canvas(1100,620),g=ctx(c)
 g.fillStyle=grad(g,0,0,0,620,'#20153c','#372561','#15102d','#0b081a');g.fillRect(0,0,1100,620)
 haze(g,550,205,490,402,'#ff8368',.52)
 for(let sign of [1,-1]){
 g.save();g.translate(550,0);g.scale(sign,1)
 for(let [x,y,w] of [[462,-67,87],[287,-230,73],[154,-208,49]]){
 g.save();g.translate(x,y)
 for(let k=1.38;k>.05;k-=.10){
 let z=w*k
 g.beginPath();g.moveTo(-z,663-y);g.lineTo(-z,3*w)
 g.quadraticCurveTo(-z,1.9*w,0,w*3-2*z);g.quadraticCurveTo(z,1.9*w,z,3*w);g.lineTo(z,663-y)
 g.strokeStyle=k>1.3?'#443052':k>1?'#120f2c':'#483464';g.lineWidth=k>1?6:1;g.stroke()
 }
 for(let n=-2;n<=2;n++){
 let m=x>350?1:.6
 g.save();g.translate(.362*w*n,w*(1.9+.32*A(n)));g.scale(w*.155,w*.155)
 let glass=grad(g,0,0,0,37,'#744887','#5541a0','#392778','#211441','#110e21')
 poly(g,[-1,46,-1,2,-.8,1,0,0,.8,1,1,2,1,46],glass,'#775180',.07)
 for(let j=2;j<34;j+=3.8) {
 poly(g,[0,j,-1,j+1.9,0,j+3.8,1,j+1.9],['#bd526835','#648bcd44','#f4bd7944'][F(rand()*3)],'#211534',.11)
 poly(g,[0,j+1.3,-.25,j+1.9,0,j+2.5,.25,j+1.9],'#ffd47362')
 }
 g.restore()
 }
 g.restore()
 }
 for(let x of [70,207,369,554]){
 const w=x===369?55:x*.082+14
 g.save();g.translate(x,0);g.scale(w,1)
 g.fillStyle=grad(g,-1,0,1,0,'#120a1f','#382144','#160f29','#0d0a20','#1c1232','#08091f');g.fillRect(-1,0,2,580)
 for(let n of [-1,-.82,-.67,-.23,.25,.54,.87]){g.fillStyle=n<0?'#97608361':'#422857';g.fillRect(n,0,.025,540)}
 for(let y of [65,82,387,397,410,486,500]){
 g.fillStyle='#100c22';g.fillRect(-1.12,y,2.24,10);g.fillStyle='#5e3859';g.fillRect(-1.12,y,2.24,1)
 }
 g.restore()
 }
 g.restore()
 }
 g.fillStyle=grad(g,0,0,0,550,'#080622a0','#1b0b4640','#09051ce6');g.fillRect(0,0,1100,620)
 haze(g,550,248,411,370,'#cd547e',.38);g.fillStyle=grad(g,0,0,1100,0,'#06021bc9','#10072805','#10072800','#10072805','#06021bc9');g.fillRect(0,0,1100,620)
 // Inlaid stone dais
 g.fillStyle=grad(g,0,493,0,620,'#1c1029','#321b3b','#0a0719','#070610');g.fillRect(0,493,1100,127)
 for(let n=-18;n<=18;n++)poly(g,[550+n*39,493,550+n*83,620,550+n*83+2,620],'#090917')
 for(let y of [493,498,505,515,530,552,586]){
 g.fillStyle='#0a0817';g.fillRect(0,y,1100,2);g.fillStyle='#65416680';g.fillRect(0,y,1100,1)}
 return c
}
function stage(g,t,bg){
 g.save();g.imageSmoothingEnabled=false
 g.drawImage(bg,-140+10*S(t),-80+5*C(t),2200,1240)
 g.globalCompositeOperation='lighter'
 for(let i=0;i<10;i++){
 let x=860+175*S(i*6.86+.25*S(t)),y=(i*411)%1800+100+97*S(t+i),w=16+(i*29%95)
 poly(g,[x,-30,x+w*.7,-30,y+w*1.6,942,y-w,942],grad(g,0,0,0,940,'#ffce8f10','#fb925009','#7d73ca00'))
 }
 haze(g,960,142,400,415,'#ffa942',.31+.1*C(t))
 haze(g,960,933,725,114,'#a94e90',.4)
 g.translate(960,978);g.scale(1,.119);g.rotate(t/6)
 for(let r of [318,336,490,534,543,735]){
 g.strokeStyle=r===543?'#ffab60bb':'#c4899988';g.lineWidth=r===543?6:3;g.beginPath();g.arc(0,0,r,0,T);g.stroke()
 }
 for(let i=0;i<48;i++){
 g.rotate(T/48);let r=i%4?500:665
 poly(g,[317,0,418,-33,r,0,418,33],i%4?'#b93f5a20':'#d3855c44','#ffb77688',2)
 poly(g,[497,0,517,-10,535,0,517,10],'#ffb96a85')
 }
 g.restore()
}
function dust(g,t,front){
 g.save();g.globalCompositeOperation='lighter'
 specks.forEach(([x,y,a,z,v,k],i)=>{
 if((z>.8)!==front)return
 let q=(y+t/T*(1+(i%2)))%1,yy=1100-1150*q,xx=x+42*S(t*2+a)+v*108*S(t+a)
 let alpha=S(q*PI)*(.45+.44*S(t*4+a)),r=1+z*z*4
 g.globalAlpha=alpha*(front?.82:1);g.fillStyle=v>.28?'#ffbd68':'#e897ff'
 if(k>.82)glint(g,xx,yy,r*2)
 else g.fillRect(R(xx),R(yy),R(r*.8),R(r*1.3))
 })
 g.restore()
}

function prism(g,x,y,t,hue) {
 g.save();g.translate(x,y)
 let a=.68+.24*S(t*2);haze(g,0,0,80,70,hue,a*.83)
 g.save();g.scale(1,.24);g.rotate(t)
 for(let j=0;j<3;j++){
 g.rotate(T/3);g.beginPath();g.strokeStyle=hue+'dc';g.lineWidth=2;g.arc(0,0,46+6*S(2*t),0,1.56);g.stroke()
 glint(g,45,0,7)
 }
 g.restore()
 g.rotate(.12*S(2*t))
 for(let i=0;i<6;i++){
 let k=t*2+T*i/6,l=k+T/6
 if(C(k+T/12)<0)continue
 let x1=15*S(k),x2=15*S(l)
 poly(g,[x1,2,x2,2,0,-31],['#fffcec',hue,'#fff5dc','#ffba7d',hue,'#fff6f1'][i],'#fff4c0',.7)
 poly(g,[x1,2,x2,2,0,30],[hue,'#d94c80','#663a9c',hue,'#b23370','#ffae5d'][i],hue,.7)
 }
 glint(g,0,-30,8+8*a,1,hue)
 g.restore()
}
const wave=(a,n=5)=>P(.5+.5*C(a),n)
function sovereign(g,t){
 let breath=S(2*t),slow=S(t),p=wave(2*t-.7,6)
 g.save();g.translate(6*slow,-22*breath-6*S(t-.2));g.imageSmoothingEnabled=true
 haze(g,799,180,310,292,'#ffb74c',.34+p*.29)
 g.save();pivot(g,798,181,.115*S(t-.8)+.045*S(2*t))
 draw(g,halo)
 for(let i=0;i<16;i++){
 let u=i*T/16,r=i%4?173:178,k=wave(u-2*t,13)
 glint(g,798+C(u)*r,181+S(u)*r,5+29*k,.24+.73*k)
 }
 g.restore()
 for(let i=0;i<2;i++){
 let s=i?1:-1,z=2*t-.88+i*.13,f=S(z)
 g.save();pivot(g,i?963:636,437,-s*(.047*f+.009*S(t+.5)),1+.028*C(z),1+.018*f)
 draw(g,wings[i])
 let x=i?1271:267,y=472
 g.globalCompositeOperation='lighter'
 for(let [j,u,v] of [[0,i?1092:483,540],[1,i?1153:388,526],[2,x,y]]){
 let a=wave(2*t-j*.54-1.6-i*.22,7)
 haze(g,u,v,97,103,'#ff5d70',.36*a)
 glint(g,u,v,7+a*32,.36+.6*a)
 }
 let q=wave(2*t-3.68-i*.28,9)
 glint(g,i?1186:449,i?141:144,17+33*q,.57+.4*q)
 for(let j=0;j<4;j++){
 let a=wave(2*t-2.7-j*.42,9)
 haze(g,x+s*(j*38-45),583+j*27,85,146,['#fc539d','#ff985c','#4798ff','#bb63f1'][j],.38*a)
 }
 g.restore()
 }
 // Streamers hang from the shoulders and pass behind the gauntlets.
 for(let [j,h] of [...tails].entries()){
 g.save();pivot(g,j===2?715:575,j===2?244:340,.078*S(2*t+j*.8)+.04*C(3*t));draw(g,h);g.restore()
 }
 for(let i=0;i<2;i++){
 let z=t*2+.8+i*.27,k=.087*S(z)+.035*C(t+i*1.5)
 g.save();pivot(g,i?945:671,i?380:365,i?-k:k)
 draw(g,arms[i])
 let x=i?1136:482,y=i?303:258
 g.globalCompositeOperation='lighter'
 haze(g,x,y,66,59,i?'#ff4669':'#5dc8ff',.31+.12*C(z))
 g.globalCompositeOperation='source-over'
 prism(g,x+(i?-7:13)+5*C(z),y-70+7*S(z+1),t+i*2,i?'#ff385e':'#47dfff')
 g.restore()
 }
 // Gentle traveling motion on the lower mantle. Weight falls to zero at the torso.
 g.drawImage(body.img,0,0,1536,430,0,0,1536,431)
 for(let y=430;y<1024;y+=4){
 let d=(y-430)/594,dx=d*(13*S(2*t-3*d)+4*S(3*t-d)),ex=17*d*S(2*t-2*d-1)
 g.drawImage(body.img,0,y,737,4,dx-ex,y,738-dx+ex,5)
 g.drawImage(body.img,737,y,188,4,737,y,188,5)
 g.drawImage(body.img,925,y,611,4,924,y,612+dx+ex,5)
 }
 g.save();g.translate(3*S(t),4*S(2*t+.45));pivot(g,801,249,.053*S(t-.5)+.018*C(2*t))
 draw(g,head)
 glint(g,801,133,4+12*wave(2*t+.7),.68)
 g.globalCompositeOperation='lighter'
 haze(g,797,187,16,8,'#ff332e',.38+.55*p);haze(g,815,180,14,9,'#ff3029',.44+.5*p)
 g.restore()
 g.save();g.globalCompositeOperation='lighter'
 haze(g,838,281,131,135,'#ff9126',.18+.41*p)
 glint(g,836,281,25+31*p,.84,'#ffb42c',.21*S(2*t))
 haze(g,836,281,272*p+18,3,'#ffae43',p*.81)
 haze(g,835,361,38,77,'#40dfff',.15+.45*wave(2*t-1.65))
 g.restore()
 shards.forEach((v,i)=>{
 let x=(v.l+v.r)/2,y=(v.t+v.d)/2,a=1.69*i,u=(1+i%3)*t+a
 g.save();g.translate(15*C(t+a),27*S(u)+9*S(t+a));pivot(g,x,y,.21*S(t*2+a),.89+.15*C(2*t+a))
 draw(g,v);glint(g,x,y,4+17*wave(3*t+a,9),.61,i%3?'#ff9174':'#87dfff');g.restore()
 })
 g.restore()
}
const frame=canvas(1920,1080),fg=canvas(1728,1200),bg=cathedral()
function render(t,alpha=false){
 let g=ctx(fg);g.resetTransform();g.clearRect(0,0,1728,1200);g.save();g.translate(80,87);sovereign(g,t);g.restore()
 if(alpha)return fg
 g=ctx(frame);g.resetTransform()
 stage(g,t,bg);dust(g,t,false)
 let w=.878+.014*C(t-.43),x=960-864*w+6*S(t),y=492-600*w
 // rippling reflection on stone
 g.save();g.globalCompositeOperation='lighter';g.globalAlpha=.22
 for(let i=0;i<46;i++){
 let j=1080-14*i
 g.drawImage(fg,0,j,1728,12,x+11*S(i*1.8+t*3),965+i*3,1728*w,3)
 }
 g.restore()
 g.drawImage(fg,x,y,1728*w,1200*w)
 dust(g,t,true)
 for(let i=0;i<14;i++){
 let dir=i%2?1:-1,k=(t/T+i*.379)%1,x=960+dir*(780+154*C(i*7)+78*S(t+i)),y=1220-1400*k
 let w=12+27*wave(i*3,2)
 g.save();g.translate(x,y);g.rotate(.66*S(t+i)+dir*.28);g.globalAlpha=.81*min(1,6*S(k*PI))
 g.scale(w*(.48+.38*C(2*t+i)),w)
 let col=i%3?'#ae1b57':'#5155ab'
 poly(g,[0,-1.7,-.6,.38,0,1.8,.6,-.38],col,'#190821',.055)
 poly(g,[0,-1.7,-.6,.38,.08,.04],i%3?'#f46567':'#82c8ff')
 poly(g,[0,1.8,-.6,.38,.6,-.38],'#3b0f3dbb')
 g.restore()
 }
 return frame
}
if(process.argv[2]==='preview')setup().then(()=>{
 for(let i of [0,1,3,5,7]){
 console.time('frame')
 let c=render(i*T/8)
 if(i===0)fs.writeFileSync('still.png',c.toBuffer('image/png'))
 let p=canvas(960,540);ctx(p).drawImage(c,0,0,960,540);fs.writeFileSync('key'+i+'.png',p.toBuffer('image/png'))
 console.timeEnd('frame')
 }
})

function word(n,len=4){let a=Buffer.alloc(len);a.writeUIntLE(n,0,len);return a}
function block(id,...items){
 const data=Buffer.concat(items)
 return Buffer.concat([Buffer.from(id),word(data.length),data,Buffer.alloc(data.length%2)])
}
function animatedFrame(buf,ms){
 let raw=[]
 for(let i=12;i<buf.length;){
 let k=i+8+((1+buf.readUInt32LE(i+4))&~1)
 if(['ALPH','VP8 ','VP8L'].includes(buf.toString('ascii',i,i+4)))raw.push(buf.subarray(i,k))
 i=k
 }
 return block('ANMF',Buffer.alloc(6),word(1727,3),word(1199,3),word(ms,3),Buffer.from([2]),...raw)
}
const {Worker,isMainThread,parentPort}=require('node:worker_threads')
const fps=30,nframes=8*fps
if(!isMainThread)setup().then(()=>{
 parentPort.on('message',i=>{
 let c=render(i*T/nframes),pixels=Buffer.from(c.data()),webp=i%2?null:fg.toBuffer('image/webp',88)
 parentPort.postMessage({i,pixels,webp},[pixels.buffer])
 })
})
async function encode(){
 let enc=process.env.H264_ENCODER||'libx264'
 const ff=spawn(process.env.FFMPEG||'ffmpeg',['-hide_banner','-loglevel','error','-f','rawvideo','-pix_fmt','rgba','-s','1920x1080','-r',String(fps),'-i','pipe:0','-an','-vcodec',enc,'-pix_fmt','yuv420p','-b:v','18M','-g','60','-movflags','+faststart','-y','Sovereign - Cathedral Idle.mp4'],{stdio:['pipe','ignore','inherit'],windowsHide:true})
 const closed=once(ff,'close'),workers=[],frames=[],parts=[]
 let wake
 for(let k=0;k<5;k++){
 const w=new Worker(__filename)
 workers.push(w)
 w.on('message',m=>{frames[m.i]=m;if(wake)wake()})
 w.postMessage(k)
 }
 for(let i=0;i<nframes;i++){
 while(!frames[i])await new Promise(r=>wake=r)
 let {pixels,webp}=frames[i];frames[i]=null
 if(i+5<nframes)workers[i%5].postMessage(i+5)
 if(webp)parts.push(animatedFrame(Buffer.from(webp),R((i+2)*1000/fps)-R(i*1000/fps)))
 if(!ff.stdin.write(pixels))await once(ff.stdin,'drain')
 if(i%24===0)console.log(i,new Date().toISOString())
 }
 ff.stdin.end()
 for(let w of workers)await w.terminate()
 let output=block('RIFF',Buffer.from('WEBP'),block('VP8X',word(18),word(1727,3),word(1199,3)),block('ANIM',Buffer.alloc(6)),...parts)
 fs.writeFileSync('Sovereign - Transparent Idle.webp',output)
 console.log('Encoder result',await closed)
}
if(isMainThread&&process.argv[2]==='render')encode()

