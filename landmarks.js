import * as THREE from 'three'

// Metric prototypes. The counter/front of each building faces local +Z.
// Every primitive is a single opaque mesh, suitable for static batching.
export function makeLandmarks() {
  const PI = Math.PI, TAU = 2 * PI, sin = Math.sin, cos = Math.cos
  const pine = 0x185342, fir = 0x24715a, spruce = 0x103e37, holly = 0x28784a
  const bark = 0x603522, oak = 0x985332, cedar = 0xb67242, wood = 0x75402a
  const slate = 0x223546, iron = 0x263e43, shadow = 0x331f22, cream = 0xf2dfb5
  const red = 0xc1303e, ruby = 0x922334, gold = 0xe4a443, snow = 0xf4f8fd, ice = 0xc4e7f3
  const bulb = 0xffe599, amber = 0xffb84f, glass = 0x385064, steel = 0xb4ccda
  const models = {}, mats = new Map(), shapes = new Map()
  const cube = new THREE.BoxGeometry(), gem = new THREE.OctahedronGeometry(1)
  const up = new THREE.Vector3(0, 1, 0)
  let g
  function start(name) {
    g = models[name] = new THREE.Group()
    g.name = name
  }
  function cached(key, build) {
    if (!shapes.has(key)) shapes.set(key, build())
    return shapes.get(key)
  }
  function mat(color, lit) {
    const id = lit ? color + 16777216 : color
    if (!mats.has(id)) {
      mats.set(id, lit
        ? new THREE.MeshBasicMaterial({color})
        : new THREE.MeshStandardMaterial({color, roughness: .88, flatShading: true}))
    }
    return mats.get(id)
  }
  function mesh(geo, c, x, y, z, sx = 1, sy = 1, sz = 1, lit = false) {
    const obj = new THREE.Mesh(geo, mat(c, lit))
    obj.position.set(x,y,z)
    obj.scale.set(sx,sy,sz)
    g.add(obj)
    return obj
  }
  function box(c, x,y,z, w,h,d, lit = false) {
    return mesh(cube,c,x,y,z,w,h,d,lit)
  }
  function drum(c,x,y,z,base,top,h,n=8,lit=false) {
    const geo = cached([base,top,n].join(':'), () =>
      new THREE.CylinderGeometry(top,base,1,n,1,false,-PI/n))
    return mesh(geo,c,x,y,z,1,h,1,lit)
  }
  function jewel(c,x,y,z,r=.08,lit=true) {
    return mesh(gem,c,x,y,z,r,r,r,lit)
  }
  function bar(c,a,b,w,d=w,lit=false) {
    const dir = new THREE.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2])
    const o = box(c, a[0]+dir.x/2,a[1]+dir.y/2,a[2]+dir.z/2, w,dir.length(),d,lit)
    o.quaternion.setFromUnitVectors(up,dir.normalize())
    return o
  }
  function fairy(a,b,n,sag=0,r=.062,c=bulb) {
    let last=a
    for(let i=0;i<=n;i++){
      const t=i/n, p=[a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])-sag*4*t*(1-t),a[2]+t*(b[2]-a[2])]
      jewel(c,...p,r)
      if(sag && i) bar(iron,last,p,.022)
      last=p
    }
  }
  function star(x,y,z,r,lit=true) {
    const geo=cached('star',()=>{
      const s = new THREE.Shape()
      for(let i=0;i<10;i++){
        const a=i*PI/5, l=i%2?.43:1
        s[i?'lineTo':'moveTo'](sin(a)*l,cos(a)*l)
      }
      s.closePath()
      const e=new THREE.ExtrudeGeometry(s,{bevelEnabled:false,depth:.25})
      return e.translate(0,0,-.125)
    })
    return mesh(geo,lit?bulb:gold,x,y,z,r,r,r,lit)
  }
  function wreath(x,y,z,r) {
    const hoop=cached('wreath',()=>new THREE.TorusGeometry(.79,.21,4,12))
    mesh(hoop,holly,x,y,z,r,r,r)
    for(let i=0;i<6;i++) jewel(i%2?gold:red,x+.8*r*sin(i*PI/3),y+.8*r*cos(i*PI/3),z+.15*r,r*.14,false)
    for(const k of [-1,1]) box(red,x+k*r*.19,y+r*.74,z+r*.26,.4*r,.34*r,.17*r).rotation.z=k*.3
  }
  // Pitched roof running parallel to Z. The solid gable sits under a
  // contrasting fascia and a separate thin layer of snow.
  function gable(c,x,y,z,w,h,d){
    const triangle=cached('gable',()=>{
      const sh=new THREE.Shape()
      sh.moveTo(-.5,0);sh.lineTo(.5,0);sh.lineTo(0,1);sh.closePath()
      return new THREE.ExtrudeGeometry(sh,{depth:1,bevelEnabled:false}).translate(0,0,-.5)
    })
    return mesh(triangle,c,x,y,z,w,h,d)
  }
  function roof(x,z,w,d,eave,rise,wall=wood,lights=0,cap=true) {
    const half=w/2
    if (wall!==null) gable(wall,x,eave,z,w-.22,rise,d-.22)
    const len=Math.hypot(half,rise), theta=Math.atan2(rise,half)
    for(const k of [-1,1]) {
      const xx=x+k*w/4, yy=eave+rise/2
      box(slate,xx,yy,z,len,.14,d).rotation.z=-k*theta
      if(cap) box(snow,xx,yy+.103,z,len,.085,d-.018).rotation.z=-k*theta
      box(oak,xx,yy-.044,z+d/2,len,.15,.085).rotation.z=-k*theta
      if(lights) fairy([x,eave+rise-.056,z+d/2+.066],[x+k*(half-.05),eave-.056,z+d/2+.066],lights,0,w>6?.08:.052)
    }
  }
  function present(x,y,z,s,c) {
    box(c,x,y+s*.42,z,s,s*.84,s)
    box(gold,x,y+s*.42,z,s*.17,s*.87,s*1.014)
    box(cream,x,y+s*.43,z,s*1.015,s*.86,s*.13)
  }
  function windowBay(x,y,z,w,h,glow=amber) {
    box(shadow,x,y,z,w+.17,h+.18,.10)
    box(glow,x,y,z+.065,w,h,.046,true)
    box(oak,x,y,z+.105,.065,h+.07,.07)
    box(wood,x,y+h*.145,z+.11,w+.04,.065,.08)
    box(cream,x,y-h*.5-.06,z+.075,w+.28,.105,.2)
  }
  function rail(x1,x2,y,z,h,n) {
    box(cedar,(x1+x2)/2,y+h,z,x2-x1+.12,.115,.12)
    box(wood,(x1+x2)/2,y+.135,z,x2-x1,.09,.09)
    for(let i=0;i<=n;i++)box(oak,x1+(x2-x1)*i/n,y+h/2,z,i%4?.087:.15,h,.1)
  }
  function roundBox(c,r,a,y,w,h,d,lit=false) {
    const o=box(c,r*sin(a),y,r*cos(a),w,h,d,lit)
    o.rotation.y=a
    return o
  }
  function crown(x,y,z,h,r,c,segments,cap=true) {
    drum(c,x,y+h*.5,z,r,0,h,segments)
    if(cap) drum(snow,x,y+h*.64+.025,z,r*.76,0,h*.78,segments)
  }

  start('hut')
  box(wood,0,1.18,-.19,3.36,2.36,1.91)
  box(bark,0,.14,-.17,3.49,.28,2)
  for(const k of [-1,1]){
    for(const z of [-1.09,.81]) box(cedar,k*1.62,1.24,z,.135,2.45,.15)
    for(let i=0;i<4;i++) box(oak,k*1.682,.53+i*.46,-.175,.025,.095,1.78)
  }
  box(cedar,0,.59,.801,3.07,.83,.08)
  box(shadow,0,1.62,.803,3.07,1.22,.09)
  box(amber,0,1.65,.862,2.9,.97,.045,true)
  box(wood,0,1.82,.903,2.94,.066,.078)
  for(const x of [-.83,.83]) box(oak,x,1.59,.92,.084,1.11,.075)
  box(slate,0,1.085,.955,3.41,.115,.48)
  for(let i=0;i<6;i++)box([red,cream,pine][i%3],-.98+i*.39,1.25,.997,.255,.22+.05*(i%2),.18)
  for(let i=0;i<11;i++){
    const c=i%2?cream:red
    box(c,(i-5)*.3,2.235,1.0,.3,.071,.426).rotation.x=.32
    box(c,(i-5)*.3,2.096,1.18,.3,.165,.045)
  }
  box(fir,0,2.36,1.095,3.45,.149,.12)
  box(cedar,0,1.18,-1.165,.84,1.98,.06)
  roof(0,-.015,3.63,2.276,2.39,1.045,bark,7)
  star(0,2.856,1.067,.306)
  for(const k of [-1,1])jewel(bulb,k*1.61,1.74,.953,.111)

  start('lodge')
  box(wood,.49,2.94,-.91,12.96,5.88,5.83)
  box(bark,.3,.225,-.8,13.73,.45,6.21)
  for(let j=0;j<9;j++){
    const x=-5.44+j*1.485
    windowBay(x,4.45,2.007,1.138,1.75,j%3===1?bulb:amber)
    if(j!==4)windowBay(x,1.54,2.007,1.147,1.59,j%3?amber:0xffd079)
  }
  box(shadow,.5,1.22,2.028,1.79,2.44,.2)
  for(const k of [-1,1]) {
    box(cedar,.5+k*.4,1.16,2.157,.75,2.32,.091)
    box(amber,.5+k*.4,1.52,2.22,.55,1.09,.04,true)
    box(gold,.5+k*.115,1,2.236,.04,.32,.055)
    for(let j=0;j<3;j++){
      const x=k===1?7.0:-6.015
      const z=-2.67+1.7*j
      box(shadow,x,4.42,z,.12,1.7,1.29)
      box(amber,x+k*.078,4.42,z,.067,1.48,1.06,true)
      box(wood,x+k*.13,4.42,z,.082,1.53,.08)
    }
  }
  box(bark,0,2.97,2.78,14.67,.34,2.41)
  box(cedar,0,3.01,3.983,14.7,.13,.034)
  for(const x of [-7,-3.5,0,3.5,7]) {
    box(bark,x,2.945,3.524,.23,5.89,.245)
    for(const k of [-1,1])if(Math.abs(x+k)<7.4)
      bar(oak,[x,4.92,3.524],[x+k*.83,5.825,3.524],.15)
  }
  for(let j=0;j<4;j++) {
    const x=-7.02+3.51*j
    rail(x,x+3.51,3.14,3.782,.97,11)
    fairy([x,4.035,3.89],[x+3.51,4.035,3.89],10,.35,.066)
    wreath(x+1.755,3.804,3.951,.367)
  }
  for(let j=0;j<4;j++){
    const x=-5.24+3.48*j
    for(let i=-3;i<=3;i++)box(i%2?ruby:red,x+i*.412,2.51,3.31,.41,.12,1.26).rotation.x=.242
    box(cream,x,2.302,3.914,2.9,.166,.065)
    const px=x+Math.sign(x)*.238
    box(bark,px,.355,3.58,2.139,.71,.66)
    box(oak,px,.796,3.57,2.264,.18,.786)
    box(holly,px,.975,3.57,2.143,.27,.64)
  }
  for(const k of [-1,1]){
    const x=k*6.42
    box(cedar,x,4.81,3.57,.13,2.1,.16)
    box(pine,x,4.823,3.72,.22,1.915,.19)
    for(let n=0;n<5;n++)jewel(bulb,x,3.92+n*.4,3.844,.08)
  }
  for(let i=0;i<16;i++)box(oak,-6.69,(i+.54)*.195,-3.48+i*.344,1.185,.209,.35)
  for(const x of [-7.26,-6.124]){
    bar(bark,[x,.9,-3.62],[x,4.094,1.93],.103)
    for(let i=0;i<=5;i++)box(wood,x,.56+i*.586,-3.48+i*1.036,.095,1.11,.095)
  }
  roof(0,0,14.89,7.83,5.91,1.915,oak,22)
  for(let i=-5;i<=5;i++){
    const ht=1.52-Math.abs(i)*.255
    box(cedar,i*1.12,5.96+ht/2,3.827,.073,ht,.071)
  }
  box(bark,0,5.886,3.9,14.69,.25,.11)
  box(spruce,0,6.31,3.896,4.29,.818,.128)
  star(0,6.89,4.006,.445)
  for(const k of [-1,1])star(k*1.73,6.297,3.99,.21)

  start('tree')
  drum(bark,0,.5,0,.31,.29,1,9)
  for(let j=0;j<5;j++){
    const y=.58+j*1.445, r=2.68-.394*j, h=3.015-.04*j
    const o=drum([spruce,pine,fir,pine,holly][j],0,y+h/2,0,r,0,h,12)
    o.rotation.y=.1*j
    const n=30-j*4
    for(let i=0;i<n;i++){
      const a=i*TAU/n+j*.34, dy=.355+.105*cos(5*a)
      const radius=r*(1-dy/h)+.053
      jewel(i%3===2?0xffc052:bulb,radius*sin(a),y+dy,radius*cos(a),.088)
      if(i%3===0)jewel(i%2?red:gold,r*.985*sin(a),y-.04,r*.985*cos(a),.15,false)
    }
  }
  for(let k=0;k<2;k++)star(0,9.46,0,.544).rotation.y=k*PI/2
  drum(bark,0,.181,0,2.67,2.67,.362,12)
  drum(cedar,0,.383,0,2.705,2.705,.082,12)

  start('pine')
  drum(bark,0,.48,0,.19,.16,.96,6)
  crown(0,.68,0,2.65,1.53,spruce,7)
  crown(0,1.91,0,2.435,1.196,pine,7)
  crown(0,3.12,0,2.77,.89,fir,7)

  start('lamp')
  drum(iron,0,.126,0,.221,.194,.252)
  drum(spruce,0,.57,0,.142,.088,.77)
  drum(iron,0,1.954,0,.067,.049,2.286,6)
  drum(gold,0,3.047,0,.087,.091,.122,6)
  drum(iron,0,3.181,0,.104,.294,.153,4)
  drum(bulb,0,3.431,0,.261,.328,.41,4,true)
  drum(iron,0,3.772,0,.422,.075,.291,4)
  jewel(gold,0,3.921,0,.081,false)

  start('cafe')
  const sides=20
  drum(slate,0,.17,0,8.8,8.8,.34,sides)
  drum(bark,0,1.81,0,8.05,8.05,2.95,sides)
  for(let i=0;i<sides;i++){
    const a=TAU*i/sides, r=8.01
    roundBox(i%3===0?0xffcd79:amber,r,a,1.987,2.156,1.87,.082,true)
    roundBox(wood,r+.075,a,1.963,.081,1.96,.083)
    roundBox(wood,r+.075,a,2.51,2.257,.079,.083)
    roundBox(cream,r+.139,a,1.021,2.252,.083,.275)
    roundBox(cedar,r+.104,a+PI/sides,1.786,.185,2.95,.203)
    if(i%2===0)roundBox(ruby,8.438,a,2.781,2.51,.117,.918).rotateX(.24)
  }
  drum(cream,0,3.28,0,8.98,8.98,.155,sides)
  drum(slate,0,3.983,0,9,5.625,1.3,sides)
  drum(iron,0,4.975,0,5.64,5.64,.74,sides)
  for(let i=0;i<sides;i++){
    const a=i*TAU/sides
    roundBox(0xffdda1,5.631,a,4.969,1.425,.49,.042,true)
    roundBox(cream,5.68,a,4.974,.045,.6,.046)
    jewel(bulb,8.96*sin(a),3.283,8.96*cos(a),.089)
  }
  drum(cream,0,5.358,0,6.287,6.287,.1,sides)
  drum(slate,0,6.454,0,6.483,1.154,2.155,sides)
  box(cream,0,8.141,0,1.661,1.49,1.661)
  for(let j=0;j<4;j++){
    const a=j*PI/2
    roundBox(iron,.842,a,8.142,1.188,1.073,.066)
    roundBox(bulb,.874,a,8.142,.961,.856,.062,true)
    roundBox(wood,.917,a,8.142,.05,.89,.061)
  }
  drum(slate,0,9.352,0,1.574,.128,1.07,4)
  jewel(gold,0,9.969,0,.163,false)

  start('stage')
  box(slate,0,.325,0,5.74,.65,3.58)
  box(cedar,0,.69,0,5.805,.124,3.66)
  box(iron,0,2.17,-1.66,5.59,2.896,.189)
  box(spruce,0,2.213,-1.543,5.163,2.611,.1)
  star(0,2.345,-1.439,.897)
  for(const k of [-1,1]){
    box(pine,k*2.72,2.19,0,.154,2.89,3.477)
    box(red,k*2.29,2.176,1.598,.724,2.892,.272)
    for(let j=0;j<3;j++)box(ruby,k*(2.07+j*.227),2.182,1.755,.103,2.881,.107)
    box(gold,k*2.291,1.982,1.821,.728,.132,.046)
    box(bark,k*2.727,2.16,1.713,.176,2.85,.222)
    box(iron,k*2.444,1.176,1.663,.549,.896,.552)
    for(const h of [1.01,1.393]) drum(shadow,k*2.444,h,1.947,.144,.144,.035,8).rotation.x=PI*.5
    bar(iron,[k*.79,.733,1.12],[k*.79,2.197,1.12],.044)
    box(slate,k*.79,2.182,1.112,.104,.1,.24)
    drum(slate,k*.79,.782,1.12,.226,.213,.066,8)
  }
  roof(0,0,5.926,3.876,3.601,.76,wood,10)
  box(fir,0,3.56,1.917,5.715,.18,.137)
  for(const x of [-1.5,0,1.5])wreath(x,3.625,1.992,.29)

  start('arch')
  for(const k of [-1,1]){
    for(const z of [-.616,.616]) {
      const x=k*3.092
      box(wood,x,1.756,z,.264,3.512,.264)
      box(iron,x,.336,z,.406,.672,.406)
      bar(oak,[x,2.412,z],[k*2.124,3.409,z],.157)
    }
    box(pine,k*3.092,2.036,.78,.223,2.625,.103)
    fairy([k*3.092,.775,.868],[k*3.092,3.296,.868],8)
    bar(bark,[0,3.492,.625],[k*1.461,4.014,.625],.105)
  }
  box(bark,0,3.433,0,6.59,.241,1.515)
  box(oak,0,3.961,.625,.127,1.07,.133)
  roof(0,0,6.86,1.67,3.51,1.012,null,13)
  wreath(0,3.945,.836,.526)
  star(0,3.945,.852,.228)
  fairy([-2.826,3.332,.781],[2.826,3.332,.781],16,.208,.062)

  start('tunnel')
  // An open arch module, repeated along the direction of travel.
  for(const k of [-1,1]){
    const x=k*2.62
    box(slate,x,.084,0,.224,.168,2)
    box(iron,x,.612,0,.102,1.172,.119)
    bar(iron,[x,1.178,0],[k*1.31,3.898,0],.109,.116)
    bar(0x67ceff,[x,.18,.078],[x,1.178,.078],.069,.068,true)
    bar(0x74dbff,[x,1.178,.078],[k*1.31,3.898,.078],.082,.074,true)
    bar(0xff647e,[x,.18,-.078],[x,1.178,-.078],.071,.068,true)
    bar(0xff7e9b,[x,1.178,-.078],[k*1.31,3.898,-.078],.083,.073,true)
  }
  box(iron,0,3.898,0,2.697,.112,.116)
  box(0x83dcff,0,3.898,.08,2.674,.088,.08,true)
  box(0xff7e9b,0,3.898,-.08,2.674,.088,.08,true)

  start('boothTree')
  drum(wood,0,.527,0,2.432,2.432,1.054,8)
  drum(amber,0,1.772,0,2.102,2.102,1.357,8,true)
  drum(slate,0,1.106,0,2.846,2.846,.14,8)
  for(let j=0;j<8;j++){
    const a=j*PI/4
    roundBox(cedar,2.273,a,.56,1.613,.702,.083)
    roundBox(bark,2.474,a+PI/8,1.777,.146,1.329,.193)
    roundBox(shadow,2.156,a,1.715,.068,1.241,.069)
    roundBox(pine,3.018,a,2.402,2.455,.257,.202)
    for(let k=0;k<4;k++){
      const t=a+PI/4*(k/4-.375)
      jewel(bulb,3.203*sin(t),2.32,3.203*cos(t),.067)
    }
  }
  drum(slate,0,2.819,0,3.293,1.899,.789,8)
  drum(spruce,0,3.164,0,1.982,1.954,.282,12)
  const h=6.83, rb=1.93
  drum(fir,0,3.211+h/2,0,rb,.085,h,16)
  // A spiral ribbon wraps the real cone rather than a flat decal.
  const sample=(a,t)=>[(rb-(rb-.085)*t+.022)*sin(a),3.211+h*t,(rb-(rb-.085)*t+.022)*cos(a)]
  const ribbon=[]
  for(let j=0;j<63;j++){
    const a=TAU*j/18,b=TAU*(j+1)/18,t=j/67,u=(j+1)/67
    const p=sample(a,t),q=sample(b,u),s=sample(a,t+.044),v=sample(b,u+.044)
    ribbon.push(...p,...q,...s,...s,...q,...v)
    jewel(bulb,...p,.068)
    if(j%2===0 && t<.89)jewel(gold,...sample(a,t+.102),.083,false)
  }
  const ribbonGeo=new THREE.BufferGeometry()
  ribbonGeo.setAttribute('position',new THREE.Float32BufferAttribute(ribbon,3))
  ribbonGeo.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(ribbon.length/3*2),2))
  ribbonGeo.computeVertexNormals()
  mesh(ribbonGeo,red,0,0,0)
  for(let k=0;k<2;k++)star(0,10.35,0,.553).rotation.y=k*PI/2

  start('wheel')
  const cy=19.337, wr=17.566
  box(iron,0,.21,0,18,.42,7.58)
  box(steel,0,.52,0,17.755,.284,7.39)
  for(const k of [-1,1]){
    for(const j of [-1,1])bar(steel,[k*8.166,.641,j*3.464],[0,cy,j*1.75],.529)
    bar(snow,[-5.95,5.29,k*3.034],[5.95,5.29,k*3.034],.214)
  }
  const wh=(t,r,z)=>[r*sin(t),cy+r*cos(t),z]
  for(let j=0;j<24;j++){
    const a=j*TAU/24,b=(j+1)*TAU/24
    for(const z of [-1.077,1.077]){
      bar(snow,wh(a,wr,z),wh(b,wr,z),.139)
      bar(steel,wh(a,wr-.85,z),wh(b,wr-.85,z),.101)
      bar(steel,wh(a,.76,z),wh(a,wr,z),.091)
      bar(0xdef6ff,wh(a,wr-.45,z),wh(b,wr-.45,z),.056,.063,true)
    }
    bar(cream,wh(a,wr,-1.246),wh(a,wr,1.246),.124)
    let [x,y]=wh(a,wr,0)
    box(glass,x,y-.3,0,1.21,1.351,1.853)
    box(snow,x,y-.816,0,1.32,.53,1.957)
    box(snow,x,y+.344,0,1.368,.208,1.979)
    box(bulb,x,y-.416,0,1.25,.073,1.9,true)
    box(steel,x,y-.124,0,.087,.856,1.918)
  }
  drum(iron,0,cy,0,1.365,1.365,4.55,16).rotation.x=PI/2
  for(let k of [-1,1]) {
    drum(0xd7f9ff,0,cy,2.312*k,1.194,1.194,.197,16,true).rotation.x=PI/2
    drum(steel,0,cy,2.427*k,.77,.77,.169,12).rotation.x=PI/2
  }

  start('rink')
  box(slate,0,.15,0,70,.3,17)
  box(ice,0,.324,1.837,69.33,.083,12.758)
  for(const k of [-1,1]){
    box(steel,k*34.768,.816,.117,.241,1.022,16.696)
    box(0x7eeafa,k*34.768,1.383,.117,.265,.127,16.696,true)
    box(steel,k*18.771,.806,8.213,32,.975,.201)
    box(0x7eeafa,k*18.771,1.328,8.213,32,.126,.256,true)
    for(let j=0;j<12;j++){
      box(slate,k*(2.982+2.87*j),.863,8.217,.118,1.139,.35)
      box(fir,k*(2.997+2.87*j),.834,-4.499,.14,1.102,.148)
    }
    box(wood,k*19.272,1.661,-6.572,30.205,2.71,3.684)
    for(let j=-5;j<=5;j++)windowBay(k*19.272+j*2.63,1.964,-4.701,2.299,1.29,j%3?amber:bulb)
    gable(wood,k*19.272,3.016,-6.572,3.686,1.216,30.206).rotation.y=PI/2
    for(const j of [-1,1])box(snow,k*19.272,3.65,-6.457+j*.949,31.005,.206,2.442).rotation.x=j*.574
    box(cedar,k*19.272,3.021,-4.479,31.017,.264,.179)
    box(bulb,k*19.272,3.075,-4.361,31.041,.087,.077,true)
  }
  for(let i=-2;i<=2;i++){
    const x=i*15.807
    for(const z of [-4.099,8.263])box(iron,x,2.981,z,.15,5.944,.159)
    fairy([x,5.931,-4.099],[x,5.931,8.263],18,1.277,.102)
  }
  for(let i=0;i<15;i++){
    const a=-PI/2+i*PI/15,b=a+PI/15
    bar(0xffcf85,[3.728*sin(a),3.827*cos(a)+.4,-4.276],[3.728*sin(b),3.827*cos(b)+.4,-4.276],.154,.11,true)
  }
  box(wood,0,.436,-6.016,6.977,.243,4.321)

  start('workshop')
  box(ruby,0,1.637,-.247,17.306,3.274,5.96)
  box(wood,0,.277,-.247,17.553,.554,6.06)
  box(cream,0,3.208,-.163,17.544,.19,6.264)
  gable(ruby,0,3.261,-.242,6.027,1.657,17.306).rotation.y=PI/2
  for(const k of [-1,1]){
    for(const x of [3.274,5.462,7.49]) {
      windowBay(k*x,1.78,2.745,1.15,1.561)
      for(const j of [-1,1])box(fir,k*x+j*.804,1.778,2.836,.314,1.684,.165)
    }
    for(const z of [2.692,-3.195])box(cream,k*8.605,1.659,z,.261,3.318,.255)
    box(cream,k*1.51,1.576,3.268,.211,3.151,.211)
    for(let j=0;j<7;j++)box(red,k*1.51,.269+j*.42,3.268,.232,.187,.232)
    fairy([k*1.995,3.179,2.993],[k*8.544,3.171,2.993],15,.602,.067)
    present(k*2.156,.013,3.037,.802,pine);present(k*2.87,.013,3.073,.59,red)
  }
  for(const j of [-1,1]){
    box(slate,0,4.092,-.242+j*1.623,17.936,.174,3.677).rotation.x=j*.473
    const top=box(snow,0,4.221,-.242+j*1.623,17.954,.122,3.654)
    top.rotation.x=j*.473
  }
  box(shadow,0,1.393,2.84,2.43,2.786,.24)
  box(pine,0,1.314,2.98,2.133,2.628,.154)
  wreath(0,1.795,3.079,.541)
  star(0,1.796,3.132,.266)
  jewel(gold,.836,1.009,3.115,.078,false)
  roof(0,2.853,3.676,1.131,3.067,.904,wood,8)
  box(bark,5.716,4.79,-.727,.835,1.785,.83)
  box(snow,5.716,5.681,-.727,1.091,.211,1.006)

  // A shallow streetscape piece. Use the ornate shopfront on the market side.
  start('bobby')
  const brick=0xb4614c, stone=0xefdfc9, bronze=0x346155
  box(brick,0,5.798,-.336,31.72,11.596,3.232)
  box(slate,0,11.651,-.339,31.601,.253,3.167)
  box(glass,0,1.623,1.288,31.526,3.246,.18)
  for(const y of [.252,3.516,4.019,7.677,10.955,11.606]){
    const major=y===3.516||y===11.606
    box(stone,0,y,-.226,31.957,major?.311:.15,3.486)
    if(major)box(snow,0,y+.197,-.196,31.979,.089,3.511)
  }
  for(let j=-4;j<=4;j++){
    const x=j*3.41
    // Recessed upper sash, arched fanlight on the first floor.
    box(stone,x,9.325,1.321,2.099,2.311,.158)
    box(glass,x,9.322,1.423,1.825,2.07,.089)
    box(stone,x,9.326,1.486,.099,2.15,.084)
    box(stone,x,9.703,1.488,1.931,.107,.091)
    drum(stone,x,5.982,1.336,1.204,1.204,.206,16).rotation.x=PI/2
    drum(glass,x,5.982,1.446,1.004,1.004,.076,16).rotation.x=PI/2
    box(stone,x,5.321,1.334,2.36,1.494,.19)
    box(glass,x,5.316,1.461,2,1.432,.082)
    box(stone,x,5.764,1.542,.107,2.472,.113)
    box(stone,x,5.95,1.54,2.156,.148,.116)
    box(stone,x,4.533,1.383,2.636,.181,.393)
    box(stone,x,7.057,1.482,.286,.452,.295)
    box(bronze,x,3.765,1.551,3.404,.653,.179)
    box(bronze,x,3.072,1.653,3.352,.137,.749).rotation.x=.227
    box(gold,x,2.941,1.959,3.345,.094,.078)
    if(j){
      box(0xffd99f,x,1.63,1.404,2.817,2.353,.082,true)
      for(const k of [-1,1])box(iron,x+k*.655,1.656,1.474,.101,2.478,.07)
      box(iron,x,2.269,1.477,2.964,.081,.089)
      for(const k of [-1,0,1])box(k?ruby:holly,x+k*.824,.76,1.491,.555,k?.716:.885,.119)
    }else{
      for(const k of [-1,1]){
        box(iron,k*.77,1.46,1.399,1.454,2.919,.211)
        box(0xffce81,k*.778,1.611,1.516,1.223,2.284,.096,true)
        box(gold,k*.268,1.105,1.591,.074,.751,.112)
      }
    }
  }
  for(let i=0;i<=9;i++){
    const x=(i-4.5)*3.41
    box(stone,x,1.679,1.466,.298,3.353,.347)
    box(stone,x,7.437,1.321,.257,6.912,.181)
    box(stone,x,11.918,1.328,.329,.478,.277)
    jewel(stone,x,12.228,1.332,.204,false)
  }
  for(const k of [-1,1]){
    const x=k*12.054
    drum(brick,x,12.106,-.034,1.425,1.425,.751,8)
    drum(stone,x,12.561,-.034,1.509,1.513,.181,8)
    drum(bronze,x,12.964,-.034,1.542,.984,.641,8)
    drum(bronze,x,13.474,-.034,.994,.222,.382,8)
    jewel(gold,x,13.818,-.034,.185,false)
    wreath(k*10.222,3.898,1.738,.655)
    fairy([k*1.111,4.19,1.757],[k*10.115,4.19,1.757],21,.685,.092)
  }
  box(brick,0,11.917,.373,5.114,1.327,2.033)
  box(stone,0,12.564,.37,5.389,.234,2.213)
  roof(0,.329,5.5,2.338,12.599,1.121,brick)
  star(0,12.993,1.508,.427)
  wreath(0,3.944,1.742,.903)
  return models
}
