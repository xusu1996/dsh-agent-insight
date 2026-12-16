import {version as pluginVersion} from '../package.json'
import folder from './art/folder.svg'
import {wire} from './layout.js'
import {fixedName,publicLabel,groupsOf,pixels} from './sharing.js'
import app from './art/cpu.svg'
const ink='#172b34',mid='#58706e',blue='#2f58ad',green='#19764a',line='#dfe6e5',font='"PingFang SC","Helvetica Neue","Microsoft YaHei",sans-serif'
function imageSource(el,color){
  if(el?.tagName==='IMG')return el.src.startsWith('data:image/')?el.src:null
  if(!el||el.localName!=='svg')return null
  const svg=el.cloneNode(true)
  svg.setAttribute('xmlns','http://www.w3.org/2000/svg')
  svg.setAttribute('color',color||getComputedStyle(el.parentElement).color)
  svg.setAttribute('width',96);svg.setAttribute('height',96)
  return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg.outerHTML)
}
export function captureMap(area,boxes,stats){
  const icons=new Map(),counts={}
  const brand=imageSource(document.querySelector('.brand img'),blue)
  for(const el of area.querySelectorAll('.node[data-id]')){
    const has=k=>el.classList.contains(k)
    icons.set(el.dataset.id,{src:imageSource(el.querySelector('.graphic')?.firstElementChild),core:has('coreNode'),starred:has('starred'),loaded:has('loaded')})
  }
  const rows=boxes.items.map(b=>({...b,icon:icons.get(b.id)||{},safe:fixedName(b)!=null,alias:publicLabel(b,counts)}))
  return {boxes,rows,stats,brand,appIcon:area.querySelector('.chip img')?.src,redacted:rows.filter(b=>!b.safe).length}
}
function create(W,H){
 const {scale,w,h}=pixels(W,H)
 const canvas=document.createElement('canvas')
 canvas.width=w;canvas.height=h
 const c=canvas.getContext('2d',{alpha:false})
 if(!c)throw Error('无法创建画布')
 c.scale(scale,scale);c.textBaseline='middle'
 const box=(x,y,w,h,r,fill,stroke,lw=1)=>{
   c.beginPath();c.roundRect(x,y,w,h,r)
   if(fill){c.fillStyle=fill;c.fill()}
   if(stroke){c.strokeStyle=stroke;c.lineWidth=lw;c.stroke()}
 }
 const set=(px,wt)=>c.font=wt+' '+px+'px '+font
 function text(str,x,y,px,wt=500,color=ink,align='left',max=Infinity){
   set(px,wt)
   c.fillStyle=color;c.textAlign=align
   let t=String(str)
   if(c.measureText(t).width>max){
     const chars=Array.from(t)
     while(chars.length&&c.measureText(chars.join('')+'…').width>max)chars.pop()
     t=chars.join('')+'…'
   }
   c.fillText(t,x,y)
 }
 const rule=(x,y,end,col=line,dash=[])=>{
   c.strokeStyle=col;c.lineWidth=1;c.beginPath();c.setLineDash(dash);c.moveTo(x,y);c.lineTo(end,y);c.stroke();c.setLineDash([])
 }
 const dot=(x,y,r,color=green)=>{c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=color;c.fill()}
 return {c,canvas,box,text,rule,dot}
}
async function prepare(scene,mask){
 const rows=scene.rows.map(b=>({...b,name:mask?b.alias:b.n.name,src:mask&&!b.safe&&b.n.h?.extension?folder:b.icon.src}))
 const pics=new Map()
 await Promise.all([...new Set([scene.brand,scene.appIcon,app,folder,...rows.map(r=>r.src)].filter(Boolean))].map(async src=>{
   const img=new Image()
   img.src=src
   try{await img.decode();pics.set(src,img)}catch{}
 }))
 return {rows,draw:(c,src,x,y,size)=>{const img=pics.get(src)||pics.get(folder);if(img)c.drawImage(img,x-size/2,y-size/2,size,size)}}
}
const totals=s=>[['MCP 登记',s.mcp],['CLI 插件',s.cliCount],['模型 · '+s.kind,s.modelCount],['本机浏览器',s.browsers]]
const version=s=>s.version==='—'?'版本待确认':'v'+s.version
function footer(ctx,scene,draw,W,H,signature,credit,small){
 const {c,text}=ctx,u=small?1:1.32,x=small?25:52,y=H-(small?27:38)
 if(credit){
   draw(c,scene.brand,x+10*u,y,20*u)
   text('智能体洞察'+(signature?'   ·   '+signature:''),x+26*u,y,12*u,560,mid,'left',W-2*x-100*u)
 }
 text('v'+pluginVersion,W-x,y,11*u,500,mid,'right')
}
export async function paint(scene,mask,summary,signature,credit){
 const {boxes:{bounds,edges},stats:s}=scene
 const {rows,draw}=await prepare(scene,mask)
 const W=Math.ceil(Math.max(1020,bounds.maxX-bounds.minX+166))
 const plot=Math.ceil(Math.max(355,bounds.maxY-bounds.minY+82))
 const statsY=126+plot
 const legendY=statsY+(summary?119:36)
 const H=legendY+106
 const ctx=create(W,H),{c,canvas,box,text,rule,dot}=ctx
 box(0,0,W,H,0,'#edf1ef')
 box(23,22,W-46,H-94,22,'#fff')
 text('DeepSeek Harness',58,66,27,660)
 text('装配全景',58,96,15,540,mid)
 text(version(s),W-58,65,17,600,ink,'right')
 text(s.stamp,W-58,94,15,450,mid,'right')
 rule(55,124,W-55)
 c.save()
 c.translate(W/2-(bounds.minX+bounds.maxX)/2,126+plot/2-(bounds.minY+bounds.maxY)/2)
 c.lineJoin='round';c.lineCap='round'
 for(const e of edges){
   c.strokeStyle='#9cafaa';c.lineWidth=1.55
   c.setLineDash(e.via.length?[2,3,8,3]:e.root?[3,5]:[])
   c.stroke(new Path2D(wire(e.points)));c.setLineDash([])
   for(const [x,y] of [e.points[0],e.points.at(-1)]){dot(x,y,2.5,'white');c.stroke()}
 }
 box(-131,-92,262,184,25,'#f3f7f5','#d6e3db')
 box(-120,-81,240,162,17,'white','#c2d3c8')
 for(let j=-3;j<=3;j++)for(const t of [-1,1]){
   box(j*25-2,t*86-4,4,8,2,'#b7cbbf')
   box(t*125-4,j*19-2,8,4,2,'#b7cbbf')
 }
 draw(c,scene.appIcon||app,0,-39,55)
 text('DeepSeek Harness',0,4,18,650,ink,'center')
 text(s.kernel+'  ·  本机 Host',0,31,14,510,mid,'center')
 text(s.total+' 个已加载模块',0,56,14,560,green,'center')
 for(const {x,y,n,icon,name,via,w,src} of rows){
   if(icon.core)box(x-28,y-37,56,56,15,'#e4edff')
   if(icon.core||n.adapter)box(x-23,y-32,46,46,11,'white',icon.core?blue:'#cfdbd5',icon.core?2.3:1)
   draw(c,src,x,y-9,n.adapter?26:39)
   if(icon.loaded){dot(x+21,y+12,6.6,'white');dot(x+21,y+12,4.5,green)}
   if(icon.starred)text('★',x+20,y-29,18,650,'#ad731c','center')
   text((via.length?'… ':'')+name,x,y+31,15,icon.core?640:540,icon.core?blue:ink,'center',w+4)
 }
 c.restore()
 if(summary){
   box(53,statsY,W-106,87,15,'#f2f6f4')
   const values=[['已加载模块',s.total],...totals(s)]
   values.forEach(([key,val],i)=>{
     const x=53+(W-106)/values.length*(i+.5)
     text(val,x,statsY+30,25,650,ink,'center')
     text(key,x,statsY+61,15,480,mid,'center')
   })
 }
 const legend=[]
 if(rows.some(b=>b.icon.core))legend.push(['运行循环与依赖','core'])
 if(rows.some(b=>b.icon.loaded))legend.push(['已加载','on'])
 if(rows.some(b=>b.icon.starred))legend.push(['常用','star'])
 if(edges.some(e=>!e.root&&!e.via.length))legend.push(['包含','solid'])
 if(edges.some(e=>e.root))legend.push(['关联','dash'])
 if(rows.some(b=>b.via.length))legend.push(['略过父级','skip'])
 let x=57
 for(const [label,k] of legend){
   if(k==='on')dot(x+7,legendY,5)
   else if(k==='core')box(x,legendY-7,14,14,4,null,blue,2)
   else if(k==='solid'||k==='dash')rule(x-2,legendY,x+19,mid,k==='dash'?[4,3]:[])
   else text(k==='star'?'★':'…',x+7,legendY-1,18,600,k==='star'?'#ad731c':mid,'center')
   text(label,x+25,legendY,15,520,mid)
   x+=label.length*16+49
 }
 text('画布可见 '+rows.length+' 项',W-56,legendY,15,520,mid,'right')
 footer(ctx,scene,draw,W,H,signature,credit,false)
 return canvas
}
export async function poster(scene,summary,signature,credit,mask=true){
 const {stats:s}=scene
 const {rows,draw}=await prepare(scene,mask)
 // Pack the actual visible nodes in screen order, measuring each chip before wrapping.
 const meter=document.createElement('canvas').getContext('2d')
 meter.font='530 12px '+font
 const groups=groupsOf(rows)
 let cursor=178
 const sections=groups.map(([name,items])=>{
   const top=cursor
   let x=33,line=0
   const chips=[]
   for(const item of items){
     const width=Math.min(324,Math.ceil(meter.measureText(item.name).width)+44)
     if(x+width>357){line++;x=33}
     if(line>=3)break
     chips.push({x,y:top+39+line*37,width,item})
     x+=width+6
   }
   const remaining=items.length-chips.length
   cursor+=35+37*(line+1)+(remaining?0:3)
   return {top,name,items,chips,remaining}
 })
 const y=cursor+(sections.length?0:46),H=y+(summary?146:65)
 const ctx=create(390,H),{c,canvas,box,text,rule}=ctx
 box(0,0,390,H,0,'#edf1ef')
 box(13,13,364,H-65,20,'#fff')
 box(13,13,364,145,[20,20,0,0],'#e1eaf9')
 draw(c,scene.appIcon||app,52,52,47)
 text('DeepSeek Harness',84,42,19,680,ink)
 text(version(s)+'   ·   '+s.kernel,84,66,11,510,'#485e78')
 text('装配快照',354,43,11,580,blue,'right')
 rule(34,85,356,'#cdd9eb')
 text(s.total,35,120,27,670,'#21498a')
 text('已加载模块',96,121,11,530,'#435c79')
 text(rows.length,212,120,27,670,'#21498a')
 text('画布可见',270,121,11,530,'#435c79')
 if(!sections.length)text('当前画布没有展开的节点',195,197,13,500,mid,'center')
 for(const {name,top,items,chips,remaining} of sections){
   const main=name==='运行循环与依赖'
   text(name,34,top+4,13,630,main?blue:ink)
   text(items.length+' 项',355,top+4,11,520,mid,'right')
   for(const {x,y,width,item} of chips){
     box(x,y-15,width,30,9,main?'#ecf2ff':'#f3f6f5')
     draw(c,item.src,x+16,y,20)
     text(item.name,x+32,y,12,530,main?'#244d9f':ink,'left',width-40)
   }
   if(remaining)text('另有 '+remaining+' 项',34,top+150,11,480,mid)
 }
 if(summary){
   rule(34,y-2,356)
   totals(s).forEach(([label,value],i)=>{
     const x=72+i*82
     text(value,x,y+26,19,650,ink,'center')
     text(label,x,y+48,10.4,510,mid,'center')
   })
 }
 text(s.stamp,195,H-70,11,460,mid,'center')
 footer(ctx,scene,draw,390,H,signature,credit,true)
 return canvas
}
