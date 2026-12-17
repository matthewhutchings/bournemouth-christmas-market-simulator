import {clamp,geo,height,sample,line,edges,zones,nearest,gapEdges,blockageAt} from './routes.js'
import {status} from './model.js'
const L=geo.L
export function mapView(canvas,mini=false){
  const g=canvas.getContext('2d')
  let width=0,H=0,k,x,z,a=0
  function pos(px,pz){return {x:width/2+(Math.cos(a)*(px-x)-Math.sin(a)*(pz-z))*k,y:H/2+(Math.sin(a)*(px-x)+Math.cos(a)*(pz-z))*k,valid:true}}
  function unproject(u,v){
    let X=(u-width/2)/k,Z=(v-H/2)/k
    return {x:x+Math.cos(a)*X+Math.sin(a)*Z,z:z-Math.sin(a)*X+Math.cos(a)*Z}
  }
  function paint(arr,col,w){
    if(w){g.lineWidth=w;g.strokeStyle=col}else g.fillStyle=col
    for(const p of arr){g.beginPath();for(const [x,z] of p)g.lineTo(x,z);w?g.stroke():g.fill()}
  }
  function circle(x,z,r,c){g.beginPath();g.arc(x,z,r,0,2*Math.PI);g.fillStyle=c;g.fill()}
  function render(m,v){
    const W=canvas.clientWidth,h=canvas.clientHeight
    if(width!==W||H!==h){width=W;H=h;canvas.width=W*2;canvas.height=h*2}
    if(!H)return
    x=mini?56:v.x;z=mini?281:v.z
    k=mini?Math.min(width/534,H/678):H/(v.dist*.91);a=mini?0:v.yaw
    g.setTransform(2,0,0,2,0,0)
    g.fillStyle='#1a2c3c';g.fillRect(0,0,width,H)
    g.save();g.translate(width*.5,H*.5);g.scale(k,k);g.rotate(a);g.translate(-x,-z)
    g.lineCap='round';g.lineJoin='round'
    paint(L.park,'#30514f');paint(L.build,'#2a4052');paint(L.key,'#395066');paint(L.sea,'#1d5068')
    paint(L.beach,'#4b5157');paint(L.pier,'#6e685e');paint(L.road,'#4a6072',mini?5:7);paint(L.path,'#597171',mini?3:2.5);paint(L.water,'#529fbc',mini?6:4.3)
    for(let e of edges){
      let val=m.z[e.zone]
      paint([e.pts],mini?(val.all?status(val.ratio):'#596e80'):'#8493a3',mini?(e.id===7||e.id===9?3.9:2.3)/k:e.w)
    }
    if(!mini){
      paint(L.band,'#e7b771',2.5)
      for(const p of Object.values(geo.markers))circle(...p,1.8,'#efb369')
      for(const a of m.agents){
        if(v.heat&&a.speed<a.cruise*.5&&!a.linger)circle(a.x,a.z,1.4,'#ff874593')
        circle(a.x,a.z,a.radius,a.linger?'#d2a1f2':a.speed<a.cruise*.5?'#ff6542':'#17333a')
      }
    }
    if(m.c.block>=0){
      const e=edges[gapEdges[m.c.block]],b=sample(e,blockageAt(e))
      circle(b.x,b.z,mini?4/k:1.4,'#ff5166')
    }
    g.restore()
    if(mini){
      const small=width<116
      function text(x,z,t,offsetX,offsetZ){
        const p=pos(x,z)
        g.font='600 12px system-ui';g.lineWidth=3;g.strokeStyle='#182c3c';g.fillStyle='#e7f2fc'
        let u=clamp(p.x+offsetX,6,width-g.measureText(t).width-5),w=clamp(p.y+offsetZ,14,H-6)
        g.strokeText(t,u,w);g.fillText(t,u,w)
      }
      if(!small){text(-65,93,'Square',-28,-15);text(80,263,'Gardens',-62,23);text(221,554,'Pier',-32,9);text(-193,543,'N',0,11);let north=pos(-193,543);g.fillStyle='#dce9f3';g.beginPath();g.moveTo(north.x+4,north.y-13);g.lineTo(north.x+8,north.y-1);g.lineTo(north.x+4,north.y-4);g.lineTo(north.x,north.y-1);g.closePath();g.fill()}
      const p=pos(v.x,v.z)
      g.save();g.translate(p.x,p.y);g.rotate(-v.yaw)
      g.fillStyle='#dafffa40';g.beginPath();g.moveTo(0,0);g.arc(0,0,24,-2.16,-.98);g.closePath();g.fill()
      circle(0,0,9,'#111e2ba8');g.beginPath();g.moveTo(0,-9);g.lineTo(6.7,6);g.lineTo(0,3);g.lineTo(-6.7,6);g.closePath();g.fillStyle='white';g.fill()
      g.restore()
    }
  }
  return {render,unproject,project:(x,y,z)=>pos(x,z)}
}
