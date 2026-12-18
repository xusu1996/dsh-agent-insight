import React from 'react'
import {createRoot} from 'react-dom/client'
import {Live} from './Live.jsx'
import './free.css'
import './styles.css'
import {SideView} from './SideView.jsx'
createRoot(document.getElementById('root')).render(location.hash==='#rail'?<SideView/>:<Live/>)
import './insight.css'

import './explorer.css'

import './activity.css'
import './choice.css'
import './cooperation.css'
import './pluginFlow.css'
