// Four outdoor sets. The background photograph sits behind the far rail.
// Keep the front half clear for walking, except for flush floor inlays.
import { Quaternion, Euler } from 'three'
const wood=0x764733, oak=0xb0784b, red=0x963f30, brass=0xd9ac64, iron=0x324648
const pale=0xf3e6cb, jade=0x286965, stone=0x9d9f98, slate=0x5d6a6a, white=0xf3f1e6
const sides=[-1,1], half=Math.PI/2
const rot=(x=0,y=0,z=0)=>new Quaternion().setFromEuler(new Euler(x,y,z))
const deck=(b,k)=>{
  const lake=k==='hubin',tower=k==='wushan',gate=k==='fengshan'
  const timber=lake||tower,rail=tower?red:gate?stone:lake?wood:iron
  const tile=timber?[0xba875f,0xaf7c54,0xb68257]:gate?[0x828c88,0x979d96,0x8e9793]:[0xdad6cd,0xd2cec4,0xdddcd5]
  b.box(timber?wood:slate,0,-.149,0,14,.232,8)
  const n=timber?24:10,m=timber?4:10
  for(let i=0;i<n;i++)for(let j=0;j<m;j++){
    b.box(tile[(i*2+j*j+j*i)%3],14*((j+.5)/m-.5),-.018,8*((i+.5)/n-.5),14/m-.014,.036,8/n-.012)
  }
  for(const s of sides){
    b.box(rail,s*6.84,.458,0,.084,.916,7.96)
    b.box(tower?brass:rail,s*6.84,.937,0,.159,.096,7.96)
  }
  for(let i=-6;i<=6;i++){
    const x=i*1.131
    b.box(rail,x,.512,-3.693,.109,1.024,.132)
    b.box(gate?slate:brass,x,1.033,-3.693,.144,.071,.16)
    if(tower&&i<6)for(let j=1;j<=4;j++)b.box(red,x+j*.226,.501,-3.69,.053,.617,.052)
  }
  for(const y of [.202,.849])b.box(rail,0,y,-3.691,13.62,.103,.133)
  if(!tower&&!gate)b.box(iron,0,.51,-3.691,13.62,.035,.041)
}

function scope(b,x,z,c){
  b.cyl(iron,x,.047,z,.324,.094)
  b.cyl(c,x,.21,z,.095,.281,undefined,12,.215)
  b.cyl(iron,x,.793,z,.071,1.098)
  b.cyl(c,x,1.245,z,.122,.144)
  for(const s of sides){
    const u=x+s*.113
    b.box(c,u,1.386,z,.074,.289,.143)
    b.cyl(c,u,1.562,z,.112,.47,rot(half),14)
    b.cyl(iron,u,1.562,z+.258,.085,.08,rot(half))
    b.cyl(0x73969c,u,1.562,z+.302,.054,.015,rot(half))
  }
}
function table(b,x,w,c){
  b.box(c,x,.445,-.795,w-.175,.89,.635)
  b.box(pale,x,.936,-.795,w,.093,.805,.031)
  b.box(brass,x,.781,-.467,w-.19,.031,.021)
  b.box(iron,x,.063,-.795,w-.131,.125,.678)
}
function hubin(b){
  for(const s of sides){
    b.cyl(wood,s*5.95,.921,-2.225,.134,1.842)
    b.cyl(iron,s*5.95,1.783,-2.225,.165,.203)
    b.torus(0xe75c2b,s*5.95,1.063,-2.032,.373,.094)
    for(const t of sides){
      b.box(white,s*5.95+t*.375,1.063,-2.032,.193,.127,.192)
      b.box(white,s*5.95,1.063+t*.375,-2.032,.131,.195,.194)
    }
    b.box(wood,-3.5+s*.802,.955,-.86,.091,1.91,.15)
    b.box(iron,-3.5+s*.802,.066,-.86,.376,.13,.512)
  }
  b.plaque('湖滨游船',-3.5,1.827,-.829,1.85,.412,jade,pale,brass)
  b.box(wood,-3.5,1.055,-.841,1.715,1.014,.126)
  b.paint(-3.5,1.055,-.766,1.557,.884,(g,w,h)=>{
    g.fillStyle='#efe7cd';g.fillRect(0,0,w,h)
    g.fillStyle='#284f49';g.font='bold 17px sans-serif';g.textAlign='center'
    ;['湖滨 → 三潭印月','首班 08:30','末班 16:30','游戏班次'].forEach((t,i)=>g.fillText(t,w/2,23+i*24))
  })
  b.box(iron,0,.073,-.751,1.213,.146,.776,.044)
  for(const s of sides){
    b.cyl(iron,.312*s,.368,-.751,.134,.444)
    b.cyl(brass,.312*s,.61,-.751,.194,.083)
    for(let j=0;j<4;j++)b.torus(oak,.312*s,.205+.068*j,-.751,.181,.037,rot(half),14)
  }
  b.line(oak,.035,[-.332,.327,-.588],[.317,.43,-.573])
  scope(b,3.5,-.704,iron)
  return [['游船时刻牌',2.06],['系船缆桩',.699],['观景望远镜',1.741]]
}

function wushan(b){
  for(const s of sides){
    const x=5.964*s
    b.cyl(stone,x,.19,-1.847,.42,.38)
    b.cyl(red,x,2.373,-1.847,.268,4.062)
    for(const y of [.469,3.743])b.cyl(brass,x,y,-1.847,.286,.11)
    b.box(red,x,4.023,-1.847,1.738,.226,.323)
    b.cyl(iron,x-s*.622,3.497,-1.847,.019,.918)
    b.oval(0xd84e2f,x-s*.622,3.117,-1.847,.271,.346,.273)
    b.cyl(brass,x-s*.622,2.717,-1.847,.057,.326)
    b.box(wood,-3.5+s*.937,1.015,-.81,.103,2.03,.133)
    b.box(wood,-3.5+s*.937,.067,-.81,.271,.134,.575)
    b.box(wood,3.5+s*.83,.628,-.81,.084,1.256,.107)
  }
  for(let j=0;j<3;j++){
    const h=1.917-j*.51
    b.box(wood,-3.5,h,-.81,2.103,.072,.117)
    for(let i=0;i<6;i++){
      const x=-4.222+i*.287
      b.box(red,x,h-.103,-.77,.025,.196,.027)
      b.box(i%2?oak:brass,x,h-.27,-.77,.205,.282,.061,0,rot(0,0,.132*Math.sin(i*3+j)))
      b.box(red,x,h-.289,-.718,.032,.138,.017)
    }
  }
  scope(b,0,-.752,brass)
  b.box(wood,3.5,1.187,-.81,2.126,1.32,.164)
  b.paint(3.5,1.187,-.715,1.983,1.191,(g,w,h)=>{
    g.fillStyle='#e8dbba';g.fillRect(0,0,w,h)
    for(let j=0;j<4;j++){
      g.fillStyle=['#a8b29a','#769286','#526e64','#a8ccc4'][j]
      g.beginPath();g.moveTo(0,h)
      for(let x=0;x<=w;x++)g.lineTo(x,j===3?h*.81+Math.sin(x*.034)*5:58+16*j+17*Math.sin(x*.058+j)+7*Math.cos(x*.15+j))
      g.lineTo(w,h);g.fill()
    }
    g.fillStyle='#3a4740';g.font='bold 21px serif';g.fillText('吴山揽胜',13,29)
    g.fillStyle='#a94e36';g.fillRect(w-28,15,14,14)
  })
  return [['祈福木牌',2.083],['铜制望远镜',1.741],['杭州山水图',1.92]]
}

function fengshan(b){
  for(const s of sides){
    for(let j=0;j<11;j++){
      b.box(j%2?slate:stone,s*6.195,1.705,3.51-.706*j,.821,3.41,.692)
    }
    b.box(stone,s*6.195,3.537,.017,1.047,.273,7.913)
    b.box(slate,s*5.54,.447,-.913,.503,.894,2.579)
  }
  b.box(stone,-3.5,1.106,-.851,.626,2.212,.38)
  b.box(pale,-3.5,1.106,-.653,.429,2.079,.037)
  for(let i=0;i<20;i++)b.box(i%5?iron:red,-3.571,.162+i*.098,-.624,i%5?.129:.265,.031,.019)
  b.plaque('水位',-3.5,2.124,-.733,.571,.294,slate,pale,stone)
  table(b,0,2.136,slate)
  b.box(0x759993,0,1.006,-.798,1.948,.053,.679)
  for(let j=-8;j<=8;j++){
    const a=j*.166
    b.box(j%2?stone:0xb8bbae,.794*Math.sin(a),.975+.794*Math.cos(a),-.799,.132,.183,.486,0,rot(0,0,-a))
  }
  for(const s of sides)b.box(stone,s*.81,1.116,-.799,.274,.203,.597)
  for(let j=0;j<3;j++){
    const x=3.5+(j-1)*.704,z=j===1?-1.195:-.559,h=j===1?.892:.607
    b.cyl(oak,x,h/2,z,.38,h,undefined,12,.281)
    for(const p of [.173,.676,.968])b.cyl(wood,x,p*h,z,.301+p*.099,.043)
    b.cyl(0x654735,x,h,z,.334,.029)
    for(let k=0;k<6;k++)b.oval(k%2?0xd98d33:0xc7a24a,x+.21*Math.sin(k*1.047),h+.034,z+.21*Math.cos(k*1.047),.101)
  }
  return [['水位标尺',2.317],['石拱桥模型',1.935],['运河货筐',1.091]]
}

function sun(b){
  for(const s of sides){
    const x=s*3.5
    table(b,x,2.482,iron)
    b.plaque(s<0?'会议签到':'江畔茶歇',x,.49,-.428,1.547,.411,iron,pale,brass)
    b.box(brass,s*1.19,1.273,-.804,.084,2.546,.091)
    b.box(iron,s*1.19,.059,-.804,.384,.118,.633)
    b.box(iron,s*5.87,.377,-1.24,1.018,.754,2.41)
    for(let j=0;j<5;j++)b.oval(j%2?jade:0x557549,s*5.87,.916,-2.141+j*.457,.436,.45+.177*Math.cos(j),.343)
  }
  for(const y of [.541,2.509])b.box(brass,0,y,-.804,2.42,.085,.094)
  b.plaque('钱塘江畔',0,.562,-.78,1.194,.267,iron,pale,brass)
  b.box(iron,-3.777,1.242,-.794,.733,.523,.087,.031)
  b.box(jade,-3.777,1.242,-.738,.661,.441,.026)
  b.box(brass,-3.777,1.244,-.719,.466,.036,.014)
  for(let j=0;j<3;j++){
    b.box(white,-3.122+j*.204,1.021,-.648,.172,.075,.277)
    b.box(jade,-3.122+j*.204,1.068,-.621,.141,.019,.067)
    b.cyl(white,3.5+j*.259,1.096,-.637,.094,.21)
    b.cyl(wood,3.5+j*.259,1.205,-.637,.083,.011)
  }
  b.cyl(slate,2.891,1.3,-.807,.211,.637)
  b.cyl(iron,2.891,1.611,-.807,.22,.07)
  b.torus(iron,3.137,1.348,-.802,.142,.032)
  return [['会议签到台',1.572],['城市取景框',2.637],['咖啡茶歇台',1.723]]
}

export function terraces(b,kind){
  const build={hubin,wushan,fengshan,sun}[kind]
  if(!build)throw Error('未知露天场景 '+kind)
  deck(b,kind)
  return build(b).map(([label,y],i)=>({label,x:(i-1)*3.5,y,z:-.752}))
}
