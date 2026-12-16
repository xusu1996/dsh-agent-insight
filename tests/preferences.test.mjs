import test from 'node:test'
import assert from 'node:assert/strict'
import {keys,readPreferences} from '../src/preferences.js'

const root='/test/home/.dsh/profiles/desktop/node_modules/'
const oldId='host:'+root+'dsh-neijing-guancha', newId='host:'+root+'dsh-agent-insight'
function memory(values) {
  return {getItem:key=>values[key]??null}
}
test('migrate the desktop plugin in layout references without touching unrelated paths',()=>{
  const other='host:/demo/projects/dsh-neijing-guancha'
  const old={pin:oldId,stars:[oldId,other],hidden:[oldId+'/file'],partial:[oldId.slice(5)],parked:[oldId+'-test'],
    order:{L:[other,oldId], [oldId]:[oldId+'/file']},limits:{[oldId]:20},muted:{label:'dsh-neijing-guancha'}}
  const values={'neijing.map.v4':JSON.stringify(old)}
  const view=readPreferences('map',memory(values))
  assert.deepEqual(view,{...old,pin:newId,stars:[newId,other],hidden:[newId+'/file'],partial:[newId.slice(5)],
    order:{L:[other,newId], [newId]:[newId+'/file']},limits:{[newId]:20}})
  assert.deepEqual(values,{'neijing.map.v4':JSON.stringify(old)})
})
test('prefer current settings after migration, including an explicitly empty favorite list',()=>{
  const values={'neijing.map.v4':JSON.stringify({stars:[oldId]}),[keys.map]:'{"stars":[]}',
    'neijing.view.v1':'fit','neijing.usage.v1':JSON.stringify({byId:{[oldId]:{days:{1:1}}}})}
  assert.deepEqual(readPreferences('map',memory(values)),{stars:[]})
  assert.equal(readPreferences('view',memory(values)),'fit')
  assert.equal(readPreferences('view',memory({...values,[keys.view]:'focus'})),'focus')
  assert.deepEqual(readPreferences('usage',memory(values)),{byId:{[newId]:{days:{1:1}}}})
  assert.deepEqual(readPreferences('map',memory({[keys.map]:'invalid'})),{})
})
