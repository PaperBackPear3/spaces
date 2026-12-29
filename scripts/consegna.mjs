// npm run consegna -- 001 [--base <commit>]
// Prova un'attività: criteri, confronto con la base, evidenze. Dice un verdetto, non decide: decide una persona.
import { execFileSync, spawn } from 'node:child_process'
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { relative, resolve } from 'node:path'
import { createServer } from 'node:net'

const [id, ...resto] = process.argv.slice(2)
const git = (...a) => { try { return execFileSync('git', a, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim() } catch { return '' } }
const esci = (m, c = 3) => { console.error(m); process.exit(c) }

const nome = id && readdirSync('attivita').find((f) => f.startsWith(`${id}-`) && f.endsWith('.md'))
if (!nome) esci('Uso: npm run consegna -- <numero attività>, per esempio 001')

// --- criteri: "- [ ] testo → `nome della prova`" oppure "- [ ] testo → a mano: dove" ---
const testo = readFileSync(`attivita/${nome}`, 'utf8')
const criteri = (testo.split(/^## Criteri\s*$/m)[1] ?? '').split(/^## /m)[0].split('\n').filter((r) => r.startsWith('- [')).map((r) => {
  const [cosa, come = ''] = r.slice(6).split('→').map((s) => s.trim())
  return { cosa, fatto: r[3] === 'x', aMano: come.startsWith('a mano') ? come : null, prove: [...come.matchAll(/`([^`]+)`/g)].map((m) => m[1]) }
})
if (!criteri.length) esci(`attivita/${nome}: nessun criterio. Si scrivono prima del codice.`)

// --- cosa si prova e contro cosa ---
const testa = git('rev-parse', 'HEAD'), sporco = !testa || git('status', '--porcelain') !== ''
const i = resto.indexOf('--base'), unione = testa && git('merge-base', 'main', 'HEAD')
let base = i >= 0 ? git('rev-parse', '--verify', `${resto[i + 1]}^{commit}`) : unione === testa ? (sporco ? testa : git('rev-parse', 'HEAD~1')) : unione
if (i >= 0 && !base) esci(`base sconosciuta: ${resto[i + 1]}`)
if (base && !git('ls-tree', base, 'prototype/mappa.html')) base = ''

const cartella = `.consegne/${id}`, giri = `${cartella}/giri.jsonl`
mkdirSync(cartella, { recursive: true })
const porta = () => new Promise((ok) => { const s = createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => ok(p)) }) })

async function giro(quale, rif, altro = []) {
  const uscita = `${cartella}/${quale}`, esito = resolve(`${cartella}/${quale}.json`)
  rmSync(uscita, { recursive: true, force: true }); rmSync(esito, { force: true })
  const p = await porta()
  await new Promise((ok) => spawn('npx', ['playwright', 'test', ...altro], { stdio: ['ignore', 'ignore', 'inherit'], env: { ...process.env, PORTA: String(p), RIF: rif, USCITA: uscita, ESITO: esito } }).on('close', ok))
  if (!existsSync(esito)) esci(`le prove (${quale}) non sono partite`)
  const casi = new Map(), scava = (s) => { s.suites?.forEach(scava); s.specs?.forEach((c) => c.tests.forEach((t) => {
    const r = t.results.at(-1)
    casi.set(`${c.title}|${t.projectName}`, { prova: c.title, schermo: t.projectName, ok: r.status === 'passed', errore: (r.error?.message ?? '').replace(/\u001b\[\d+m/g, '').split('\n')[0], foto: r.attachments.find((a) => a.contentType === 'image/png')?.path })
  })) }
  const dati = JSON.parse(readFileSync(esito, 'utf8')); dati.suites.forEach(scava)
  if (dati.errors?.length) esci(`le prove (${quale}) hanno un errore: ${dati.errors[0].message}`)
  if (!casi.size) esci(`nessuna prova trovata (${quale})`)
  return casi
}

console.log(`Attività ${id}: provo ${sporco ? 'i file sul disco (non ancora in un commit)' : testa.slice(0, 8)}, base ${base ? base.slice(0, 8) : 'nessuna'}`)
// Uno dopo l'altro: insieme si ruberebbero la CPU e i tempi dei gesti non sarebbero più veri.
const ora = await giro('ora', '')
const prima = base ? await giro('prima', base) : null

// --- giudizio ---
const righe = [...ora.entries()].map(([k, r]) => {
  const p = prima?.get(k)
  return { ...r, prima: p, tipo: !p ? '–' : p.ok && r.ok ? 'invariato' : p.ok ? 'REGRESSIONE' : r.ok ? 'nuovo o corretto' : 'già rotto' }
})
const con = criteri.map((c) => {
  if (c.aMano) return { ...c, stato: c.fatto ? 'ok, provato da una persona' : 'da provare a mano' }
  const manca = c.prove.filter((p) => !righe.some((r) => r.prova === p)), rotte = righe.filter((r) => c.prove.includes(r.prova) && !r.ok)
  return { ...c, stato: !c.prove.length ? 'SENZA PROVA' : manca.length ? `PROVA CHE NON ESISTE: ${manca.join(', ')}` : rotte.length ? `FALLITO su ${[...new Set(rotte.map((r) => r.schermo))].join(', ')}` : 'ok' }
})
const rotte = righe.filter((r) => !r.ok), regressioni = righe.filter((r) => r.tipo === 'REGRESSIONE')
const verdetto = regressioni.length ? 'REGRESSIONE' : rotte.length || con.some((c) => /^[A-Z]{3}/.test(c.stato)) ? 'FALLITO' : sporco ? 'DA COMMITTARE' : con.some((c) => c.stato === 'da provare a mano') ? 'SERVE UNA PERSONA' : 'PRONTO'
const rosso = ['REGRESSIONE', 'FALLITO'].includes(verdetto)

// --- tre giri rossi di fila: ci si ferma e si chiede ---
appendFileSync(giri, JSON.stringify({ quando: new Date().toISOString(), commit: testa || null, sporco, verdetto }) + '\n')
const storia = readFileSync(giri, 'utf8').trim().split('\n').map((r) => JSON.parse(r)).reverse()
const n = storia.findIndex((g) => !['REGRESSIONE', 'FALLITO'].includes(g.verdetto)), rossi = n < 0 ? storia.length : n

const foto = (r) => (r?.foto ? `[foto](${encodeURI(relative(cartella, r.foto))})` : '')
const pulito = (s) => s.replaceAll('|', '\\|')
writeFileSync(`${cartella}/resoconto.md`, `# Consegna ${id}: ${verdetto}

- Attività: \`attivita/${nome}\`
- Provato: ${sporco ? '**file non ancora in un commit** (la prova vale solo su un commit)' : `\`${testa}\``}
- Base: ${base ? `\`${base}\`` : 'nessuna, è il primo giro'}
- Prove: ${righe.length - rotte.length} su ${righe.length} passate, su ${new Set(righe.map((r) => r.schermo)).size} schermi
${rossi ? `- Giri rossi di fila: ${rossi} su 3\n` : ''}
## Criteri

| Criterio | Esito | Evidenza |
| --- | --- | --- |
${con.map((c) => `| ${pulito(c.cosa)} | ${c.stato} | ${c.aMano ?? righe.filter((r) => c.prove.includes(r.prova)).map((r) => `${r.schermo} ${foto(r)}`).join(', ')} |`).join('\n')}

## Cosa è cambiato rispetto alla base

${!prima ? 'Nessuna base con cui confrontare.' : righe.every((r) => r.tipo === 'invariato') ? 'Tutte le prove danno lo stesso esito.' : `| Prova | Schermo | Esito | Prima | Ora |\n| --- | --- | --- | --- | --- |\n${righe.filter((r) => r.tipo !== 'invariato').map((r) => `| ${r.prova} | ${r.schermo} | ${r.tipo} | ${foto(r.prima)} | ${foto(r)} |`).join('\n')}`}
${rotte.length ? `\n## Prove fallite\n\n${rotte.map((r) => `- ${r.prova} (${r.schermo}): ${r.errore} ${foto(r)}`).join('\n')}\n` : ''}`)

console.log(`\n${verdetto}: ${righe.length - rotte.length}/${righe.length} prove passate`)
con.filter((c) => !c.stato.startsWith('ok')).forEach((c) => console.log(`  - ${c.cosa}: ${c.stato}`))
if (rossi >= 3) console.log('\nTre giri rossi di fila: fermati e chiedi a una persona.')
console.log(`\nResoconto: ${cartella}/resoconto.md`)
process.exit(rosso ? 1 : verdetto === 'PRONTO' ? 0 : 2)
