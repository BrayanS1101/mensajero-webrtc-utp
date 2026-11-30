import { transfers } from './files.js'
const $ = id => document.getElementById(id)
const config = await (await fetch('/config')).json()
const node = config.node
$('title').textContent = 'Conversación · Nodo ' + node
let crossedInvite = false
let ws, pc, control, fileChannel, files, candidates = [], stream, stage = 'idle', generation = 0
const open = ch => ch?.readyState === 'open'
function update() {
  $("remoteVideo").classList.toggle("active", stage === "active")
  $('call').disabled = !open(control) || stage !== 'idle'
  $('send').disabled = !open(control)
  $('hang').disabled = !['dialing','starting','active'].includes(stage)
  $('accept').hidden = $('reject').hidden = stage !== 'incoming'
  $('mic').disabled = $('cam').disabled = stage !== 'active'
  $('upload').disabled = !open(fileChannel) || files?.busy || !$('picker').files.length
  $('callState').textContent = { idle:'Sin llamada', incoming:'Llamada entrante', dialing:'Esperando respuesta', starting:'Activando dispositivos', active:'Llamada activa' }[stage]
}
function message(author, text) {
  const item = document.createElement('li')
  item.textContent = author + ' · ' + text
  $('messages').append(item); item.scrollIntoView({ block:'nearest' })
}
function cmd(type, body = {}) { if (open(control)) control.send(JSON.stringify({ type, ...body })) }
function endCall() {
  generation++
  crossedInvite = false
  stream?.getTracks().forEach(track => track.stop())
  stream = null; $('localVideo').srcObject = null
  $('mic').textContent = 'Silenciar micrófono'; $('cam').textContent = 'Apagar cámara'
  stage = 'idle'; update()
}
function dispose() {
  const old = pc
  pc = control = fileChannel = null
  files?.stop(); files = null; candidates = []
  endCall(); old?.close(); $('remoteVideo').srcObject = null
  $('presence').textContent = 'Otro usuario desconectado'
}
async function attachMedia(media, connection) {
  for (const track of media.getTracks()) {
    const tr = connection.getTransceivers().find(t => t.receiver.track.kind === track.kind)
    await tr.sender.replaceTrack(track)
  }
}
async function accepted() {
  const token = generation
  try {
    await attachMedia(stream, pc)
    if (generation === token) { stage = 'active'; update() }
  } catch {
    if (generation === token) { $('error').textContent = 'No se pudieron conectar las pistas'; cmd('end'); endCall() }
  }
}
async function capture(next) {
  const token = ++generation
  stage = 'starting'; update()
  try {
    const media = await navigator.mediaDevices.getUserMedia({ audio:true, video:true })
    if (token !== generation) { media.getTracks().forEach(t => t.stop()); return }
    stream = media
    if (crossedInvite) next = 'active'
    if (next === 'active') await attachMedia(media, pc)
    if (generation !== token) return
    $('localVideo').srcObject = media
    stage = next; update()
    cmd(next === 'active' ? 'accept' : 'invite')
  } catch (e) {
    if (generation !== token) return
    $('error').textContent = 'No se pudo activar cámara o micrófono. Revisa los permisos. ' + e.name
    cmd('end'); endCall()
  }
}
function bind(ch) {
  const owner = pc
  if (ch.label === 'control') {
    control = ch
    ch.onmessage = ({data}) => {
      const m = JSON.parse(data)
      if (m.type === 'chat') message('Otro usuario', m.text)
      if (m.type === 'invite') {
        if (stage === 'idle') stage = 'incoming'
        else if (node === 'B' && stage === 'dialing') { accepted(); cmd('accept') }
        else if (node === 'B' && stage === 'starting') crossedInvite = true
      }
      if (m.type === 'accept' && stage === 'dialing') accepted()
      if (m.type === 'end') endCall()
      update()
    }
  } else { fileChannel = ch; files = transfers(ch, pc, update) }
  ch.onopen = () => { if (open(control)) $('presence').textContent = 'Otro usuario conectado'; update() }
  ch.onclose = () => { if (pc === owner) { files?.stop(); update() } }
}
function signal(tipo, contenido) { ws.send(JSON.stringify({ tipo, contenido })) }
function createPeer() {
  const p = new RTCPeerConnection({ iceServers:config.iceServers })
  pc = p
  const remote = new MediaStream()
  $('remoteVideo').srcObject = remote
  p.ontrack = e => remote.addTrack(e.track)
  p.onicecandidate = e => { if (p === pc && e.candidate) signal('ice', e.candidate.toJSON()) }
  p.ondatachannel = e => bind(e.channel)
  p.onconnectionstatechange = () => {
    if (pc === p && p.connectionState === 'failed') { $('error').textContent = 'La conexión falló. Reconectando…'; ws.close() }
  }
  return p
}
async function handle(m) {
  if (m.tipo === 'presencia') {
    if (!m.contenido.conectado) { dispose(); return }
    if (pc) return
    $('presence').textContent = 'Estableciendo conexión…'
    const p = createPeer()
    if (node === 'A') {
      for (const kind of ['audio','video']) p.addTransceiver(kind, { direction:'sendrecv' })
      bind(p.createDataChannel('control')); bind(p.createDataChannel('archivos'))
      await p.setLocalDescription(await p.createOffer()); signal('oferta',p.localDescription)
    }
  }
  if (m.tipo === 'ice') {
    if (pc?.remoteDescription) await pc.addIceCandidate(m.contenido)
    else candidates.push(m.contenido)
  }
  if (['oferta','respuesta'].includes(m.tipo)) {
    const p = pc || createPeer()
    await p.setRemoteDescription(m.contenido)
    for (const c of candidates.splice(0)) await p.addIceCandidate(c)
    if (m.tipo === 'oferta') {
      for (const t of p.getTransceivers()) t.direction = 'sendrecv'
      await p.setLocalDescription(await p.createAnswer()); signal('respuesta',p.localDescription)
    }
  }
}
function connect() {
  ws = new WebSocket(location.origin.replace(/^http/,'ws') + '/ws')
  const socket = ws
  let queue = Promise.resolve()
  ws.onmessage = e => { queue = queue.then(() => socket === ws && handle(JSON.parse(e.data))).catch(err => { $('error').textContent = 'Error de conexión: ' + err.message }) }
  ws.onclose = () => { dispose(); $('presence').textContent = 'Reconectando al nodo…'; setTimeout(connect,1200) }
}
$('call').onclick = () => { $('error').textContent = ''; capture('dialing') }
$('accept').onclick = () => capture('active')
$('reject').onclick = $('hang').onclick = () => { cmd('end'); endCall() }
for (const [button,kind,off,on] of [['mic','audio','Silenciar micrófono','Activar micrófono'],['cam','video','Apagar cámara','Activar cámara']]) {
  $(button).onclick = () => {
    const track = stream.getTracks().find(t => t.kind === kind)
    track.enabled = !track.enabled; $(button).textContent = track.enabled ? off : on
  }
}
$('form').onsubmit = e => {
  e.preventDefault()
  const text = $('message').value.trim()
  if (text && open(control)) { cmd('chat',{text}); message('Tú',text); $('message').value = '' }
}
$('picker').onchange = update
$('upload').onclick = () => files?.send($('picker').files[0])
connect()
