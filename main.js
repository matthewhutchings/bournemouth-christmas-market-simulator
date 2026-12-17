import {summarise,compare} from './compare.js'
import {geo,edges,zones,nearest,height,gapEdges,clamp,sample,blockageAt} from './routes.js'
import {Model,days,demand,settings,percent,status,clock,current,snapshot,MAX} from './model.js'
import {makeScene} from './scene.js'
import {mapView} from './map.js'
const workerSrc=__WEEK__
const $=id=>document.getElementById(id),all=s=>[...document.querySelectorAll(s)]
const icons={info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v6m0-10v.3',box:'M3 7l9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5M12 12v10',person:'M15 4a2 2 0 1 0-4 0 2 2 0 1 0 4 0M6 13l2-4 4-1 3 4 4 1m-7-5-2 7-4 6m4-6 5 2 1 5',map:'M3 5l6-2 6 3 6-3v16l-6 2-6-3-6 3zM9 3v15m6-12v15',
heat:'M12 2c1 5-6 7-3 12 3-1 5-4 6-7 3 3 5 6 5 9 0 8-16 8-16-1 0-5 3-9 8-13z',home:'M3 10l9-8 9 8v11h-6v-8H9v8H3z',
plus:'M5 12h14M12 5v14',minus:'M5 12h14',pin:'M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
expand:'M8 4H4v4m12-4h4v4M8 20H4v-4m12 4h4v-4',resize:'M5 14v5h5M14 5h5v5M5 19 19 5',
pause:'M8 5v14M16 5v14',play:'M6 4l13 8-13 8Z',reset:'M3 11a9 9 0 1 1 2.6 7.5M3 4v7h7',save:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',close:'M5 5l14 14M19 5 5 19'}
function icon(name){return '<svg viewBox="0 0 24 24" aria-hidden="true" fill="'+(name==='play'?'currentColor':'none')+'" stroke="currentColor" stroke-width="'+(name==='pause'?3.5:1.75)+'" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[name]+'"/></svg>'}
for(let b of all('[data-icon]'))b.insertAdjacentHTML('afterbegin',icon(b.dataset.icon))
function save(name,text,type){
 const url=URL.createObjectURL(new Blob([text],{type})),a=document.createElement('a')
 a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),3000)
}
$('geodata').onclick=()=>save('Bournemouth-map.json',JSON.stringify({...geo,metadata:{licence:'Street data (c) OpenStreetMap contributors ODbL 1.0. Terrain (c) Environment Agency 2022 OGL 3.0',coordinates:'Local x east, z south, metres from longitude -1.879 latitude 50.721',grid:'2 m row-major from NW. Base64 signed little-endian int16, units 0.1m ODN.'}}),'application/json')
$('aerial').href=geo.photos['11']
for(let a of all('article a')){a.target='_blank';a.rel='noopener noreferrer'}
$('help').onclick=()=>$('guide').showModal()
$('close').onclick=()=>$('guide').close()
let c={...settings},day=5,time=17,running=true,sim,tab='flow',chosen=-1,showAll=false,dirty=true,budget=0
let vis=true,scene,flat,week=[],worker,task=0,area=-1
const mini=mapView($('minimap'),true),cam={x:-65,z:94,yaw:.31,dist:61,pitch:.72,mode:'orbit',heat:false}
const view=$('canvasFrame'),miniEl=$('minimap')
let hintTimer
function hint(t,duration=5000){
  clearTimeout(hintTimer);$('hint').textContent=t;$('hint').style.opacity=1
  hintTimer=setTimeout(()=>$('hint').style.opacity=0,duration)
}
function start(d=day,t=time){
 clearPair();day=d;time=t;budget=0
 sim=new Model(day,time,c)
 for(let i=0;i<50;i++)sim.step(.2)
 sim.seconds=0
 updateTime();refresh();dirty=true
}
function toggleRun(){
 running=!running
 let b=$('play'),s=running?'Pause':'Play'
 b.innerHTML=icon(running?'pause':'play');b.title=s;b.setAttribute('aria-label',s)
}
$('play').onclick=toggleRun;$('restart').onclick=()=>start()
function track(input){input.style.setProperty('--pos',100*(input.value-input.min)/(input.max-input.min)+'%')}
$('days').innerHTML=days.map((d,i)=>'<button title="'+d+' '+(14+i)+' December 2026">'+d+' <b>'+(14+i)+'</b></button>').join('')
all('#days button').forEach((b,i)=>b.onclick=()=>start(i,Math.floor(time*60)/60))
$('hours').innerHTML=Array.from({length:7},(_,i)=>'<button>'+clock(10+i*2)+'</button>').join('')
all('#hours button').forEach((b,i)=>{b.style.left=i*120/779*100+'%';b.onclick=()=>start(day,10+i*2)})
function showTime(t){
 $('clock').textContent=clock(t)
 const events=current(day,t+.000001).labels
 $('event').textContent=events.length?events.join(' · '):t<11?'Morning arrivals':t>=22?'Lodge open':t>=20?'Evening food & drink':'Market open'
 $('time').setAttribute('aria-valuetext',clock(t));track($('time'))
}
let scrubbing=false
$('time').oninput=()=>{scrubbing=true;showTime(+$('time').value/60)}
$('time').onchange=()=>{scrubbing=false;start(day,+$('time').value/60)}
$('time').onblur=()=>{if(scrubbing)$('time').onchange()}
function updateTime(){
 if(scrubbing)return
 $('time').value=Math.floor(time*60+.00001)
 showTime(time)
 all('#days button').forEach((b,i)=>{b.classList.toggle('active',i===day);b.setAttribute('aria-pressed',i===day)})
 if(tab==='week')markSlot()
}
function setMode(mode){
 if(!scene&&mode!=='plan')return
 if(mode==='walk'){
   let n=nearest(cam.x,cam.z);cam.x=n.x;cam.z=n.z;cam.pitch=.055
   hint('W A S D or arrows to walk · Drag to look around')
 }else{
   cam.pitch=.74
   if(mode==='plan'){cam.yaw=0;cam.dist=Math.max(75,cam.dist);hint('Drag to pan · Scroll to zoom · Double-click a path to focus')}
   else{cam.dist=Math.min(cam.dist,105);hint('Drag to orbit · Right-drag to pan · Scroll to zoom')}
 }
 cam.mode=mode
 if(mode==='walk'&&cam.heat)toggleHeat()
 for(let b of all('[data-mode]')){b.classList.toggle('active',b.dataset.mode===mode);b.setAttribute('aria-pressed',b.dataset.mode===mode)}
 $('pad').hidden=mode!=='walk'
 $('plus').disabled=$('minus').disabled=mode==='walk'
 dirty=true
}
all('[data-mode]').forEach(b=>b.onclick=()=>setMode(b.dataset.mode))
function toggleHeat(){
 cam.heat=!cam.heat
 if(cam.heat&&cam.mode==='walk')setMode('orbit')
 $('heat').setAttribute('aria-pressed',cam.heat);dirty=true
 if(cam.heat)hint('Amber marks forced slowing · Red marks more than two seconds',5500)
}
$('heat').onclick=toggleHeat
function attract(x,z,dist=54,angle){
 const p=nearest(x,z)
 if(cam.mode==='walk'){
  cam.x=p.x;cam.z=p.z;cam.yaw=Math.atan2(-p.dx,-p.dz)
 }else{
  cam.x=x;cam.z=z;cam.dist=cam.mode==='plan'?dist*1.65:dist
  if(cam.mode==='orbit'){cam.yaw=angle??(x<0?.3:2.47);cam.pitch=.74}
 }
 dirty=true
}
function focus(id){
 chosen=id
 const q=zones[id]
 attract(q.x,q.z,q.zoom,id===1?-.2:id===4?.54:id===6?-.53:undefined)
 refresh()
 hint(q.info);if(tab==='flow')$('flow').scrollTop=0
}
$('home').onclick=()=>{chosen=-1;setMode(scene?'orbit':'plan');attract(-65,94,61,.31);refresh()}
$('labels').onclick=()=>{vis=!vis;$('labels').setAttribute('aria-pressed',vis);$('tags').hidden=!vis;dirty=true}
$('expand').onclick=()=>{
 const on=document.body.classList.toggle('large');$('expand').title=on?'Restore layout':'Expand view'
 $('expand').setAttribute('aria-label',$('expand').title);dirty=true
}
$('miniSize').onclick=()=>{$('mini').classList.toggle('big');dirty=true}
miniEl.onclick=e=>{
 let r=miniEl.getBoundingClientRect(),p=mini.unproject(e.clientX-r.left,e.clientY-r.top)
 const q=nearest(p.x,p.z);chosen=q.e.zone;attract(q.x,q.z,q.e.zone<5?45:70);refresh()
}
function zoom(v){
 if(cam.mode!=='walk')cam.dist=clamp(cam.dist*v,7.5,cam.mode==='plan'?790:275)
 dirty=true
}
$('plus').onclick=()=>zoom(.77);$('minus').onclick=()=>zoom(1.3)
const keys=new Set(),fingers=new Map()
function move(f,r){
 let x=cam.x+r*Math.cos(cam.yaw)-f*Math.sin(cam.yaw),z=cam.z-r*Math.sin(cam.yaw)-f*Math.cos(cam.yaw)
 if(cam.mode==='walk'){
   let p=nearest(x,z)
   let d=Math.max(.1,p.e.w/2-.38),k=p.dist>d?d/p.dist:1
   x=p.x+(x-p.x)*k;z=p.z+(z-p.z)*k
 }
 cam.x=clamp(x,-185,312);cam.z=clamp(z,10,583);dirty=true
}
function mappedKey(e){return ({arrowup:'w',arrowleft:'a',arrowright:'d',arrowdown:'s'})[e.key.toLowerCase()]||e.key.toLowerCase()}
addEventListener('keydown',e=>{
 if(e.metaKey||e.ctrlKey||e.altKey||$('guide').open||['INPUT','SELECT'].includes(e.target.tagName))return
 if(e.code==='Space'&&e.target.tagName!=='BUTTON'){e.preventDefault();if(!e.repeat)toggleRun()}
 if(e.key==='Escape'&&document.body.classList.contains('large'))$('expand').click()
 let k=mappedKey(e)
 if(['w','a','s','d'].includes(k)){e.preventDefault();keys.add(k)}
})
addEventListener('keyup',e=>keys.delete(mappedKey(e)))
addEventListener('blur',()=>{keys.clear();fingers.clear()})
for(let b of all('[data-move]')){
 b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);keys.add(b.dataset.move)}
 b.onpointerup=b.onlostpointercapture=b.onpointercancel=()=>keys.delete(b.dataset.move)
}
view.oncontextmenu=e=>e.preventDefault()
view.onpointerdown=e=>{
 if(e.target.closest('button'))return
 view.setPointerCapture(e.pointerId);fingers.set(e.pointerId,[e.clientX,e.clientY])
 $('hint').style.opacity=0
 if(document.activeElement instanceof HTMLElement)document.activeElement.blur()
}
view.onpointerup=view.onlostpointercapture=view.onpointercancel=e=>fingers.delete(e.pointerId)
view.onpointermove=e=>{
 let last=fingers.get(e.pointerId)
 if(!last)return
 let dx=e.clientX-last[0],dy=e.clientY-last[1]
 if(fingers.size===2){
   const other=[...fingers.values()].find(p=>p!==last)
   zoom(Math.hypot(last[0]-other[0],last[1]-other[1])/Math.max(1,Math.hypot(e.clientX-other[0],e.clientY-other[1])))
 }else if((e.buttons===2||e.shiftKey||cam.mode==='plan')&&cam.mode!=='walk'){
   let m=cam.dist*.92/view.clientHeight;move(dy*m,-dx*m)
 }else{
   const walk=cam.mode==='walk'
   cam.yaw-=dx*.0065
   cam.pitch=clamp(cam.pitch+dy*(walk?.005:.006),walk?-.94:.19,walk?1.23:1.48);dirty=true
 }
 fingers.set(e.pointerId,[e.clientX,e.clientY])
}
view.addEventListener('wheel',e=>{e.preventDefault();if(cam.mode==='walk')move(-Math.sign(e.deltaY)*.82,0);else zoom(Math.exp(clamp(e.deltaY*.0014,-.3,.3)))},{passive:false})
view.ondblclick=e=>{
 const r=view.getBoundingClientRect(),p=(scene||flat).unproject(e.clientX-r.left,e.clientY-r.top)
 if(p){let q=nearest(p.x,p.z);attract(q.x,q.z,clamp(cam.dist*.66,14,94))}
}
const tagSpecs=[
 ['Main tree',10],['Alpine Lodge',8],['Stage',4.7],['Market arch',4.8],['Ice rink',4],['Light tunnel',4],['Big Wheel',34],['Tree maze',3.3],['Santa’s Workshop',5.8],
 ['Santa’s Express',3.3],['Pier entrance',2],['Glow Golf',1.6],['Bratwurst tree',10.7],['Obscura Café',10],['Bobby’s',14],['Bandstand',4],['Games',3],
 ['Commercial Rd',1,-136,74],['Old Christchurch Rd',1,5,98],['Richmond Hill',1,-30,61],['Lower Gardens',3,210,392]]
for(let [number,name,[x,z]] of geo.pitches)tagSpecs.push([number+' · '+name,3.25,x,z])
const tags=tagSpecs.map(([name,h,u,w])=>{
 const [x,z]=u==null?geo.markers[name]:[u,w],b=document.createElement('button')
 b.className='tag';b.hidden=true;b.textContent=name;b.setAttribute('aria-label','View '+name)
 b.onclick=()=>{chosen=nearest(x,z).e.zone
    const q=nearest(x,z)
    if(cam.mode==='walk'){attract(q.x,q.z);cam.yaw=Math.atan2(q.x-x,q.z-z)}
    else attract(x,z,name==='Big Wheel'?93:42)
    refresh()}
 $('tags').append(b)
 return {b,x,z,h,y:height(x,z)+h,wide:0}
})
function labels(){
 if(!vis)return
 let used=[],w=view.clientWidth,h=view.clientHeight
 for(let t of tags){
   let {x,z,b,y}=t,p=(scene||flat).project(x,y,z),X=p.x,Y=p.y-40
   if(cam.mode==='walk'&&Math.hypot(cam.x-x,cam.z-z)>60||/^2[D-G]/.test(b.textContent)&&cam.mode!=='walk'&&cam.dist>40)p.valid=false
   if(!t.wide){b.hidden=false;t.wide=b.offsetWidth||90}
   let l=t.wide/2
   const hide=!p.valid||X<l+5||X>w-l-5||Y<6||Y>h-42||Y<63&&X<390||X>w-l-64&&Y<242||Y>h-64&&X>w-l-302||
     X<miniEl.clientWidth+l+23&&Y>h-miniEl.clientHeight-48||used.some(([u,v,r])=>Math.abs(Y-v)<44&&Math.abs(X-u)<l+r+10)
   b.hidden=hide
   if(!hide){used.push([X,Y,l]);b.style.transform='translate('+Math.round(X-l)+'px,'+Math.round(Y)+'px)'}
 }
}
function updatePlace(){
 const n=nearest(cam.x,cam.z),a=zones[n.e.zone]
 $('place').textContent=cam.z>538?'Pier entrance':a.short
 $('elev').textContent=height(cam.x,cam.z).toFixed(1)+' m ODN'
}
function setTab(t){
 tab=t
 for(let b of all('[data-tab]')){
   let on=b.dataset.tab===t;b.classList.toggle('active',on);b.setAttribute('aria-pressed',on);$(b.dataset.tab).hidden=!on
 }
 if(t==='week'){if(!week.length&&!worker)runWeek();markSlot()}
 if(t==='flow')refresh()
}
all('[data-tab]').forEach(b=>b.onclick=()=>setTab(b.dataset.tab))
const rank=zones.map((q,i)=>{
 const b=document.createElement('button');b.className='rank'
 b.innerHTML='<div class="row"><span></span><b></b></div><div class="track"><i></i></div>'
 b.onclick=()=>focus(+b.dataset.id)
 $('rank').append(b)
 return b
})
$('allZones').onclick=()=>{showAll=!showAll;refresh()}
let refreshId=-1,pairRun,pairId=0
function clearPair(){
  pairId++
  pairRun?.terminate();pairRun=null
  if($('pairResult')){$('pairResult').textContent='';$('pair').disabled=false}
}
function runPair(){
  clearPair()
  const run=pairId,t=Math.floor(time*60)/60,d=day,z=chosen,e=edges[gapEdges[z]]
  const w=Math.max(1.23,e.w*(1-c.loss/100))
  const btn=$('pair'),out=$('pairResult')
  btn.disabled=true
  out.textContent='Testing five matching starting crowds…'
  function receive(rows){
    if(run!==pairId)return
    if(rows.length<5){out.textContent=rows.length+' of 5 comparisons complete';return}
    pairRun?.terminate();pairRun=null;btn.disabled=false
    const a=summarise(rows)
    if(!a){out.textContent='No paired samples with passing traffic.';return}
    out.innerHTML='<strong>'+days[d]+' '+clock(t)+' · '+a.n+' paired runs</strong><br>'+e.w.toFixed(1)+' m open · '+percent(a.a)+' slowed<br>'+w.toFixed(1)+' m clear · '+percent(a.b)+' slowed<br>Change of '+(a.d>0?'+':'')+a.d+' percentage points. Delay rose in '+a.higher+' of '+a.n+' runs.'
  }
  function fallback(){if(pairId===run)receive(compare(d,t,c,z))}
  try{
    const url=URL.createObjectURL(new Blob([workerSrc],{type:'text/javascript'}))
    pairRun=new Worker(url);URL.revokeObjectURL(url)
    pairRun.onmessage=e=>receive(e.data)
    pairRun.onerror=e=>{e.preventDefault();fallback()}
    pairRun.postMessage({kind:'pair',day:d,t,zone:z,config:c})
  }catch{setTimeout(fallback,10)}
}
function refresh(){
 if(!sim||tab!=='flow')return
 const n=sim.agents.length,moving=Math.max(0,n-sim.stopped-sim.slow)
 $('total').textContent=n.toLocaleString('en-GB')
 $('slowed').textContent=percent(sim.slow/Math.max(1,n-sim.stopped))
 const counts=[moving,sim.slow,sim.stopped]
 all('#split i').forEach((b,i)=>b.style.width=percent(counts[i]/n))
 all('#splitKey b').forEach((b,i)=>b.textContent=counts[i])
 $('activity').textContent=sim.queued+' in queues · '+(sim.stopped-sim.queued)+' browsing or watching'
 const sorted=zones.slice().sort((a,b)=>sim.z[b.id].ratio-sim.z[a.id].ratio)
 for(let [i,b] of rank.entries()){
   b.hidden=i>=5&&!showAll
   if(b.hidden||b.matches(':active'))continue
   const z=sorted[i],v=sim.z[z.id],col=status(v.ratio)
   b.dataset.id=z.id;b.classList.toggle('on',chosen===z.id)
   b.querySelector('span').textContent=z.name+(z.id===c.block?' •':'')
   b.querySelector('b').textContent=v.pass||v.ewmaP>=1?percent(v.ratio):'–'
   b.querySelector('b').style.color=col
   let p=b.querySelector('i');p.style.width=percent(v.ratio);p.style.background=col
 }
 $('allZones').textContent=showAll?'Show top five':'Show all 11 locations'
 if(chosen===-1){if(refreshId!==-1){clearPair();$('selected').replaceChildren();refreshId=-1}return}
 const q=zones[chosen],v=sim.z[chosen],e=edges[gapEdges[chosen]]
 if(chosen!==refreshId){
   clearPair()
   $('selected').innerHTML='<h3>'+q.name+'</h3><p class="detail">'+q.info+'</p><p class="detail" id="local"></p><button class="line full" id="testBlock"></button><button class="line full" id="pair">Compare open and narrowed</button><div class="detail" id="pairResult" role="status"></div>'
   $('pair').onclick=runPair
   $('testBlock').onclick=()=>{c.block=c.block===chosen?-1:chosen;apply();if(c.block>=0)focusGap()}
   refreshId=chosen
 }
 $('local').textContent=v.all+' here · '+v.stop+' stopped · '+widthAt(e).toFixed(1)+' m at test point'
 $('testBlock').textContent=c.block===chosen?'Remove obstruction':'Test obstruction here'
}
function widthAt(e){return c.block===e.zone?Math.max(1.23,e.w*(1-c.loss/100)):e.w}
function focusGap(){
 let e=edges[gapEdges[c.block]],p=sample(e,blockageAt(e))
 chosen=c.block;attract(p.x,p.z,26);hint('Striped block · '+widthAt(e).toFixed(1)+' m remaining');refresh()
}
const controls=[['demand','Visitor demand',25,195,5,'%'],['gardens','Gardens route weighting',10,500,10,'%'],['reverse','Reverse flow',0,100,1,'%'],['browse','Stop at attractions',0,95,1,'%'],['dwell','Typical stop',5,120,1,' sec'],['events','Event draw',0,200,10,'%'],['buggy','Pushchairs',0,28,1,'%'],['bike','Bikes',0,15,1,'%'],['scooter','Scooters',0,20,1,'%'],['loss','Width obstructed',10,75,5,'%']]
const options=zones.map(q=>'<option value="'+q.id+'">'+q.name+'</option>').join('')
$('barrier').innerHTML='<option value="-1">No obstruction</option>'+options
$('area').innerHTML='<option value="-1">All locations</option>'+options
for(const [k,name,min,max,step,unit] of controls){
 const row=document.createElement('div')
 row.className='control';row.innerHTML='<div class="row"><label for="in-'+k+'">'+name+'</label><output id="out-'+k+'"></output></div><input type="range" id="in-'+k+'" min="'+min+'" max="'+max+'" step="'+step+'">'
 $(k==='loss'?'loss':'sliders').append(row)
 const el=$('in-'+k)
 el.oninput=()=>{track(el);$('out-'+k).textContent=el.value+unit}
 el.onchange=()=>{c[k]=+el.value;apply();if(k==='loss')focusGap()}
}
function setControls(){
 for(const [k] of controls){const el=$('in-'+k);el.value=c[k];el.oninput()}
 $('slope').checked=c.slope;$('barrier').value=c.block;$('loss').hidden=c.block<0
 let e=edges[gapEdges[c.block]]
 $('widthReadout').textContent=e?'Estimated clear width drops from '+e.w.toFixed(1)+' m to '+widthAt(e).toFixed(1)+' m. The model keeps at least 1.23 m open.':'Widths are estimates. The striped block appears on the selected path.'
}
function apply(){
 setControls();invalidate();start()
}
$('barrier').onchange=()=>{c.block=+$('barrier').value;apply();if(c.block>=0)focusGap()}
$('slope').onchange=()=>{c.slope=$('slope').checked;apply()}
$('reset').onclick=()=>{c={...settings};apply()}
$('quiet').onclick=()=>{Object.assign(c,{demand:55,browse:30,dwell:24,events:60});apply()}
$('busy').onclick=()=>{Object.assign(c,{demand:155,browse:54,dwell:52,events:140});apply()}
$('family').onclick=()=>{Object.assign(c,{demand:125,buggy:21,browse:58,dwell:60,events:150});apply()}

$('grid').innerHTML='<span></span>'+days.map(d=>'<span>'+d+'</span>').join('')+
  Array.from({length:13},(_,i)=>'<span class="hr">'+clock(i+10)+'</span>'+days.map((d,j)=>'<button disabled title="'+d+' '+clock(i+10)+'">·</button>').join('')).join('')
const cells=all('#grid button')
function markSlot(){
 for(let [i,b] of cells.entries())b.classList.toggle('chosen',i===(Math.floor(time)-10)*7+day)
}
function invalidate(){
 if(worker)worker.terminate()
 worker=null;task++;week=[];$('csv').disabled=true;$('peak').replaceChildren()
 for(let b of cells){b.disabled=true;b.style.background='';b.textContent='·'}
}
function showWeek(){
 let peak=-1,best
 for(let [i,s] of week.entries()){
   const v=area<0?s:s.z[area],b=cells[i]
   let count=area<0?v.n-v.stop:v.pass
   b.disabled=false
   b.style.background=count?status(v.ratio):'#506071'
   b.textContent=count?Math.round(100*v.ratio):'–'
   b.title=days[s.day]+' '+clock(s.t)+' · '+(count?percent(v.ratio)+' slowed · '+count+' passing':'No passing sample')
   b.setAttribute('aria-label',b.title)
   b.onclick=()=>{start(s.day,s.t);if(area>=0)focus(area);markSlot();hint(b.title)}
   if(count>=5&&v.ratio>peak){peak=v.ratio;best=s}
 }
 $('progress').textContent=week.length===91?'Slowed (%) · Select a time to replay':'Sampling '+week.length+' of 91…'
 $('csv').disabled=week.length!==91
 if(week.length===91){
   $('peak').innerHTML=best?'<h3>Highest delay in this sample</h3><p class="detail">'+days[best.day]+' '+clock(best.t)+' · '+percent(peak)+' slowed. Only samples with at least five passers are ranked.</p>':'Too few passers to rank.'
 }
}
function runWeek(){
 invalidate();showWeek()
 const id=task
 const receive=s=>{if(id!==task)return;week.push(s);if(week.length%7===0)showWeek();if(week.length===91){worker?.terminate();worker=null}}
 function fallback(){
   if(task!==id)return
   worker?.terminate();worker=null
   let i=week.length
   function one(){if(id===task&&i<91){receive(snapshot(i%7,10+Math.floor(i/7),c));i++;setTimeout(one,15)}}
   one()
 }
 try{
   const url=URL.createObjectURL(new Blob([workerSrc],{type:'text/javascript'}))
   worker=new Worker(url);URL.revokeObjectURL(url);worker.onmessage=e=>receive(e.data)
   worker.onerror=e=>{e.preventDefault();fallback()};worker.postMessage({...c})
 }catch{fallback()}
}
$('area').onchange=()=>{area=+$('area').value;if(area>=0)focus(area);showWeek()}
$('rerun').onclick=()=>{c.seed++;start();runWeek()}
$('csv').onclick=()=>{
 let lines=[['uk_date','day','sample_start','zone','mean_people','mean_passing','mean_stopped','mean_waiting_in_queue','passing_time_slowed_pct','assumed_test_width_m','remaining_test_width_m','programme','demand_pct','gardens_weight_pct','reverse_pct','browse_pct','dwell_s','event_draw_pct','buggy_pct','bike_pct','scooter_pct','obstructed_zone','width_loss_setting_pct','slope','seed','basis']]
 for(const s of week)for(let i=-1;i<zones.length;i++){
  const v=i<0?s:s.z[i],n=i<0?s.n:v.pass+v.stop,p=i<0?s.n-s.stop:v.pass,e=edges[gapEdges[i]]
  lines.push(['2026-12-'+(14+s.day),days[s.day],clock(s.t),i<0?'All locations':zones[i].name,n,p,v.stop,v.queue,p?(100*v.ratio).toFixed(2):'',e?.w??'',e?widthAt(e).toFixed(2):'',current(s.day,s.t).labels.join(' / '),c.demand,c.gardens,c.reverse,c.browse,c.dwell,c.events,c.buggy,c.bike,c.scooter,c.block<0?'None':zones[c.block].name,c.block<0?0:c.loss,c.slope,c.seed,'Illustrative 30-second model sample'])
 }
 save('Bournemouth-week-scenario-'+c.seed+'.csv','\uFEFF'+lines.map(l=>l.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n'),'text/csv;charset=utf-8')
}
new ResizeObserver(()=>dirty=true).observe(view)
new ResizeObserver(()=>dirty=true).observe(miniEl)
let last=0,lastHud=-1e9,lastStat=-1e9,lastRender=-1e9
function frame(now){
 let dt=clamp((now-last)/1000,0,.22);last=now
 if(keys.size){
   let step=dt*(cam.mode==='walk'?2.7:cam.dist*.45)
   move((keys.has('w')-keys.has('s'))*step,(keys.has('d')-keys.has('a'))*step)
 }
 if(running&&!scrubbing&&!$('guide').open){
   budget+=dt*+$('rate').value
   let steps=0
   while(budget>=.2&&steps++<25){
     budget-=.2
     const before=Math.floor(time*60+.00001)
     for(let a of sim.agents){a.px=a.x;a.py=a.y;a.pz=a.z;a.pa=a.angle}
     sim.step(.2);time+=.2/3600;sim.t=time
     if(time>=23-.000001){start((day+1)%7,10);break}
     if(before!==Math.floor(time*60+.00001)){
       updateTime();sim.env=current(day,time+.000001)
       sim.target=Math.min(MAX,demand(day,time,c))
     }
   }
 }
 const moving=dirty||keys.size>0||fingers.size>0
 if(moving||running&&now-lastRender>30){
   cam.frac=clamp(budget/.2,0,1);(scene||flat).render(sim,cam)
   if(moving||now-lastHud>300){mini.render(sim,cam);if(moving){labels();updatePlace()}lastHud=now}
   lastRender=now;dirty=false
 }
 if(now-lastStat>480){refresh();lastStat=now}
 requestAnimationFrame(frame)
}
function planOnly(){
 $('view').hidden=true;$('overhead').hidden=false;scene=null
 flat=mapView($('overhead'))
 all('[data-mode]').forEach(b=>{b.disabled=b.dataset.mode!=='plan'})
 setMode('plan');hint('WebGL is unavailable. Plan view is running with the same simulation.',15000)
}
function init(){
 setControls();start()
 try{scene=makeScene(view);scene.render(sim,cam)}catch(err){console.error(err);planOnly()}
 $('loading').hidden=true
 if(scene&&window.innerWidth>750)hint('Drag to orbit · Right-drag to pan · Scroll to zoom',3500)
 $('view').addEventListener('webglcontextlost',planOnly)
 requestAnimationFrame(frame)
}
requestAnimationFrame(()=>requestAnimationFrame(init))

