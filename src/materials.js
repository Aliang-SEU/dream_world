import * as T from 'three'

// A single instanced material for architecture and vegetation. World-space
// grain keeps surfaces continuous across independently modelled walls.
export function streetMaterial(){
 const m=new T.MeshLambertMaterial({vertexColors:true})
 const night={value:0}
 m.userData.night=night
 m.onBeforeCompile=shader=>{
   shader.uniforms.uNight=night
   shader.vertexShader='varying vec3 sitePos;\n'+shader.vertexShader.replace('#include <project_vertex>',`
     sitePos = (modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
     #include <project_vertex>
   `)
   shader.fragmentShader=`
     varying vec3 sitePos;
     uniform float uNight;
     float grain(vec2 p) {
       vec3 p3 = fract(vec3(p.xyx) * .1031);
       p3 += dot(p3, p3.yzx + 33.33);
       return fract((p3.x + p3.y) * p3.z);
     }
   `+shader.fragmentShader.replace('#include <color_fragment>',`
     #include <color_fragment>
     vec3 paint=diffuseColor.rgb;
     vec2 planar=sitePos.xz+sitePos.y*vec2(.37,.85);
     float variance=grain(floor(planar*48.))-.5;
     float broad=grain(floor(planar*2.))-.5;
     float ao=mix(.56,1.,smoothstep(-.1,1.1,sitePos.y));
     float glass=step(.021,paint.b-paint.r)*step(.045,paint.g-paint.r)*step(paint.r,.42);
     float foliage=step(.02,paint.g-paint.b)*step(.025,paint.g-paint.r);
     float luma=dot(paint,vec3(.24,.65,.11));
     paint=mix(paint,vec3(luma),.21);
     paint*=1.+variance*.19+broad*.043;
     paint*=mix(vec3(1.),vec3(.90,.93,.84),foliage);
     float pane = grain(floor(vec2(sitePos.x+sitePos.z,sitePos.y)*vec2(1.,.81)));
     vec3 reflected=mix(vec3(.055,.083,.106),vec3(.46,.58,.64),smoothstep(.3,9.,sitePos.y));
     paint=mix(paint,reflected*(.47+.48*pane),glass*.55);
     diffuseColor.rgb=paint*ao;
   `).replace('#include <opaque_fragment>',`
     float warm=glass*step(.56,pane);
     outgoingLight+=uNight*(warm*vec3(.76,.46,.17)+step(.84,diffuseColor.r)*vec3(.16,.087,.02));
     #include <opaque_fragment>
   `)
 }
 return m
}

export function contactShadows(instances){
 const geom=new T.PlaneGeometry(2,2);geom.rotateX(-Math.PI/2)
 const mat=new T.ShaderMaterial({
   transparent:true,depthWrite:false,
   vertexShader:'varying vec2 xy;void main(){xy=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',
   fragmentShader:'varying vec2 xy;void main(){float d=dot(xy,xy);gl_FragColor=vec4(.035,.048,.037,.39*pow(max(0.,1.-d),2.));}'
 })
 const mesh=new T.InstancedMesh(geom,mat,instances.length)
 instances.forEach(([x,z,w,d],i)=>{
   const m=new T.Matrix4().makeScale(w,1,d);m.setPosition(x,.003,z);mesh.setMatrixAt(i,m)
 })
 return mesh
}
