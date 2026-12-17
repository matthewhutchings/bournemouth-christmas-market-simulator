import {strict as assert} from 'node:assert'
import {Model,settings,snapshot,current,demand,MAX} from './model.js'
import {zones,edges,routes,height,sample,gap,geo} from './routes.js'
import {makeLandmarks} from './landmarks.js'
import {compare,summarise} from './compare.js'
import {readFileSync,writeFileSync} from 'node:fs'
assert.equal(zones.length,11)
assert.equal(Object.keys(makeLandmarks()).length,14)
assert.ok(Math.abs(height(-53.32,114.32)-7.66)<.25)
assert.ok(height(-53.32,114.32)>height(-20,157)+2)
for(const r of routes)for(const trip of [r.f,r.b])for(let j=0;j<trip.length-1;j++){
 const a=trip[j],b=trip[j+1]
 const p=a.e.pts.at(a.dir>0?-1:0),q=b.e.pts.at(b.dir>0?0:-1)
 assert.ok(Math.hypot(q[0]-p[0],q[1]-p[1])<.12)
}
assert.ok(current(5,17).show&&current(5,17).lodge)
assert.ok(current(3,20.5).show&&!current(4,20).show&&current(4,18).garden)
assert.ok(demand(5,17,settings)>demand(1,11,settings))
for(let cfg of [settings,{...settings,block:4,loss:75,bike:15,buggy:28,scooter:20,demand:195},{...settings,browse:0,events:0,slope:false}]){
 const m=new Model(5,17,cfg)
 for(let j=0;j<220;j++){
   m.step(.2)
   if(j%11)continue
   assert.ok(m.agents.length<=MAX)
   for(let a of m.agents){
     assert.ok([a.x,a.z,a.y,a.speed,a.angle].every(Number.isFinite))
     assert.ok(a.s>=0&&a.s<=a.e.l)
     const [mid,width]=gap(a.e,a.s,cfg)
     assert.ok(Math.abs(a.t-mid)<=width+.0001)
   }
   assert.ok(m.slow+m.stopped<=m.target+2)
   assert.ok(m.queued<=m.stopped)
   if(!cfg.browse)assert.equal(m.stopped,0)
 }
}
const ref=snapshot(5,17,settings)
assert.deepEqual(ref,snapshot(5,17,settings))
const pairs=compare(5,17,settings,4),summary=summarise(pairs)
console.log('Exeter Road',summary)
assert.ok(summary.d>0)
assert.equal(pairs[0].open.ratio,ref.z[4].ratio)
const week=[]
for(let t=10;t<=22;t++)for(let d=0;d<7;d++){
 let s=snapshot(d,t,settings)
 assert.equal(s.z.length,11)
 for(const v of [s,...s.z])assert.ok(v.ratio>=0&&v.ratio<=1)
 week.push(s)
}
assert.equal(week.length,91)
console.log('Checked',routes.length,'routes,',edges.length,'segments, 91 starts and 11 zones. Peak whole-site sample',week.slice().sort((a,b)=>b.ratio-a.ratio)[0].t)
const html=readFileSync('dist/index.html','utf8')
assert.ok(!html.includes('/*INLINE_SCRIPT*/')&&!html.includes('/*INLINE_STYLES*/'))
assert.ok(!html.includes('/Users/')&&!html.includes('appgprj_'))
if(process.argv[2])writeFileSync(process.argv[2],JSON.stringify({settings,week,pairs,summary}))
assert.ok(html.includes('Copyright (c) 2026 Matthew Hutchings'))
assert.ok(html.includes('View source on GitHub'))
assert.deepEqual(readFileSync('samples/market.jpg'),readFileSync('dist/market.jpg'))
