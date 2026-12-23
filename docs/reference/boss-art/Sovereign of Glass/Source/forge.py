# Sovereign of Glass | cathedral reliquary
# blender -b --factory-startup -P forge.py -- save hero
import bpy, math, sys, os, random, bmesh, warnings
from math import sin,cos,pi,sqrt,tau,atan2,exp
from mathutils import Vector as V, Matrix
from pathlib import Path
warnings.filterwarnings('ignore',category=DeprecationWarning)
random.seed(47)
out=Path(__file__).resolve().parent
args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
ref=Path.home()/'Downloads'/'Sovereign of Glass_ Cathedral of Shards-3.png'
if not ref.exists(): ref=out/ref.name
img=bpy.data.images.load(str(ref))
img.name='Enamel | original colour plate'
img.pack()
def rgba(s):
    return tuple(((int(s[i:i+2],16)/255+.055)/1.055)**2.4 for i in [0,2,4])+(1,)
def finish(name,hex,m=.0,r=.28,uv=0,e=0,b=.1,glass=0):
    a=bpy.data.materials.new(name)
    a.use_nodes=True
    c=rgba(hex)
    a.diffuse_color=c
    a.metallic=m
    a.roughness=r
    nodes=a.node_tree.nodes
    def node(t,x,y):
        n=nodes.new('ShaderNode'+t);n.location=(x,y);return n
    def wire(src,i,dst,j):a.node_tree.links.new(src.outputs[i],dst.inputs[j])
    p=nodes.get('Principled BSDF')
    def prop(k,v):p.inputs[k].default_value=v
    prop('Metallic',m);prop('Roughness',r)
    prop('Coat Weight',.21 if glass or m<.6 else .16)
    prop('Coat Roughness',.13)
    prop('IOR',1.52)
    prop('Transmission Weight',glass)
    prop('Base Color',c);prop('Emission Color',c);prop('Emission Strength',e)
    if uv:
        t=node('TexImage',-920,440);t.image=img;t.interpolation='Cubic';t.extension='EXTEND'
        mix=node('MixRGB',-470,430);mix.inputs[0].default_value=uv;mix.inputs[1].default_value=c
        wire(t,0,mix,2);wire(mix,0,p,'Base Color')
        if e:wire(mix,0,p,'Emission Color')
        if uv>.7:
            sat=node('HueSaturation',-206,490)
            sat.inputs['Saturation'].default_value=1.19
            sat.inputs['Value'].default_value=.79
            wire(mix,0,sat,'Color');wire(sat,0,p,'Base Color');wire(sat,0,p,'Emission Color')
    if b:
        tc=node('TexCoord',-1200,-40)
        n=node('TexNoise',-955,-50);n.inputs['Scale'].default_value=43 if m>.6 else 19;n.inputs['Detail'].default_value=5;n.inputs['Roughness'].default_value=.68
        wire(tc,'Object',n,0)
        bump=node('Bump',-380,-240);bump.inputs['Strength'].default_value=b;bump.inputs['Distance'].default_value=.004
        wire(n,0,bump,'Height');wire(bump,0,p,'Normal')
        ramp=node('MapRange',-620,0);ramp.inputs[3].default_value=r-.11;ramp.inputs[4].default_value=r+.12
        wire(n,0,ramp,0);wire(ramp,0,p,'Roughness')
    return a
G=finish('01  •  Hammered sunrise gold','DB9B46',.91,.236,0,0,.24)
L=finish('02  •  Polished electrum','FFDC85',.84,.17,0,.045)
B=finish('03  •  Antique bronze recess','6F3425',.82,.33,0,0,.29)
D=finish('04  •  Blued steel','211731',.67,.31)
N=finish('05  •  Nightshade | fluted mail','3D2141',.46,.38,.09)
I=finish('06  •  Fired ivory','FFE9D5',.26,.24,.13,.025)
W=finish('07  •  Porcelain in shadow','BA8596',.4,.28,.19)
S=finish('08  •  Opal | painted plates','FFDFC6',.32,.206,.56,.05)
A=finish('09  •  Cathedral glass | cloisonné','281539',.27,.265,.97,.33,.15,.10)
M=finish('10  •  Painted crystal','72154D',.38,.22,.87,.23,.13,.1)
H=finish('11  •  Dusk enamel','2B1839',.46,.29,.45,.08)
def gemmat(name,col,em=.2):return finish(name,col,.36,.175,0,em,.09,.16)
R=gemmat('12  •  Pigeon blood','CF143E')
F=gemmat('13  •  Fuchsia','E83172')
U=gemmat('14  •  Amethyst','733382')
Vio=gemmat('15  •  Tanzanite','392C72')
C=gemmat('16  •  Aquamarine','59CBCD',.34)
T=gemmat('17  •  Amber','FF9C28',.48)
Q=gemmat('18  •  White fire','FFF3BC',3.3)
J=gemmat('19  •  Rose opal','FFBBB6',.32)
K=finish('20  •  Garnet silk','780E36',.34,.31,.16)
root=bpy.data.objects.new('SOVEREIGN  /  move full sculpture',None)
sc.collection.objects.link(root);root.empty_display_size=.18
def group(name,pivot=(840,512,0),parent=root):
    global col,base
    col=bpy.data.collections.new(name)
    sc.collection.children.link(col)
    base=bpy.data.objects.new(name+'  |  pivot',None)
    col.objects.link(base);base.empty_display_size=.09;base.location=world(pivot)
    if parent:base.parent=parent
def world(p):return V(((p[0]-840)*.01,-p[2]*.01,(1012-p[1])*.01))
def mesh(name,verts,faces,ma,bev=0,sm=False,idx=None):
    data=bpy.data.meshes.new(name)
    vs=[world(v) for v in verts]
    org=sum(vs,V())/len(vs)
    data.from_pydata([v-org for v in vs],[],faces)
    ob=bpy.data.objects.new(name,data);col.objects.link(ob)
    ob.parent=base;ob.location=org-base.location
    if isinstance(ma,(list,tuple)):
        for m in ma:data.materials.append(m)
        for f,i in zip(data.polygons,idx):f.material_index=i
    else:data.materials.append(ma)
    bm=bmesh.new();bm.from_mesh(data)
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    bm.to_mesh(data);bm.free()
    uv=data.uv_layers.new(name='Enamel')
    for loop in data.loops:
        x,y,d=verts[loop.vertex_index][:3]
        uv.data[loop.index].uv=(x/1536,1-y/1024)
    if sm:
        for f in data.polygons:f.use_smooth=True
    if bev:
        mod=ob.modifiers.new('Polished arris','BEVEL');mod.width=bev*.01;mod.segments=2;mod.limit_method='ANGLE';mod.angle_limit=.38;mod.harden_normals=True
    return ob
def sweep(name,rows,mat,bev=0,sm=False):
    n=len(rows[0]);k=len(rows);verts=sum(rows,[]);faces=[];idx=[]
    for i in range(k-1):
        for j in range(n):
            a=i*n+j;b=i*n+(j+1)%n;faces.append((a,b,b+n,a+n));idx.append(j)
    faces.extend([tuple(range(n)),tuple(range((k-1)*n,k*n))]);idx+=[0,0]
    return mesh(name,verts,faces,mat,bev,sm,idx)
def cat(ps,s=5):
    q=list(map(V,ps));res=[]
    for i in range(len(q)-1):
        a,b,c,d=q[max(i-1,0)],q[i],q[i+1],q[min(i+2,len(q)-1)]
        for j in range(s):
            t=j/s;res.append(tuple(b+(c-a)*(.5*t)+(2*a-5*b+4*c-d)*(.5*t*t)+(-a+3*b-3*c+d)*(.5*t**3)))
    return res+[tuple(q[-1])]
def tube(name,ps,r,ma=G,n=9,s=0,sm=True):
    points=[(*p[:3],p[3] if len(p)>3 else r) for p in ps]
    if s:points=cat(points,s)
    rows=[];prev=None
    for i,(x,y,z,rad) in enumerate(points):
        tangent=(V(points[min(i+1,len(points)-1)][:3])-V(points[max(i-1,0)][:3])).normalized()
        if prev==None:prev=V((0,0,1)) if abs(tangent.z)<.92 else V((0,1,0))
        v=tangent.cross(prev).normalized();u=v.cross(tangent).normalized();prev=u
        rows.append([tuple(V((x,y,z))+max(rad,.045)*(cos(tau*j/n)*u+sin(tau*j/n)*v)) for j in range(n)])
    return sweep(name,rows,ma,0,sm)
def oval(name,c,r,ma,n=16,k=9,sm=True,rot=0):
    x,y,z=c;a,b,d=r
    def pt(i,j):
        t=tau*j/n;l=pi*(i/k-.5)*.995
        xx=a*cos(t)*cos(l);yy=b*sin(l)
        return (x+xx*cos(rot)-yy*sin(rot),y+xx*sin(rot)+yy*cos(rot),z+d*sin(t)*cos(l))
    return sweep(name,[[pt(i,j) for j in range(n)] for i in range(k+1)],ma,0,sm)
def blade(name,ps,ma,edge=None,trim=0,tw=0,bev=.5,side=None):
    rows=[];paths=[[],[],[]]
    for i,(x,y,d,w,h) in enumerate(ps):
        a,b=ps[max(0,i-1)],ps[min(i+1,len(ps)-1)]
        t=atan2(b[1]-a[1],b[0]-a[0]);u,v=-sin(t),cos(t)
        roll=tw if isinstance(tw,(int,float)) else tw[i]
        def p(f,k):
            l=w*f*cos(roll)-k*h*sin(roll)
            return (x+u*l,y+v*l,d+w*f*sin(roll)+h*k*cos(roll))
        rows.append([p(f,k) for f,k in [(-1,0),(-.78,.44),(-.12,1),(.72,.56),(1,0),(.68,-.54),(0,-.8),(-.7,-.48)]])
        for j,m in enumerate([0,2,4]):paths[j].append((*rows[-1][m],max(.08,min(trim,w*.36))))
    e=edge or ma
    ob=sweep(name,rows,[e,ma,side or ma,e,e,ma,ma,e],bev)
    if trim:
        for j in (0,2):tube(name+' / lip',paths[j],trim,G,7)
    return ob
def dart(c,p,q,w,h,ma,edge=None,trim=0,ratio=.38,tw=0,side=None):
    a=V(p);b=V(q);mid=a.lerp(b,ratio)
    return blade(c,[(*p,.12,.12),(*mid,w,h),(*q,.09,.09)],ma,edge,trim,tw,.24,side)
def jewel(name,c,w,h,d,ma,metal=G,n=8,rot=0):
    x,y,z=c
    def layer(size,dep,shift=0):
        res=[]
        for i in range(n):
            t=tau*(i+shift)/n
            a=w*cos(t)*size;b=h*sin(t)*size
            res.append((x+a*cos(rot)-b*sin(rot),y+a*sin(rot)+b*cos(rot),z+d*dep))
        return res
    if metal:sweep(name+' / collet',[layer(.87,-.7),layer(1.23,-.17),layer(1.14,.18),layer(.87,.25)],metal,.26)
    return sweep(name,[layer(.82,-.45),layer(1,.21),layer(.68,.76,.43),layer(.42,1)],ma,.12)
def tor(name,c,rx,ry,r,ma,n=96,tilt=0):
    x,y,z=c
    tube(name,[(x+rx*cos(t)*cos(tilt)-ry*sin(t)*sin(tilt),y+rx*cos(t)*sin(tilt)+ry*sin(t)*cos(tilt),z) for t in [tau*i/n for i in range(n+1)]],r,ma,12)
def body(name,ps,ma,n=16,s=0,sm=True):
    if s:ps=list(zip(*[ [v[0] for v in cat([(p[j],0) for p in ps],s)] for j in range(5)]))
    return sweep(name,[[(x+w*cos(j*tau/n),y,z+h*sin(j*tau/n)) for j in range(n)] for x,y,z,w,h in ps],ma,0,sm)
def mix(a,b,t):return tuple(V(a).lerp(V(b),t))
def path(name,ps,r,ma=G):tube(name,ps,r,ma,10,5)

# Great window and solar crown
group('01   |   Aureole  •  Cathedral rose',(821,138,-133))
def polar(rad,t,z):return (821+rad*cos(t),138+rad*sin(t),z)
for i in range(24):
    t=tau*i/24+.03
    angles=[t+tau*j/144 for j in range(7)]
    rows=[[polar(r,a,z) for a in angles]+[polar(r,a,z-6) for a in reversed(angles)] for r,z in [(1,-140),(55,-134),(103,-136),(145,-142)]]
    pane=sweep('Vesica  %02d'%(i+1),rows,A,.26)
    # repeat a clean wedge where her head overlaps the rose in the colour plate
    for loop in pane.data.loops:
        uv=pane.data.uv_layers.active.data[loop.index].uv
        x,y=uv.x*1536-821,(1-uv.y)*1024-138
        if True:
            r=math.hypot(x,y)
            a=atan2(y,x);a=math.asin(math.sin(3*a))/3
            r=max(r,48)
            uv.x=(821+r*cos(a))/1536;uv.y=1-(138+r*sin(a))/1024
    tube('Gilded lead',[polar(r,t,z) for r,z in [(2,-139),(52,-133),(107,-135),(146,-140)]],.95,B)
    if i%2==0:
        dart('Solar petal',polar(43,t,-130),polar(143,t,-135),13,4,A,G,.76,.35)
        for s in (-1,1):
            path('Trefoil',[polar(r,t+s*a,-132) for r,a in [(72,.004),(99,.125),(120,.113),(147,.0)]],.94,G)
    z=-138
    blade('Spoke',[(*polar(r,t,z),w,h) for r,w,h in [(140,7,5),(157,3,4),(179,2.4,3),(195,9,7),(212,.18,.18)]],G,B,.56)
    jewel('Lock',polar(151,t,z+6),3,4,3,L,None,6)
    if i%2==0:
        for s in [-1,1]:
            path('Ogive',[polar(r,t+s*a,z) for r,a in [(162,0),(173,.025),(184,.079),(189,.137)]],2.2,G)
        length=[319,248,298,246,280,248][i//2%6]
        blade('Crown ray',[(*polar(r,t,-134),w,h) for r,w,h in [(174,1,1),(200,11,8),(218,5,4),(length,.12,.12)]],G,B,.85,0,.4,L)
        jewel('Sun pin',polar(199,t,-124),4,5,3,T,G)
for r,z,w,mat in [(146,-142,6,B),(146,-136,2.8,G),(141,-137,1,L),(198,-143,10,B),(192,-134,3.8,G),(202,-136,2.4,L),(195,-133,1,G)]:
    tor('Solar orbit',(821,138,z),r,r,w,mat,160)
# Rose reverse • golden openwork, compass star and en cabochon boss
for r,dep,w,m in [(31,-152,3,G),(55,-151,3,G),(145,-148,3.8,G),(192,-152,2.7,L),(203,-151,2.2,G)]:tor('Reverse • gilt ring',(821,138,dep),r,r,w,m)
for i in range(24):
    a=tau*i/24+.03
    tube('Rose • reverse leading',[polar(r,a,-148) for r in (26,55,98,145)],1.35,G)
    dart('Rose • reverse finial',polar(16,a,-152),polar(137 if i%2==0 else 76,a,-151),10,6,R if i%2==0 else Vio,G,1,.34)
    if i%2==0:
        dart('Rose • reverse star',polar(6,a,-164),polar(63,a,-159),7,8,G,B,.63,.36,0,L)
        oval('Rivet',polar(197,a,-155),(4,4,3),T,10,5,False)
oval('Crown jewel',(821,138,-165),(23,23,14),F,12,8,False)
oval('Rose • center',(821,138,-110),(38,38,15),U,16,8,False)
tor('Rose • center rim',(821,138,-115),40,40,4,G)
for i in range(12):
    a=tau*i/12
    dart('Rose • anther',polar(4,a,-88),polar(39,a,-103),6,4,G,B,.63,.36,0,L)
jewel('Rose • ruby',(821,138,-86),11,11,7,F,G,12)
# The rear yoke
for side in [-1,1]:
    path('Yoke',[(853,261,-55,19),(824+side*94,235,-94,13),(821+side*142,193,-145,8)],12,B)
    jewel('Hinge',(821+side*142,193,-126),11,14,7,R)
group('02   |   West window',(741,312,-60))
left=[
[(741,294),(691,394),(669,498),(657,637)],
[(647,398),(606,505),(571,605),(540,727)],
[(535,446),(505,563),(471,700),(435,830)],
[(460,431),(419,578),(369,731),(334,871)],
[(376,376),(331,536),(282,691),(219,821)],
[(334,296),(261,486),(198,681),(135,811)],
[(333,189),(187,454),(107,655),(47,928)]]
right=[
[(957,280),(1002,406),(1041,527),(1093,710)],
[(1053,395),(1091,519),(1122,667),(1144,813)],
[(1128,399),(1172,534),(1206,684),(1243,858)],
[(1190,362),(1234,513),(1270,689),(1311,834)],
[(1250,297),(1309,492),(1356,690),(1382,802)],
[(1280,212),(1362,451),(1417,658),(1430,835)],
[(1262,115),(1411,406),(1453,617),(1464,950)]]
def wingdepth(x,y):
    a=abs(x-839)/800
    return -53-181*sin(a*pi)+143*a**4+(.00024*(y-485)**2)-.018*(y-410)
def winpt(x,y,z=0):return (x,y,wingdepth(x,y)+z)
def window(guides,roses,ribs,top,outer,spikes,loose,sg):
    # bicubic sweep with an independent camber per wing
    def line2(points,n=6):return cat(points,n)
    across=[line2(g,10) for g in guides]
    grid=[line2(list(col),7) for col in zip(*across)]
    rows=[]
    for row in grid:
        rows.append([winpt(*p) for p in row]+[winpt(*p,-7) for p in reversed(row)])
    n=len(rows[0])//2
    v=sum(rows,[]);f=[]
    for i in range(len(rows)-1):
        for j in range(2*n):
            a=2*n*i+j;b=2*n*i+(j+1)%(2*n)
            f.append((a,b,b+2*n,a+2*n))
    for k in (0,len(v)-2*n):
        for j in range(n-1):f.append((k+j,k+j+1,k+2*n-2-j,k+2*n-1-j))
    # Use a clean section of blue cathedral tracery beneath the raised hand
    ob=mesh('Bent stained crystal • nave',v,f,A,.28)
    for loop in ob.data.loops:
        i=loop.vertex_index;x,y,_=v[i]
        if x>1150 and y<350:
            ob.data.uv_layers[0].data[loop.index].uv=((290+(x-1270)*.20)/1536,1-(324+(y-270)*.13)/1024)
    if sg>0:
        for m in (Vio,H,U):ob.data.materials.append(m)
        for f in ob.data.polygons:
            p=[v[j] for j in f.vertices]
            if max(t[0] for t in p)>1160 and min(t[1] for t in p)<350:
                f.material_index=1 if f.index%7<4 else 2 if f.index%7<6 else 3
        for i in range(3):
            pts=[(1251+9*i,308+17*i),(1288+8*i,276+17*i),(1296+10*i,228+18*i)]
            tube('Crest • blue tracery',[winpt(*p,5) for p in line2(pts)],1.42,G,9)
    def wline(points,r,ma=G,z=6,name='Leading',n=9):
        tube(name,[(*winpt(*p[:2],z),p[2] if len(p)>2 else r) for p in line2(points)],r,ma,n)
    for a,b in zip(guides,guides[1:]):
        p,q=a[-1],b[-1]
        wline([p,((p[0]+q[0])*.5,(p[1]+q[1])*.5-5),q],.47,B,-8,'Lower rail')
    for guide in (ribs+[outer]):
        wline(guide[:-1] if guide==outer else guide,4.7,B,-7,'Rear • mullion')
        wline(guide[:-1] if guide==outer else guide,2.1,G,-11,'Rear • mullion')
    for cx,cy,rx,ry,angle,yn in roses:
        for j in range(10):
            t=tau*j/10
            def rw(r,a,h):return winpt(cx+cos(a+angle)*rx*r,cy+sin(a+angle)*ry*r,h)
            tube('Reverse • petal',[rw(r,t+a,-10) for r,a in [(.15,0),(.71,-.285),(.94,-.13),(.98,0),(.94,.13),(.71,.285),(.15,0)]],1.7,G,9,3)
        tube('Reverse • rim',[rw(1.05,tau*j/64,-9) for j in range(65)],4,G,10)
        oval('Reverse • boss',winpt(cx,cy,-11),(rx*.15,ry*.16,6),G,12,6,False)
    for i,rib in enumerate(ribs+[outer]):
        if i==len(ribs):
            rib=[(*p,w) for p,w in zip(rib,[6,6,6,6,6,.1])]
            wline(rib,5,G,2,'Cusp',12)
            wline([(*p[:2],p[2]*.31) for p in rib],1,L,7,'Fillet',9)
            continue
        wline(rib,7 if i==len(ribs) else 5,B,1,'Buttress',12)
        wline(rib,5 if i==len(ribs) else 3.8,G,6,'Mullion',12)
        wline(rib,1,L,9.6,'Chased edge')
    wline(top,6,B,1,'Crest');wline(top,3.7,G,6,'Crest');wline(top,1.3,L,9,'Crest')
    for ix,(cx,cy,rx,ry,ang,yn) in enumerate(roses):
        def loc(a,b,h=0):
            return winpt(cx+a*rx*cos(ang)-b*ry*sin(ang),cy+b*ry*cos(ang)+a*rx*sin(ang),h)
        for size,w,h,m in [(1.07,5,3,B),(1.095,2.7,7,G),(1,1.6,6,L),(.91,1.5,4,B)]:
            tube('Rose • turned rim',[loc(size*cos(i*tau/64),size*sin(i*tau/64),h) for i in range(65)],w,m)
        for i in range(10):
            t=tau*i/10+.16
            def pet(a,b,z):return loc(a*cos(t)-b*sin(t),a*sin(t)+b*cos(t),z)
            petals=[(.09,0),(.38,-.16),(.7,-.228),(.88,-.14),(.925,0),(.87,.158),(.68,.224),(.36,.148),(.09,0)]
            ring=cat(petals,4)
            rows=[[pet(.58+(a-.58)*s,b*s,h) for a,b in ring[:-1]] for s,h in [(1,1.4),(1,5),(.86,7),(.52,9.4)]]
            sweep('Rose • cabochon petal',rows,A,.14)
            tube('Petal • solder',[pet(a,b,6) for a,b in ring],1.28,B,7)
            tube('Petal • gilt wire',[pet(a,b,7.3) for a,b in ring],.59,G,7)
            if i%2==0:
                jewel('Pearl',pet(1.05,0,9),1.85,2.2,1.7,L,None,6)
                dart('Stamen',pet(.085,0,9),pet(.46,0,10),3.7,2.2,G,L)
        jewel('Rose • central boss',loc(0,0,10),rx*.17,ry*.16,6,F if ix!=1 else T,G)
        jewel('Rose • heart',loc(0,0,16),3.5,4,2,Q,None)
        for sign in (-1,1):
            p=[loc(.98*sign,.38),loc(.92*sign,-.85),loc(.34*sign,-1.34),loc(0,-1.74)]
            wline([a[:2] for a in p],3.7,B,3,'Gothic arch')
            wline([a[:2] for a in p],2.4,G,7,'Gothic arch')
            cross=[loc(.019,-1.06,5),loc(.43*sign,-1.265,5),loc(.9*sign,-1.32,5)]
            path('Tracery',cross,1.7,G)
        for branch in [-.5,.5]:
            start=loc(branch,1)
            for s in [-1,1]:
                ar=[loc(branch,1),loc(branch+s*.39,1.42),loc(branch+s*.49,2.14),loc(branch+s*.49,yn)]
                pts=[a[:2] for a in ar]
                wline(pts,3.6,B,2,'Lancet');wline(pts,2.1,G,5.5,'Lancet')
                br=[loc(branch,1.63),loc(branch+s*.24,1.48),loc(branch+s*.35,1.37)]
                wline([a[:2] for a in br],1.5,B,6)
            for f in (1.66,2.92,4.18,5.44):
                if f>yn-.1:continue
                jewel('Floret • node',loc(branch,f,5),2.6,5.1,2.7,G,B,4,ang)
                for s in [-1,1]:
                    for dy in (-.64,.64):
                        if f+dy<=yn and f+dy>1.3:
                            tube('Diamond • solder',[loc(branch+s*v*.48,f+v*dy,3) for v in (0,.25,.5,.75,1)],1.26,B,6)
                            tube('Diamond • inlay',[loc(branch+s*v*.48,f+v*dy,4.2) for v in (0,.25,.5,.75,1)],.6,G,6)
    for branch in spikes:
        ps=[(*winpt(x,y,z),w,h) for x,y,z,w,h in branch]
        blade('Arch finial',ps,H,G,1.6,.12,.65,M)
        for i,(x,y,z,w,h) in enumerate(branch):
            if w<16:continue
            p=winpt(x,y,z+h)
            dart('Cross finial',(x+sg*14,y-58,p[2]),(x-sg*7,y+57,p[2]+2),15,11,G,B,1,.52,0,L)
            jewel('Boss',(x,y,p[2]+12),6,9,5,T,G,4)
    for ps in loose:
        blade('Splinter • exterior',[(*winpt(x,y,-8),w,w*.39) for x,y,w in ps],M,K,.47,.12,.35,H)
window(left,[(269,445,62,64,.292,5.55),(385,503,40,49,.269,4.8),(476,515,35,41,.25,4.6),(553,505,27,34,.21,4.25)],
[[(375,375),(334,477),(295,627),(254,774)],[(460,431),(424,548),(364,750)],[(535,446),(506,562),(451,746)],[(613,418),(578,525),(529,678)]],
[(742,294),(640,402),(535,446),(460,431),(375,375),(334,296),(333,189)],
[(333,189),(259,319),(186,454),(114,631),(68,785),(47,928)],
[[(98,437,0,.1,.1),(165,303,0,3,3),(258,218,3,10,9),(336,181,9,19,16),(402,143,5,13,12),(468,122,4,21,16),(566,95,0,.1,.1)],[(462,122,0,.1,.1),(374,151,1,9,8),(314,210,1,13,12),(226,319,2,.1,.1)]],
[[(256,318,.2),(159,441,18),(83,530,17),(28,612,.1)],[(121,616,.1),(73,693,17),(29,795,15),(49,916,.1)]],-1)
group('03   |   East window',(953,311,-60))
window(right,[(1293,424,59,64,-.214,5.78),(1166,476,44,55,-.227,4.65),(1087,478,30,47,-.21,4.48)],
[[(1190,362),(1226,487),(1260,642),(1309,797)],[(1098,404),(1121,532),(1161,698)],[(1019,374),(1077,551),(1105,680)]],
[(961,290),(1054,394),(1128,399),(1190,362),(1250,297),(1280,212),(1263,115)],
[(1263,115),(1333,268),(1411,406),(1447,591),(1460,764),(1464,950)],
[[(1079,75,3,.1,.1),(1164,86,5,13,9),(1222,100,6,21,19),(1288,129,9,14,12),(1331,184,9,13,10),(1354,290,0,.1,.1)],[(1217,92,0,.2,.2),(1299,106,2,9,7),(1377,142,4,14,9),(1443,197,0,.1,.1)]],
[[(1450,424,.1),(1463,497,19),(1493,588,26),(1534,717,.1)],[(1421,585,.1),(1485,707,24),(1505,792,14),(1526,902,.1)]],1)

exec((out/'regalia.py').read_text(encoding='utf-8-sig'))
exec((out/'studio.py').read_text(encoding='utf-8-sig'))









