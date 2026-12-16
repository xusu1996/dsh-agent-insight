// macOS loopback is shared by all accounts. Check the client end of the TCP
// connection once per socket. Missing or ambiguous ownership must fail closed.
const {execFile} = require('node:child_process')
const {resolve} = require('node:path')
const {realpathSync} = require('node:fs')
const checked = new WeakMap()

function sameUser(socket) {
  if (checked.has(socket)) return checked.get(socket)
  if (socket.remoteAddress !== '127.0.0.1' || !socket.remotePort || !socket.localPort) return false
  const peer = 'n127.0.0.1:' + socket.remotePort + '->127.0.0.1:' + socket.localPort
  const result = new Promise(accept => {
    const args = ['-nP', '-a', '-u', String(process.getuid()), '-iTCP@127.0.0.1:' + socket.localPort, '-sTCP:ESTABLISHED', '-Fn']
    execFile('/usr/sbin/lsof', args, {timeout: 2000, maxBuffer: 131072}, (err, out) => {
      accept(!err && !socket.destroyed && out.split('\n').includes(peer))
    })
  })
  checked.set(socket, result)
  return result
}
const privatePattern = /(^|\/)\.dsh\/sessions(?:\/|$)/i
function protectedDir(p) {
  return typeof p !== 'string' || privatePattern.test(p) || privatePattern.test(resolve('/', p))
}
// Permit macOS's top-level aliases. Traversal into other symlinks is disabled.
function directPath(p) {
  try {
    if (protectedDir(p) || p !== resolve(p)) return false
    const real = realpathSync.native(p)
    const expected = /^\/(tmp|var|etc)(\/|$)/.test(p) ? '/private' + p : p
    return !protectedDir(real) && real.normalize('NFC') === expected.normalize('NFC')
  } catch { return false }
}
module.exports = {sameUser, protectedDir, directPath}
