import {snapshot} from './model.js'

export function compare(day,t,config,zone,report){
  let rows=[]
  for(let i=0;i<5;i++){
    const c={...config,seed:config.seed+i}
    const ref=snapshot(day,t,{...c,block:-1})
    const withBlock=snapshot(day,t,{...c,block:zone})
    rows.push({day,t,zone,seed:c.seed,open:ref.z[zone],narrow:withBlock.z[zone]})
    report?.(rows)
  }
  return rows
}
export function summarise(rows){
  const valid=rows.filter(r=>r.open.pass>0&&r.narrow.pass>0)
  if(!valid.length)return null
  const mean=key=>valid.reduce((v,r)=>v+r[key].ratio,0)/valid.length
  const a=mean('open'),b=mean('narrow')
  return {a,b,d:Math.round((b-a)*1000)/10,higher:valid.filter(r=>r.narrow.ratio>r.open.ratio).length,n:valid.length}
}
