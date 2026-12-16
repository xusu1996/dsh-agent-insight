import React,{useLayoutEffect,useRef} from 'react'

// Measure both surfaces while the camera and resource lists are settling.
// A paused demo should not keep a render loop alive.
export function Connection({pulse,reverse,paused}){
 const svg=useRef()
 useLayoutEffect(()=>{
   if(!pulse?.service)return
   const root=svg.current,body=root.parentElement
   const world=body.querySelector('.world'),side=body.querySelector('aside')
   const path=root.querySelector('path'),dot=root.querySelector('.traveler')
   const arrow=root.querySelector('.arrow')
   let frame,last='',until=0
   const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches
   function plot(){
     const source=world.querySelector('.node[data-id="'+pulse.id+'"] .graphic')
     const card=side.querySelector('[data-group="'+pulse.id+'"] .brands')
     const target=Array.from(card?.children||[]).find(n=>n.dataset.key===pulse.service)?.querySelector('.logo')
     const bounds=body.getBoundingClientRect(),view=world.getBoundingClientRect(),list=side.getBoundingClientRect()
     const a=source?.getBoundingClientRect(),b=target?.getBoundingClientRect(),box=card?.getBoundingClientRect()
     const visible=a&&b&&a.x>=view.x&&a.right<=view.right&&a.top>=view.top&&a.bottom<=view.bottom&&
       b.x>=Math.max(box.x,list.x)-1&&b.right<=Math.min(box.right,list.right)+1&&
       b.y>=Math.max(box.y,list.y)-1&&b.bottom<=Math.min(box.bottom,list.bottom)+1
     root.style.visibility=visible?'visible':'hidden'
     if(visible){
       const narrow=list.top>=view.bottom
       const x1=a.right-bounds.x+5,y1=a.y+a.height/2-bounds.y
       const x2=(narrow?b.x+b.width/2:b.left-6)-bounds.x
       const y2=(narrow?b.top-4:b.y+b.height/2)-bounds.y
       const mid=narrow?view.right-bounds.x-7:Math.max(x1+18,view.right-bounds.x-38)
       // Enter a stacked card from its side, clear of its title.
       const gap=view.bottom-bounds.y+4
       const lane=box.left-bounds.x+3
       const pts=narrow?[[x1,y1],[mid,y1],[mid,gap],[lane,gap],[lane,y2],[x2,y2]]:
         [[x1,y1],[mid,y1],[mid,y2],[x2,y2]]
       if(reverse)pts.reverse()
       const d=narrow?'M'+pts.join(' L'):'M'+pts[0]+' C'+pts.slice(1).join(' ')
       if(d!==last){path.setAttribute('d',d);last=d}
       const length=path.getTotalLength()
       const t=(paused||reduce) ? .65 : Math.min(1,Math.max(0,(performance.now()-pulse.at)/pulse.ms))
       const p=path.getPointAtLength(t*length)
       const end=path.getPointAtLength(length),prev=path.getPointAtLength(Math.max(0,length-7))
       const angle=180*Math.atan2(end.y-prev.y,end.x-prev.x)/Math.PI
       arrow.setAttribute('transform','translate('+end.x+' '+end.y+') rotate('+angle+')')
       dot.setAttribute('transform','translate('+p.x+' '+p.y+')')
       dot.style.visibility=t>0&&t<.97?'inherit':'hidden'
     }
     if(performance.now()<until)frame=requestAnimationFrame(plot)
   }
   function redraw(){
     cancelAnimationFrame(frame)
     until=Math.max(performance.now()+340,paused||reduce?0:pulse.at+pulse.ms+40)
     plot()
   }
   const resize=new ResizeObserver(redraw)
   resize.observe(body);resize.observe(side);resize.observe(world)
   body.addEventListener('scroll',redraw,true)
   world.addEventListener('transitionrun',redraw)
   redraw()
   return ()=>{cancelAnimationFrame(frame);resize.disconnect();body.removeEventListener('scroll',redraw,true);world.removeEventListener('transitionrun',redraw)}
 },[pulse?.key,pulse?.service,pulse?.id,reverse,paused])
 if(!pulse?.service)return null
 return <svg className={'crossFlow'+(pulse.failed?' failed':'')+(paused?' paused':'')} data-to={pulse.id} ref={svg} aria-hidden="true">
   <path/><circle className="traveler" r="4"/><polygon className="arrow" points="0,0 -8,-4 -8,4" fill="currentColor"/>
 </svg>
}
