import type { Reader, Skill } from '../ports/viewer.ts'

/** Sounds and videos, with one large button of ours and those of the browser. Still and silent until somebody presses play: nothing here ever starts one, not even without sound. */
const skill = (): Skill => {
  const open = (file: Blob, kind: string): Promise<HTMLMediaElement> => new Promise((ok, no) => {
    const m = document.createElement(kind === 'video' ? 'video' : 'audio')
    m.preload = 'auto'; m.setAttribute('playsinline', '')
    // a video whose pictures cannot be read still plays its sound: here that is a failure
    m.onloadeddata = () => { if (m instanceof HTMLVideoElement && !m.videoWidth) no(new Error('no pictures')); else ok(m) }
    m.onerror = () => no(m.error)
    m.src = URL.createObjectURL(file); m.load()
  })
  return {
    async show(file, { page, kind, words }) {
      const m = await open(file, kind), box = document.createElement('div'), b = document.createElement('button'), style = document.createElement('style'), video = m instanceof HTMLVideoElement
      // the last rule: a button that could not work from in here, and would stay there grey
      style.textContent = `main{display:grid;place-items:center;container-type:size}div{display:grid;place-items:center;gap:24px}video{border-radius:12px}video,video+button{grid-area:1/1}audio{width:min(100cqw - 24px,560px)}
button{width:76px;height:76px;padding:0;border:0;border-radius:50%;background:#ffc4b8;color:inherit;box-shadow:0 3px 14px #443f5c40;cursor:pointer;touch-action:manipulation;z-index:1}button:active{scale:.96}svg{display:block;width:34px;margin:auto;fill:currentColor}
:focus-visible{outline:2.5px solid;outline-offset:2px}::-webkit-media-controls-fullscreen-button{display:none}`
      // as big as it can be, without empty stripes
      if (video) m.style.width = `min(100cqw - 24px,(100cqh - 24px)*${m.videoWidth / m.videoHeight})`
      m.setAttribute('controlslist', 'nodownload nofullscreen noremoteplayback')
      const draw = () => { b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${m.paused ? 'M7 4l13 8-13 8z' : 'M6 4h4v16H6zM14 4h4v16h-4z'}"/></svg>`; b.ariaLabel = m.paused ? words.play : words.pause }
      // the browser's own play is a few pixels wide in some: the first tap is on ours, then a video has the usual buttons
      b.onclick = () => { if (m.paused) m.play().catch(() => {}); else m.pause() }
      m.onplay = m.onpause = () => { if (video) { m.controls = true; b.remove() } else draw() }
      m.controls = !video; draw()
      box.append(...(video ? [m, b] : [b, m])); page.append(style, box)
    },
    async cover(file, side) {
      const v = (await open(file, 'video')) as HTMLVideoElement, k = Math.min(1, side / Math.max(v.videoWidth, v.videoHeight)), c = document.createElement('canvas')
      // the first instant is often black
      const at = Number.isFinite(v.duration) ? Math.min(1, v.duration / 4) : 0
      if (at) await new Promise((ok) => { v.onseeked = ok; v.currentTime = at })
      c.width = Math.max(1, Math.round(v.videoWidth * k)); c.height = Math.max(1, Math.round(v.videoHeight * k))
      // now and then it says it is there before it has the picture, and nothing is drawn: a card would stay white for ever
      const g = c.getContext('2d')!
      for (let i = 0; i < 60; i++) {
        g.drawImage(v, 0, 0, c.width, c.height)
        if (g.getImageData(c.width >> 1, c.height >> 1, 1, 1).data[3]) return c
        await new Promise((ok) => setTimeout(ok, 50))
      }
      throw new Error('no pictures')
    },
  }
}
export const audio: Reader = { draws: false, skill }
export const video: Reader = { draws: true, skill }
