// Crimson Elf | eight-second looping cutout rig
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
const specks=Array.from({length:120},()=>[rand()*2200-140,rand(),rand()*T,rand(),rand(),rand()])
const base=canvas(1024,1536),b=ctx(base)
function part(points,trim=true) {
 let l=1024,t=1536,r=0,d=0
 for(let i=0;i<points.length;i+=2){l=min(l,points[i]);t=min(t,points[i+1]);r=max(r,points[i]);d=max(d,points[i+1])}
 const img=canvas(r-l,d-t),g=ctx(img);g.translate(-l,-t)
 let snap=canvas(r-l,d-t);ctx(snap).putImageData(b.getImageData(l,t,r-l,d-t),0,0);g.save();poly(g,points);g.clip();g.drawImage(snap,l,t);g.restore()
 if(trim){b.save();b.globalCompositeOperation='destination-out';poly(b,points,'black','black',.8);b.restore()}
 return {img,l,t,r,d}
}
const rect=(x,y,w,h)=>[x,y,x+w,y,x+w,y+h,x,y+h]
const draw=(g,p)=>g.drawImage(p.img,p.l,p.t)
function pivot(g,x,y,theta,sx=1,sy=1){g.translate(x,y);g.rotate(theta);g.scale(sx,sy);g.translate(-x,-y)}

const wave=(a,n=5)=>P(.5+.5*C(a),n), clamp=v=>min(1,max(0,v))
const fg=canvas(1248,1632),frame=canvas(1920,1080)
let bg,pony,head,strand,torso,body,coat,tail,scarf,back
async function setup(){
 bg=await loadImage('Moonlit Terrace.png')
 b.drawImage(await loadImage('../Elf - Full Body.png'),0,0)
 let dat=b.getImageData(0,0,1024,1536)
 for(let i=3;i<dat.data.length;i+=4) dat.data[i]=min(255,max(0,(dat.data[i]-21)*1.19))
 b.putImageData(dat,0,0)
 pony=part([577,82,849,88,849,395,714,396,717,358,630,319,613,285,586,284,580,268,595,231,598,183,614,172,598,168,589,143,579,133])
 head=part([385,75,596,76,595,160,623,168,608,241,575,254,566,275,544,261,504,271,469,266,388,266])
 strand=part([472,258,492,273,522,315,524,371,493,415,497,459,504,465,484,453,481,427,446,481,444,536,480,566,433,637,400,651,410,677,391,691,399,740,302,739,311,581,372,526,397,507,423,475,448,445,471,389,486,344,484,292])
 torso=part([280,437,304,358,337,345,371,295,443,272,474,258,500,254,577,239,681,319,741,415,757,493,704,527,669,526,656,510,652,560,591,548,543,552,484,569,456,518,410,467,341,528,302,519])
 // Separate the trailing side of the mantle from the long front fold.
 coat=part([690,679,701,643,998,727,1024,1299,864,1237,796,1154,779,1129,754,1107,727,980,704,851])
 tail=part([685,698,712,749,745,1001,768,1117,879,1326,886,1533,675,1520,670,1377,542,1340,553,1225,593,1135,625,1081,664,986,680,903])
 scarf=part([515,827,549,732,578,676,569,1009,559,1100,516,1035,527,944,503,904])
 b.clearRect(403,661,14,24);b.clearRect(467,546,11,18);body=part(rect(0,0,1024,1536),false)
}
function flex(g,p,axis,offset){
 // Wind displacement builds from the anchor along each free length.
 let n=axis==='x'?p.img.width:p.img.height
 for(let j=0;j<n;j+=3){
 let u=j/n,d=offset(u),len=min(3,n-j)
 if(axis==='x')g.drawImage(p.img,j,0,len,p.img.height,p.l+j,p.t+d,len+.45,p.img.height)
 else g.drawImage(p.img,0,j,p.img.width,len,p.l+d,p.t+j,p.img.width,len+.45)
 }
}
function blink(g,t){
 let q=max(wave(t-1.68,1050),wave(t-4.84,850))
 if(q<.05)return
 let h=11*q
 poly(g,[478,176,488,172,510,172,509,174+h*.25,501,174+h*.75,488,177+h,482,180+h*.52],'#f4bdab')
 poly(g,[479,180+h*.5,486,175+h,495,172+h*.9,508,172+h*.26,514,170+h*.17,505,175+h*.4,488,179+h,481,184+h*.45],'#36192e')
 if(q>.58)poly(g,[453,190,466,189,467,197,454,198],'#6c2c3b')
}
function character(g,t){
 let wind=S(t*2-.5)+.37*S(t*3+1),rise=-2.5*S(2*t)-.54*C(t)
 // Underlaps behind articulated cloth and collar.
 poly(g,[647,712,695,669,748,761,820,1035,782,1104,749,1168,703,1191,551,1247,533,1216,602,1060],'#210f25')
 poly(g,[388,421,478,323,522,289,578,361,549,494,473,475,421,455],'#281226')
 poly(g,[288,451,372,422,355,493,303,545,276,478],'#241025')
 poly(g,[439,468,555,485,644,451,648,592,526,592,507,526],'#36182b')
 poly(g,[669,464,728,466,742,524,689,546,679,519],'#271428')
 poly(g,[506,750,575,690,595,1028,557,1114,487,1021,472,885],'#311a31')
 g.save()
 pivot(g,697,696,-.048*wind,1+.046*C(2*t-.5),1)
 flex(g,coat,'x',u=>u*(31*S(2*t-4*u)+10*C(3*t-7*u)))
 g.restore()
 g.save()
 flex(g,tail,'y',u=>u*(32*S(2*t-3.7*u)+16*S(t-2*u)+10*C(3*t-5*u)))
 g.restore()
 draw(g,body)
 flex(g,scarf,'y',u=>u*(11*S(2*t-3.4*u)+5*C(3*t-5*u)))
 g.save()
 pivot(g,546,550,.002*S(t),1+.002*S(t*2),1-rise/258)
 poly(g,[474,314,497,329,507,389,459,457,443,447,473,391],'#2d182b')
 poly(g,[480,277,525,244,568,247,582,310,515,330],'#261123')
 draw(g,torso)
 glint(g,608,358,4+12*wave(t*2-2,14),.54,'#b3eeff',.1)
 glint(g,388,304,11*wave(2*t-1.55,9),.77,'#8ad6ff')
 g.restore()
 g.save();g.translate(0,rise)
 pivot(g,519,266,.029*S(t+.35)+.011*S(2*t-.58))
 poly(g,[556,160,601,154,624,175,604,208,596,239,580,247,556,217],'#4c2b49')
 g.save();pivot(g,584,163,-.112*wind-.053*C(t))
 poly(g,[566,175,603,184,591,216,590,251,575,209],'#54273e')
 flex(g,pony,'x',u=>u*(20*S(2*t-4*u)+9*C(3*t-6*u)+6*S(4*t-7*u)))
 g.restore()
 g.save()
 flex(g,strand,'y',u=>u*(22*S(2*t-3.9*u)+9*C(3*t-6*u)+9*S(t-1.2*u)))
 g.restore()
 draw(g,head);blink(g,t)
 glint(g,492,178,4*wave(t-3.2,12),.86,'#ffb537')
 g.restore()
 // Moonlight catching the moving surfaces.
 let k=wave(t-.3,12)
 glint(g,217,293,10+19*k,.35+.55*k,'#aff1ff',.07)
 glint(g,230,21,6+10*wave(t-5.8,16),.5,'#c3eeff')
 glint(g,554,556,10*wave(t*2+.4,16),.65,'#c4daff')
 let q=(t/T+.71)%1
 glint(g,201-33*q,453+953*q,15*S(q*PI),.64,'#86baff',.08)
}


function terrace(g,t){
 g.save()
 g.drawImage(bg,0,0,1920,1080)
 g.scale(1920/1672,1080/941)
 g.globalCompositeOperation='lighter'
 for(let [i,x] of [134,1536].entries()){
 let k=.55+.088*S(5*t+i)+.052*C(13*t+i)+.026*S(21*t+.4)
 haze(g,x,431,114,106,'#ff6a20',k)
 haze(g,x,751,121,40,'#ff602a',k*.53)
 }
 haze(g,480,214,220,210,'#82d9ff',.1+.055*S(t))
 haze(g,814,426,236,230,'#83bcff',.17)
 for(let i=0;i<60;i++){
 let u=i*13.72,x=467+62*S(u+.14*S(3*t+i)),y=515+(i*7.31)%61
 g.globalAlpha=wave(3*t+i*4.31,4)*.7
 g.fillStyle='#b9eeff';g.fillRect(R(x),R(y),R(3+17*wave(t+u)),1.6)
 }
 g.globalAlpha=1
 for(let [i,[x,y]] of [[705,59],[808,81],[882,15],[1349,210],[1201,372],[370,246],[673,133],[1086,56],[198,412]].entries()){
 let k=wave(2*t+i*3.93,8)
 glint(g,x,y,2+8*k,.73*k,'#97dbff')
 }
 g.restore()
 g.save();g.fillStyle=grad(g,0,0,1920,0,'#00041b5e','#160c3108','#00041b4f');g.fillRect(0,0,1920,1080);g.restore()
}
const leaves=Array.from({length:42},(_,i)=>[rand(),rand()*T,rand(),rand(),rand()])
function wind(g,t,front){
 g.save()
 leaves.forEach(([phase,a,v,k,h],i)=>{
 if((i%4===0)!==front)return
 let q=(t/T+phase)%1
 let x=-380+q*2770+155*S(2*t+a)+91*C(3*t+a),y=-296+830*k+q*640+85*C(2*t+a)+46*S(4*t+a)
 if(x< -90||x>2010||y< -60||y>1140)return
 let r=(front?14+12*v:5+8*v),ang=2*t+a+1.3*C(2*t+a)
 g.save();g.translate(x,y);g.rotate(ang);g.scale(r*(.18+.82*A(C(t*3+a))),r)
 g.globalAlpha=front?.9:.78
 if(front)g.globalAlpha*=.13+.87*clamp(max(A(x-950)/126,A(y-187)/116))
 poly(g,[0,.36,-.61,.62,-.48,.33,-1,.04,-.61,-.04,-.87,-.57,-.26,-.32,-.22,-.72,0,-1.15,.22,-.68,.22,-.3,.84,-.63,.66,-.13,1,-.03,.47,.3,.62,.54,.04,.34,.12,.95,.03,1],h>.65?'#eb2e37':'#a50f32','#430f2c',.06)
 poly(g,[0,-1.14,.26,-.3,.82,-.6,.6,-.08,.1,.25,0,.37],h>.65?'#ff7851':'#eb2140')
 poly(g,[0,.4,-.23,-.33,0,-.96], '#761532')
 g.restore()
 })
 for(let [x,y,a,z,v,k] of specks){
 if((v<.2)!==front)continue
 let q=(t/T+y)%1
 g.globalAlpha=.6*S(PI*q)*wave(3*t+a,2)
 let u=(x+q*1930+65*S(t*3+a))%2130-105,w=1200-1300*q+86*C(t*2+a)
 haze(g,u,w,7,7,'#ffaa44',.58);g.fillStyle='#ffe197';g.fillRect(u,w,2+z,2+z)
 }
 g.restore()
}
function render(t,alpha=false){
 let g=ctx(fg);g.resetTransform();g.clearRect(0,0,1248,1632)
 g.save();g.translate(65,49);character(g,t);g.restore()
 if(alpha)return fg
 g=ctx(frame);g.resetTransform();terrace(g,t);wind(g,t,false)
 let w=.606,x=960-570*w,y=996-1575*w
 g.save()
 haze(g,950,991,380,43,'#071024',.9)
 haze(g,819,996,109,14,'#03041c',1)
 haze(g,977,982,92,12,'#05031a',1)
 haze(g,760,995,36,9,'#040415',.97)
 g.globalAlpha=.31
 for(let i=0;i<41;i++){
 let k=1570-4*i;g.drawImage(fg,0,k,1248,4,x+4*C(i*2+t*3),997+2*i,1248*w,2)
 }
 g.restore()
 g.drawImage(fg,x,y,w*1248,w*1632)
 wind(g,t,true)
 return frame
}
if(process.argv[2]==='preview')setup().then(()=>{
 for(let i of [0,1,3,5,7]){
 console.time('frame')
 let c=render(i*T/8)
 if(i===0)fs.writeFileSync('Elf - Moonlit Terrace Still.png',c.toBuffer('image/png'))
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
 return block('ANMF',Buffer.alloc(6),word(1247,3),word(1631,3),word(ms,3),Buffer.from([2]),...raw)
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
 const ff=spawn(process.env.FFMPEG||'ffmpeg',['-hide_banner','-loglevel','error','-f','rawvideo','-pix_fmt','rgba','-s','1920x1080','-r',String(fps),'-i','pipe:0','-an','-vcodec',enc,'-pix_fmt','yuv420p','-b:v','18M','-g','60','-movflags','+faststart','-y','Elf - Moonlit Terrace Idle.mp4'],{stdio:['pipe','ignore','inherit'],windowsHide:true})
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
 let output=block('RIFF',Buffer.from('WEBP'),block('VP8X',word(18),word(1247,3),word(1631,3)),block('ANIM',Buffer.alloc(6)),...parts)
 fs.writeFileSync('Elf - Transparent Idle.webp',output)
 console.log('Encoder result',await closed)
}
if(isMainThread&&process.argv[2]==='render')encode()
