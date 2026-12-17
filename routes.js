import geo from './geo.json' with { type: 'json' }
export {geo}
const d=new Int16Array(Uint8Array.from(atob(geo.grid),s=>s.charCodeAt(0)).buffer)
export const clamp=(x,a,b)=>Math.min(b,Math.max(a,x))
export function height(x,z){
  const X=clamp((x+225)/2,0,293.99),Z=clamp((z+39)/2,0,338.99)
  let u=X%1,v=Z%1,i=Math.floor(X)+Math.floor(Z)*295
  const h=((1-v)*(d[i]*(1-u)+d[i+1]*u)+v*(d[i+295]*(1-u)+d[i+296]*u))/10
  // Bare-earth lidar loses the pedestrian surface at the seafront.
  return z>500 && x>196 && x<253+(z-550)*.34 && (z<571 || x>234+(z-571)*.285) ? Math.max(h,4.9) : h
}
export function line(pts){
  let l=0, parts=[]
  for(let i=1;i<pts.length;i++){
    let [x,z]=pts[i-1],dx=pts[i][0]-x,dz=pts[i][1]-z,r=Math.hypot(dx,dz)
    if (r>.07){parts.push({l,x,z,dx:dx/r,dz:dz/r,r}); l+=r}
  }
  return {parts,l,pts}
}
export function sample(p,s,t=0,out={}){
  let i=p.parts.length-1
  while(i>0&&p.parts[i].l>s)i--
  let a=p.parts[i],b=p.parts[i+1],c=p.parts[i-1],w=s-a.l
  let dx=a.dx,dz=a.dz
  if(b && a.r-w<1.8){let f=(1.8-a.r+w)/3.6;dx+=(b.dx-dx)*f;dz+=(b.dz-dz)*f}
  else if(c&&w<1.8){let f=(1.8-w)/3.6;dx+=(c.dx-dx)*f;dz+=(c.dz-dz)*f}
  out.dx=dx;out.dz=dz;out.x=a.x+w*a.dx-t*dz;out.z=a.z+w*a.dz+t*dx
  return out
}
// Nominal clear widths are scenario inputs, not surveyed boundaries.
export const zones=[
  ['Commercial Road','West stalls',-115,86,42,'Shoppers stop along the uphill approach.'],
  ['Stage & café','Stage',-90,98,38,'The stage faces traffic passing between the two rows.'],
  ['Tree junction','Main tree',-63,95,36,'Traffic from three streets meets people turning into the Gardens.'],
  ['Lodge & Old Christchurch','East stalls',-36,87,46,'Queues face people arriving from the hill.'],
  ['Exeter Road entrance','Market arch',-56.7,109.9,31,'The arch funnels visitors between food stalls and the crossing.'],
  ['Light tunnel','Tunnel',-37,139,46,'People stop for photos on the sloping entrance.'],
  ['Ice rink approach','Ice rink',39,207,68,'The rink frontage draws the crowd to the edge of the path.'],
  ['Maze & bridges','Maze',81,226,60,'Side paths join the main walk beside the maze.'],
  ['Workshop & train','Workshop',158,285,76,'Waiting families occupy one side of the Gardens walk.'],
  ['Lower Gardens paths','Gardens',215,374,91,'The paths converge again near the lower crossing.'],
  ['Pier approach','Big Wheel',228,495,95,'Seafront arrivals meet people heading for the wheel.']
].map(([name,short,x,z,zoom,info],id)=>({id,name,short,x,z,zoom,info}))
const A=[-164,59.85],B=[-105,94.2],C=[-87.8,103],D=[-63,95],E=[-43,85],F=[32,106.5],G=[-20,38],H=[-78,137],J=[-53.32,114.32],L=geo.L,P=L.walk[0]
export const edges=[]
function edge(a,b,p,w,zone,role='',side=0){
  const e=Object.assign(line(p),{a,b,w,zone,role,side,id:edges.length})
  edges.push(e)
}
edge('A','B',[A,[-139,73.55],[-121,84.48],B],5.1,0,'shop',-1)
edge('B','C',[B,[-98.5,99.6],[-92.7,102.8],C],6.3,1,'shop',-1)
edge('C','D',[C,[-80,100.9],[-71,99.25],D],7.5,2,'food',1)
edge('D','E',[D,[-51.7,90.8],E],5.4,2,'shop',1)
edge('E','F',[E,[-32,88.1],[-17,92.0],[0,97.2],F],5.3,3,'shop',1)
edge('G','E',[G,[-31,65],[-37.5,76],E],4.6,3)
edge('C','H',[C,[-87,112.5],[-85.2,124.5],H],4.7,1,'food',-1)
edge('D','J',[D,[-60.9,99.4],[-59.62,105],[-56.7,110],J],3.4,4,'food',1)
edge('J','K',P.slice(0,6),4.2,5,'photo',1)
edge('K','L',P.slice(5,10),5.1,6,'rink',-1)
edge('L','M',P.slice(9,14),4.3,7,'maze',-1)
edge('L','N',L.bh[0],3.3,7)
edge('L','O',L.rinkbridge[0],3,7,'maze',1)
edge('M','Q',P.slice(13,22),4.4,8,'train',-1)
edge('M','R',L.eastpath[0].slice(0,3),3,7)
edge('R','S',L.westover[0],3.4,7)
edge('R','Q',L.eastpath[0].slice(2),3.4,8,'photo',1)
edge('Q','T',P.slice(21,27),4.1,9,'photo',1)
edge('Q','U',[P[21],P[20],...L.lowerloop[0].slice(1)],3.1,9)
edge('T','U',P.slice(26,28),4,9)
edge('U','V',P.slice(27),5.1,10,'wheel',1)
// Optional frontage routes approach stalls, the stage and the Lodge.
const X=[-89.3,95.7],Y=[-65.4,90.2],Z=[-46,79.4]
edge('C','X',[C,[-88.3,99],X],4.8,1,'show',-1)
edge('X','Y',[X,[-84,93.2],[-75,92.3],Y],5,1,'cafe',-1)
edge('Y','D',[Y,D],4.2,2)
edge('Y','Z',[Y,[-63.1,85],[-54,82.3],Z],4.8,3,'lodge',-1)
edge('Z','E',[Z,E],4.7,3)
edge('K','L',[P[5],[5.8,179],[22,188.1],[41,200.5],[60.4,213.3],P[9]],3.8,6,'rink',-1)
edge('X','W',[X,[-92.3,95.3],[-95.7,96.3]],3.6,1,'show',-1)
export const gapEdges=[0,1,2,4,7,8,9,10,13,17,20]
export const blockageAt=e=>e.zone===4?e.l*.73:e.zone===3?e.l*.24:e.l*.51
export function gap(e,s,c){
  const closed=c.block===e.zone&&e.id===gapEdges[e.zone]?clamp((6.5-Math.abs(s-blockageAt(e)))/4.5,0,1)*Math.min(c.loss/100*e.w,e.w-1.23):0
  return [closed/2,(e.w-closed)/2]
}
export const links={}
edges.forEach(e=>{
  ;(links[e.a]??=[]).push({e,to:e.b,dir:1})
  ;(links[e.b]??=[]).push({e,to:e.a,dir:-1})
})
export const routes=[
  ['ABCDEF',10],['ABCDEG',7],['HCDEF',6],['HCBA',4],['GEF',3],
  ['ABCDJKL',9],['GEDJKL',8],['FEDJKL',10],['HCDJKL',6],
  ['DJKLMQTUV',7],['DJKLMRQUV',3],['NLM',2],['OLKJD',2],
  ['JKLMRS',3],['NLMQTUV',2],['OLMRQUV',2],['SRQTUV',2],
  ['BCD',4],['CDE',5],['DEG',3],['DCB',3],['CDJ',4],['JKL',2],
  ['ABCXYZEF',6],['HCXYZEG',5],['WXYDJ',5],['GEZYXCBA',5],['DCXW',3],
  ['WXYZEF',6],['DCXYD',3],['EG',2],['JKL',3],['NLKJ',3],['OLKJD',3]
].map(([s,weight])=>{
  const f=Array.from(s.slice(1),(to,i)=>{
    const list=links[s[i]].filter(r=>r.to===to)
    return list.length>1&&weight<=4?list[1]:list[0]
  })
  if(f.some(r=>!r))throw new Error(s)
  const b=f.slice().reverse().map(({e,dir})=>({e,dir:-dir}))
  return {s,weight,f,b,len:f.reduce((v,r)=>v+r.e.l,0)}
})
export function nearest(x,z){
  let min=Infinity,r
  for(const e of edges) for(const a of e.parts){
    const s=a.l+clamp((x-a.x)*a.dx+(z-a.z)*a.dz,0,a.r),p=sample(e,s)
    let v=Math.hypot(p.x-x,p.z-z)
    if(v<min){min=v;r={e,s,...p,dist:v}}
  }
  return r
}
