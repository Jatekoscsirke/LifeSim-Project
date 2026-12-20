# Detached scenery | vermilion silk and coloured light
random.seed(34)
def paint(name,col,strength):
    m=finish(name,col,0,.62,0,strength,0)
    p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Coat Weight'].default_value=0;p.inputs['Specular IOR Level'].default_value=.06
    return m
stroke=paint('Gallery • carmine lacquer','780625',.32)
for x,y,xx,yy,w in [(95,0,481,352,29),(165,-14,733,517,41),(234,-64,721,431,42),(283,-133,778,412,47),(97,-131,525,293,18),(220,-215,567,110,14),(330,-70,673,287,26),(365,289,600,523,13),(257,193,111,42,7),(355,161,136,-78,9),(414,224,153,49,6),(417,12,712,351,7),(186,95,374,265,8),(395,150,647,412,6),(291,144,478,323,3)]:
    z=random.uniform(-1092,-1048)
    rows=[]
    for i in range(72):
        t=i/71
        a=x+(xx-x)*t;b=y+(yy-y)*t
        r=(sin(t*pi)**.8)*w
        rows.append([(a-r*random.uniform(.86,1.13),b+r,z),(a+r*random.uniform(.88,1.14),b-r,z)])
    v=sum(rows,[]);f=[(i,i+1,i+3,i+2) for i in range(0,len(v)-2,2)]
    ob=mesh('Vermilion • stroke',v,f,stroke)
    ob.visible_shadow=False;ob.visible_glossy=False;ob.visible_diffuse=False
# Stained reflection cast onto stage, grouped as a removable lighting effect
ground=[paint('Floor • '+n,c,e) for n,c,e in [('penumbra','604258',.26),('umbra','392547',.4),('haze','8B5367',.38),('claret','A61846',.44),('fuchsia','FA3463',.83),('frost','92DCFF',.94),('honey','FFB529',1.45),('blaze','FFF39F',1.94),('lavender','AB7AD6',.81)]]
def pool(x,d,h=.0):return (x,1014+.07*d-1.6-h,d)
def poolpoly(points,m,h):
    ob=mesh('Prismatic reflection',[pool(x,d,h) for x,d in points],[tuple(range(len(points)))],ground[m])
    ob.visible_shadow=False;ob.visible_glossy=False;ob.visible_diffuse=False
def shardlight(cx,cd,dx,dd,w,m,h):
    p=[(cx-dx*.52,cd-dd*.52),(cx-w,cd),(cx+dx*.48,cd+dd*.48),(cx+w,cd)]
    poolpoly(p,m,h)
for i in range(17):
    a=tau*i/17
    x=790+360*cos(a);d=-34+395*sin(a)
    shardlight(x,d,870*cos(a),1070*sin(a),random.uniform(70,151),random.choice([0,1,1]),i*.018)
for i,(x,d,l,w) in enumerate([(233,-426,322,37),(405,-302,620,64),(582,-462,363,36),(675,-348,510,40),(1013,-419,410,62),(1083,-110,546,45),(1246,-235,453,66),(1381,35,521,41),(262,306,875,100),(442,445,720,70),(651,449,727,66),(973,566,893,71),(1183,481,792,81),(1430,380,679,58)]):
    dx=(x-796)*.63
    shardlight(x,d,dx,l,w*1.35,2,.75+i*.021)
    for j in range(9):
        t=random.uniform(-.35,.35)
        a=x+dx*t+random.uniform(-.36,.36)*w;b=d+l*t
        m=random.choice([3,3,4,4,6,6,7] if i%3 else [1,5,8,8,5])
        shardlight(a,b,dx*.32,l*random.uniform(.18,.48),random.uniform(.19,.62)*w,m,1.2+j*.068+i*.002)
    shardlight(x,d,dx*.62,l*.62,w*.11,7,2.1+i*.014)


