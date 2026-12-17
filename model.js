import {clamp,height,sample,gap,routes,zones,edges} from './routes.js'
export const days=['Mon','Tue','Wed','Thu','Fri','Sat','Sun']
export const settings={demand:100,gardens:100,reverse:47,browse:44,dwell:38,events:100,buggy:7,bike:2,scooter:3,block:-1,loss:55,slope:true,seed:24}
const schedule=[[],[],[],[[20,21]],[[16,18.75],[19,19.75]],[[10,12],[13,15],[17,18.75],[19,19.75],[20,21]],[[11,12],[13,14]]]
export function current(day,time){
  const snow=times=>times.some(t=>time>=t&&time<t+.25)
  const show=schedule[day].some(([a,b])=>time>=a&&time<b)
  const lodge=snow(day>=4?[14,17,19]:[17]),garden=snow(day>=4?[14,16,18,19]:[17]),roam=day>4&&(time>=11&&time<13||time>=14&&time<16)
  const labels=[show&&'Stage show',lodge&&'Lodge snow',garden&&'Gardens snow',roam&&'Characters'].filter(Boolean)
  return {show,lodge,garden,roam,labels}
}
const wk=[.17,.34,.54,.59,.56,.64,.74,.94,.96,.79,.51,.33,.16,.09]
const we=[.38,.65,.81,.9,.98,.95,1,1.12,1.07,.97,.72,.52,.32,.12]
export function demand(day,t,c){
  const a=day>4?we:wk,h=clamp(t-10,0,12.999),j=Math.floor(h),f=h-j,ev=current(day,t)
  let scale=[.66,.71,.74,.84,1.03,1,.88][day]
  if(day===6&&t>17)scale*=Math.max(.36,1-(t-17)*.135)
  return Math.round(920*scale*(a[j]*(1-f)+a[j+1]*f)*c.demand/100*(1+c.events/100*(.08*ev.show+.04*ev.lodge+.04*ev.garden+.04*ev.roam)))
}
export function rng(seed){
  return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
}
export const percent=n=>Math.round(100*n)+'%'
export const clock=t=>[Math.floor((t*60+.00001)/60),Math.floor(t*60+.00001)%60].map(n=>('0'+n).slice(-2)).join(':')
export const status=n=>n<.17?'#58dace':n<.33?'#ffd073':n<.5?'#ff9467':'#ff6171'
const store=()=>({pass:0,slow:0,stop:0,all:0,queue:0,ratio:0,ewmaP:0,ewmaS:0,slowed:0})
const types={walk:[.29,1.36],child:[.24,1.11],bike:[.53,1.21],buggy:[.49,1.02],scooter:[.39,1.33]}
const tripWeight=(r,c)=>r.weight*(r.s.includes('M')||r.s.includes('Q')?c.gardens/100:r.s.includes('K')?Math.sqrt(c.gardens/100):1)
const key=(x,z)=>Math.floor(x/2.4)+Math.floor(z/2.4)*2048
const offsets=[0,1,-1,2048,2049,2047,-2048,-2049,-2047]
export const MAX=2600
export class Model{
  constructor(day,t,c={...settings}){
    this.c={...c};this.day=day;this.t=t;this.rand=rng(723136+c.seed*903+Math.floor(t*4)*71+day*1954)
    this.agents=[];this.counter=0;this.hash=new Map();this.queues=new Map();this.z=zones.map(store);this.seconds=0
    this.total=routes.reduce((s,r)=>s+tripWeight(r,c),0);this.env=current(day,t);this.target=Math.min(MAX,demand(day,t,c))
    for(let i=0;i<this.target;i++)this.add(true)
  }
  add(initial){
    const r=this.rand,c=this.c
    let ticket=r()*this.total
    const route=routes.find(rt=>(ticket-=tripWeight(rt,c))<=0)||routes[0]
    const trip=r()*100<c.reverse?route.b:route.f
    let offset=initial?route.len*r():r()*1.5,step=0
    while(offset>trip[step].e.l){offset-=trip[step++].e.l}
    const v=r()*100,type=v<c.buggy?'buggy':v<c.buggy+c.bike?'bike':v<c.buggy+c.bike+c.scooter?'scooter':v<c.buggy+c.bike+c.scooter+8?'child':'walk'
    const [radius,base]=types[type],free=base*(.76+r()*.44)
    const a={trip,step,type,radius,free,id:++this.counter,cruise:free,speed:free,state:'walking',lane:r()*1.08-.92,linger:0,wait:0,turn:0,blocked:0,angle:0,sideSpeed:0,slot:0}
    this.enter(a,offset,true,initial)
    this.agents.push(a)
  }
  enter(a,offset,first=false,initial=false){
    const r=this.rand,c=this.c,{e,dir}=a.trip[a.step]
    a.e=e;a.dir=dir;a.s=dir===1?offset:e.l-offset
    const [mid,hw]=gap(e,a.s,c)
    a.t=first?mid+a.lane*dir*(hw-a.radius):clamp(a.t*a.prev*dir,-hw+a.radius,hw-a.radius)
    a.prev=dir;a.stop=null;a.state='walking';a.q=null;a.wait=0;a.linger=0
    const p=sample(e,a.s,a.t,a)
    a.y=height(p.x,p.z)
    if(first)a.angle=Math.atan2(dir*p.dx,dir*p.dz)
    if(!e.role)return
    const ev=this.env,t=this.t,draw=c.events/100
    const show=e.role==='show'&&ev.show, snow=e.role==='lodge'&&ev.lodge||e.role==='photo'&&e.zone===5&&ev.garden
    const factor=({show:show?.12+1.14*draw:.12,cafe:t>=11&&t<22?.6:0,shop:t>=11&&t<20?.85:0,food:t>=11&&t<22?1:0,lodge:t>=11?(.65+(snow?1.3*draw:0)):0,
       rink:.47,maze:.54,train:.62,wheel:.4,photo:.32+(snow?1.2*draw:0)})[e.role]||0
    const chance=clamp(factor*c.browse/100+(ev.roam&&e.zone<9?.045*draw:0),0,.93)
    if(r()>chance)return
    const spots=Math.max(1,Math.round(e.l/6)),slot=Math.floor(r()*spots)
    let s=e.l*(.12+.76*(slot+.5)/spots),attraction=show||snow||e.role==='photo'
    const service=!attraction&&['food','lodge','train'].includes(e.role)
    if(show)s=e.l*(.26+.53*r())
    if(e.role==='lodge')s=e.l*(.4+.52*r())
    if(e.role==='food'&&e.id===2)s=e.l*(.2+.55*r())
    if(e.role==='shop'&&e.id===0)s=e.l*(r()<.6?.23+.34*r():.78+.215*r())
    if(e.role==='photo'&&e.zone===5)s=e.l*(.16+.45*r())
    if(e.role==='rink')s=e.l*(.54+.34*r())
    if(e.role==='train')s=e.l*(.14+.48*r())
    const duration=c.dwell*(.48+r())*(show?2.7:snow?1.35:e.role==='photo'?.46:service?.7:1)
    a.stop={s,side:e.side,duration,depth:show?.3+2.75*r():.12+r()*(attraction?1.3:.56),service,key:e.id*100+(service?Math.round(s/6):slot),attraction}
    if(initial&&r()<clamp(duration/(duration+e.l/freeSpeed(a)),.04,.72)){
      a.s=s;this.stop(a,true)
      a.t=this.desired(a);sample(e,a.s,a.t,a);a.y=height(a.x,a.z)
    }else if(dir*(s-a.s)<.1)a.stop=null
  }
  stop(a,first){
    const s=a.stop
    a.linger=s.duration*(first?.12+this.rand()*.88:1)
    a.state=s.attraction?'watching':'browsing'
    if(s.service){
      if(!this.queues.has(s.key))this.queues.set(s.key,[])
      a.q=this.queues.get(s.key)
      if(a.q.length>=7){a.stop=null;a.linger=0;a.q=null;a.state='walking';return}
      a.q.push(a);a.state=a.q.length>1?'queueing':'browsing'
    }
    a.speed=0
  }
  desired(a){
    let [mid,hw]=gap(a.e,a.s,this.c),lim=Math.max(.02,hw-a.radius-.055)
    let target=a.lane*a.dir*lim
    if(a.stop){
      let idx=a.q?a.q.indexOf(a):0,goal=(lim-a.stop.depth-idx*.65)*a.stop.side
      const f=a.linger>0?1:clamp(1-Math.abs(a.s-a.stop.s)/5,0,1)
      target+=(goal-target)*f
    }
    return mid+clamp(target,-lim,lim)
  }
  step(dt=.18){
    this.seconds+=dt
    const list=this.agents,c=this.c,H=this.hash
    H.clear()
    for(const a of list){a.cell=key(a.x,a.z);a.next=H.get(a.cell);H.set(a.cell,a);a.avoid=0;a.limit=1}
    // Compare positions at the start of each step so opposing flows see each other.
    for(const a of list){
      let dx=a.dx,dz=a.dz
      for(let i=0;i<9;i++){
        for(let b=H.get(a.cell+offsets[i]);b;b=b.next){
          if(b===a)continue
          const x=b.x-a.x,z=b.z-a.z,dist2=x*x+z*z
          if(dist2>5.76)continue
          const along=(x*dx+z*dz)*a.dir,side=z*dx-x*dz,sep=a.radius+b.radius+.018
          if(along<-.14||Math.abs(side)>sep+.36)continue
          let sign=side>0?-1:1
          if(Math.abs(side)<.08)sign=-a.dir
          const opp=(dx*b.dx+dz*b.dz)*a.dir*b.dir<-.15
          if(a.linger>0){
            if(!a.q&&b.linger>0&&dist2<sep*sep)a.avoid+=sign*.48
            continue
          }
          const free=along-Math.sqrt(Math.max(0,sep*sep-side*side))
          if(Math.abs(side)<sep){
            const f=clamp((free+.01)/(opp?.68:.45),0,1)
            a.limit=Math.min(a.limit,f)
          }
          if(along<1.85)a.avoid+=sign*clamp(1.9-along,0,1.2)*clamp((sep+.28-Math.abs(side))*1.65,0,1)*(opp?1.22:.93)
        }
      }
    }
    for(const v of this.z)v.pass=v.stop=v.slow=v.all=v.queue=0
    this.stopped=this.slow=this.queued=0
    for(let i=list.length-1;i>=0;i--){
      const a=list[i],e=a.e,u=a.dir,stats=this.z[e.zone]
      stats.all++
      if(a.linger>0){
        if(!a.q||a.q[0]===a){a.linger-=dt;if(a.q)a.state='browsing'}
        else {this.queued++;stats.queue++}
        if(a.linger<=0){
          if(a.q)a.q.shift()
          a.q=null;a.stop=null;a.state='walking'
        }
        this.stopped++;stats.stop++
      }else{
        let grade=0
        if(c.slope){
          const p=sample(e,clamp(a.s+u*2,0,e.l),a.t)
          grade=(height(p.x,p.z)-a.y)/2
        }
        a.cruise=a.free*clamp(1-3.35*Math.max(0,grade)-Math.max(0,-grade-.05)*2,.51,1)
        // An impasse prompts a slow sideways pass. Gradually relax personal space,
        // with staggered timing so pairs do not both yield forever.
        const squeeze=clamp((a.wait-1.7-(a.id%9)*.19)/3.5,0,1)
        a.speed=Math.min(a.cruise*Math.max(a.limit,squeeze*.47),a.speed+dt*1.6)
        if(a.speed<a.cruise*.5){this.slow++;stats.slow++;a.wait+=dt}else a.wait=0
        stats.pass++
        a.s+=dt*a.speed*u
        if(a.stop&&(a.s-a.stop.s)*u>=0){a.s=a.stop.s;this.stop(a,false)}
      }
      if(a.s>e.l||a.s<0){
        let d=a.s<0?-a.s:a.s-e.l
        if(++a.step>=a.trip.length){
          list[i]=list[list.length-1];list.pop();continue
        }
        this.enter(a,d);continue
      }
      let [mid,hw]=gap(e,a.s,c),lim=Math.max(.02,hw-a.radius-.04)
      let steer=(this.desired(a)-a.t)*(a.linger>0?1.85:.64)+a.avoid
      if(a.wait>1.8)steer+=Math.sin(a.wait*1.56+a.id)*.52
      a.sideSpeed+=(clamp(steer,-.87,.87)-a.sideSpeed)*Math.min(1,dt*5)
      a.t=mid+clamp(a.t-mid+a.sideSpeed*dt,-lim,lim)
      sample(e,a.s,a.t,a);a.y=height(a.x,a.z)
      let angle=Math.atan2(u*a.dx,u*a.dz)
      if(a.linger>0&&a.stop){
        let dest=e.role==='show'?[-93,90]:e.role==='lodge'?[-56,73.8]:e.role==='cafe'?[-76.7,79.3]:e.role==='rink'?[43,180.8]:null
        angle=dest?Math.atan2(dest[0]-a.x,dest[1]-a.z):Math.atan2(-a.dz*a.stop.side,a.dx*a.stop.side)
      }
      a.angle+=Math.atan2(Math.sin(angle-a.angle),Math.cos(angle-a.angle))*Math.min(1,dt*5)
    }
    for(const v of this.z){
      const f=Math.exp(-dt/9)
      v.ewmaP=v.ewmaP*f+v.pass*(1-f);v.ewmaS=v.ewmaS*f+v.slow*(1-f)
      v.ratio=v.ewmaS/Math.max(1,v.ewmaP)
    }
    for(let i=0;i<Math.min(7,Math.ceil((this.target-list.length)*.28));i++)this.add(false)
  }
}
function freeSpeed(a){return Math.max(.6,a.free)}
export function snapshot(day,t,c){
  const m=new Model(day,t,c),tally=zones.map(()=>[0,0,0,0])
  let slow=0,pass=0,stop=0,queue=0
  for(let i=0;i<200;i++){
    m.step(.2)
    if(i<50)continue
    for(let j=0;j<tally.length;j++){
      const r=tally[j],z=m.z[j]
      r[0]+=z.slow;r[1]+=z.pass;r[2]+=z.stop;r[3]+=z.queue
      slow+=z.slow;pass+=z.pass;stop+=z.stop;queue+=z.queue
    }
  }
  return {day,t,n:m.target,ratio:slow/Math.max(1,pass),stop:Math.round(stop/150),queue:Math.round(queue/150),
    z:tally.map(([a,b,d,q])=>({ratio:a/Math.max(b,1),pass:Math.round(b/150),stop:Math.round(d/150),queue:Math.round(q/150)}))}
}
