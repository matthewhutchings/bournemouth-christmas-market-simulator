import {snapshot} from './model.js'
import {compare} from './compare.js'
self.onmessage=({data})=>{
  if(data.kind==='pair')compare(data.day,data.t,data.config,data.zone,rows=>self.postMessage(rows))
  else for(let j=10;j<=22;j++)for(let i=0;i<7;i++)self.postMessage(snapshot(i,j,data))
}
