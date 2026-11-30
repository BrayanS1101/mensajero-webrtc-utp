const { chromium } = require('playwright-core')
const assert = require('node:assert/strict')
const { createHash } = require('node:crypto')
const { readFile } = require('node:fs/promises')
const path = require('node:path')

async function cliente(browser, puerto) {
  const context = await browser.newContext({
    ignoreHTTPSErrors: true,
    permissions: ['camera', 'microphone'],
    locale: 'es-CO'
  })
  await context.addInitScript(() => {
    const Connection = window.RTCPeerConnection
    window.RTCPeerConnection = class extends Connection {
      constructor(...args) { super(...args); window.conexionDePrueba = this }
    }
  })
  const page = await context.newPage()
  page.setDefaultTimeout(15000)
  await page.goto('https://localhost:' + puerto)
  return page
}

async function chat(origen, destino, texto) {
  await origen.locator('#message').fill(texto)
  await origen.locator('#send').click()
  await destino.getByText('Otro usuario · ' + texto, { exact: true }).waitFor()
}

async function llamar(origen, destino) {
  await origen.locator('#call').click()
  await destino.locator('#accept').waitFor({ state: 'visible' })
  assert(await origen.evaluate(() => window.conexionDePrueba.getSenders().every(
    sender => !sender.track || sender.track.readyState === 'ended'
  )), 'Una pista ya se enviaba antes de aceptar')
  await destino.locator('#accept').click()
  for (const page of [origen, destino]) {
    await page.getByText('Llamada activa', { exact: true }).waitFor()
    await page.waitForFunction(async () => {
      const stats = [...(await window.conexionDePrueba.getStats()).values()]
      return ['audio', 'video'].every(kind => stats.some(
        r => r.type === 'inbound-rtp' && r.kind === kind && r.packetsReceived > 0
      )) && document.querySelector('#remoteVideo').videoWidth > 0
    })
  }
}

async function archivo(origen, destino, name, mimeType, buffer) {
  await origen.locator('#picker').setInputFiles({ name, mimeType, buffer })
  await origen.locator('#upload').click()
  const link = destino.getByRole('link', { name: 'Descargar ' + name, exact: true }).first()
  await link.waitFor()
  const recibido = await link.evaluate(async a => {
    const bytes = await (await fetch(a.href)).arrayBuffer()
    const hash = await crypto.subtle.digest('SHA-256', bytes)
    return Array.from(new Uint8Array(hash), n => n.toString(16).padStart(2, '0')).join('')
  })
  assert.equal(recibido, createHash('sha256').update(buffer).digest('hex'))
  console.log('Integridad verificada:', name, buffer.length, 'bytes')
}

async function prueba() {
  const browser = await chromium.launch({
    channel: 'chrome',
    args: ['--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required']
  })
  try {
    const [a, b] = await Promise.all([cliente(browser, 8443), cliente(browser, 8444)])
    for (const p of [a, b]) await p.getByText('Otro usuario conectado', { exact: true }).waitFor()
    await chat(a, b, 'Hola desde A'); await chat(b, a, 'Hola desde B')
    await llamar(a, b)
    await a.locator('#mic').click(); await a.locator('#cam').click()
    assert(await a.evaluate(() => document.querySelector('#localVideo').srcObject.getTracks().every(t => !t.enabled)))
    await b.locator('#hang').click()
    await a.getByText('Sin llamada', { exact: true }).waitFor()
    await llamar(b, a); await a.locator('#hang').click()
    for (const [name, mime] of [['nota.txt','text/plain'], ['tono.wav','audio/wav'], ['clip.mp4','video/mp4'], ['imagen.png','image/png']]) {
      const bytes = await readFile(path.join(__dirname, 'muestras', name))
      await archivo(a,b,name,mime,bytes); await archivo(b,a,name,mime,bytes)
    }
    await archivo(a, b, 'prueba.bin', 'application/octet-stream', Buffer.alloc(21 * 1024 * 1024, 71))
    await a.context().clearPermissions()
    await a.context().grantPermissions([], { origin: 'https://localhost:8443' })
    await a.locator('#call').click()
    await a.getByRole('alert').filter({ hasText: 'permisos' }).waitFor()
    await chat(a, b, 'Chat disponible tras denegar permisos')
    console.log('Presencia, chat, llamada, controles, archivos y permisos verificados.')
  } finally { await browser.close() }
}
prueba().catch(error => { console.error(error); process.exitCode = 1 })
