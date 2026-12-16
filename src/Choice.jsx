import React,{useId,useLayoutEffect,useRef,useState} from 'react'
import {IconCheck,IconChevronDown} from '@tabler/icons-react'

// Keep focus on the trigger. The list lives inside the same dialog, in the
// browser's top layer so it can clear scroll containers and the canvas.
export function Choice({label,title,value,choices,onPick}){
 const uid=useId(),button=useRef(null),menu=useRef(null),typing=useRef({at:0,text:''})
 const [cursor,setCursor]=useState(null)
 const selected=choices.findIndex(([v])=>v===value)
 const current=Math.max(0,selected)
 const open=cursor!==null
 const index=Math.min(cursor??current,choices.length-1)
 const close=()=>setCursor(null)
 const confirm=i=>{
   close()
   button.current?.focus({preventScroll:true})
   if(choices[i]&&choices[i][0]!==value)onPick(choices[i][0])
 }
 useLayoutEffect(()=>{
   if(!open)return
   const list=menu.current,trigger=button.current
   list.showPopover?.()
   function position(){
     const r=trigger.getBoundingClientRect(),w=document.documentElement.clientWidth,h=window.innerHeight
     const dialog=trigger.closest('dialog')?.getBoundingClientRect()
     const gap=6,margin=10
     const top=Math.max(0,dialog?.top??0)+margin,bottom=Math.min(h,dialog?.bottom??h)-margin
     const below=bottom-r.bottom-gap,above=r.top-gap-top
     const preferred=Math.min(318,list.scrollHeight+2)
     const up=preferred>below&&above>below
     list.style.minWidth=Math.min(r.width,w-2*margin)+'px'
     list.style.maxHeight=Math.max(36,Math.min(318,up?above:below))+'px'
     list.style.left=Math.max(margin,Math.min(r.left,w-list.offsetWidth-margin))+'px'
     list.style.top=(up?r.top-gap-list.offsetHeight:r.bottom+gap)+'px'
   }
   function dismiss(e){
     if(!trigger.contains(e.target)&&!list.contains(e.target))close()
   }
   function scrolled(e){if(!list.contains(e.target))close()}
   position()
   const bounds=new ResizeObserver(position)
   bounds.observe(trigger)
   window.addEventListener('resize',position)
   document.addEventListener('pointerdown',dismiss,true)
   document.addEventListener('focusin',dismiss,true)
   document.addEventListener('scroll',scrolled,true)
   window.addEventListener('blur',close)
   return ()=>{
     bounds.disconnect()
     if(list.isConnected&&list.hidePopover)list.hidePopover()
     window.removeEventListener('resize',position)
     document.removeEventListener('pointerdown',dismiss,true)
     document.removeEventListener('focusin',dismiss,true)
     document.removeEventListener('scroll',scrolled,true)
     window.removeEventListener('blur',close)
   }
 },[open,choices.length])
 useLayoutEffect(()=>{
   if(!open)return
   const el=menu.current.children[index]
   if(el){
     const list=menu.current
     if(el.offsetTop<list.scrollTop)list.scrollTop=el.offsetTop-4
     if(el.offsetTop+el.offsetHeight>list.scrollTop+list.clientHeight)list.scrollTop=el.offsetTop+el.offsetHeight-list.clientHeight+4
   }
 },[open,index])
 function key(e){
   if(e.isComposing||e.metaKey||e.ctrlKey)return
   const k=e.key
   if(k==='Tab'){close();return}
   if(k==='Escape'&&!open)return
   if(k==='Escape')close()
   else if(k==='Enter'||k===' '){if(open)confirm(index);else setCursor(current)}
   else if(k==='ArrowDown'||k==='ArrowUp'){
     if(e.altKey&&k==='ArrowDown')setCursor(current)
     else if(e.altKey&&open)confirm(index)
     else setCursor(Math.max(0,Math.min(choices.length-1,index+(k==='ArrowDown'?1:-1))))
   }else if(k==='Home'||k==='End')setCursor(k==='Home'?0:choices.length-1)
   else if(k.length===1&&!e.altKey){
     const now=performance.now(),term=(now-typing.current.at<650?typing.current.text:'')+k.toLowerCase()
     typing.current={text:term,at:now}
     const match=choices.findIndex(([,s])=>s.toLowerCase().includes(term))
     if(match>=0)setCursor(match)
   }else return
   e.preventDefault();e.stopPropagation()
 }
 const text=choices[selected]?.[1]??choices[0]?.[1]??'暂无选项'
 return <div className="choice">
  <button type="button" ref={button} className="choiceTrigger" role="combobox" aria-label={label}
   title={title||text} aria-expanded={open} aria-haspopup="listbox" aria-controls={open?uid:undefined}
   aria-activedescendant={open?uid+'-'+index:undefined} disabled={!choices.length}
   onKeyDown={key} onClick={()=>setCursor(open?null:current)}>
    <span>{text}</span><IconChevronDown aria-hidden="true"/>
  </button>
  {open&&<div role="listbox" popover="manual" aria-label={label} className="choiceList" ref={menu} id={uid}
    onMouseDown={e=>e.preventDefault()}>
   {choices.map(([id,name],i)=><div role="option" aria-selected={i===selected} data-highlight={index===i}
     key={id} id={uid+'-'+i} onPointerMove={e=>{if(e.pointerType==='mouse'&&i!==index)setCursor(i)}} onClick={()=>confirm(i)}>
     <span>{name}</span>{i===selected&&<IconCheck aria-hidden="true"/>}
   </div>)}
  </div>}
 </div>
}
