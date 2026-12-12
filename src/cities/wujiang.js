import {atelier} from '../landmarks.js'

// Local +X follows the elevated road. +Z runs back to the camera on
// Wujiang Road. The ground, traffic and adjoining blocks come from scenery.
const S=[-1,1],PI=Math.PI
const ink=0x232f33,iron=0x414d50,steel=0x69787d,concrete=0x999c9a
const pale=0xc4c8c5,white=0xf4f4e9,glass=0x48616a,smoke=0x2f4448,sky=0x869ca2
const red=0xbb3632,bark=0x594636,stone=0x938e83

// The sign and glazing are built from planar strokes: the same geometry
// survives street-view closeups, instancing and the untextured offline pass.
function panel(b,x,z,angle=0){
  const c=Math.cos(angle),s=Math.sin(angle)
  const p=(u,y,d)=>[x+c*u+s*d,y,z-s*u+c*d]
  const rect=(color,u,y,w,h,d=0)=>b.quad(color,p(u-w/2,y-h/2,d),p(u+w/2,y-h/2,d),
    p(u+w/2,y+h/2,d),p(u-w/2,y+h/2,d))
  rect.stroke=(color,d,w,x1,y1,x2,y2)=>{
    const dx=x2-x1,dy=y2-y1,k=w*.5/Math.hypot(dx,dy),u=dy*k,v=-dx*k
    b.quad(color,p(x1+u,y1+v,d),p(x2+u,y2+v,d),p(x2-u,y2-v,d),p(x1-u,y1-v,d))
  }
  return rect
}

function bridge(b){
  const {box,rod,quad}=b
  // A pair of concrete box girders with chamfered soffits, outside
  // drainage pipes, recessed cross beams and a narrow central joint.
  box(0x505a5e,0,3.041,0,30,.086,5.97)
  box(pale,0,3.172,0,30,.177,.118)
  for(const s of S){
    const p=(x,y,z)=>[s*x,y,s*z]
    box(steel,0,2.908,1.462*s,29.98,.18,2.89)
    box(0x808886,0,2.733,1.447*s,29.98,.286,1.945)
    quad(concrete,p(-15,2.59,2.415),p(15,2.59,2.415),p(15,2.864,2.94),p(-15,2.864,2.94))
    box(concrete,0,2.959,s*2.931,30,.283,.128)
    box(pale,0,3.109,s*2.932,30,.057,.136)
    box(iron,0,2.845,s*2.963,30,.041,.073)
    box(iron,0,2.637,s*2.448,29.99,.048,.051)
    for(let i=-7;i<=7;i++){
      box(iron,i*2,2.681,s*2.457,.076,.168,.098)
      box(pale,i*2,3.09,s*1.475,1.057,.012,.042)
    }
    box(white,0,3.092,s*2.719,30,.014,.037)
    box(0xe2bc73,0,3.093,s*.17,30,.015,.036)
    // Open slots preserve actual sky through both sound screens.
    box(sky,0,3.207,s*2.891,30,.171,.067)
    box(pale,0,3.327,s*2.897,30,.061,.081)
    box(steel,0,3.787,s*2.891,30,.048,.069)
    box(0xabb7b7,0,3.864,s*2.884,30,.118,.079)
    box(steel,0,3.93,s*2.887,30,.031,.106)
    for(let i=-48;i<=48;i++){
      const x=i*.312
      box(i%4===0?steel:pale,x,3.531,s*2.895,.024,.801,.082)
      if(i%4===0)box(concrete,x,3.071,s*2.96,.066,.302,.067)
    }
  }
  for(const x of [-13.54,-6.23,6.23,13.54]){
    box(concrete,x,2.439,0,.686,.292,5.891)
    box(steel,x,2.554,0,.73,.071,5.939)
    for(const s of S){
      const z=2.69*s
      box(stone,x,.227,z,.797,.45,.614)
      box(concrete,x,1.201,z,.556,2.014,.47)
      box(pale,x,1.173,z+.24,.391,1.736,.019)
      for(const q of S){
        rod(concrete,[x+.084*q,1.859,z],[x+.485*q,2.372,z],.245,4)
      }
      box(iron,x+.326,.979,z+.17,.058,1.919,.059)
      box(steel,x,2.011,z,.701,.104,.513)
    }
  }
  for(let i=-7;i<=7;i++)box(steel,i*1.941,2.709,0,.077,.241,.962)
  for(const x of [-12.6,-5.2,1.94,9.26]){
    b.drum(iron,x,3.963,0,.016,1.78,6,.011)
    for(const s of S){
      rod(steel,[x,4.565,0],[x,4.936,s*.134],.012,5)
      rod(steel,[x,4.936,s*.134],[x,4.986,s*.29],.012,5)
      b.ball(iron,x,4.986,s*.29,.033,.027,.082,7,3)
    }
  }
}

function light(b,s,z,h){
  const {rod,drum,ball}=b,x=2.587*s
  drum(iron,x,.176,z,.091,.347,8,.071)
  drum(ink,x,h*.5,z,.025,h,7,.012)
  for(const y of [.322,h-.79,h-.235])drum(steel,x,y,z,.051,.052,7)
  const arc=t=>[x-s*(1-Math.cos(t))*.46,h-.637+.525*Math.sin(t),z]
  for(let i=0;i<6;i++)rod(iron,arc(i*PI/12),arc((i+1)*PI/12),.014,5)
  const bow=t=>[x+s*.083*Math.sin(PI*t),h-.884+.683*t,z]
  for(let i=0;i<5;i++)rod(steel,bow(i/5),bow((i+1)/5),.013,4)
  rod(steel,bow(.5),[x,h-.544,z],.015,4)
  ball(iron,x-s*.461,h-.113,z,.085,.037,.055,8,4)
  ball(0xffedc8,x-s*.461,h-.139,z,.067,.016,.039,8,3)
}

function signals(b){
  const {box,rod,drum}=b
  drum(iron,2.495,1.36,3.337,.052,2.705,8,.042)
  rod(iron,[2.483,2.659,3.337],[-1.812,2.659,3.337],.041,8)
  for(const x of [-1.664,-.468,.578,1.526]){
    box(ink,x,2.726,3.337,.043,.167,.056)
    box(steel,x,2.809,3.357,.072,.076,.141)
  }
  box(ink,.689,2.516,3.347,.612,.206,.093)
  for(let i=-1;i<=1;i++){
    const x=.689+i*.18
    b.ball([0x682d25,0x7d632a,0x255246][i+1],x,2.512,3.407,.057,.057,.019,8,4)
    box(iron,x,2.588,3.431,.143,.015,.122)
  }
}

// Signwriter's strokes for 婺江路, on a 10-unit grid.
const characters=[
  [
    [1,1,4,1,2.7,2.1],[1.9,1.7,3,2.4],[.5,2.5,4.6,2.5,4,3.3],[2.9,2.5,2.9,5,2,4.8],[2.6,2.5,.5,4.6],
    [6.5,.5,5,3.1],[5.9,1.7,9.6,1.7],[8.5,1.8,7.8,3.5,6.8,4.3,5,5],[5.9,2.3,7.3,4.1,9.6,5.1],
    [.5,6.1,9.6,6.1],[4.9,4.8,2.7,7.4,6.4,8.3,8.9,9.6],[7.1,6.1,6,7.9,4.2,8.9,1,9.6]
  ],
  [[1.2,1,3,2.2],[.5,3.7,2.4,4.9],[.9,9.3,2.9,6.1],[3.8,1.7,9,1.7],[6.3,1.7,6.3,8.6],[3,8.6,9.6,8.6]],
  [
    [1,1.3,3.8,1.3,3.8,4,1,4,1,1.3],[2.7,4,2.7,8.3],[2.7,6,4.3,6],[1,5.2,1,8.6],[.4,8.9,4.5,7.7],
    [6.3,.4,4.5,3.5],[5.9,1.6,8.8,1.6,7.8,3.5,6.8,4.5,4.5,5.7],[5.5,2.4,7.4,4.6,9.9,5.6],
    [5.4,6.1,9,6.1,9,9.1,5.4,9.1,5.4,6.1]
  ]
]
function stationName(draw){
  draw(red,-.88,1.994,.241,.24,.015)
  for(const s of S){
    draw.stroke(white,.022,.029,-.88+.078*s,2.063,-.88+.04*s,1.928)
    draw.stroke(white,.022,.028,-.88+.073*s,2.042,-.88,1.947)
  }
  characters.forEach((glyph,i)=>{
    for(const stroke of glyph){
      const p=j=>[-.31+i*.336+(stroke[j]-5)*.028,1.997+(5-stroke[j+1])*.028]
      for(let j=2;j<stroke.length;j+=2)draw.stroke(white,.025,.019,...p(j-2),...p(j))
    }
  })
}

export const canopyBays=[3.19,3.647,4.11,4.58,5.134,5.654,6.211]
export const canopyHeight=z=>2.109-.706*Math.max(0,5.134-z)
function station(b){
  const {box,quad,rod}=b,cx=4.445
  // Lifted entrance sill, dark canopy, louvres, paired descending handrails.
  for(let i=0;i<4;i++){
    const h=.071*(i+1),z=6.726-i*.157
    box(i%2?0xa6a297:0xbab7aa,cx,h/2,z,2.376,h,.156)
    box(steel,cx,h,z+.057,2.339,.012,.03)
  }
  box(iron,cx,.138,5.873,2.412,.274,.735)
  // The glazed roof descends towards the viaduct. Unlike the flat
  // entrance lintel, each bay has a different height at its two ends.
  const bays=canopyBays,top=canopyHeight
  const left=cx-1.206,right=cx+1.206
  box(ink,cx,.327,3.217,2.393,.645,.106)
  for(const z of bays)box(ink,cx,top(z),z,2.493,.082,.058)
  for(let j=1;j<bays.length;j++){
    const a=bays[j-1],d=bays[j],low=top(a),high=top(d)
    const A=[left,low,a],B=[right,low,a],C=[right,high,d],D=[left,high,d]
    quad(smoke,A,D,C,B);quad(ink,A,B,C,D)
    for(const x of [left,right]){
      const y=x===left?-1:1
      const corners=[[x,.297,a],[x,.297,d],[x,high,d],[x,low,a]]
      if(y===1)corners.reverse()
      quad(0x26363a,...corners)
      quad(0x203034,...corners.reverse())
      rod(ink,[x,low,a],[x,high,d],.076,4)
      rod(steel,[x,low+.063,a],[x,high+.063,d],.021,4)
      // Thin specular lines follow the edge of the glazing.
      rod(iron,[x+y*.021,.357,a],[x+y*.021,.357,d],.011,4)
    }
    for(const x of [cx-.603,cx,cx+.603])rod(iron,[x,low,a],[x,high,d],.024,4)
  }
  box(ink,cx,1.993,6.242,2.55,.414,.102)
  box(steel,cx,2.202,6.242,2.574,.032,.131)
  stationName(panel(b,cx,6.295))
  for(const s of S){
    const x=cx+s*1.206
    box(ink,x,.975,6.156,.113,1.948,.151)
    box(iron,x,.14,4.737,.207,.273,3.074)
    box(steel,x,.289,4.737,.239,.059,3.074)
    for(const z of bays){
      const h=top(z)
      box(ink,x,(h+.29)/2,z,.061,h-.29,.058)
      box(iron,x+s*.032,(h+.29)/2,z,.014,h-.29,.014)
    }
    const r=cx+s*.91
    rod(pale,[r,.874,6.147],[r,.348,3.576],.033,7)
    for(const z of [4.15,5.092,5.986])rod(steel,[r,.214,z],[r,.874-(6.147-z)*.204,z],.018,5)
    box(0xfff8de,cx+s*.745,1.971,5.635,.048,.038,.87)
    box(ink,cx+s*1.084,.587,6.078,.063,1.016,.165)
  }
  for(let i=0;i<8;i++)box(i%2?steel:iron,cx,.235-i*.029,5.478-i*.261,1.696,.053,.259)
  // The projecting A marker faces pedestrians approaching from the junction.
  const a=-.64,sign=panel(b,3.167,6.14,a)
  box(ink,3.167,1.646,6.14,.537,.609,.14,a)
  box(steel,3.167,1.952,6.14,.541,.029,.143,a)
  for(const s of S)sign.stroke(white,.077,.058,s*.127,1.521,0,1.854)
  sign(white,0,1.638,.167,.045,.081)
  sign(red,0,1.408,.443,.023,.083)
  box(iron,3.227,.912,6.087,.094,.858,.121)
  box(ink,3.162,.655,6.153,.556,.551,.105,a)
  sign(sky,0,.656,.483,.46,.081)
  sign(iron,0,.818,.466,.077,.088)
  for(let i=-1;i<=1;i++)sign(pale,-.022,.628+i*.097,.354-.036*i,.012,.088)
  sign.stroke(red,.09,.012,-.14,.48,.139,.785)
  for(let i=0;i<12;i++){
    const z=2.99+.77*i
    box(i%2?0x8c5a41:0x89553e,7.921,2.41,z,.192,4.81,.768)
    box(woodTone,7.803,2.416,z-.367,.088,4.829,.066)
  }
  box(ink,7.909,4.838,7.23,.226,.086,9.251)
  // Short galvanized hoops outside the cycle parking area.
  for(const z of [8.48,9.06,9.63,10.2,10.77,11.34,11.91]){
    for(const s of S)rod(steel,[3.49+s*.259,0,z],[3.49+s*.259,.527,z],.015,6)
    rod(steel,[3.231,.527,z],[3.749,.527,z],.015,6)
  }
  for(const s of S){
    const x=3.196+s*.114
    box(iron,x,.232,7.063,.201,.462,.214)
    box(s===1?0x425f62:0x38576c,x,.185,7.176,.173,.297,.019)
    box(ink,x,.395,7.176,.153,.058,.015)
    box(pale,x,.209,7.191,.071,.062,.011)
  }
  box(steel,3.196,.466,7.063,.474,.053,.276)
}

const woodTone=0x573e30
function depot(b){
  const {box,rod}=b
  box(0xc9c8ba,-7.442,1.747,7.194,4.43,3.47,8.917)
  box(iron,-7.429,3.517,7.196,4.578,.113,9.017)
  box(stone,-7.428,.202,7.193,4.484,.39,8.973)
  box(concrete,-4.807,1.977,7.259,.959,.145,8.861)
  box(iron,-4.313,1.988,7.26,.069,.081,8.87)
  const draw=panel(b,-5.213,7.199,PI/2)
  for(let j=-3;j<=3;j++){
    const u=j*1.195
    draw(iron,u,2.696,.815,.562)
    draw(glass,u,2.692,.715,.461,.015)
    draw(ink,u,2.703,.047,.543,.028)
    draw(steel,u,2.405,.896,.054,.031)
    draw(ink,u,.973,1.106,1.788)
    draw(smoke,u,.945,.966,1.691,.018)
    draw(0x23665f,u,1.535,.943,.197,.024)
    draw(pale,u,1.531,.563,.026,.031)
    draw(steel,u,.914,.04,1.61,.038)
    draw(0x63756e,u,.441,.91,.042,.042)
    draw(steel,u,.347,.594,.02,.037)
    for(const s of S)draw(pale,u+.056*s,.863,.013,.179,.057)
    if(j%2===0){
      box(0xb2b1a8,-4.417,.936,7.199-u,.151,1.872,.149)
      box(pale,-5.048,2.168,7.199-u,.284,.231,.435)
      for(let i=0;i<4;i++)draw(steel,u,2.093+.05*i,.364,.019,.32)
    }
  }
  for(const z of [3.286,6.817,10.404]){
    box(steel,-5.136,1.695,z,.079,3.323,.077)
    rod(steel,[-5.136,3.35,z],[-5.4,3.59,z],.039)
  }
  for(const z of [4.065,5.149,8.809,9.894]){
    box(iron,-4.352,1.872,z,.119,.044,.269)
    box(white,-4.352,1.845,z,.112,.023,.215)
  }
  // Short pedestrian rail in front of the waiting hall.
  for(const y of [.19,.527])box(iron,-3.075,y,7.274,.033,.031,8.13)
  for(let j=0;j<=32;j++)box(iron,-3.075,.313,3.21+j*.254,.022,j%8?.426:.599,.026)
}

function planting(b,detail){
  const {box,ball,rod}=b
  let seed=442
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  const greens=[0x344e32,0x46663a,0x57713c,0x719049,0x86994d]
  function tree(x,z,h,r,young=false){
    const m=h*.61
    b.drum(bark,x,m*.5,z,young?.019:.067,m,8,young?.012:.044)
    for(let j=0;j<5;j++){
      const a=j*2.38,dx=r*.52*Math.sin(a),dz=r*.52*Math.cos(a)
      const y=h*(.69+.141*rand())
      rod(bark,[x,m*(.73+rand()*.22),z],[x+dx,y,z+dz],young?.017:.046,4)
      if(detail){
        for(let k=0;k<3;k++){
          const q=a+k*2.1,d=r*(.14+rand()*.309)
          const end=[x+dx+d*Math.sin(q),y+h*(.03+rand()*.095),z+dz+d*Math.cos(q)]
          rod(bark,[x+dx*.82,y-.14,z+dz*.82],end,young?.006:.013,5)
          if(!young)rod(bark,end,[end[0]+.14,end[1]+.125,end[2]-.071],.007,4)
        }
        continue
      }
      const layer=young?.055:.127
      ball(greens[1+(rand()*3|0)],x+dx,y,z+dz,r*.584,h*layer,r*.578,7,4)
      ball(greens[2+(rand()*3|0)],x+dx*.879,y+h*layer,z+dz*.879,r*.453,h*layer*.823,r*.435,6,3)
      for(let k=0;k<13;k++){
        const t=rand()*PI*2,leaf=r*(.039+.059*rand())
        const f=rand()*1.4-.54,extent=r*.54*Math.sqrt(1-f*f)
        const u=x+dx+extent*Math.sin(t),v=z+dz+extent*Math.cos(t),w=y+h*layer*f
        const tone=greens[1+(rand()*4|0)]
        const l=[u-leaf,w,v],q=[u+leaf,w+.68*leaf,v],back=[u,w-.6*leaf,v-.91*leaf],tip=[u,w+.12*leaf,v+.921*leaf]
        b.quad(tone,l,tip,q,back)
        b.quad(tone,back,q,tip,l)
      }
    }
    if(young)for(const s of S)rod(woodTone,[x,.896,z],[x,.139,z+s*.329],.017,4)
  }
  tree(-3.735,4.392,3.81,1.094)
  tree(-3.788,7.817,2.78,.878)
  tree(-3.85,10.728,3.52,1.116)
  for(let j=0;j<4;j++)tree(6.815,3.951+j*2.147,3.576+rand()*.646,1.03)
  for(const z of [3.371,5.216,10.745])tree(2.781,z,2.41,.301,true)
  // Low dark-green fence between the flower bed and the side path.
  for(const y of [.276,.552])box(0x334a39,2.865,y,7.352,.017,.023,9.26)
  for(let j=0;j<98;j++){
    const z=2.77+j*.095
    rod(0x304938,[2.865,.149,z],[2.865,.614,z],j%7?.007:.014,4)
    rod(0x304938,[2.865,.614,z],[2.832,.655,z],.006,4)
  }
  for(const s of S){
    const x=s*2.649
    box(stone,x,.078,7.431,.526,.156,9.596)
    box(woodTone,x,.157,7.43,.479,.018,9.543)
    for(let j=0;j<37;j++){
      const z=2.803+j*.256,y=.227+.098*rand()
      const color=greens[rand()*3|0]
      if(!detail)ball(color,x,y,z,.226,.113+rand()*.064,.207,5,3)
      if(s===1)for(let i=0;i<2;i++){
        const u=x-.197+.304*rand(),v=z+.102*rand(),h=y+.15+.095*rand()
        rod(0x465d32,[u,.276,v],[u,h,v],.008,3)
        const side=i%2===0?1:-1
        b.tri(0x7f974c,[u-.023,h-.073,v],[u+.024,h-.061,v],[u+.092*side,h-.022,v+.03])
        const rose=[0xbb485f,0xd78996,0xfad8ce,0xb43a54][rand()*4|0]
        if(detail){
          for(let k=0;k<6;k++){
            const a=k*PI/3,d=.014+rand()*.011
            ball(k===0?0xe89b9a:rose,u+Math.cos(a)*d,h+rand()*.021,v+Math.sin(a)*d,.017,.019,.016,5,3)
          }
        }else ball(rose,u,h,v,.039,.035,.047,5,3)
      }
    }
  }
}

export function wujiang(detail=false){
  const b=atelier('wujiang')
  bridge(b)
  light(b,-1,10.06,3.03)
  light(b,1,3.742,3.548)
  signals(b)
  station(b)
  depot(b)
  planting(b,detail)
  return b.model()
}
