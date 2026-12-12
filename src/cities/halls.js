// The front aisle stays open. Detail on signs and fabric shares the room's atlas.
import { Euler, Quaternion } from 'three'

const turn=(x=0,y=0,z=0)=>new Quaternion().setFromEuler(new Euler(x,y,z))
const face=turn(Math.PI/2), side=turn(0,0,Math.PI/2)
const signs=[-1,1], bays=[-3.65,0,3.65]
const cream=0xfff2cf, brass=0xd6a552, iron=0x28373c, timber=0xa5643d
const blue=0x174b77, steel=0x94a9ad, jade=0x267860, red=0xba492b

function tiledFloor(b, pale, dark){
  b.box(pale,0,.002,0,13.8,.008,7.99)
  for(let x=-6;x<=6;x++)b.box(dark,x,.007,0,.017,.003,7.99)
  for(let z=-3;z<=3;z++)b.box(dark,0,.009,z,13.8,.003,.015)
}

function grocer(b){
  tiledFloor(b,0xb4afa1,0x827f74)
  b.box(0xc9dac7,0,1.8,-3.77,13.42,3.6,.12)
  for(let i=0;i<9;i++)b.box(0x9cb39c,0,.2+.4*i,-3.704,13.4,.015,.012)
  for(let i=0;i<33;i++)b.box(0x9cb39c,-6.4+.4*i,1.8,-3.704,.015,3.6,.012)
  b.plaque('大马弄菜场',0,4.81,-3.78,5,.81,jade,cream,brass)
  // Striped canvas, hanging signs, timber boxes and a tiled wet counter.
  for(const [i,x] of bays.entries()){
    const c=[jade,red,0x347689][i]
    for(let j=-4;j<=4;j++){
      const u=x+.4*j, cloth=j%2?cream:c
      b.box(cloth,u,3.68,-2.69,.4,.102,2.01,0,turn(.23))
      b.box(cloth,u,3.34,-1.72,.4,.244,.094)
      b.cyl(cloth,u,3.22,-1.72,.066,.4,side)
    }
    for(const s of signs)b.cyl(iron,x+s*1.754,1.76,-2.05,.042,3.52)
    b.plaque(['本地时蔬','公平秤','河鲜水产'][i],x,2.99,-1.64,2.03,.42,c,cream,cream)
    b.box(i===2?0x436e77:timber,x,.471,-1.29,3.34,.917,1.64)
    for(let j=-5;j<=5;j++)b.box(i===2?0x76a5ab:0xc4844e,x+j*.295,.48,-.46,.259,.84,.054)
    b.box(i===2?steel:0xe3ae69,x,.958,-1.29,3.48,.148,1.77,.029)
    b.box(c,x,1.056,-2.86,3.48,.132,.78)
    for(let j=-2;j<=2;j++){
      const px=x+j*.61
      b.cyl(i===2?0xd5e7e4:0xb89055,px,1.33,-2.89,.285,.45,undefined,12,.215)
      b.cyl(i===2?0x679cae:0xe5c281,px,1.543,-2.89,.292,.042)
    }
  }
  for(let k=0;k<3;k++){
    const x=-4.71+1.06*k
    for(const s of signs)b.box(timber,x+s*.514,1.155,-1.29,.045,.265,1.56)
    for(const s of signs)b.box(timber,x,1.155,-1.29+s*.78,1.063,.265,.06)
    for(let j=0;j<12;j++){
      const u=x+(j%3-1)*.302,v=-1.84+Math.floor(j/3)*.351
      if(k===0){
        b.oval(0xc5dd74,u,1.325,v,.152,.226,.159)
        for(const s of signs)b.oval(0x578538,u+s*.071,1.353,v,.094,.192,.125,turn(0,0,-s*.31))
      }else if(k===1){
        b.oval(j%4===0?0xf19139:0xde4925,u,1.299,v,.156,.153,.155)
        b.oval(jade,u,1.45,v,.065,.023,.067)
      }else{
        b.oval(0xe7902a,u,1.303,v,.099,.093,.207,turn(.35,.18))
        b.oval(0x6a9c36,u-.04,1.4,v-.167,.082,.119,.088)
      }
    }
  }
  // Weighing tray and customer display.
  b.box(jade,0,1.225,-1.164,1.38,.366,.86,.079)
  b.box(steel,0,1.434,-1.164,1.43,.094,.94,.03)
  b.cyl(iron,.451,1.807,-1.566,.036,.906)
  b.box(iron,.11,2.137,-1.566,1.211,.432,.169,.049)
  b.paint(.11,2.137,-1.48,1.13,.34,(g,w,h)=>{
    g.fillStyle='#183c37';g.fillRect(0,0,w,h)
    g.fillStyle='#bcf680';g.font='bold 26px monospace';g.fillText('0.000 kg',8,h*.73)
  })
  for(const s of signs){
    b.cyl(brass,1.119*s,1.285,-1.232,.409,.491,undefined,14,.322)
    for(let j=0;j<7;j++)b.oval(j%2?cream:0xecd5b2,1.119*s+.244*Math.sin(j),1.569,-1.232+.244*Math.cos(j),.117,.148,.111)
  }
  b.box(0x78abb4,3.65,1.094,-1.262,3.32,.11,1.63)
  for(let j=0;j<42;j++)b.box(0xd7efea,2.16+.454*(j%7),1.165,-1.92+.25*Math.floor(j/7),.32,.096,.205,0,turn(0,j*.51))
  for(let j=0;j<5;j++){
    const x=2.364+.634*j
    b.oval(j%2?0x608481:0x79969f,x,1.291,-1.144,.204,.163,.49,turn(0,.14))
    for(const s of signs)b.oval(0x416065,x-.077+s*.091,1.284,-1.644,.064,.058,.194,turn(0,-s*.63))
    b.oval(iron,x+.172,1.376,-.807,.046)
  }
  return [{label:'时蔬摊',x:-3.65,y:1.61,z:-1},{label:'电子秤',x:0,y:1.61,z:-1.1},{label:'鲜鱼摊',x:3.65,y:1.54,z:-1}]
}

function clothHall(b){
  const dyes=[0x345368,0xbe6948,0xd6a55c,0x6d8c7a,0xffdfbd,0x8d4443]
  b.box(0x5d3c2f,0,1.94,-3.596,12.69,3.88,.39)
  for(let i=0;i<3;i++){
    const y=.341+i*1.119
    b.box(timber,0,y,-3.198,12.63,.103,.751)
    for(let j=0;j<11;j++)for(let k=0;k<4;k++){
      const x=(j-5)*1.119+.034*Math.sin(j+k)
      b.box(dyes[(i+j*3+k)%6],x,y+.153+k*.21,-3.156,1.031,.197,.716)
      b.box(cream,x+.266,y+.153+k*.21,-2.794,.079,.19,.028)
    }
  }
  for(let i=-3;i<=3;i++)b.box(timber,i*1.84,1.878,-2.791,.07,3.734,.081)
  b.plaque('四季青 · 布衣坊',0,4.684,-3.67,5.71,.837,0x405d54,cream,brass)
  for(const x of bays){
    b.cyl(iron,x,4.901,-1.44,.027,1.643)
    b.cyl(0x79503b,x,4.04,-1.44,.151,.344,undefined,18,.471)
    b.oval(cream,x,3.864,-1.44,.237,.131,.237)
  }
  // Upright fabric bolts with visible swirls and hollow cardboard cores.
  b.box(timber,-3.65,.59,-1.251,3.221,1.17,1.442,.043)
  for(let j=0;j<12;j++){
    const x=-5.012+(j%6)*.545,z=j<6?-1.578:-.91,h=(j<6?2.03:1.28)+.193*Math.sin(j*2)
    b.cyl(dyes[(j+(j<6?0:3))%6],x,.72+h/2,z,.258,h,undefined,18)
    b.cyl(0xd3b28a,x,h+.73,z,.105,.052)
    b.cyl(0x5f4432,x,h+.758,z,.071,.01)
    b.cyl(cream,x,h+.548,z,.263,.105,undefined,18)
  }
  for(const s of signs)b.box(iron,s*1.293,.565,-1.263,.12,1.13,1.112)
  b.box(0xbe8054,0,1.159,-1.299,3.066,.137,1.505,.029)
  b.box(dyes[3],-.707,1.242,-1.058,1.127,.024,1.052)
  b.box(dyes[3],-.707,.927,-.528,1.127,.64,.028)
  for(const s of signs)b.box(cream,-.707+s*.478,.929,-.507,.021,.632,.017)
  // Handwheel, arm, presser foot, thread spool and needle.
  b.box(iron,.076,1.32,-1.181,1.636,.14,.622,.061)
  b.box(iron,.588,1.686,-1.194,.366,.719,.39,.11)
  b.box(iron,.027,2.006,-1.194,1.434,.259,.348,.11)
  b.box(iron,-.548,1.899,-1.194,.301,.391,.345,.091)
  b.box(brass,.019,2.021,-1.017,1.221,.03,.016)
  b.cyl(steel,-.551,1.549,-1.184,.019,.321)
  b.box(steel,-.552,1.413,-1.185,.127,.04,.156)
  b.torus(brass,.854,1.978,-1.206,.29,.042,turn(0,Math.PI/2))
  b.cyl(iron,.791,1.978,-1.206,.102,.17,side)
  b.cyl(red,.364,2.273,-1.183,.095,.261)
  for(const s of signs)b.cyl(cream,.364,2.27+s*.131,-1.183,.119,.034)
  b.line(cream,.011,[.36,2.4,-1.18],[-.55,2.147,-1.18])
  for(const s of signs){
    b.cyl(brass,3.65+s*1.617,1.422,-1.355,.045,2.835)
    b.box(iron,3.65+s*1.617,.074,-1.355,.235,.145,1.297,.052)
  }
  b.cyl(brass,3.65,2.827,-1.355,.054,3.376,side)
  for(let j=0;j<4;j++){
    const x=2.502+j*.766,z=-1.355+j*.022,c=dyes[j+1]
    b.torus(brass,x,2.808,z,.097,.022)
    for(const s of signs){
      b.line(timber,.029,[x,2.709,z],[x+s*.307,2.535,z])
      b.box(c,x+s*.31,2.144,z,.19,.741,.259,.051,turn(0,0,s*.21))
    }
    const h=j%2?1.922:1.432
    b.box(c,x,2.561-h/2,z,.57,h,.303,.061)
    b.box(cream,x,2.543,z+.156,.2,.066,.034)
    for(let k=0;k<4;k++)b.oval(brass,x,2.366-k*.19,z+.155,.024)
  }
  return [{label:'布料架',x:-3.65,y:2.24,z:-.91},{label:'缝纫机',x:0,y:2.22,z:-1.16},{label:'成衣架',x:3.65,y:2.67,z:-1.25}]
}

function waitingHall(b){
  tiledFloor(b,0xccd3d2,0x9cadae)
  b.box(0xd3e0de,0,2.634,-3.691,13.42,5.268,.177)
  for(let i=-6;i<=6;i++)b.box(steel,i,2.596,-3.593,.029,5.193,.039)
  for(const s of signs){
    const x=4.672*s
    b.box(0x86aec2,x,2.456,-3.551,3.504,4.306,.088)
    for(let i=-2;i<=2;i++)b.box(blue,x+i*.852,2.477,-3.486,.075,4.368,.102)
    for(let i=0;i<3;i++)b.box(steel,x,1.402+i*1.026,-3.484,3.492,.083,.091)
  }
  b.plaque('杭州站  候车厅',0,4.894,-3.367,4.857,.71,blue,cream,steel)
  b.box(iron,0,3.064,-2.929,5.464,2.344,.293,.078)
  b.paint(0,3.064,-2.773,5.284,2.165,(g,w,h)=>{
    const rows=[['模拟车次','终到站','开车时间','状态'],['G 02','上海虹桥','09:15','检票中'],['D 11','南京南','09:35','候车'],['K 36','宁波','10:05','候车']]
    for(const [j,row] of rows.entries()){
      g.fillStyle=j===0?'#174b77':j%2?'#17232b':'#243640';g.fillRect(0,j*h/4,w,h/4)
      g.font='bold 32px sans-serif';g.textAlign='center';g.textBaseline='middle'
      for(const [k,label] of row.entries()){
        g.fillStyle=!j?'#e9f1ed':k===3&&j===1?'#8bd794':'#ffcc70'
        g.fillText(label,(.125+k*.25)*w,(.125+j*.25)*h)
      }
    }
  })
  for(const s of signs){
    const x=-3.65+s*.646
    b.box(blue,x,1.21,-1.384,1.175,2.416,.824,.082)
    b.box(0xdee8e7,x,1.471,-.959,1.04,1.739,.157,.048)
    b.box(iron,x,1.836,-.862,.87,.688,.069)
    b.box(0x5188a6,x,1.833,-.82,.778,.572,.029)
    for(let i=0;i<3;i++)b.box(cream,x,1.69+i*.137,-.797,.591,.062,.028)
    b.box(steel,x,1.282,-.825,.931,.122,.397)
    b.box(iron,x,.877,-.867,.52,.135,.091)
    b.box(brass,x,.888,-.801,.318,.034,.088)
  }
  b.plaque('自助售票',-3.65,2.866,-1.451,2.403,.485,blue,cream,steel)
  for(const s of signs)b.cyl(steel,-3.65+s*.81,2.555,-1.45,.028,.344)
  for(const x of [-.88,.88]){
    b.box(steel,x,.558,-1.797,.431,1.118,1.553,.085)
    b.box(blue,x,1.134,-1.786,.434,.114,1.411,.043)
    b.box(0x82dd9a,x,1.195,-1.398,.31,.017,.26)
    b.box(0x7faab0,x*.655,.538,-1.66,.431,.821,.062)
  }
  for(let i=-2;i<=2;i++){
    const x=3.65+i*.812
    b.box(0x315e89,x,.648,-1.21,.766,.168,.798,.07)
    b.box(blue,x,1.114,-1.583,.764,.952,.168,.075,turn(-.13))
    b.box(steel,x,.99,-1.465,.654,.038,.037)
    b.line(steel,.029,[x+.381,.633,-.944],[x+.381,.916,-1.066])
    b.box(steel,x+.381,.909,-1.225,.07,.068,.516)
  }
  b.box(iron,3.65,.507,-1.287,4.04,.148,.278)
  for(const s of signs)b.box(steel,3.65+s*1.587,.248,-1.286,.141,.496,.62)
  // A carry-on by the end seat, away from the walking aisle.
  b.box(0xb06c39,5.994,.572,-.98,.678,1.01,.488,.095)
  for(const s of signs){
    b.cyl(iron,5.994+s*.218,.1,-.972,.091,.146,face)
    b.cyl(steel,5.994+s*.161,1.337,-1.051,.021,.566)
  }
  b.box(iron,5.994,1.607,-1.05,.406,.079,.1,.025)
  return [{label:'自助售票机',x:-3.65,y:2.24,z:-.89},{label:'车次大屏',x:0,y:3.08,z:-2.74},{label:'候车长椅',x:3.65,y:1.59,z:-1.11}]
}

export function halls(b,kind){
  if(kind==='damanong')return grocer(b)
  if(kind==='market')return clothHall(b)
  if(kind==='station')return waitingHall(b)
  throw new RangeError('未找到室内场景 '+kind)
}
