import readline from 'node:readline'
import { WebSocket } from 'ws'
const ws = new WebSocket('ws://127.0.0.1:' + (process.env.PORT || 3000) + '/ws')
ws.on('open', () => {
  console.log('Cliente listo. Escribe un mensaje y pulsa Enter.')
  const lines = readline.createInterface({ input: process.stdin })
  lines.on('line', texto => ws.send(JSON.stringify({ tipo: 'texto', contenido: { texto } })))
  lines.on('close', () => ws.close())
})
ws.on('message', raw => console.log(raw.toString()))
ws.on('error', e => console.error(e.message))
ws.on('close', () => process.exit())
