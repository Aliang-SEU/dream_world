import * as T from 'three'

// One locally painted atlas and one draw per object. Artwork is shared
// between the matching panels, steps and rails, even at steep view angles.
function atlas(){
  const canvas=document.createElement('canvas')
  canvas.width=1024;canvas.height=512
  const c=canvas.getContext('2d'),positions=[],uv=[],indices=[]
  function tile(x,y,w,h,paint){
    c.save();c.translate(x,y)
    c.beginPath();c.rect(0,0,w,h);c.clip()
    paint(c,w,h);c.restore()
    return (a,b,d,e)=>{
      const i=positions.length/3
      positions.push(...a,...b,...d,...e)
      const l=(x+.5)/1024,r=(x+w-.5)/1024,t=1-(y+.5)/512,f=1-(y+h-.5)/512
      uv.push(l,f,r,f,r,t,l,t)
      indices.push(i,i+1,i+2,i,i+2,i+3)
    }
  }
  function finish(parent,name){
    const map=new T.CanvasTexture(canvas)
    map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    g.setIndex(indices)
    const mesh=new T.Mesh(g,new T.MeshBasicMaterial({map,alphaTest:.42}))
    mesh.name=name;parent.add(mesh)
    return mesh
  }
  return {tile,finish}
}
function rect(c,color,x,y,w,h){
  c.fillStyle=color;c.fillRect(x,y,w,h)
}
function label(c,text,x,y,size,color='#f5f6f2',weight=600){
  c.textBaseline='middle';c.textAlign='center'
  c.font=weight+' '+size+'px "PingFang SC","Microsoft YaHei",sans-serif'
  c.fillStyle=color;c.fillText(text,x,y)
}
function gradient(c,x,y,...colors){
  const g=c.createLinearGradient(0,0,x,y)
  colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v))
  return g
}
function bottle(c,x,y,s,a){
  c.save();c.translate(x,y);c.rotate(a);c.scale(s,s)
  rect(c,'#206751',-27,-137,54,19)
  c.beginPath();c.moveTo(-24,-118)
  c.bezierCurveTo(-25,-90,-54,-98,-54,-54)
  c.lineTo(-54,112);c.quadraticCurveTo(-54,122,-41,122)
  c.lineTo(41,122);c.quadraticCurveTo(54,122,54,112)
  c.lineTo(54,-54);c.bezierCurveTo(54,-98,25,-90,24,-118)
  c.closePath()
  c.translate(-54,0)
  c.fillStyle=gradient(c,108,0,'#89979c','#d9e0e1','#eef0e9','#ccd2ca','#778484')
  c.fill();c.clip()
  for(let i=-120;i<122;i+=15)rect(c,'#354b512f',0,i,108,3)
  rect(c,gradient(c,108,0,'#123b36','#226651','#124033','#152f2a'),0,-48,108,106)
  rect(c,'#ecd899',0,-39,108,2);rect(c,'#ecd899',0,48,108,2)
  label(c,'春 茶',54,1,32)
  label(c,'GREEN TEA',54,29,10,'#dacda5')
  rect(c,'#ffffff20',9,-132,8,244)
  c.restore()
}
function leaf(c,x,y,s,a){
  c.save();c.translate(x,y);c.rotate(a);c.scale(s,s)
  c.fillStyle='#94ad54';c.beginPath();c.moveTo(0,0)
  c.quadraticCurveTo(8,-22,46,-14);c.quadraticCurveTo(26,8,0,0);c.fill()
  c.fillStyle='#496f3e';c.lineTo(46,-14);c.quadraticCurveTo(26,8,0,0);c.fill('evenodd')
  c.restore()
}
function rear(c,w,h){
  rect(c,gradient(c,0,h,'#204f3e','#285f3d','#154538'),0,0,w,h)
  leaf(c,95,68,1.6,-.55);leaf(c,393,196,1.7,.26);leaf(c,382,209,1.2,.81)
  bottle(c,322,125,1.2,-.38)
  bottle(c,184,162,1.78,.42)
  rect(c,'#122b3570',0,64,w,3)
  label(c,'杭州公交',419,40,26,'#cfdbd8')
  // Leave the independently animated rear lights and number plate visible.
  for(const x of [0,429])c.clearRect(x,200,91,117)
  c.clearRect(193,299,134,26)
}
function side(c,w,h){
  rect(c,gradient(c,0,h,'#ad482d','#e29442','#c36432','#9e422b'),0,0,w,h)
  for(const x of [66,188,281,611,780]){
    c.fillStyle='#ffcb776b';c.beginPath();c.arc(x,58,42,0,Math.PI*2);c.fill()
  }
  bottle(c,120,56,.93,1.04);bottle(c,550,53,.49,.41)
  leaf(c,220,16,1.49,.52);leaf(c,621,47,1.09,-.67)
  label(c,'春  茶',282,56,34);label(c,'一口江南',701,48,36)
  for(const x of [206,450,646,817])rect(c,'#502a252e',x,0,1.5,h)
  // The two passenger doors, wheel arches and rear ventilation slots are modelled.
  for(const z of [-.4195,2.0975])c.clearRect((z+2.56-.392)*w/5.12,0,.784*w/5.12,h)
  for(const z of [-1.718,1.642]){
    c.beginPath();c.ellipse((z+2.56)*w/5.12,h,74,37,0,0,Math.PI*2)
    c.fillStyle='#000';c.globalCompositeOperation='destination-out';c.fill()
  }
  c.clearRect(4,46,87,39)
}

export function dressBus(obj){
  if(obj.getObjectByName('wujiang-bus-art'))return
  const {tile,finish}=atlas()
  // Rear faces local -Z. Printed left-to-right is local -X.
  function back(panel,x,y,z,w,h){
    panel([x+w/2,y,z],[x-w/2,y,z],[x-w/2,y+h,z],[x+w/2,y+h,z])
  }
  back(tile(8,8,520,320,rear),0,.492,-2.734,1.936,1.018)
  back(tile(551,8,450,90,(c,w,h)=>{
    rect(c,'#152125',0,0,w,h)
    c.shadowColor='#fd352b';c.shadowBlur=9
    label(c,'婺 江 路',w/2,47,68,'#ff483b',700)
    c.shadowBlur=0
    for(let x=0;x<w;x+=6)rect(c,'#18151855',x,0,1,h)
    for(let y=0;y<h;y+=6)rect(c,'#18151855',0,y,w,1)
  }),0,1.745,-2.735,1.282,.218)
  back(tile(551,118,280,92,(c,w,h)=>{
    rect(c,'#256551',0,0,w,h)
    rect(c,'#9ccb9c',4,4,w-8,h-8);rect(c,'#f9c853',4,4,61,h-8)
    label(c,'浙A·06286D',140,47,45,'#19352e',700)
  }),0,.421,-2.753,.401,.119)
  const stripe=tile(8,382,996,92,side)
  stripe([-1.053,.407,-2.56],[-1.053,.407,2.56],[-1.053,1.078,2.56],[-1.053,1.078,-2.56])
  const corner=tile(862,119,64,92,(c,w,h)=>{
    rect(c,gradient(c,w,0,'#1f513a','#154736','#973d26','#c46833'),0,0,w,h)
  })
  corner([-.968,.492,-2.734],[-1.053,.407,-2.56],[-1.053,1.078,-2.56],[-.968,1.078,-2.734])
  const trim=tile(953,118,44,92,(c,w,h)=>rect(c,'#1b4e39',0,0,w,h))
  back(trim,0,1.98,-2.712,1.934,.088)
  for(const s of [-1,1])back(trim,s*.934,1.508,-2.734,.071,.479)
  trim([-.968,1.078,-2.734],[-1.053,1.078,-2.56],[-1.053,2.028,-2.56],[-.968,2.066,-2.734])
  const mesh=finish(obj,'wujiang-bus-art')
  mesh.material.color.setHex(0xdddce1)
  // Traffic actors are detached before scene disposal because their base
  // models are cached. This particular vehicle owns its decal resources.
  obj.addEventListener('removed',function release(){
    obj.removeEventListener('removed',release)
    mesh.removeFromParent();mesh.geometry.dispose()
    mesh.material.map.dispose();mesh.material.dispose()
  })
}

function stationName(c,w,h){
  rect(c,gradient(c,0,h,'#202d34','#141e23'),0,0,w,h)
  rect(c,'#b42c38',105,15,83,83)
  c.fillStyle='#f6f8f7';c.beginPath();c.moveTo(115,32)
  for(const [x,y] of [[126,32],[146,53],[167,32],[178,32],[165,79],[152,79],[159,57],[146,71],[133,57],[140,79],[127,79]])c.lineTo(x,y)
  c.fill()
  label(c,'婺  江  路',500,40,67)
  label(c,'Wujiang Road',500,91,29,'#ebeeea',500)
  rect(c,'#a92740',749,24,153,64)
  label(c,'1号线',825,45,33);label(c,'Line 1',825,75,19)
}
function guide(c,w,h){
  rect(c,'#d9dedc',0,0,w,h)
  rect(c,'#22353c',0,0,w,44)
  label(c,'A 口   周边示意图',w/2,24,24)
  for(let i=0;i<3;i++){
    rect(c,'#f6f5ec',54+129*i,45,6,h)
    rect(c,'#f6f5ec',0,76+82*i,w,6)
  }
  rect(c,'#96b798',10,91,44,56);rect(c,'#a6bf9b',203,179,68,42)
  rect(c,'#f8f6e8',0,115,w,31);rect(c,'#f8f6e8',126,45,32,h)
  rect(c,'#d6b874',0,139,w,6)
  c.lineWidth=8;c.strokeStyle='#bd3751'
  c.beginPath();c.moveTo(47,h);c.lineTo(227,45);c.stroke()
  c.fillStyle='#b82135';c.beginPath();c.arc(176,100,14,0,Math.PI*2);c.fill()
  label(c,'A',176,101,19);label(c,'婺江路',270,128,19,'#3c4e57')
  label(c,'秋',142,199,19,'#3c4e57');label(c,'涛',142,221,19,'#3c4e57')
  label(c,'路',142,242,19,'#3c4e57')
  label(c,'●  所在位置',290,87,18,'#a52c41')
}
function lightbox(c,w,h){
  rect(c,'#0f161b',0,0,w,h)
  rect(c,'#35434a',6,6,w-12,h-12)
  rect(c,'#b6273a',22,21,90,75)
  label(c,'1',67,62,65);label(c,'进 站',258,49,48)
  label(c,'Entrance',258,87,22,'#cdd9da')
  label(c,'↓',458,56,74)
  rect(c,'#cfdad5',22,119,478,3)
  label(c,'城站    —    婺江路    —    近江',262,149,25,'#f3f4e7')
}

export function dressStation(scene){
  if(scene.getObjectByName('wujiang-station-art'))return
  const {tile,finish}=atlas(),cx=4.445
  function front(panel,x,y,z,w,h,angle=0){
    const a=Math.cos(angle)*w/2,b=-Math.sin(angle)*w/2
    panel([x-a,y,z-b],[x+a,y,z+b],[x+a,y+h,z+b],[x-a,y+h,z-b])
  }
  front(tile(8,8,1000,112,stationName),cx,1.796,6.327,2.534,.392)
  const a=-.64
  front(tile(8,139,382,263,guide),3.167+Math.sin(a)*.106,.424,6.14+Math.cos(a)*.106,.484,.463,a)
  front(tile(418,139,522,177,lightbox),cx,.62,4.06,1.291,.59)
  // The lightbox spans between the sidewalls below the pitched roof.
  const steel=tile(958,213,46,64,(c,w,h)=>{
    rect(c,gradient(c,0,h,'#454f54','#253036','#1c282e'),0,0,w,h)
  })
  front(steel,cx,.602,4.049,1.326,.626)
  front(steel,cx,.602,3.967,1.326,.626,Math.PI)
  for(const y of [.72,1.052])front(steel,cx,y,4.005,2.354,.074)
  for(const s of [-1,1])front(steel,cx+s*.663,.602,4.008,.082,.626,s*Math.PI/2)
  steel([cx-.663,1.228,4.049],[cx+.663,1.228,4.049],[cx+.663,1.228,3.967],[cx-.663,1.228,3.967])
  const rail=tile(418,337,522,72,(c,w,h)=>{
    rect(c,gradient(c,0,h,'#afbcbd','#495d62','#283b43','#6b797a'),0,0,w,h)
    for(let i=0;i<=w;i+=130)rect(c,'#1c3138',i,0,2,h)
    rect(c,'#d6d3cd',0,2,w,2);rect(c,'#9cabae',0,h-8,w,2)
  })
  const lamp=tile(958,141,46,46,(c,w,h)=>rect(c,'#fff7e3',0,0,w,h))
  for(const s of [-1,1]){
    const x=cx+s*.895
    const near=[[x,.287,6.136],[x,.8,6.136]],far=[[x,.04,3.59],[x,.292,3.59]]
    const [l,r]=s===1?[far,near]:[near,far]
    rail(l[0],r[0],r[1],l[1])
    const u=cx+s*.745
    lamp([u-.023,1.948,5.2],[u+.023,1.948,5.2],[u+.023,1.948,6.07],[u-.023,1.948,6.07])
  }
  const stripe=tile(8,447,1000,31,(c,w,h)=>{
    rect(c,'#292d2d',0,0,w,h)
    rect(c,'#e4b348',0,4,w,16)
    for(let u=0;u<w;u+=50){
      c.fillStyle='#48443c';c.beginPath();c.moveTo(u,4)
      c.lineTo(u+18,4);c.lineTo(u+9,20);c.lineTo(u-9,20);c.fill()
    }
  })
  for(let i=0;i<4;i++){
    const y=.071*(i+1),z=6.726-i*.157
    front(stripe,cx,y-.032,z+.08,2.346,.031)
    stripe([cx-1.173,y+.008,z+.077],[cx+1.173,y+.008,z+.077],
      [cx+1.173,y+.008,z+.033],[cx-1.173,y+.008,z+.033])
  }
  finish(scene,'wujiang-station-art').scale.y=.72
}
