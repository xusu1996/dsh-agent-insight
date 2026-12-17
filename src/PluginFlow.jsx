import React from 'react'
import {Track} from './Cooperation.jsx'
import {Connection} from './Flow.jsx'
import {wire} from './layout.js'

export function PluginWires({plan,edges}){
  const lines=new Map(edges.map(e=>[e.id,e.points]))
  const working=new Set(plan.paths.filter(p=>p.state==='work').map(p=>p.id))
  return <svg className="studyStream pluginWires" aria-hidden="true">
    {plan.paths.map(({id,reverse,state,source,key})=>{
      const points=lines.get(id)
      if(!points)return null
      const d=wire(reverse?[...points].reverse():points)
      // One shared adapter can still be sending while another call returns.
      const offset=state==='return'&&(working.has(id)||source&&plan.paths.some(p=>p.source&&p.state==='work'))?-6:0
      const vertical=points[0][0]===points[1][0]
      return <g key={id+state+(state==='return'?key:'')} data-route={source?'source':'adapter'} data-direction={state} transform={vertical?'translate('+offset+' 0)':'translate(0 '+offset+')'}>
        <Track d={d} action={state} lane={source?0:1}/>
      </g>
    })}
  </svg>
}
export function PluginLinks({plan,layoutKey,paused}){
  return plan.links.map(({service,row})=>{
    const returning=row.state==='return'
    return <Connection key={service+row.state+(returning?row.id:'')} action={row.state} layoutKey={layoutKey} paused={paused}
      split={returning&&plan.models.get(service)?.state==='work'}
      reverse={returning} pulse={{key:row.id,id:'llm',service}}/>
  })
}
