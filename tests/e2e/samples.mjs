// Small files made here, so that none is kept in the repository.
/** One second of a note. */
export function wav() {
  const rate = 8000, b = Buffer.alloc(44 + rate * 2)
  b.write('RIFF', 0); b.writeUInt32LE(36 + rate * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22)
  b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(rate * 2, 40)
  for (let i = 0; i < rate; i++) b.writeInt16LE(Math.sin((i * 440 * 2 * Math.PI) / rate) * 3000, 44 + i * 2)
  return b
}
/** Half a second of an orange square, recorded by the browser itself. */
export const webm = async (page) => Buffer.from(await page.evaluate(async () => {
  const c = document.createElement('canvas'); c.width = 320; c.height = 180
  const g = c.getContext('2d'), r = new MediaRecorder(c.captureStream(20), { mimeType: 'video/webm;codecs=vp8' }), parts = []
  r.ondataavailable = (e) => parts.push(e.data); r.start()
  for (let i = 0; i < 12; i++) { g.fillStyle = '#ff8000'; g.fillRect(0, 0, 320, 180); g.fillStyle = '#fff'; g.fillRect(i * 10, 80, 20, 20); await new Promise((ok) => setTimeout(ok, 50)) }
  await new Promise((ok) => { r.onstop = ok; r.stop() })
  const a = new Uint8Array(await new Blob(parts).arrayBuffer()); let s = ''; for (const n of a) s += String.fromCharCode(n)
  return btoa(s)
}), 'base64')
export const SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 100"><rect width="200" height="100" fill="#ff8000"/><circle cx="100" cy="50" r="30" fill="#0080ff"/></svg>'
