import * as THREE from 'three';

// Local +Z faces forwards, +Y is up. All dimensions are in metres.
// Assemble the small rigid pieces once. Colours on each piece are multiplied
// by the corresponding per-instance fabric, complexion or trouser colour.
function part(draw) {
  const pos = [], tint = [];
  const up = new THREE.Vector3(0, 1, 0);
  function add(g, at, scale, colour, rotation) {
    const p = g.attributes.position, indices = g.index?.array;
    const q = new THREE.Quaternion();
    if (rotation?.isQuaternion) q.copy(rotation);
    else if (rotation) q.setFromEuler(new THREE.Euler(...rotation));
    const m = new THREE.Matrix4().compose(new THREE.Vector3(...at), q, new THREE.Vector3(...scale));
    const rgb = new THREE.Color(colour);
    const v = new THREE.Vector3();
    const n = indices ? indices.length : p.count;
    for (let i = 0; i < n; i++) {
      v.fromBufferAttribute(p, indices ? indices[i] : i).applyMatrix4(m);
      pos.push(v.x, v.y, v.z);
      tint.push(rgb.r, rgb.g, rgb.b);
    }
    g.dispose();
  }
  draw({
    box(x, y, z, w, h, d, c = 0xffffff, r) {
      add(new THREE.BoxGeometry(), [x,y,z], [w,h,d], c, r);
    },
    // Section widths are the diameters. Bottom and top may differ.
    section(x, lo, hi, z, bottom, top, depth, c = 0xffffff, sides = 8) {
      add(new THREE.CylinderGeometry(top/2, bottom/2, hi-lo, sides),
          [x,(lo+hi)/2,z], [1,1,depth], c, [0,Math.PI/sides,0]);
    },
    ball(x,y,z,w,h,d,c = 0xffffff) {
      add(new THREE.DodecahedronGeometry(.5), [x,y,z], [w,h,d], c);
    },
    tube(a,b,r,c,sides = 5) {
      const x = new THREE.Vector3(...a), y = new THREE.Vector3(...b);
      const delta = y.clone().sub(x);
      add(new THREE.CylinderGeometry(r,r,delta.length(),sides),
          x.lerp(y,.5).toArray(), [1,1,1], c,
          new THREE.Quaternion().setFromUnitVectors(up,delta.normalize()));
    },
    tyre(x,y,z,r,t,c,n = 14,facets = 5) {
      add(new THREE.TorusGeometry(r,t,facets,n), [x,y,z], [1,1,1], c, [0,Math.PI/2,0]);
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos,3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(tint,3));
  geometry.computeVertexNormals();
  return geometry;
}

const charcoal = 0x27303d, leather = 0x342b2a, metal = 0xa7b6bd;
const palette = fields => fields.split(' ').map(value => new THREE.Color('#' + value));
const coats = palette('a52e36 21586b c45935 1d7267 4b4357 253750 c6913d 326491 2a4149 905065 e3c59e 5e715c 4c2e40 bb523b 415482 527b92 bf3145 364c41 795749 5b6170 d39381 1b666d 963c4a 3c4d6a');
const knitted = palette('efb644 b33047 f1e0bf 2d5960 db805c 5388a4 eb947b 679c84 d4d9dc 833953 447362 d7b77a');
const skin = palette('f8c9a8 91583e edb693 c28760 e5a782 704537 b97550 efbea1 dca57e');
const pants = palette('34475f 384051 4b5f6e 343342 375774 514346 343e44 735844');
const bags = palette('c9965a e4d3b6 c13d4d 497577 e5ba72');
const snow = new THREE.Color(0xffffff);

function models(batch) {
  const torso = batch('Winter coats', b => {
    b.section(0,.69,.77,0,.485,.5,.78,0xc8c8c8);
    b.section(0,.726,1.18,0,.515,.475,.8);
    b.section(0,1.18,1.32,0,.475,.345,.8);
    b.box(0,.98,.184,.019,.482,.018,0x8a8a8a);
    for (const x of [-.142,.142]) b.box(x,.894,.141,.102,.022,.044,0xc2c2c2,[0,Math.sign(x)*.55,0]);
    b.ball(0,1.25,-.124,.39,.23,.22,0xe0e0e0);
  });
  const faces = batch('Faces', b => {
    b.section(0,1.33,1.41,.019,.157,.248,.96);
    b.section(0,1.39,1.6,.012,.251,.285,.98);
    b.ball(0,1.45,.142,.054,.073,.065,0xf6dfd2);
    for (const side of [-1,1]) {
      b.box(.051*side,1.498,.139,.023,.023,.017,0x342e32);
      b.ball(.125*side,1.466,-.008,.054,.089,.065);
    }
    b.box(0,1.511,-.081,.214,.192,.123,0x4c3931);
  });
  const hats = [0,1,2].map(style => batch(['Bobble hats','Turn-up hats','Hoods'][style], b => {
    b.section(0,1.254,1.375,.024,.37,.31,.92);
    if (style !== 2) b.box(.107,1.168,.176,.092,.27,.057,0xdedede,[0,.35,-.06]);
    if (style === 2) {
      b.ball(0,1.48,-.073,.394,.502,.325);
      b.section(0,1.55,1.66,0,.373,.276,1.06);
      b.box(0,1.573,.13,.277,.03,.136,0xd4d4d4);
    } else {
      b.section(0,1.543,1.618,-.007,.35,.34,1.05,style===0 ? 0xf4e7de : 0xbebebe);
      b.section(0,1.61,1.702,-.008,.318,.196,1.03);
      if (style === 0) b.ball(0,1.722,-.018,.128,.119,.126);
    }
  }));
  const upper = batch('Sleeves',b => b.section(0,-.311,.055,0,.139,.169,.99,0xf4f4f4,6),2);
  const fore = batch('Cuffs and mittens', b => {
    b.section(0,-.239,.033,0,.125,.143,.98,0xf5f5f5,6);
    b.section(0,-.26,-.213,0,.128,.133,.97,0xbababa,6);
    b.ball(0,-.306,.009,.122,.157,.141,0x625a5b);
  },2);
  const thighs = batch('Upper legs', b => b.section(0,-.392,0,0,.156,.197,1.05,0xffffff,6),2);
  const shins = batch('Lower legs and boots', b => {
    b.section(0,-.368,.031,0,.136,.16,1.02,0xfefefe,6);
    b.box(0,-.395,.047,.147,.136,.251,0x64605e);
    b.box(0,-.45,.056,.152,.036,.267,0x98979b);
  },2);
  const bag = batch('Shopping bags', b => {
    b.box(0,-.234,0,.144,.266,.262);
    b.box(0,-.21,0,.148,.025,.266,0xe0c299);
    for (const s of [-1,1]) b.tube([0,0,0],[0,-.112,.081*s],.009,0x7d7468,4);
  });
  const pack = batch('Backpacks', b => {
    b.box(0,1.071,-.201,.3,.365,.153);
    b.box(0,1.008,-.285,.242,.158,.065,0xbbbbbb);
    b.box(0,1.07,-.317,.207,.015,.012,0xe6d1bc);
  });
  const midBody = batch('Coats, middle distance', b => {
    b.section(0,.678,1.27,0,.553,.533,.75,0xffffff,6);
    b.box(0,1.278,.017,.318,.112,.29,0xe5e5e5);
  });
  const midHead = batch('Heads, middle distance', b => b.box(0,1.47,0,.24,.29,.26));
  const midHat = batch('Hats, middle distance', b => {
    b.section(0,1.542,1.687,0,.359,.224,1.01,0xfafafa,6);
    b.box(0,1.322,.06,.296,.103,.267);
  });
  const midLeg = batch('Stride, middle distance', b => b.box(0,-.400,.015,.144,.804,.188),2);
  const far = batch('Crowd, far distance', b => {
    b.box(0,.4,0,.316,.778,.233,0x777e95);
    b.box(0,.998,0,.475,.653,.379);
    b.box(0,1.492,0,.294,.338,.31,0xffecce);
  });
  const buggy = batch('Pushchairs', b => {
    for (const s of [-1,1]) {
      const x = s*.236;
      for (const [z,r] of [[.539,.147],[1.182,.097]]) {
        b.tyre(x,r,z,r-.027,.027,charcoal,10);
        b.tube([x-.025,r,z],[x+.025,r,z],r*.48,metal,8);
      }
      b.tube([x,.145,.54],[x,.71,1.01],.026,metal);
      b.tube([x,.1,1.182],[x,1.013,.372],.03,charcoal);
      b.tube([x,.391,.90],[x,.431,1.21],.023,metal);
    }
    b.tube([-.306,1.013,.372],[.306,1.013,.372],.033,charcoal);
    b.box(0,.348,.82,.424,.18,.418,charcoal);
    b.box(0,.595,.883,.49,.255,.572,0x923345);
    b.box(0,.612,1.131,.45,.145,.19,0xd98464);
    b.ball(0,.776,.908,.211,.202,.207,0xf2bc99);
    b.ball(0,.842,.900,.232,.154,.236,0xffcd6e);
    b.box(0,.798,.638,.512,.386,.118,0x963851,[-.28,0,0]);
    b.box(0,.979,.774,.541,.116,.316,0xc05462,[-.35,0,0]);
    b.box(0,1.002,.953,.548,.106,.124,0xe4a668,[.22,0,0]);
  });
  const bike = batch('Cycles on foot', b => {
    const x=.512;
    for (const z of [-.529,.527]) {
      b.tyre(x,.34,z,.313,.027,charcoal,18);
      b.tyre(x,.34,z,.284,.012,metal,16);
      for (let j=0;j<4;j++) {
        const y1=.284*Math.cos(j*Math.PI/4),z1=.284*Math.sin(j*Math.PI/4);
        b.tube([x,.34+y1,z+z1],[x,.34-y1,z-z1],.007,metal,3);
      }
    }
    const crank=[x,.293,-.075], saddle=[x,.787,-.189], front=[x,.774,.361],rear=[x,.34,-.529];
    for (const [a,c] of [[rear,saddle],[saddle,crank],[rear,crank],[crank,front],[saddle,front]])
      b.tube(a,c,.025,0xec8a37);
    b.tube([x,.34,.527],[x,1.03,.379],.024,metal);
    b.tube([x,.74,-.17],[x,.916,-.207],.024,metal);
    b.box(x,.94,-.206,.155,.061,.223,leather);
    b.tube([.199,1.033,.379],[.804,1.033,.379],.023,charcoal);
    b.tube([.452,.293,-.075],[.572,.293,-.075],.080,charcoal,8);
    b.box(x,.52,-.538,.067,.041,.041,0xff3343);
  });
  const scooter = batch('Kick scooters', b => {
    for (const z of [-.38,.425]) {
      b.tyre(0,.098,z,.073,.025,charcoal,10);
      b.tube([-.024,.098,z],[.024,.098,z],.049,0x3bd2bc,8);
    }
    b.box(0,.116,-.02,.19,.067,.72,0x32ab9a);
    b.tube([0,.093,.428],[0,1.079,.39],.027,metal);
    b.tube([0,.137,.19],[0,.297,.426],.023,0x32ab9a);
    b.tube([-.292,1.078,.39],[.292,1.078,.39],.029,charcoal);
    b.box(0,.193,-.375,.093,.036,.155,0xec5a3e);
  });
  // Keep the equipment silhouette in overview mode without fine spokes and trim.
  const simpleBuggy = batch('Distant pushchairs', b => {
    for (const s of [-1,1]) {
      b.tube([s*.216,.143,.562],[s*.216,.748,1.044],.042,metal,3);
      b.tube([s*.216,.112,1.174],[s*.216,1.01,.37],.042,charcoal,3);
      b.box(s*.216,.131,.55,.075,.258,.258,charcoal);
      b.box(s*.216,.092,1.173,.075,.174,.174,charcoal);
    }
    b.box(0,.611,.89,.501,.322,.566,0xa3344d);
    b.box(0,.927,.773,.543,.231,.441,0xce6065,[-.35,0,0]);
  });
  const simpleBike = batch('Distant cycles', b => {
    for (const z of [-.529,.527]) {
      b.tyre(.512,.34,z,.302,.043,charcoal,9,3);
      b.tube([.512,.34,z],[.512,.854,z*.48+.09],.044,metal,3);
    }
    b.box(.512,.548,.027,.061,.087,.762,0xec8a37,[.45,0,0]);
    b.box(.512,.781,.084,.061,.073,.592,0xec8a37);
    b.box(.512,.891,-.206,.144,.092,.21,leather);
    b.box(.512,.909,.379,.063,.275,.073,metal);
    b.box(.512,1.033,.379,.606,.064,.064,charcoal);
  });
  const simpleScooter = batch('Distant scooters', b => {
    b.box(0,.115,0,.186,.122,.884,0x32ab9a);
    b.box(0,.572,.409,.067,1.014,.067,metal);
    b.box(0,1.069,.391,.574,.07,.07,charcoal);
  });
  return { torso,faces,hats,upper,fore,thighs,shins,bag,pack,midBody,midHead,midHat,midLeg,far,
    buggy,bike,scooter,simpleBuggy,simpleBike,simpleScooter };
}

function footShadow(){
  const size=32, rgba = new Uint8Array(size*size*4);
  for(let i=0;i<size*size;i++) {
    const x=((i%size)+.5)*2/size-1, y=(Math.floor(i/size)+.5)*2/size-1;
    rgba[i*4+3] = Math.round(125*Math.max(0,1-x*x-y*y)**1.5);
  }
  const texture = new THREE.DataTexture(rgba,size,size);
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

function mixId(id) {
  let n=(id+4151)|0;
  n=Math.imul(n^(n>>>16),0x7feb352d);
  n=Math.imul(n^(n>>>15),0x846ca68b);
  return (n^(n>>>16))>>>0;
}

// The updater never creates scene nodes during a frame. A fixed number of
// instanced batches covers every visitor, even when the crowd turns over.
export function makePeople(scene, capacity=1500) {
  capacity=Math.max(1,Math.floor(capacity));
  const group = new THREE.Group();
  group.name = 'Market visitors';
  const fabric = new THREE.MeshLambertMaterial({
    vertexColors:true, flatShading:true, emissive:0x11121a
  });
  const texture = footShadow();
  const shade = new THREE.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1});
  const batches = [];
  function newBatch(name,geom,material,multiplier) {
    const mesh = new THREE.InstancedMesh(geom,material,capacity*multiplier);
    mesh.frustumCulled=false; // Cull at visitor level before filling instance buffers.
    mesh.name=name;
    mesh.count=0;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    if (material===fabric) {
      mesh.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(capacity*multiplier*3),3);
      mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    }
    group.add(mesh);
    batches.push(mesh);
    return mesh;
  }
  const shadow = newBatch('Foot shadows',new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2),shade,1);
  const m = models((name,draw,multiplier=1) => newBatch(name,part(draw),fabric,multiplier));
  scene.add(group);

  const pv = new THREE.Matrix4(), frustum = new THREE.Frustum();
  const stride = new Map();
  let tick=0;
  let x=0,y=0,z=0,s=1,co=1,si=0;
  // Matrix = position * yaw * localOffset * pitch * scale.
  // Positive pitch sends a hanging limb towards the front of the visitor.
  function put(mesh,rgb,dx=0,dy=0,dz=0,pitch=0,width=1,length=1) {
    const n=mesh.count++, a=mesh.instanceMatrix.array, o=n*16;
    const c=pitch ? Math.cos(pitch) : 1, h=pitch ? Math.sin(pitch) : 0;
    a[o]=s*co*width; a[o+1]=0; a[o+2]=-s*si*width; a[o+3]=0;
    a[o+4]=-s*si*h; a[o+5]=s*c; a[o+6]=-s*co*h; a[o+7]=0;
    a[o+8]=s*si*c*length; a[o+9]=s*h*length; a[o+10]=s*co*c*length; a[o+11]=0;
    a[o+12]=x+s*(co*dx+si*dz); a[o+13]=y+s*dy; a[o+14]=z+s*(co*dz-si*dx); a[o+15]=1;
    if (rgb) {
      const t=mesh.instanceColor.array;
      t[3*n]=rgb.r; t[3*n+1]=rgb.g; t[3*n+2]=rgb.b;
    }
  }
  function upload(attr,n) {
    attr.clearUpdateRanges();
    attr.addUpdateRange(0,n*attr.itemSize);
    attr.needsUpdate=true;
  }

  function update(agents,camera,tSeconds=0) {
    for (const b of batches) b.count=0;
    ++tick;
    const useCamera=!!camera?.isCamera;
    if (useCamera) {
      camera.updateWorldMatrix(true,false);
      frustum.setFromProjectionMatrix(pv.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    }
    const cam=useCamera ? camera.matrixWorld.elements : null;
    // Size-based levels of detail avoid a sea of full-resolution faces in plan views.
    const ortho=useCamera && camera.isOrthographicCamera;
    const focal=useCamera ? camera.projectionMatrix.elements[5] : 2;
    let rendered=0;
    visitors: for (let i=0;i<agents.length && rendered<capacity;i++) {
      const a=agents[i];
      const id=a.id??i, seed=mixId(id), type=a.type, isChild=type==='child';
      x=a.x; z=a.z; y=a.y??0;
      if (!Number.isFinite(x+y+z)) continue;
      if (useCamera) {
        for(let j=0;j<6;j++) {
          const p=frustum.planes[j],n=p.normal;
          if (n.x*x+n.y*(y+.9)+n.z*z+p.constant < -1.75) continue visitors;
        }
      }
      ++rendered;
      s=(.918+(seed&127)*.00122)*(isChild ? .605+((seed>>>8)&7)*.023 : 1);
      const dist=cam ? (ortho ? 1 : Math.sqrt((x-cam[12])**2+(y+.85-cam[13])**2+(z-cam[14])**2)) : 1;
      const size=focal*s/Math.max(dist,.01);
      const detail=size>.047, far=size<.014;
      const yaw=Number.isFinite(a.angle)?a.angle:0;
      si=Math.sin(yaw);co=Math.cos(yaw);
      const walk=type==='walk'||isChild;
      const pushchair=type==='buggy', cycling=type==='bike', riding=type==='scooter';
      const ox=cycling?-.226:riding?-.046:0, oz=pushchair?-.47:0;
      if (!far) put(shadow,null,0,.045,0,0,cycling?1.61:1.12,pushchair||cycling?2.32:riding?1.48:.82);
      x+=s*(co*ox+si*oz);z+=s*(co*oz-si*ox);
      if(pushchair) put(detail ? m.buggy : m.simpleBuggy,snow);
      else if(cycling) put(detail ? m.bike : m.simpleBike,snow);
      else if(riding) put(detail ? m.scooter : m.simpleScooter,snow,.046);
      const coat=coats[(seed>>>7)%coats.length];
      if (far) { put(m.far,coat); continue; }
      const accent=knitted[(seed>>>14)%knitted.length], jeans=pants[(seed>>>10)%pants.length];
      const face=skin[(seed>>>19)%skin.length];
      const speed=Number.isFinite(a.speed)?Math.min(3.7,Math.abs(a.speed)):0;
      const rate=speed/s;
      const target=rate<.055?0:Math.min(rate/1.31,1.25);
      let p=stride.get(id);
      if(!p) {
        p={phase:(seed%1021)*.00615,time:tSeconds,amp:target,tick};
        stride.set(id,p);
      }
      const dt=Math.max(0,Math.min(.35,tSeconds-p.time));
      p.time=tSeconds;p.tick=tick;
      p.amp+=(target-p.amp)*(1-Math.exp(-dt*13));
      p.phase+=dt*(riding ? 3.7 : 4.01+rate*1.18)*Math.min(p.amp*4,1);
      const swing=Math.sin(p.phase), forward=Math.cos(p.phase);
      const drop=riding ? .068 : -.059*p.amp*p.amp*swing*swing;
      const variant=riding?1:(seed>>>24)%3;
      if(!detail) {
        put(m.midBody,coat,0,drop);
        put(m.midHead,face,0,drop);
        put(m.midHat,accent,0,drop);
        for(let side=-1;side<=1;side+=2) {
          const ang=riding ? (side>0 ? .035 : -.26*p.amp*(1+forward)) : side*swing*.388*p.amp;
          put(m.midLeg,jeans,side*.095,.813+drop,0,ang);
        }
        continue;
      }
      put(m.torso,coat,0,drop);
      put(m.faces,face,0,drop);
      put(m.hats[variant],accent,0,drop);
      if (isChild || ((seed>>>15)&7)===0) put(m.pack,accent,0,drop);
      for(let side=-1;side<=1;side+=2) {
        const drive=side*swing*p.amp, lift=Math.max(0,side*forward)*p.amp;
        let thigh=.405*drive+.268*lift;
        let shin=.405*drive-.505*lift;
        if (riding) {
          const kick=side<0?(1+forward)*.5:0;
          thigh=.29-.54*kick*p.amp;
          shin=-.325-.46*kick*p.amp;
        }
        const lx=side*.094;
        put(m.thighs,jeans,lx,.83+drop,0,thigh);
        put(m.shins,jeans,lx,.83+drop-.36*Math.cos(thigh),.36*Math.sin(thigh),shin);

        const held=pushchair||riding||(cycling&&side===1);
        let arm=-drive*.393-.106, forearm=arm+.23+.135*p.amp;
        if (held) {
          const f=pushchair ? .372 : cycling ? .379 : .39;
          const d=1.227+drop-(pushchair?1.013:cycling?1.033:1.078);
          const dist=Math.sqrt(f*f+d*d);
          arm=Math.atan2(f,d)-Math.acos(Math.min(1,(.275*.275+dist*dist-.305*.305)/(.55*dist)));
          forearm=Math.atan2(f-.275*Math.sin(arm),d-.275*Math.cos(arm));
        }
        const elbowY=1.227+drop-.275*Math.cos(arm), elbowZ=.275*Math.sin(arm);
        put(m.upper,coat,side*.243,1.227+drop,0,arm);
        put(m.fore,coat,side*.243,elbowY,elbowZ,forearm);
        if (walk&&!isChild&&side<0&&seed%4===0)
          put(m.bag,bags[seed%bags.length],-.282,elbowY-.305*Math.cos(forearm),elbowZ+.305*Math.sin(forearm),arm*.32);
      }
    }
    if ((tick&127)===0 || stride.size>capacity*2) {
      stride.forEach((pose,id) => { if (pose.tick!==tick) stride.delete(id); });
    }
    for(const b of batches) {
      if (!b.count) continue;
      upload(b.instanceMatrix,b.count);
      if (b.instanceColor) upload(b.instanceColor,b.count);
    }
  }
  update.dispose=()=>{
    scene.remove(group);
    for(const b of batches) {
      b.dispose();
      b.geometry.dispose();
    }
    texture.dispose(); shade.dispose(); fabric.dispose(); stride.clear();
  };
  return update;
}
