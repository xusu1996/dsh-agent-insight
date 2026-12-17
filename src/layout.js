// Grow four tidy trees away from a fixed chip. Each sibling reserves a band for
// its entire visible subtree. Connectors stay in the gaps between depth levels.
export const direction={U:[0,-1],D:[0,1],L:[-1,0],R:[1,0]}
const chip={x:0,y:0,w:262,h:184}
export function layout(g,partners=0,minimum=169){
  const items=[],edges=[],index={}
  function visible(keys,vertical,pid=null,via=[]){
    return keys.flatMap(id=>{
      const n=g.nodes[id]
      if(n.hidden)return []
      if(n.skipLevel&&n.open)return visible(n.kids,vertical,id,[...via,id])
      return [measure(id,vertical,pid,via)]
    })
  }
  const measure=(id,vertical,pid,via)=>{
    const n=g.nodes[id]
    const maxWidth=vertical&&n.h?.builtin?248:178
    const w=n.name==='dsh-client-ui-conversation'?238:Math.min(maxWidth,Math.max(102,Array.from(n.name).reduce((s,c)=>s+(c.charCodeAt(0)>255?15:8.3),0)+35))
    const kids=n.open?visible(n.kids,vertical,id):[]
    const inner=kids.reduce((s,k)=>s+k.span,0)
    return {id,n,pid,via,kids,w,h:86,span:Math.max(vertical?w+20:91,inner),inner}
  }
  function plant(side,distance){
    const [dx,dy]=direction[side]
    const roots=visible(g.roots[side],dy)
    function row(trees,cross,along,parent){
      let cursor=cross-trees.reduce((s,k)=>s+k.span,0)/2
      for(const t of trees){
        const mid=cursor+t.span/2
        cursor+=t.span
        const x=dx?dx*along:mid,y=dy?dy*along:mid
        const box={id:t.id,n:t.n,w:t.w,h:t.h,x,y,side,pid:t.pid,via:t.via}
        items.push(box);index[t.id]=box
        const p=parent||chip
        const start=parent?[p.x+dx*29,p.y+(dy>0?54:dy<0?-40:-8)]:[dx*131,dy*92]
        const end=[x-dx*29,y+(dy>0?-40:dy<0?54:-8)]
        const knee=dy?(parent?(start[1]+end[1])/2:dy*(along-(dy>0?57:68))):dx*(along-(parent?96:73))
        const points=dy?[start,[start[0],knee],[end[0],knee],end]:[start,[knee,start[1]],[knee,end[1]],end]
        edges.push({id:t.id,source:p.id,points,root:!parent,via:t.via})
        row(t.kids,mid,along+(dy?117:190),box)
      }
    }
    row(roots,0,distance)
  }
  // Keep the three default folders within the first ring even when both
  // horizontal branches are tall. Reserve room for their actual label widths.
  const upper=visible(g.roots.U,true)
  const span=upper.reduce((s,t)=>s+t.span,0)
  const sideSpace=Math.max(...['L','R'].map(side=>visible(g.roots[side],false).reduce((v,t)=>v+t.span,0)))
  const wide=sideSpace>=4*91&&upper.length<=3&&span<660
  const offset=wide?Math.max(258,Math.ceil(span/2)+94):250
  plant('L',offset);plant('R',partners?Math.max(411,offset):offset)
  // Keep the vertical bus outside the footprint of both lateral branches,
  // including their labels. Only move it when a new branch reaches that corner.
  const lateral=items.slice()
  const elbows=edges.filter(e=>!e.root).map(e=>e.points.slice(1,3))
  for(const side of ['U','D']){
    const sign=direction[side][1]
    let base=partners?Math.max(204,(partners-1)*56+124):minimum
    const roots=visible(g.roots[side],true)
    function reserve(trees,center,depth){
      let pos=center-trees.reduce((acc,t)=>acc+t.span,0)/2
      for(const t of trees){
        const mid=pos+t.span/2
        for(const b of lateral){
          if(b.x*mid<=0)continue
          const inner=Math.abs(b.x)-b.w/2
          if(inner<Math.abs(mid)+t.w/2+10)base=Math.max(base,b.y*sign+b.h/2+58-depth*117)
          if(inner<Math.abs(mid)+12)base=Math.max(base,b.y*sign+b.h/2+82-depth*117)
        }
        // Elbows also occupy the gap between two lateral columns.
        for(const [[x,y],[,end]] of elbows){
          if(Math.abs(x-mid)<t.w/2+6)base=Math.max(base,Math.max(y*sign,end*sign)+t.h/2+12-depth*117)
        }
        reserve(t.kids,mid,depth+1)
        pos+=t.span
      }
    }
    reserve(roots,0,0)
    plant(side,base)
  }
  const all=[...items,chip]
  if(partners)all.push({x:263,y:-10,w:110,h:Math.max(113,(partners-1)*(partners===2?182:112)+110)})
  const minX=Math.min(...all.map(b=>b.x-b.w/2)),maxX=Math.max(...all.map(b=>b.x+b.w/2))
  const minY=Math.min(...all.map(b=>b.y-b.h/2)),maxY=Math.max(...all.map(b=>b.y+b.h/2))
  // Focus keeps the compact row in frame. Large expanded trees can still
  // extend beyond the viewport and remain accessible through panorama.
  const firstRow=upper.length<=8&&upper.every(t=>t.n.h?.builtin&&!t.kids.length)?span/2:0
  return {items,edges,index,bounds:{minX,maxX,minY,maxY,firstRow}}
}
export function camera({minX,maxX,minY,maxY,firstRow=0},width,height,mode,editing=false){
  const w=Math.max(width-52,60),h=Math.max(height-128,60)
  if(mode==='fit')return {x:(minX+maxX)/2,y:(minY+maxY)/2,z:Math.min(1.45,w/(maxX-minX),h/(maxY-minY))}
  // Only the central chip and its immediate neighbourhood set focus scale.
  const spanX=Math.min(414,Math.max(307,-minX,maxX))
  const spanY=Math.min(276,Math.max(216,-minY,maxY))
  if(!editing&&maxY-minY<=830){
    const xBound=Math.max(firstRow,Math.min(462,Math.max(spanX,-minX,maxX)))
    const z=Math.max(.44,Math.min(1.16,w/(2*xBound),(height-102)/(maxY-minY)))
    return {x:0,y:(minY+maxY)/2+17/z,z}
  }
  return {x:0,y:0,z:Math.min(1.1,Math.max(.48,Math.min(w/(spanX*2),(editing?h:Math.min(h+58,height*.91))/(spanY*2))))}
}
export function snap(boxes,id,x,y){
  const target=boxes.index[id]
  const axis=['U','D'].includes(target.side)?'x':'y'
  // A different parent, side or depth can never be a drop target.
  const options=boxes.items.filter(b=>b.pid===target.pid&&b.side===target.side)
  const d=b=>Math.abs((axis==='x'?x:y)-b[axis])
  if(Math.abs(axis==='x'?y-target.y:x-target.x)>(axis==='x'?65:96))return null
  const nearest=options.reduce((a,b)=>d(b)<d(a)?b:a)
  return d(nearest)<=(axis==='x'?nearest.w:nearest.h)/2+24 ? nearest : null
}
export function wire(points){
  const p=points.filter(([x,y],i)=>!i||x!==points[i-1][0]||y!==points[i-1][1])
  const trim=(a,b)=>{const u=b[0]-a[0],v=b[1]-a[1],k=Math.min(.45,9/Math.hypot(u,v));return [a[0]+u*k,a[1]+v*k]}
  return 'M'+p[0]+p.slice(1,-1).map((a,i)=>' L'+trim(a,p[i])+' L'+trim(a,p[i+2])).join('')+' L'+p.at(-1)
}
