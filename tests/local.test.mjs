import {test} from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {EventEmitter} from 'node:events'
import local from '../monitor/local.cjs'
import {observe,resources} from '../bridge/index.js'

test('private roots, mixed case, parent segments, workspaces and file notices',()=>{
  const blocked=['/a/.dsh/sessions','/.DsH/SESSIONS/entry','/a/.dsh/x/../sessions/entry']
  assert.equal(local.protectedDir('/a/.dsh/sessions-archive'),false)
  const ctx=new EventEmitter(), events=[]
  ctx.get=key=>key==='workspaceRegistry'?{list:()=>blocked.map(path=>({path}))}:null
  assert.deepEqual(resources(ctx).workspaces,[])
  observe(ctx,e=>events.push(e),()=>true)
  for (const displayPath of blocked) {
    assert.ok(local.protectedDir(displayPath))
    ctx.emit('fs/observed',{displayPath},{kind:'present'},{})
  }
  assert.deepEqual(events.map(e=>e.path),blocked.map(()=>'私人会话目录'))
})
test('workspace directories come from the default environment when path is absent',()=>{
  const registry={
    list:()=>[
      {defaultEnvironmentId:'env-main'},
      {defaultEnvironmentId:'env-private'},
      {defaultEnvironmentId:'env-relative'},
      {defaultEnvironmentId:'env-unknown'},
    ],
    environments:{mainDirectory:id=>{
      if(id==='env-main')return '/fixture/work'
      if(id==='env-private')return '/a/.dsh/sessions/entry'
      if(id==='env-relative')return 'relative'
      throw Error('missing environment')
    }},
  }
  const ctx={get:key=>key==='workspaceRegistry'?registry:null}
  assert.deepEqual(resources(ctx).workspaces,['/fixture/work'])
})
test('ordinary folders still work, symlinks and descendants cannot be expanded',()=>{
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'insight-unit-'))
  try{
    fs.mkdirSync(tmp+'/a/folder',{recursive:true})
    fs.symlinkSync(tmp+'/a',tmp+'/link')
    assert.ok(local.directPath(tmp+'/a/folder'))
    assert.ok(!local.directPath(tmp+'/link'))
    assert.ok(!local.directPath(tmp+'/link/folder'))
  }finally{fs.rmSync(tmp,{recursive:true,force:true})}
})
test('reject a non-loopback or incomplete connection',async()=>{
  assert.equal(await local.sameUser({remoteAddress:'192.0.2.1'}),false)
  assert.equal(await local.sameUser({remoteAddress:'127.0.0.1'}),false)
})
test('verify the client end of a connection, refuse tool errors and unrelated sockets',async t=>{
  const cp=(await import('node:module')).createRequire(import.meta.url)('node:child_process')
  const real=cp.execFile
  const file='../monitor/local.cjs'
  const req=(await import('node:module')).createRequire(import.meta.url)
  const load=(error,out)=>{
    delete req.cache[req.resolve(file)]
    cp.execFile=(file,args,opts,callback)=>{
      assert.equal(file,'/usr/sbin/lsof')
      assert.equal(args[args.indexOf('-u')+1],String(process.getuid()))
      callback(error,out)
    }
    return req(file)
  }
  const sock={remoteAddress:'127.0.0.1',remotePort:40000,localPort:17326}
  try{
    const peer='n127.0.0.1:40000->127.0.0.1:17326\n'
    assert.equal(await load(null,peer).sameUser(sock),true)
    assert.equal(await load(Error('no access'),peer).sameUser(sock),false)
    assert.equal(await load(null,'n127.0.0.1:17326->127.0.0.1:40000\n').sameUser(sock),false)
    assert.equal(await load(null,'').sameUser(sock),false)
  }finally{cp.execFile=real;delete req.cache[req.resolve(file)]}
})
