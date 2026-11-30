import express from 'express'
import { createServer } from 'node:http'
import { randomUUID } from 'node:crypto'
import { WebSocket, WebSocketServer } from 'ws'

const node = process.env.NODE_ID || 'A'
if (!['A', 'B'].includes(node)) throw Error('NODE_ID debe ser A o B')
const remote = node === 'A' ? 'B' : 'A'
const port = Number(process.env.PORT || 3000)
const iceServers = JSON.parse(process.env.ICE_SERVERS || '[]')
const app = express()
const server = createServer(app)
const sockets = new WebSocketServer({ noServer: true, maxPayload: 128 * 1024 })
let client, peer, remotePresent = false
const ready = s => s?.readyState === WebSocket.OPEN
const send = (s, m) => ready(s) && s.send(JSON.stringify(m))
const envelope = (type, body) => ({ tipo: type, id: randomUUID(), origen: node, destino: remote, contenido: body })
function presence() {
  send(client, envelope('presencia', { conectado: remotePresent && ready(peer) === true }))
}
app.get('/config', (_, res) => res.json({ node, iceServers }))
app.get('/health', (_, res) => res.json({ node, enlace: !!ready(peer), cliente: !!ready(client) }))
app.use(express.static('public'))
server.on('upgrade', (req, socket, head) => {
  const internal = req.url === '/peer' && node === 'A' && !req.headers.origin
  if ((!internal && req.url !== '/ws') || (internal ? ready(peer) : ready(client))) {
    socket.end('HTTP/1.1 409 Conflict\r\nConnection: close\r\n\r\n')
    return
  }
  sockets.handleUpgrade(req, socket, head, ws => attach(ws, internal))
})
function attach(ws, internal) {
  if (internal) {
    peer = ws
    console.log(node, 'enlace conectado', remote)
    send(peer, envelope('estado', { conectado: !!ready(client) }))
  } else {
    client = ws
    send(ws, envelope('registro', { node }))
    send(peer, envelope('estado', { conectado: true }))
    presence()
  }
  ws.on('error', e => console.error(node, e.message))
  ws.on('close', () => {
    if (internal) {
      if (peer !== ws) return
      peer = null
      remotePresent = false
      presence()
    } else if (client === ws) {
      client = null
      send(peer, envelope('estado', { conectado: false }))
    }
  })
  ws.on('message', raw => {
    let m
    try { m = JSON.parse(raw) } catch { return ws.close(1007, 'JSON inválido') }
    if (!m || typeof m !== 'object' || !m.contenido || typeof m.contenido !== 'object') return
    if (internal && m.tipo === 'estado') {
      remotePresent = m.contenido.conectado === true
      presence()
      return
    }
    if (!['texto','oferta','respuesta','ice'].includes(m.tipo)) return
    if (!internal) m = envelope(m.tipo, m.contenido)
    console.log(node, internal ? 'recibe' : 'envía', m.tipo, m.id, m.tipo === 'texto' ? m.contenido.texto : '')
    send(internal ? client : peer, m)
  })
}
function dial() {
  const ws = new WebSocket(process.env.PEER_URL || 'ws://node-a:3000/peer')
  ws.on('error', () => {})
  ws.once('open', () => attach(ws, true))
  ws.once('close', () => setTimeout(dial, 1000))
}
server.listen(port, () => {
  console.log(node, 'escuchando', port)
  if (node === 'B') dial()
})
