import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {makeLandmarks} from './landmarks.js'
import {makePeople} from './people.js'
import {clamp,geo,height,sample,line,edges,zones,nearest,gapEdges,blockageAt} from './routes.js'
import {rng,MAX,status} from './model.js'
const L=geo.L, TAU=Math.PI*2, V=T.Vector3
const w=588,h=678
const palette={water:'#407f9a',river:'#416b85',park:'#538478',path:'#a2acb1',pave:'#939bab',base:'#606d84',road:'#505c72'}
function trace(g,p){
  g.beginPath()
  for(const [x,z] of p)g.lineTo(x,z)
}
function fill(g,a,col){g.fillStyle=col;for(let p of a){trace(g,p);g.fill()}}
function draw(g,a,col,s){g.strokeStyle=col;g.lineWidth=s;for(let p of a){trace(g,p);g.stroke()}}
function surface(g){
  g.fillStyle=palette.base;g.fillRect(-225,-39,w,h)
  g.lineCap='round';g.lineJoin='round'
  fill(g,L.park,palette.park);fill(g,L.golf,'#698d79');fill(g,L.beach,'#ceb792');fill(g,L.sea,palette.water)
  draw(g,L.road,'#a0a3ab',11);draw(g,L.road,palette.road,8);g.setLineDash([3,4]);draw(g,L.road,'#838896',.13);g.setLineDash([])
  draw(g,L.ped,palette.pave,10);fill(g,L.pave,palette.pave);draw(g,L.path,palette.path,2.4)
  draw(g,L.steps,'#d0beab',2);draw(g,L.water,palette.river,5.4);draw(g,L.water,'#4287a0',4.1)
  draw(g,L.bridge,'#dbba93',3.3);fill(g,L.pier,'#947361')
  for(const e of edges){
    draw(g,[e.pts],e.zone>4?'#d3c9b6':'#aaa9ac',e.w+.68)
    draw(g,[e.pts],e.zone>4?'#b5b4b0':'#9ea2ab',e.w+.3)
  }
}
function texture(){
  const can=document.createElement('canvas');can.width=2940;can.height=3390
  const g=can.getContext('2d');g.scale(5,5);g.translate(225,39);surface(g)
  g.save();g.beginPath()
  for(let e of edges.slice(0,8)){for(let p of e.parts){let wid=e.w*.5
    g.moveTo(p.x-p.dz*wid,p.z+p.dx*wid)
    g.lineTo(p.x+p.r*p.dx-p.dz*wid,p.z+p.r*p.dz+p.dx*wid)
    g.lineTo(p.x+p.r*p.dx+p.dz*wid,p.z+p.r*p.dz-p.dx*wid)
    g.lineTo(p.x+p.dz*wid,p.z-p.dx*wid);g.closePath()
  }}
  g.clip();g.translate(-58,99);g.rotate(.46)
  g.fillStyle='#88909e'
  for(let j=-130;j<115;j++)g.fillRect(-130,j*.9,260,.1)
  for(let i=-80;i<=80;i++)g.fillRect(i*1.8,-140,.085,260)
  g.restore()
  function glow(x,z,r,col,end){
    let f=g.createRadialGradient(x,z,0,x,z,r)
    f.addColorStop(0,col);f.addColorStop(1,end);g.fillStyle=f;g.fillRect(x-r,z-r,r*2,r*2)
  }
  for(let b of L.band){const p=line(b);for(let i=1;i<p.l;i+=4){const a=sample(p,i);glow(a.x,a.z,6,'#ffbf69e8','#ffca7000')}}
  for(const [x,z] of Object.values(geo.markers))glow(x,z,10,'#ffc680c0','#ffcb8200')
  for(let e of edges){for(let i=6;i<e.l;i+=13){let a=sample(e,i,e.w*.58);glow(a.x,a.z,5,'#ffe4b493','#ffba8100')}}
  draw(g,L.band,'#413945',2.5)
  const tex=new T.CanvasTexture(can);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
  return tex
}
function terrain(scene){
  let geoM=new T.PlaneGeometry(w,h,294,339);geoM.rotateX(-Math.PI/2)
  geoM.translate(69,0,300)
  const v=geoM.attributes.position
  for(let i=0;i<v.count;i++)v.setY(i,height(v.getX(i),v.getZ(i)))
  geoM.computeVertexNormals()
  const mat=new T.MeshStandardMaterial({map:texture(),roughness:1})
  scene.add(new T.Mesh(geoM,mat))
}
function integratedParts(root){
  // Bake component transforms and colours once. Each prototype needs at most two draws.
  root.updateMatrixWorld(true)
  const result=[[],[]]
  root.traverse(o=>{
    if(!o.isMesh)return
    const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone()
    g.applyMatrix4(o.matrixWorld)
    for(let k in g.attributes)if(k!=='normal'&&k!=='position')g.deleteAttribute(k)
    const count=g.attributes.position.count,attr=new T.BufferAttribute(new Float32Array(count*3),3)
    const c=o.material.color
    for(let i=0;i<count;i++)attr.setXYZ(i,c.r,c.g,c.b)
    g.setAttribute('color',attr)
    result[o.material.isMeshBasicMaterial?1:0].push(g)
  })
  return result.map(group=>group.length?mergeGeometries(group):null)
}
function inside(p,x,z){
  let hit=false
  for(let i=0,j=p.length-1;i<p.length;j=i++){
    let a=p[i],b=p[j]
    if((a[1]>z)!=(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])hit=!hit
  }
  return hit
}
function buildings(scene,place){
  let rand=rng(412),geos=[],windows=[],trim=[]
  const lamp=new T.BoxGeometry(1,1,1),mat=new T.MeshBasicMaterial({color:'#ffe0a1'}),dummy=new T.Object3D()
  function box(x,y,z,yaw,sx,sy,sz,group){
    dummy.position.set(x,y,z);dummy.rotation.y=yaw;dummy.scale.set(sx,sy,sz);dummy.updateMatrix();group.push(dummy.matrix.clone())
  }
  const colors=['#777b91','#868397','#848092','#938a93','#807788','#8b8c9d','#77768c']
  for(const p of [...L.build,...L.key.filter((p,i)=>i!==2)]){
    if(p.length<4)continue
    let x=0,z=0
    for(const a of p){x+=a[0];z+=a[1]}
    x/=p.length;z/=p.length
    let bobby=p===L.key[1],hgt=bobby?13.6:7+Math.floor(rand()*4)*3
    let base=Math.min(...p.map(([x,z])=>height(x,z)))-1.5
    let top=height(x,z)+hgt
    const s=new T.Shape(p.map(a=>new T.Vector2(a[0],-a[1])))
    let geo=new T.ExtrudeGeometry(s,{depth:Math.max(3,top-base),bevelEnabled:false})
    geo.rotateX(-Math.PI/2);geo.translate(0,base,0)
    geo.deleteAttribute('uv')
    const count=geo.attributes.position.count,attr=new T.BufferAttribute(new Float32Array(count*3),3)
    const c=new T.Color(bobby?'#d7c6b4':colors[Math.floor(rand()*colors.length)])
    const roof=new T.Color('#67748b')
    for(let i=0;i<count;i++){const d=geo.attributes.normal.getY(i)>.9?roof:c;attr.setXYZ(i,d.r,d.g,d.b)}
    geo.setAttribute('color',attr);geos.push(geo)
    if(Math.min(Math.hypot(x+57,z-95),Math.hypot(x-140,z-300),Math.hypot(x-220,z-475))<172){
      const pp=line(p)
      for(const seg of pp.parts){
        if(seg.r<4)continue
        let {dx,dz,x,z,r}=seg,yaw=-Math.atan2(dz,dx)
        box(x+r*dx/2,top-.32,z+r*dz/2,yaw,r,.31,.36,trim)
        for(let s=1.5;s<r-1;s+=3.2){
          const u=x+s*dx,v=z+s*dz
          for(let y=top-2.25;y>top-hgt+1.6;y-=3.35)if(rand()<.48)box(u,y,v,yaw,1.3,1.5,.08,windows)
        }
      }
    }
  }
  scene.add(new T.Mesh(mergeGeometries(geos),new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide})))
  for(let g of [windows,trim]){
    const m=new T.InstancedMesh(lamp,g===windows?mat:new T.MeshStandardMaterial({color:'#b7b0a9'}),g.length)
    g.forEach((a,i)=>m.setMatrixAt(i,a));scene.add(m)
  }
}
function landmarks(scene){
  let models=makeLandmarks(),groups={},dummy=new T.Object3D(),rand=rng(438)
  const basic=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}),std=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.89})
  function put(id,x,z,angle=0,scale=1,y=height(x,z)-.02){
    dummy.position.set(x,y,z);dummy.rotation.y=angle
    if(Array.isArray(scale))dummy.scale.set(...scale);else dummy.scale.setScalar(scale)
    dummy.updateMatrix();(groups[id]??=[]).push(dummy.matrix.clone())
  }
  buildings(scene,put)
  const coords=[
    ['bobby',-107.35,103.1,2.36],['lodge',-56,73.8,.58],['stage',-93,90,-.14],['boothTree',-32,78,-.03],
    ['tree',-57.2,87.9,0,1.12],['cafe',-76.7,79.3,0],['arch',-56.7,109.9,.58,.96],
    ['rink',43,180.8,-.59],['workshop',155,266,-.92],['wheel',212,499,-.44],
    ['tree',-23,142,0,1.55],['tree',64,214,0,.82],['tree',93,235,0,1.1],['tree',201,363,0,1.3],
    ['tree',154,292,0,.95],['tree',214,523,0,1],['hut',181,306,-.97],['hut',185,311,-.97],
    ['hut',193,326,-.96],['hut',197,331,-.96],['hut',85,221,-.67],['hut',121,237,-.42]]
  for(let a of coords)put(...a)
  for(let [i,b] of L.band.entries()){
    const p=line(b),n=Math.floor(p.l/3.9)
    for(let j=0;j<n;j++){
      let a=sample(p,(j+.5)*p.l/n)
      if(Math.hypot(a.x+56.7,a.z-109.9)<4.65)continue
      let side=[1,1,-1,-1,-1,-1,-1][i]
      let rot=Math.atan2(-a.dz*side,a.dx*side)
      if(i===4&&a.z<95&&a.x<-45){a.x+=.32;a.z+=.93}
      if(i===4&&a.z>101)a.x+=.71
      put('hut',a.x,a.z,rot,[.98,.96+rand()*.12,1])
    }
  }
  for(let s=7;s<30;s+=2.05){let a=sample(edges[8],s);put('tunnel',a.x,a.z,Math.atan2(a.dx,a.dz))}
  for(let e of edges){
    for(let s=6;s<e.l;s+=13){
      let p=sample(e,s,(e.w*.5+.54)*(e.id%2?-1:1))
      if(nearest(p.x,p.z).dist>e.w*.43)put('lamp',p.x,p.z)
    }
  }
  for(let i=0;i<4;i++)for(let j=0;j<7;j++){
    if(j===0&&i%2||j===6&&!(i%2))continue
    put('pine',96+i*3.7+j*.7,210+j*2.2-i*1.25,rand(),.58)
  }
  for(let i=0;i<2500;i++){
    let x=-125+rand()*424,z=116+rand()*385
    if(!L.park.some(b=>inside(b,x,z)))continue
    if(nearest(x,z).dist<5.7||Math.hypot((x-43)*.75,z-181)<26||L.golf.some(b=>inside(b,x,z)))continue
    if(Object.values(geo.markers).some(([a,b])=>Math.hypot(a-x,b-z)<10))continue
    if([L.water,L.path].some(lines=>lines.some(p=>p.some(([u,v])=>Math.hypot(u-x,v-z)<4))))continue
    put('pine',x,z,rand()*TAU,.66+rand()*1.39)
  }
  for(let [x,z] of [[-95,82],[-97,85],[-66,76],[-60,82],[-45,79],[-103,117],[-72,116],[-41,102],[-33,101],[-23,100],[-89,82],[-83,89],[-27,80],[-14,84],[-114,72],[-110,78],[-120,92]])put('pine',x,z,rand()*TAU,.83+rand()*.58)
  for(let [id,ms] of Object.entries(groups)){
    integratedParts(models[id]).forEach((geo,i)=>{
      if(!geo)return
      const m=new T.InstancedMesh(geo,i?basic:std,ms.length)
      ms.forEach((mx,j)=>m.setMatrixAt(j,mx))
      scene.add(m)
    })
  }
  // Festoon cables and small amber lights over the pedestrian streets.
  let pts=[],lights=[],wires=[]
  function fest(a,b,h,sag){
    let l=Math.hypot(b.x-a.x,b.z-a.z),n=Math.ceil(l/.76)
    for(let i=0;i<=n;i++){
      let t=i/n
      const p=new V(a.x+t*(b.x-a.x),h-4*t*(1-t)*sag,a.z+t*(b.z-a.z))
      if(i)wires.push(pts.at(-1),p)
      pts.push(p);lights.push(p)
    }
  }
  for(let e of edges.slice(0,7))for(let i=4;i<e.l;i+=9.2){
    let a=sample(e,i,e.w*.5+2),b=sample(e,i,-e.w*.5-2)
    fest(a,b,height(a.x,a.z)+6.2,1.4)
  }
  for(let i=0;i<10;i++){
    let a={x:-57.2,z:87.9},b={x:a.x+Math.cos(i*.628)*18,z:a.z+Math.sin(i*.628)*17}
    fest(a,b,16.2,2.35)
  }
  scene.add(new T.LineSegments(new T.BufferGeometry().setFromPoints(wires),new T.LineBasicMaterial({color:0x3d4154,transparent:true,opacity:.65})))
  const bulbs=new T.InstancedMesh(new T.IcosahedronGeometry(.088,0),new T.MeshBasicMaterial({color:0xffebac}),lights.length)
  lights.forEach((p,i)=>bulbs.setMatrixAt(i,new T.Matrix4().setPosition(p)))
  scene.add(bulbs)
}
function makeBarrier(scene){
  const m=new T.Group()
  const red=new T.MeshBasicMaterial({color:0xff6557}),white=new T.MeshBasicMaterial({color:0xfff4cf})
  for(let j=0;j<8;j++){
    const b=new T.Mesh(new T.BoxGeometry(1/8,.93,3.6),j%2?red:white)
    b.position.set((j-3.5)/8,.5,0);m.add(b)
  }
  scene.add(m)
  return c=>{
    m.visible=c.block>=0
    if(!m.visible)return
    const e=edges[gapEdges[c.block]],w=Math.min(e.w*c.loss/100,e.w-1.23),p=sample(e,blockageAt(e),(w-e.w)/2)
    m.rotation.y=Math.atan2(p.dx,p.dz)
    m.position.set(p.x,height(p.x,p.z),p.z);m.scale.x=w
  }
}
export function makeScene(el){
  const canvas=el.querySelector('#view')
  const renderer=new T.WebGLRenderer({canvas,alpha:false,powerPreference:'high-performance',antialias:true})
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(49,1,.11,1500)
  scene.fog=new T.FogExp2(0x293954,.005)
  const hemi=new T.HemisphereLight(0xd1e4ff,0xa2b9d5,1.4),sun=new T.DirectionalLight(0xffd2aa,1.2)
  sun.position.set(-80,135,80)
  scene.add(hemi,sun)
  terrain(scene);landmarks(scene)
  const people=makePeople(scene,MAX),barrier=makeBarrier(scene)
  const hover=new T.Vector3(),caster=new T.Raycaster()
  let bg=new T.Color(),night=new T.Color('#202d4a'),day=new T.Color('#b3cdda')
  let glow=[]
  for(let [x,z,c,h,r] of [[-60,92,0xffac53,5.6,22],[-92,93,0xff995e,5.4,21],[-44,84,0xffc988,5.3,21],[-54,112,0xffab64,4,17]]){
    let l=new T.PointLight(c,36,r,1.6);l.position.set(x,height(x,z)+h,z);scene.add(l);glow.push(l)
  }
  const marks=new T.Group()
  scene.add(marks)
  const c=document.createElement('canvas');c.width=c.height=64
  const ctx=c.getContext('2d'),grad=ctx.createRadialGradient(32,32,0,32,32,32)
  grad.addColorStop(0,'white');grad.addColorStop(.47,'#ffffffaa');grad.addColorStop(1,'#ffffff00')
  ctx.fillStyle=grad;ctx.fillRect(0,0,64,64)
  const mat=new T.MeshBasicMaterial({map:new T.CanvasTexture(c),transparent:true,opacity:.78,depthWrite:false,depthTest:false})
  const dots=new T.InstancedMesh(new T.PlaneGeometry(1,1),mat,MAX)
  dots.frustumCulled=false;dots.renderOrder=9;scene.add(dots)
  const obj=new T.Object3D(),color=new T.Color()
  const snow=new T.Points(new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(new Float32Array(300*3),3)),new T.PointsMaterial({size:.115,color:'#ffffff',transparent:true,opacity:.87}))
  snow.frustumCulled=false;scene.add(snow)
  let width=0,H=0
  const visual=[]
  function render(m,v){
    if(width!==el.clientWidth||H!==el.clientHeight){
      width=el.clientWidth;H=el.clientHeight
      renderer.setPixelRatio(Math.min(1.65,devicePixelRatio));renderer.setSize(width,H,false)
      cam.aspect=width/H;cam.updateProjectionMatrix()
    }
    const {x,z,mode,pitch,yaw,dist}=v,walk=mode==='walk',plan=mode==='plan'
    let y=height(x,z)
    const a=plan?1.57074:pitch,d=walk?0:dist
    cam.position.set(x+Math.sin(yaw)*d*Math.cos(a),y+(walk?1.62:Math.sin(a)*d),z+Math.cos(yaw)*d*Math.cos(a))
    cam.rotation.order='YXZ';cam.rotation.set(-a,yaw,0)
    let light=clamp((16.65-m.t)/1.95,0,1)
    bg.copy(night).lerp(day,light);scene.background=bg;scene.fog.color.copy(bg)
    scene.fog.density=.86/(175+dist*2)
    hemi.intensity=1.37+light*.64;sun.intensity=1.11+light*.96
    glow.forEach(l=>l.intensity=42-32*light)
    const f=v.frac??1
    for(let i=0;i<m.agents.length;i++){
      const a=m.agents[i],p=visual[i]??(visual[i]={})
      p.id=a.id;p.type=a.type;p.state=a.state;p.speed=a.speed
      p.x=a.x+(1-f)*((a.px??a.x)-a.x)
      p.y=a.y+(1-f)*((a.py??a.y)-a.y)
      p.z=a.z+(1-f)*((a.pz??a.z)-a.z)
      p.angle=a.angle+(1-f)*((a.pa??a.angle)-a.angle)
    }
    visual.length=m.agents.length
    people(visual,cam,m.seconds+.2*f);barrier(m.c)
    if(v.heat){
      let n=0
      for(let p of m.agents)if(!p.linger&&p.speed<p.cruise*.5){
        obj.position.set(p.x,p.y+.4,p.z);obj.rotation.x=-1.57;obj.scale.setScalar(2.95);obj.updateMatrix()
        dots.setMatrixAt(n,obj.matrix);dots.setColorAt(n++,color.set(p.wait>2?'#ff3654':'#ffb44d'))
      }
      dots.count=n;dots.instanceMatrix.needsUpdate=true;if(dots.instanceColor)dots.instanceColor.needsUpdate=true
    }
    dots.visible=v.heat&&mode!=='walk'
    snow.visible=m.c.events>0&&(m.env.lodge||m.env.garden)
    if(snow.visible){
      let attr=snow.geometry.attributes.position
      for(let i=0;i<300;i++){
        let lo=m.env.lodge&&(!m.env.garden||i%2),x=lo?-55:-23,z=lo?78:142
        attr.setXYZ(i,x+Math.sin(i*6.86+m.seconds*.28)*7,height(x,z)+11-(i*4.654+m.seconds*1.54)%11,z+Math.cos(i*18.3)*5.2)
      }
      attr.needsUpdate=true
    }
    renderer.render(scene,cam)
  }
  function project(x,y,z){
    hover.set(x,y,z).project(cam)
    return {x:width*(hover.x+1)/2,y:H*(1-hover.y)/2,valid:hover.z>=-1&&hover.z<1}
  }
  function unproject(x,y){
    caster.setFromCamera({x:x*2/width-1,y:1-y*2/H},cam)
    let r=caster.ray,d=0
    if(r.direction.y>=-.04)return
    for(let i=0;i<4;i++){
      const p=r.at(d,hover);d=(height(p.x,p.z)-r.origin.y)/r.direction.y
    }
    return r.at(d,new V())
  }
  return {render,project,unproject}
}
