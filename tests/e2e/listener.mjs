// A site that somebody else could own: it answers everything, and remembers whoever knocks. Connections count too, and so do the packets of WebRTC.
import dgram from 'node:dgram'
import net from 'node:net'

export async function listener() {
  const knocks = [], tcp = net.createServer((s) => {
    knocks.push('connected'); s.on('error', () => {}); s.on('data', (d) => { knocks.push(String(d).split('\r\n')[0]); s.end('HTTP/1.1 200 OK\r\nAccess-Control-Allow-Origin: *\r\nContent-Length: 0\r\nConnection: close\r\n\r\n') })
  }), udp = dgram.createSocket('udp4')
  udp.on('message', () => knocks.push('udp'))
  await new Promise((ok) => tcp.listen(0, '127.0.0.1', ok)); await new Promise((ok) => udp.bind(0, '127.0.0.1', ok))
  return { knocks, url: `http://127.0.0.1:${tcp.address().port}`, stun: `stun:127.0.0.1:${udp.address().port}`, close: () => { tcp.close(); udp.close() } }
}
