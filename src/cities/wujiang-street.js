import * as T from 'three'
import {canopyBays,canopyHeight} from './wujiang.js'
import {atelier} from '../landmarks.js'
import {rng} from '../ground.js'
import {baked} from '../baked.js'
import {parkedCycle} from '../vehicles.js'

// The panorama is a modelling reference only. All textures here are
// generated locally, including the aggregate in the asphalt and leaf sprays.
function texture(n,paint){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=n
  paint(canvas.getContext('2d'),n)
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  return map
}

export function environment(scene){
  const sky=new T.Mesh(new T.SphereGeometry(92,40,22),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,
    vertexShader:`varying vec3 direction;
      void main(){direction=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 direction;
      float hash(vec2 v){
        vec3 p=fract(vec3(v.xyx)*.1031); p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);
      }
      float noise(vec2 p){
        vec2 i=floor(p),u=fract(p);
        u=u*u*(3.-2.*u);
        return mix(mix(hash(i),hash(i+vec2(1.,0.)),u.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),u.x),u.y);
      }
      void main(){
        vec3 d=normalize(direction);
        float a=smoothstep(.0,.86,d.y);
        vec2 uv=d.xz*2.1/(max(.02,d.y)+.13);
        float n=noise(uv)*.56+noise(uv*2.3)*.25+noise(uv*4.7)*.12+noise(uv*10.6)*.07;
        vec3 color=mix(vec3(.83,.86,.91),vec3(.265,.486,.81),a);
        color=mix(color,vec3(.98,.97,.979),smoothstep(.29,.84,n)*.58);
        color+=vec3(.23,.185,.132)*pow(max(0.,dot(d,normalize(vec3(-.86,.63,-.59)))),3.);
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`
  }))
  sky.renderOrder=50
  scene.add(sky)
  scene.fog=new T.FogExp2(0xdae0ec,.0215)
  const sun=new T.DirectionalLight(0xfff2d9,2.03)
  sun.position.set(-12,20,-6)
  sun.target.position.set(0,0,6)
  sun.castShadow=true
  sun.shadow.mapSize.setScalar(innerWidth>740?2048:1024)
  Object.assign(sun.shadow.camera,{left:-14,right:14,top:14,bottom:-14,near:1,far:55})
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.normalBias=.009;sun.shadow.bias=-.00018
  scene.add(sun,sun.target,new T.HemisphereLight(0xe3edff,0xa1a1a4,1.83))
  return sun
}

export function masonry(){
  const mat=new T.MeshLambertMaterial({vertexColors:true})
  mat.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 wp;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      wp=(modelMatrix*vec4(position,1.)).xyz;`)
    s.fragmentShader=`varying vec3 wp;
      float grit(vec3 p){
        p=fract(p*.1031);p+=dot(p,p.zyx+33.33);return fract((p.x+p.y)*p.z);
      }
    `+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 paint=diffuseColor.rgb;
      float m=grit(floor(wp*105.))-.5;
      float foliage=step(.024,paint.g-max(paint.r,paint.b));
      float stone=step(abs(paint.b-paint.r),.065);
      float damp=smoothstep(-.14,.45,wp.y);
      float streak=grit(floor(wp*vec3(17.,.65,17.)))-.5;
      paint*=mix(.59,1.,damp)*(1.+m*.145+stone*streak*.075);
      paint*=mix(vec3(1.),vec3(.45,.57,.4)*(1.+m*.83),foliage);
      float glazing=step(.016,paint.b-paint.r)*step(.052,paint.g-paint.r)*step(paint.r,.279);
      vec3 eye=normalize(wp-cameraPosition);
      float glint=pow(1.-abs(eye.z),2.);
      paint+=vec3(.19,.27,.34)*glazing*(glint+.12)*smoothstep(.52,3.12,wp.y);
      diffuseColor.rgb=paint;
    `)
  }
  return mat
}

export function pavement(scene){
  const random=rng(214)
  const grain=texture(512,(c,n)=>{
    const pix=c.createImageData(n,n)
    for(let i=0;i<pix.data.length;i+=4){
      const k=106+32*(random()+random()+random()-1.5)+(random()<.014?44:0)
      pix.data.set([k,k,k+2,255],i)
    }
    c.putImageData(pix,0,0)
    for(let j=0;j<600;j++){
      c.fillStyle=j%3?'#35404321':'#e9e9e82e'
      c.fillRect(random()*n,random()*n,random()*4,random()*3)
    }
  })
  grain.wrapS=grain.wrapT=T.RepeatWrapping
  const mat=new T.MeshLambertMaterial({map:grain})
  mat.onBeforeCompile=s=>{
    s.vertexShader='varying vec2 road;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      road=(modelMatrix*vec4(position,1.)).xz;`)
    s.fragmentShader='varying vec2 road;\n'+s.fragmentShader.replace('#include <map_fragment>',`
      vec2 p=road;
      float x=abs(p.x),z=abs(p.y);
      vec3 dry=texture2D(map,p*.73).rgb;
      float variation=texture2D(map,p*.018).r-.147;
      vec3 asphalt=dry*vec3(.96,.955,1.01)*(1.+variation);
      float lane=abs(fract(p.x/1.16)-.5);
      asphalt*=1.-.12*(1.-smoothstep(.01,.15,abs(lane-.264)));
      asphalt*=.81+.19*smoothstep(.0,.26,abs(x-2.385));
      float edge=abs(x-2.284);
      float sides=step(2.38,x)*step(2.55,z);
      vec2 tiles=p*vec2(4.,2.5);
      tiles.x+=floor(tiles.y)*.5;
      vec2 seam=abs(fract(tiles)-.5);
      vec3 paving=vec3(.425,.417,.386)+dry*.36+variation*.59;
      paving*=1.-.33*smoothstep(.466,.495,max(seam.x,seam.y));
      float stripe=max(1.-smoothstep(.014,.023,edge),
        (1.-smoothstep(.011,.02,.58-1.16*lane))*step(x,2.08)*max(step(.38,fract(p.y*.36)),1.-step(10.,z)));
      stripe*=step(3.18,z);
      float crossing=(1.-smoothstep(.073,.09,abs(fract(p.x*3.)-.5)/3.))*step(2.05,z)*step(z,2.83);
      stripe=max(stripe,max(crossing,step(abs(z-3.12),.036))*step(x,2.28));
      if(x>2.6&&z<2.35)stripe=step(abs(z-1.15),.017)*step(.49,fract(x*.43));
      asphalt=mix(asphalt,dry*.69+vec3(.62,.6,.54),stripe*(.89+variation));
      vec3 pavement=mix(asphalt,paving,sides);
      pavement*=.66+.34*smoothstep(1.85,3.55,z);
      pavement*=1.-.42*exp(-5.*abs(x-2.66))*smoothstep(2.54,2.94,z);
      diffuseColor.rgb=pavement;
    `)
  }
  const slab=new T.Mesh(new T.PlaneGeometry(150,150),mat)
  slab.rotation.x=-Math.PI*.5;slab.position.y=-.002;slab.receiveShadow=true
  scene.add(slab)
  const b=atelier('路缘')
  for(const side of [-1,1]){
    for(const [start,end] of [[-39,-2.65],[2.65,37]]){
      for(let z=start;z<end;z+=.51){
        b.box(random()>.5?0xa59e8f:0xaaa69d,2.393*side,.033,z+.25,.09,.066,.505)
        if(z>12.22||z<0)b.box(0x4b5638,side*2.66,.096,z+.25,.449,.19,.514)
      }
    }
    for(let z=3.1;z<15;z+=2.6){
      b.box(0x2b2d32,side*2.281,.002,z,.112,.009,.223)
      for(let i=-3;i<=3;i++)b.box(0x67696a,side*2.281,.009,z+i*.029,.108,.007,.009)
    }
    if(side===1)for(let j=0;j<28;j++){
      const z=7.26+j*.236
      b.box(0xd2b575,4.57,.003,z,.232,.009,.232)
      for(let q=-2;q<=2;q++)b.box(0xdcc18c,4.57+q*.042,.012,z,.022,.012,.191)
    }
    // Let the bridge carry on beyond the neighbouring piers.
    for(const z of [-2.9,2.9]){
      b.box(0x939993,side*30,3.12,z,30,.48,.136)
      b.box(0xb1b8b5,side*30,3.845,z,30,.156,.093)
      for(let j=0;j<40;j++)b.box(0xacb4b3,side*(15+j*.75),3.57,z,.04,.66,.09)
    }
    b.box(0x717a7b,side*30,2.865,0,30,.439,5.805)
    for(const x of [20,27,34])b.box(0x999d9a,x*side,1.32,0,.646,2.69,2)
  }
  const kerb=new T.Mesh(baked(b.model()),masonry())
  kerb.scale.y=.72;kerb.castShadow=kerb.receiveShadow=true
  scene.add(kerb)
}

export function planting(scene){
  const rand=rng(353)
  // Sprays facing many directions keep perforated silhouettes as the
  // viewer passes the crown. Lighting is baked into the leaf colours.
  const map=texture(256,c=>{
    for(let k=0;k<31;k++){
      const a=rand()*6.28,x=128+Math.sin(a)*rand()*92,y=128+Math.cos(a)*rand()*91
      c.beginPath();c.strokeStyle='#514c2e';c.lineWidth=1.15
      c.moveTo(128,120);c.lineTo(x,y);c.stroke()
      for(let i=0;i<14;i++){
        const q=rand()*6.28,r=rand()*33
        c.beginPath();c.fillStyle='hsl(79, '+(12+rand()*27)+'%, '+(39+rand()*46)+'%)'
        c.ellipse(x+Math.sin(q)*r,y+Math.cos(q)*r,4+rand()*9,2+rand()*3,q-.8,0,Math.PI*2);c.fill()
      }
    }
  })
  const material=new T.MeshBasicMaterial({map,side:T.DoubleSide,alphaTest:.41})
  const sprays=[],dummy=new T.Object3D(),tint=new T.Color(),trunks=atelier('行道树')
  function crown(x,y,z,r,h,n,pale=false){
    for(let j=0;j<n;j++){
      const a=rand()*6.283,v=rand()*2-1,t=(.39+.54*rand())*Math.sqrt(1-v*v)
      dummy.position.set(x+t*r*Math.cos(a),y+v*h*.84,z+t*r*Math.sin(a))
      dummy.rotation.set(rand()*2.4-1.2,rand()*6.28,rand()*6.28)
      dummy.scale.setScalar((.43+rand()*.47)*r)
      dummy.updateMatrix()
      const bright=.59+.4*v+rand()*.336
      tint.setHex(pale?0x9daa5c:0x6e903e).multiplyScalar(bright)
      sprays.push([dummy.matrix.clone(),tint.clone()])
    }
  }
  for(const [x,y,z,r,h] of [[-3.73,2.08,4.39,1.14,.71],[-3.79,1.54,7.82,.85,.51],[-3.85,1.97,10.73,1.02,.81]]){
    crown(x,y,z,r,h,170,true)
    for(let i=0;i<9;i++){
      const a=i*2.4
      crown(x+.72*r*Math.cos(a),y+rand()*.61-.17,z+.71*r*Math.sin(a),.46*r,h*.61,37,i%3!==0)
    }
  }
  for(let i=0;i<5;i++){
    const z=3.91+i*2.14
    crown(6.74,2.01,z,1.28,.88,154,i%3===1)
    crown(6.73,1.08,z,.81,.9,79)
  }
  for(const z of [3.371,5.216,10.745])crown(2.781,1.441,z,.33,.311,53)
  for(const side of [-1,1]){
    for(let j=0;j<62;j++){
      const z=2.75+j*.154
      crown(side*2.65,.214,z,.207,.096,17)
      crown(side*2.56,.192,z,.141,.091,9,true)
    }
    for(let i=0;i<20;i++){
      const z=i<11?-4.3-i*2.18:13.25+(i-11)*2.4,x=side*(3.12+rand()*.47)
      const y=1.61+rand()*.86
      trunks.drum(0x564638,x,y/2,z,.067,y,6,.046)
      trunks.ball(0x314321,x,y,z,.87,.68,.81,8,5)
      crown(x,y,z,1.19,.83,64,i%4===0)
    }
  }
  for(let j=0;j<16;j++){
    const z=3.14+j*.178
    crown(3.116,.295,z,.207,.27,32,j%7===0)
  }
  // Groundcover along the access road and beneath the distant skyline.
  for(const side of [-1,1])for(let i=0;i<15;i++){
    const x=side*(7.5+2.03*i)
    for(const z of [-3.48,3.41]){
      if(z>0&&Math.abs(x)<10)continue
      trunks.drum(0x564638,x,.859,z,.08,1.73,7,.054)
      crown(x,1.786,z,1.08,.811,37)
    }
  }
  const leaves=new T.InstancedMesh(new T.PlaneGeometry(),material,sprays.length)
  sprays.forEach(([m,c],i)=>{leaves.setMatrixAt(i,m);leaves.setColorAt(i,c)})
  const tree=new T.Mesh(baked(trunks.model()),masonry())
  tree.castShadow=tree.receiveShadow=true
  scene.add(tree,leaves)
}

export function parking(scene){
  const rand=rng(438),bike=parkedCycle(),d=new T.Object3D()
  const colors=[0xadb1b4,0x74352c,0x464952,0x676778,0xddd7c4,0x396979,0x434345]
  const poses=[]
  for(let i=0;i<19;i++){
    d.position.set(3.476+rand()*.089,0,8.731+i*.286)
    d.rotation.set(0,1.14+rand()*.493,rand()*.09)
    d.scale.setScalar(.222+rand()*.024)
    d.updateMatrix()
    poses.push(d.matrix.clone())
  }
  bike.updateMatrixWorld()
  bike.traverse(obj=>{
    if(!obj.isMesh)return
    const mesh=new T.InstancedMesh(obj.geometry,obj.material,poses.length)
    poses.forEach((pose,i)=>{
      mesh.setMatrixAt(i,pose.clone().multiply(obj.matrixWorld))
      if(obj.name==='frame')mesh.setColorAt(i,new T.Color(colors[i%colors.length]).multiplyScalar(1.6))
    })
    mesh.castShadow=mesh.receiveShadow=true;scene.add(mesh)
  })
}

// A single, small reflection capture on entry. Moving the camera changes
// the reflection vector, with no second street render during walking.
export function glazing(scene,renderer){
  const probe=new T.WebGLCubeRenderTarget(128,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
  const camera=new T.CubeCamera(.047,78,probe)
  camera.position.set(3.155,.943,5.14)
  camera.update(renderer,scene)
  renderer.shadowMap.needsUpdate=true
  const b=atelier('站口玻璃'),x=3.224
  for(let j=1;j<canopyBays.length;j++){
    const a=canopyBays[j-1]+.027,d=canopyBays[j]-.027
    b.quad(0x273436,[x,.311,a],[x,.311,d],[x,canopyHeight(d)-.041,d],[x,canopyHeight(a)-.041,a])
  }
  const mesh=new T.Mesh(baked(b.model()),new T.MeshBasicMaterial({
    color:0x15272c,combine:T.MixOperation,envMap:probe.texture,reflectivity:.246,side:T.DoubleSide
  }))
  mesh.scale.y=.72
  scene.add(mesh)
  return probe
}
