// Marble Colossus | Alpine valley | eight-second looping cutout rig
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
const specks=Array.from({length:132},()=>[rand()*2200-140,rand(),rand()*T,rand(),rand(),rand()])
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

let bg,ground,near,bank,lights=[]
const ink='#100f24'
// Pixel-scale valley silhouettes. At the colossus, 2.5 screen pixels represent one metre.
function fir(g,x,y,h,c,edge){
 g.fillStyle=c
 g.fillRect(x,y-h,1,h)
 for(let j=2;j<h*.95;j++){
 let i=R(y-h+j),w=F((.14+.047*rand())*j*(.77+(j%5)/12))
 g.fillRect(x-w,i,w*2+1,1)
 if(w>1&&rand()<.20){g.fillStyle=edge;g.fillRect(x-w,i,1,1);g.fillStyle=c}
 }
}
function village(g,x,y,w,h,tower=false){
 g.fillStyle='#262136';g.fillRect(x,y-h,w,h+6)
 g.fillStyle='#695063';g.fillRect(x,y-h,2,h)
 let top=tower?h*.83:5,mid=x+w/2
 poly(g,[x-2,y-h,mid,y-h-top,x+w+2,y-h],'#17182d')
 poly(g,[x-2,y-h,mid,y-h-top,x+1,y-h],'#dd8e61')
 if(tower){
 g.fillStyle=ink;g.fillRect(F(mid),y-h-top-5,1,7)
 g.fillStyle='#f9b458';g.fillRect(F(mid),y-h-top-5,1,1)
 }
 for(let a=x+2;a<x+w-1;a+=3)for(let k=y-h+2;k<y-1;k+=4){
 if(rand()<.32)continue
 g.fillStyle=rand()<.36?'#fead4a':'#9e583f';g.fillRect(a,k,1,2)
 if(rand()<.32)lights.push([a*2,780+k*2,rand()*T])
 }
}
function landscape(){
 let c=canvas(960,150),g=ctx(c)
 for(let i=0;i<960;i++){
 let h=F(89-20*P(A(i-484)/480,1.6)+5*S(i*.014)+2*C(i*.089)+rand()*2)
 g.fillStyle='#39314c';g.fillRect(i,h,1,150-h)
 if(rand()<.30)fir(g,i,h+1,5+F(rand()*13),'#3b344f','#675064')
 }
 for(let k=0;k<120;k++){
 let x=F(rand()*942),y=F(88+5*S(x*.05)+rand()*16)
 if(x<85||x>865||(x>380&&x<595))continue
 village(g,x,y,6+F(rand()*9),5+F(rand()*6))
 }
 for(let [x,y,h] of [[171,86,24],[255,95,16],[334,93,26],[619,92,21],[701,91,32],[737,86,19]])village(g,x,y,8,h,true)
 // The road across the ravine, including the masonry arches.
 let v=canvas(960,150),a=ctx(v)
 a.fillStyle='#211c33';a.fillRect(266,94,435,56)
 for(let j=0;j<18;j++){
 let x=277+24*j
 a.globalCompositeOperation='destination-out'
 a.beginPath();a.arc(x,111,10,PI,T);a.lineTo(x+10,150);a.lineTo(x-10,150);a.closePath();a.fill()
 a.globalCompositeOperation='source-over'
 a.strokeStyle='#915d56';a.lineWidth=1;a.beginPath();a.arc(x,111,10,PI,PI*1.83);a.stroke()
 a.fillStyle='#523651';a.fillRect(x+10,110,1,34)
 a.fillStyle='#251829';a.fillRect(x+11,91,2,4)
 a.fillStyle='#ffcb6e';a.fillRect(x+11,90,2,1);lights.push([2*x+23,960,j])
 }
 a.fillStyle='#b57955';a.fillRect(266,94,435,1)
 a.fillStyle='#594051';a.fillRect(266,97,435,1)
 g.drawImage(v,0,0)
 for(let i=0;i<960;i++){
 let u=A(i-480)/480
 let y=F(137-55*u+S(i*.041)*6+S(i*.11)*2+3*rand())
 g.fillStyle='#18192d';g.fillRect(i,y,1,150-y)
 if(rand()<.28)fir(g,i,y+6,F(6+rand()*(9+u*24)),'#19182c','#50344a')
 }
 let f=canvas(1080,180),p=ctx(f)
 for(let i=0;i<1080;i++){
 let u=A(i-540)/540
 let y=F(189-93*P(u,2.4)+7*S(i*.036)+S(i*.13)*2+rand()*2)
 p.fillStyle='#0a0c1c';p.fillRect(i,y,1,180)
 if(rand()<.15)fir(p,i,y+6,F(10+rand()*(8+P(u,4)*81)),ink,'#242038')
 }
 ground=c;near=f
 // Irregular banks of thin, windblown cloud.
 bank=canvas(500,62);let q=ctx(bank)
 for(let j=0;j<115;j++){
 let x=40+420*rand(),fade=S(PI*(x-40)/420)
 haze(q,x,32+S(x*.05)*5+(rand()-.5)*17,24+55*rand(),4+rand()*14,'#efe0f9',.088*fade)
 }
}
function stage(g,t){
 g.save()
 g.drawImage(bg,-18+6*S(t),-11+2*C(t),1956,1100)
 g.fillStyle=grad(g,0,0,0,1080,'#1d103034','#1a123126','#180e2230','#0b183996');g.fillRect(0,0,1920,1080)
 g.globalCompositeOperation='lighter'
 haze(g,46,418,620,366,'#ff9948',.22+.04*C(t))
 haze(g,1095,165,365,333,'#ffbd68',.11+.03*C(t))
 g.restore()
}
function fly(g,t){
 // Two loose groups of swifts circling in different depth planes.
 for(let i=0;i<15;i++){
 let k=i<9?0:1,phase=i*2.39,b=t+(k?PI:0)+i*.088
 let x=(k?1560:862)+158*S(b)+88*S(phase)+9*S(t*3+phase),y=(k?390:501)+52*C(b)+37*S(phase*3)+19*S(2*t+phase)
 let size=(.84+.16*C(b))*(.83+.18*S(phase)),flap=S((14+i%4)*t+phase),d=C(b)
 g.save();g.translate(x,y);g.scale(size*(.53+.47*A(d)),size);g.rotate(.28*S(b+phase))
 let w=10-2*flap,h=5*flap-1
 poly(g,[-w,h,-4,h*.3-2,0,0,4,h*.3-2,w,h,4,h*.33,1,2,-1,2,-4,h*.33],'#20182c')
 g.restore()
 }
}
function valley(g,t){
 g.save()
 g.imageSmoothingEnabled=false
 g.fillStyle=grad(g,0,480,0,989,'#7883b400','#747aa00e','#8681ac42','#3d335c9f')
 g.fillRect(0,480,1920,509)
 // Wisps cross the lower terraces and break up the contact with the forest.
 for(let i=0;i<6;i++){
 g.globalAlpha=[.27,.26,.38,.48,.60,.65][i]
 let x=[-200,993,480,-62,758,220][i],y=[535,609,688,747,802,850][i]
 g.drawImage(bank,x+97*S(t+i),y+9*C(t+i*1.7),1020,80+i*9)
 }
 g.globalAlpha=1
 g.drawImage(ground,0,780,1920,300)
 g.globalCompositeOperation='lighter'
 for(let [x,y,u] of lights)haze(g,x,y,7,6,'#ff8b38',.41+.2*S(t*3+u))
 g.globalAlpha=.28
 g.drawImage(bank,245+114*S(t),932,1260,121)
 g.globalAlpha=1;g.globalCompositeOperation='source-over'
 g.drawImage(near,-120+18*S(t+.3),720,2160,360)
 g.restore()
 fly(g,t)
}

function dust(g,t,front){
 g.save();g.globalCompositeOperation='lighter'
 specks.forEach(([x,y,a,z,v,k],i)=>{
 if((z>.8)!==front)return
 let q=(y+t/T*(1+(i%2)))%1,yy=1100-1150*q,xx=x+42*S(t*2+a)+v*108*S(t+a)
 let alpha=S(q*PI)*(.45+.44*S(t*4+a)),r=1+z*z*4
 g.globalAlpha=alpha*(front?.65:.84);g.fillStyle=v>.28?'#ffbd68':'#ff9355'
 if(k>.82)glint(g,xx,yy,r*2)
 else g.fillRect(R(xx),R(yy),R(r*.8),R(r*1.3))
 })
 g.restore()
}


const wave=(a,n=5)=>P(.5+.5*C(a),n)
let head,halo,body,chest,hand,far,fingers,stones,scarves,pendants,train
async function setup(){
 bg=await loadImage('Alpine Valley.png');landscape()
 let img=await loadImage('../Colossus - Full Body.png')
 b.drawImage(img,0,0)
 let dat=b.getImageData(0,0,1536,1024)
 for(let i=3;i<dat.data.length;i+=4) dat.data[i]=min(255,max(0,(dat.data[i]-22)*1.21))
 b.putImageData(dat,0,0)
 stones=[rect(340,48,125,83),rect(1177,66,70,50),rect(1396,311,55,61),rect(19,651,64,69)].map(v=>part(v))
 // Rear strips of cloth clear the silhouette of the raised forearm.
 scarves=[
 part([0,471,74,471,85,553,58,641,2,662]),
 part([0,698,157,704,217,780,201,790,78,877,31,931,0,937]),
 part([1398,630,1536,630,1536,839,1479,823,1430,722,1393,677]),
 part([0,946,109,863,228,826,242,819,295,853,269,902,170,938,116,1005,0,1007])]
 train=part([1144,706,1219,818,1308,970,1323,1019,1232,1019,1204,1024,1205,942,1164,887,1147,817,1142,759])
 far=part([1325,581,1343,461,1405,385,1536,390,1536,618,1418,620,1395,635,1379,627])
 // Independent joints at the bases of the four visible digits.
 fingers=[
 part([29,4,270,5,280,149,169,372,136,380,95,355,35,279]),
 part([155,390,186,346,224,205,340,143,466,129,473,203,283,342,244,409,202,430,155,412]),
 part([228,456,244,412,389,257,481,214,520,233,522,294,336,433,288,476,271,485,232,471]),
 part([309,476,334,442,470,356,487,388,474,433,349,513,319,513,307,505])]
 hand=part([42,313,196,326,327,439,338,515,275,585,341,645,347,728,321,801,296,855,248,831,43,675])
 // Moving halo and plumb lines behind the marble neck.
 head=part([755,255,776,222,745,207,790,180,773,175,805,133,798,117,863,89,965,43,963,80,999,59,1035,111,1064,206,1066,218,1043,233,1057,337,1004,343,1001,386,958,363,878,339,769,317,839,289,836,276,790,297,815,268,784,275,809,233])
 pendants=[
 part([513,162,558,161,562,310,527,323,516,249]),
 part(rect(562,185,23,96)),
 part(rect(719,202,26,52)),
 part([1308,372,1319,327,1366,314,1377,413,1293,441])]
 halo=part([467,0,1441,0,1441,300,1316,335,1170,353,1173,328,1219,319,1218,281,1158,210,1111,282,1091,327,1057,319,877,288,751,296,664,253,641,233,599,214,484,191])
 chest=part([564,441,564,342,606,315,671,296,741,297,823,309,929,344,990,381,1072,401,1053,437,978,463,896,489,801,579,779,597,742,535,719,503,696,531,653,452,608,455])
 b.clearRect(566,235,28,63);b.clearRect(473,51,60,55);b.clearRect(550,311,9,24)
 body=part(rect(0,0,1536,1024),false)
}
function streamer(g,p,t,root,range,amp){
 // Lateral waves travel from the pinned hem to the torn tip.
 for(let x=p.l;x<p.r;x+=3){
 let u=min(1,max(0,(x-root)/range)),dy=amp*u*(.75*S(2*t-4*u)+.33*S(3*t-6*u))
 let w=min(3,p.r-x)
 g.drawImage(p.img,x-p.l,0,w,p.img.height,x,p.t+dy,w+.6,p.img.height)
 }
}
function titan(g,t){
 let z=2*t-.62,breath=S(z),p=wave(z-1.6,6),rise=-1.85*breath-.28*S(t)
 g.save()
 haze(g,946,137,330,270,'#ff9944',.29+.17*p)
 g.save()
 g.translate(0,-12*S(t+.3)-7*breath)
 pivot(g,960,180,.041*S(t+.5),1+.018*C(t),1+.047*S(2*t))
 draw(g,halo)
 // A moving highlight tracks the orbit along the original gold contours.
 for(let [j,track] of [[[540,128],[561,108],[617,74],[687,47],[762,35],[868,30],[944,37],[1013,58],[1105,102],[1218,141],[1297,169],[1357,204],[1396,254],[1382,285],[1306,317],[1222,337]],[[686,178],[706,132],[773,96],[826,80],[884,78]]].entries()){
 let q=(2*t/T+.36*j)%1,u=q*(track.length-1),k=F(u)
 let [x,y]=track[k],[tx,ty]=track[k+1],m=S(PI*q)
 glint(g,x+(tx-x)*(u-k),y+(ty-y)*(u-k),18*m,.94,'#ffe898',.15)
 }
 // Weighted pendants swing with a short delay.
 for(let [i,v] of pendants.entries()){
 g.save();pivot(g,(v.l+v.r)/2,v.t,.145*S(z+i*.7));draw(g,v);g.restore()
 }
 for(let [i,[x,y]] of [[570,120],[618,74],[761,37],[868,29],[1014,58],[1100,113],[1297,169],[1380,266],[1307,317]].entries()){
 let k=wave(2*t-i*.6,14);glint(g,x,y,7+34*k,.28+.72*k)
 }
 g.restore()
 streamer(g,scarves[0],t,78,-78,23)
 streamer(g,scarves[1],t+.7,191,-185,41)
 streamer(g,scarves[2],t+1.4,1400,130,38)
 streamer(g,scarves[3],t-.6,242,-238,27)
 // Fill wrist overlap beneath the cuff and extend the support piers.
 poly(g,[1336,592,1359,575,1387,594,1387,636,1348,622],'#a56c71')
 poly(g,[1336,592,1359,575,1371,599,1362,614],'#ffcfad')
 g.save();pivot(g,1355,603,.13*S(z-.7)+.035*C(t));draw(g,far)
 // A few gilt chips lift from the open palm.
 g.save();g.globalCompositeOperation='lighter'
 let lev=wave(z-3.6,3)
 haze(g,1441,488,72,65,'#ffb942',.15+.37*lev)
 for(let j=0;j<12;j++){
 let q=(t/T*2+j*.389)%1
 let x=1443+23*S(j*13+2*t)+q*15,y=500-q*(86+28*C(j*9))
 glint(g,x,y,(2+j%5)*S(q*PI),.45+.53*lev,'#ffad38',.23*S(z+j))
 }
 g.restore()
 g.restore()
 // Shadows tucked behind the moving plates.
 for(let [x,y,w] of [[624,299,4],[639,271,21],[660,260,5],[686,257,5],[729,281,4]]){
 poly(g,[x,y,x+w,y,x+w,335,x,349],'#30122a','#230f25',1)
 poly(g,[x,y,x+2,y,x+2,339,x,340],'#dd8b43')
 }
 poly(g,[986,377,1040,381,1075,398,1071,427,1010,432],'#38142e')
 // Restore the small parapet behind the rightmost band of the halo.
 poly(g,[1168,338,1235,330,1235,341,1168,348],'#4f2133','#240f2c',2)
 poly(g,[1168,337,1235,329,1235,333,1168,341],'#ffbd55')
 for(let j=0;j<=5;j++){
 let x=1170+12*j,y=338-1.42*j
 g.fillStyle='#ffcb82';g.fillRect(x,y-10,1.4,11)
 poly(g,[x,y-9,x+12,y-10.4,x+12,y-9,x,y-7.6],'#c98751')
 }
 poly(g,[324,651,365,683,347,743,326,751],'#d6a387')
 poly(g,[591,404,655,345,910,390,979,393,1041,424,944,498,785,631,672,463,574,469],'#4c203c')
 poly(g,[810,312,907,284,952,323,986,390,840,369],'#7a3a47')
 poly(g,[271,666,374,724,328,840,290,822],'#552436')
 poly(g,[1140,716,1210,795,1309,963,1270,946,1234,941,1166,888],'#360e29')
 draw(g,body)
 g.save();pivot(g,1150,733,-.068*S(2*t-1.3)-.033*S(3*t-.6));draw(g,train);g.restore()
 g.save();g.translate(0,rise)
 g.save();pivot(g,921,339,.021*S(z-.53)+.013*C(t));draw(g,head)
 glint(g,920,134,3+13*wave(z-2.2,8),.64)
 haze(g,927,196,21,54,'#ffc237',.43*wave(z-2,7))
 g.restore()
 pivot(g,800,302,0,1-rise*.00035,1-rise/285)
 draw(g,chest)
 g.globalCompositeOperation='lighter'
 for(let [i,[x,y]] of [[925,426],[871,443],[828,484],[812,523],[766,518]].entries()){
 let m=wave(z-1.3-i*.2,10)
 haze(g,x,y,84,66,'#ff8818',.07+.21*m)
 glint(g,x,y,4+14*m,.4+.4*m)
 }
 g.restore()
 g.save()
 pivot(g,313,770,.033*S(z-.46)+.018*S(t))
 draw(g,hand)
 poly(g,[303,465,318,464,335,492,301,509,292,491],'#60304a')
 let touch=wave(z-3.5,7)
 for(let [i,[x,y,r]] of [[136,362,-.031],[198,406,.016],[265,462,.036],[319,496,.08]].entries()){
 g.save()
 pivot(g,x,y,r*(S(z-1-.29*i)+.45*S(t+.4)))
 draw(g,fingers[i]);g.restore()
 }
 g.globalCompositeOperation='lighter'
 for(let [i,[x,y]] of [[199,578],[134,464],[92,506],[187,422]].entries()){
 let m=wave(z-3.28-i*.25,9)
 haze(g,x,y,101,93,'#ff8616',.06+.35*m)
 glint(g,x,y,7+(i===1?38:14)*m,.27+.62*m,'#ffbe40',.18*S(t))
 }
 haze(g,134,464,160,4,'#ffac29',touch*.66)
 for(let j=0;j<18;j++){
 let u=(t*2/T+j*.823)%1,x=126+73*C(j*15+t)+29*S(z+u*3),y=521+45*C(j*4)-u*191
 glint(g,x,y,(3+j%5)*S(PI*u),.2+.63*touch,'#ffd360',.2*S(z))
 }
 g.restore()
 for(let [i,[x,y]] of [[622,434],[515,598],[450,662],[337,666],[1163,334],[723,689],[1098,732],[343,578]].entries()){
 let m=wave(z-2.3-.26*i,13)
 glint(g,x,y,m*18,.88)
 }
 for(let [i,v] of stones.entries()){
 g.save();g.translate(10*C(t+i),21*S(2*t+i*1.6));pivot(g,(v.l+v.r)/2,(v.t+v.d)/2,.29*S(t+i));draw(g,v);g.restore()
 }
 g.restore()
}


const frame=canvas(1920,1080),fg=canvas(1728,1200)
function render(t,alpha=false){
 let g=ctx(fg);g.resetTransform();g.clearRect(0,0,1728,1200);g.save();g.translate(96,84);titan(g,t);g.restore()
 if(alpha)return fg
 g=ctx(frame);g.resetTransform()
 stage(g,t);dust(g,t,false)
 let w=.906,x=960-864*w,y=975-1095*w
 g.drawImage(fg,x,y,1728*w,1200*w)
 valley(g,t);dust(g,t,true)
 return frame
}
if(process.argv[2]==='preview')setup().then(()=>{
 for(let i of [0,1,3,5,7]){
 console.time('frame')
 let c=render(i*T/8)
 if(i===0)fs.writeFileSync('Colossus - Mountain Still.png',c.toBuffer('image/png'))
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
 const ff=spawn(process.env.FFMPEG||'ffmpeg',['-hide_banner','-loglevel','error','-f','rawvideo','-pix_fmt','rgba','-s','1920x1080','-r',String(fps),'-i','pipe:0','-an','-vcodec',enc,'-pix_fmt','yuv420p','-b:v','18M','-g','60','-movflags','+faststart','-y','Colossus - Mountain Idle.mp4'],{stdio:['pipe','ignore','inherit'],windowsHide:true})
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
 fs.writeFileSync('Colossus - Mountain Transparent.webp',output)
 console.log('Encoder result',await closed)
}
if(isMainThread&&process.argv[2]==='render')encode()
