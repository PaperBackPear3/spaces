/**
 * What a browser says about itself to be reached (SDP), in about 200 characters instead of 1000: a Drive label holds 124.
 * It also protects: the description is written again here from checked pieces, so nothing that somebody else wrote reaches the browser as it is.
 *
 *   setup | ufrag , password , fingerprint , candidate , candidate …      candidate = type port @ address
 */
const SETUP = { o: 'actpass', a: 'active', p: 'passive' } as const
type Setup = keyof typeof SETUP
const TYPE = { s: 'srflx', h: 'host' } as const
/** How much each type is preferred, from RFC 8445. */
const PREFERENCE = { s: 100, h: 126 } as const
/** Each one is a door the other browser will knock on. */
const MOST = 6

const base64 = (hex: string) => btoa(String.fromCharCode(...hex.match(/../g)!.map((h) => parseInt(h, 16)))).replace(/=+$/, '')
const hex = (b: string) => [...atob(b)].map((c) => c.charCodeAt(0).toString(16).padStart(2, '0'))
/** Browsers hide the address of the home network behind a random name: `uuid.local`. */
const HIDDEN = /^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.local$/i

export function pack(sdp: string): string {
  const one = (r: RegExp) => { const m = r.exec(sdp)?.[1]; if (!m) throw new Error('not a description we know'); return m }
  const setup = one(/^a=setup:(\w+)/m), mark = (Object.keys(SETUP) as Setup[]).find((k) => SETUP[k] === setup)
  if (!mark) throw new Error('not a description we know')
  const found = [...sdp.matchAll(/^a=candidate:\S+ 1 udp \d+ (\S+) (\d+) typ (host|srflx)/gim)].map(([, address, port, type]) => {
    const uuid = HIDDEN.exec(address!)?.[1]
    return `${type!.toLowerCase() === 'srflx' ? 's' : 'h'}${port}@${uuid ? `~${base64(uuid.replaceAll('-', ''))}` : address}`
  })
  // the way out to the internet first, or many home addresses could push it out
  const doors = [...new Set(found)].sort((a, b) => Number(b[0] === 's') - Number(a[0] === 's')).slice(0, MOST)
  return mark + [one(/^a=ice-ufrag:(\S+)/m), one(/^a=ice-pwd:(\S+)/m), base64(one(/^a=fingerprint:sha-256 ([0-9a-f:]{95})/im).replaceAll(':', '')), ...doors].join(',')
}

/** Null when it is not a card, or somebody has tampered with it. */
export function unpack(card: string): RTCSessionDescriptionInit | null {
  const m = /^([oap])([\w+/-]{4,64}),([\w+/-]{22,128}),([A-Za-z0-9+/]{43})((?:,[sh]\d{1,5}@(?:~[A-Za-z0-9+/]{22}|[0-9a-f:.]{3,45}))*)$/i.exec(card)
  if (!m) return null
  const [, setup, ufrag, password, print, rest] = m, doors = rest!.split(',').slice(1)
  if (doors.length > MOST) return null
  const candidates = doors.map((d, i) => {
    const type = d[0] as keyof typeof TYPE, at = d.indexOf('@'), port = Number(d.slice(1, at)), a = d.slice(at + 1)
    const address = a[0] === '~' ? `${hex(a.slice(1)).join('').replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5')}.local` : a
    const priority = PREFERENCE[type] * 2 ** 24 + (65535 - i) * 256 + 255
    return port > 0 && port < 65536 ? `a=candidate:${i + 1} 1 udp ${priority} ${address} ${port} typ ${TYPE[type]}${type === 's' ? ` raddr ${address.includes(':') ? '::' : '0.0.0.0'} rport 0` : ''}` : ''
  })
  return {
    type: setup === 'o' ? 'offer' : 'answer',
    sdp: ['v=0', 'o=- 1 1 IN IP4 127.0.0.1', 's=-', 't=0 0', 'a=group:BUNDLE 0', 'm=application 9 UDP/DTLS/SCTP webrtc-datachannel', 'c=IN IP4 0.0.0.0', 'a=mid:0',
      `a=ice-ufrag:${ufrag}`, `a=ice-pwd:${password}`, `a=fingerprint:sha-256 ${hex(print!).join(':').toUpperCase()}`, `a=setup:${SETUP[setup as Setup]}`,
      'a=sctp-port:5000', 'a=max-message-size:262144', ...candidates.filter(Boolean), ''].join('\r\n'),
  }
}
