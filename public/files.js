const digest = async data => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', data)), n => n.toString(16).padStart(2, '0')).join('')
function row(name, size) {
  const wrap = document.createElement('div')
  wrap.className = 'transfer'
  const label = document.createElement('span'), bar = document.createElement('progress')
  bar.max = size || 1
  bar.value = 0
  wrap.append(label, bar)
  document.querySelector('#transfers').prepend(wrap)
  return { wrap, bar, status: text => { label.textContent = name + ' · ' + text } }
}
export function transfers(channel, pc, refresh) {
  let outgoing, incoming
  channel.binaryType = 'arraybuffer'
  const control = data => channel.send(JSON.stringify(data))
  channel.bufferedAmountLowThreshold = 64 * 1024
  function waitForBuffer() {
    if (channel.bufferedAmount < 256 * 1024) return Promise.resolve()
    return new Promise((resolve, reject) => {
      function finish(e) {
        channel.removeEventListener('bufferedamountlow', finish)
        channel.removeEventListener('close', finish)
        e.type === 'close' ? reject(Error('Transferencia interrumpida')) : resolve()
      }
      channel.addEventListener('bufferedamountlow', finish)
      channel.addEventListener('close', finish)
    })
  }
  channel.onmessage = async e => {
    if (typeof e.data !== 'string') {
      if (!incoming) return
      incoming.bytes += e.data.byteLength
      if (incoming.bytes > incoming.size) { incoming.ui.status('Tamaño inválido'); incoming = null; channel.close(); return }
      incoming.parts.push(e.data)
      incoming.ui.bar.value = incoming.bytes
      return
    }
    const m = JSON.parse(e.data)
    if (m.type === 'ack' && outgoing?.id === m.id) {
      outgoing.ui.status(m.ok ? 'Entrega verificada' : 'Falló la verificación')
      outgoing = null; refresh()
    }
    if (m.type === 'start') {
      incoming = { ...m, bytes: 0, parts: [], ui: row(m.name, m.size) }
      incoming.ui.status('Recibiendo')
    }
    if (m.type === 'end' && incoming?.id === m.id) {
      const f = incoming
      const blob = new Blob(f.parts, { type: f.mime })
      const ok = blob.size === f.size && await digest(await blob.arrayBuffer()) === f.hash
      if (incoming !== f || channel.readyState !== 'open') return
      f.ui.status(ok ? 'Recibido e íntegro' : 'Archivo dañado')
      if (ok) {
        f.ui.bar.value = f.ui.bar.max
        const a = document.createElement('a')
        a.href = URL.createObjectURL(blob); a.download = f.name; a.textContent = 'Descargar ' + f.name
        f.ui.wrap.append(a)
        const kind = { audio:'audio', video:'video', image:'img' }[f.mime.split('/')[0]]
        if (kind) {
          const media = document.createElement(kind)
          media.src = a.href; media.controls = true; media.alt = f.name; f.ui.wrap.append(media)
        }
      }
      incoming = null; control({ type:'ack', id:m.id, ok })
    }
  }
  return {
    get busy() { return !!outgoing },
    stop() {
      for (const f of [incoming, outgoing]) f?.ui.status('Transferencia interrumpida')
      incoming = outgoing = null
    },
    async send(file) {
      if (outgoing || !file) return
      const id = crypto.randomUUID(), ui = row(file.name, file.size)
      outgoing = { id, ui }; refresh(); ui.status('Preparando envío')
      try {
        const hash = await digest(await file.arrayBuffer())
        control({ type:'start', id, name:file.name, size:file.size, mime:file.type, hash })
        const chunk = Math.min(16384, pc.sctp?.maxMessageSize || 16384)
        for (let i = 0; i < file.size; i += chunk) {
          await waitForBuffer()
          channel.send(await file.slice(i, i + chunk).arrayBuffer())
          ui.bar.value = Math.min(file.size, i + chunk); ui.status('Enviando')
        }
        control({ type:'end', id }); ui.status('Esperando verificación')
      } catch { outgoing = null; ui.status('Transferencia interrumpida'); refresh() }
    }
  }
}
