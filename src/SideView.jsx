import React,{useEffect,useState,useLayoutEffect} from 'react'
import {useFeed,observe} from './observe.js'
import {useBinding,useDesktop,openFull} from './desktop.js'
import {readPreferences,keys} from './preferences.js'
import {Rail} from './Rail.jsx'
import {railModel} from './railModel.js'

export function SideView(){
 useDesktop()
 const [all,setAll]=useState(false)
 const feed=useFeed('pending')
 const session=useBinding(feed.salt)
 const scope=all?'':session||'pending'
 useLayoutEffect(()=>{feed.filter(scope)},[scope])
 const [prefs,setPrefs]=useState(()=>readPreferences('map'))
 const [icon,setIcon]=useState(null)
 const app=feed.roots?.find(r=>r.art==='dsh')?.path
 useEffect(()=>{
   const sync=e=>{if(e.key===keys.map||!e.key)setPrefs(readPreferences('map'))}
   window.addEventListener('storage',sync)
   return ()=>window.removeEventListener('storage',sync)
 },[])
 useEffect(()=>{
   if(!app)return
   let stop=false
   observe({op:'icons',paths:[app]}).then(r=>{if(!stop&&r[app])setIcon('data:image/png;base64,'+r[app])}).catch(()=>{})
   return ()=>{stop=true}
 },[app])
 const [,refresh]=useState(0)
 const stamp=feed.activity?.time
 useEffect(()=>{
   if(!stamp)return
   const timer=setTimeout(()=>refresh(n=>n+1),Math.max(0,stamp+2205-Date.now()))
   return ()=>clearTimeout(timer)
 },[stamp])
 const ready=scope!=='pending'&&feed.scope===scope
 const status=!feed.online?feed.status:!ready?(session===null||!feed.salt?'会话未匹配':'正在匹配会话'):feed.status
 const data=ready?feed:{online:false,status,rows:[],scope:'pending'}
 return <Rail all={all} setAll={setAll} toFull={openFull} status={status} connected={ready&&feed.online}
   paused={document.hidden} {...railModel(data,prefs,icon)}/>
}
