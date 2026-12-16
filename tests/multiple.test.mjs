import {seed} from './samples.js'
import {layout} from '../src/layout.js'
let g=await seed(),count=0
const bad=[]
for(let i=0;i<12;i++){
 const id='mock'+i
 g.nodes[id]={id,name:i%2?'extra-extra-long-folder-name':'sub',kids:[]}
 g.roots.D.push(id)
 for(let j=0;j<128;j++){
  ;['library','profiles','personal','src','loop','client','locale'].forEach((k,bit)=>g.nodes[k].open=!!(j&(1<<bit)))
  const {items,edges}=layout(g)
  for(const a of items){
   for(const e of edges){
    if(a.id===e.id||a.id===e.source)continue
    e.points.slice(1).forEach(([x,y],idx)=>{
      const [u,v]=e.points[idx]
      const hit=Math.max(x,u)>a.x-a.w/2&&Math.min(x,u)<a.x+a.w/2&&Math.max(y,v)>a.y-a.h/2&&Math.min(y,v)<a.y+a.h/2
      if(hit){if(!count)console.log(a,e);count++;bad.push(e.id+' cuts '+a.id)}
    })
   }
  }
 }
}
if(count)throw Error([...new Set(bad)].join(', '))
console.log('1536 layouts with multiple sources: clear')
