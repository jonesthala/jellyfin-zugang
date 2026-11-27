/**
 * Lokale Vorschau ohne Konten: liefert public/ aus und ruft die Funktionen unter /api auf, mit Speicher im
 * Arbeitsspeicher und Mails, die nur in der Konsole landen. Einladungscode: popcorn-2026.
 *   node scripts/vorschau.js   → http://localhost:3999
 * Zum Testen der Freigabe: POST /dev/freigeben mit der Anfrage-ID (siehe /dev/anfragen); die Mail-Links
 * stehen dann in /dev/mails.
 */
import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { extname, join, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'

import { FakeUpstash, UMGEBUNG, falschesNetz } from '../test/hilfe.js'

const WURZEL = fileURLToPath(new URL('../public/', import.meta.url))
const PORT = Number(process.env.PORT || 3999)
const ARTEN = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml' }

Object.assign(process.env, UMGEBUNG, { PUBLIC_URL: `http://localhost:${PORT}` })
const upstash = new FakeUpstash()
const mails = []
globalThis.fetch = falschesNetz(upstash, mails)

const routen = {
  '/api/anfrage': '../api/anfrage.js',
  '/api/passwort': '../api/passwort.js',
  '/api/bot/anfragen': '../api/bot/anfragen.js',
  '/api/bot/freigeben': '../api/bot/freigeben.js',
  '/api/bot/ablehnen': '../api/bot/ablehnen.js',
}

async function lesen(req) {
  let text = ''
  for await (const teil of req) text += teil
  return text
}

createServer(async (req, res) => {
  const pfad = new URL(req.url, 'http://x').pathname
  try {
    if (routen[pfad]) {
      const { default: handler } = await import(routen[pfad])
      req.body = await lesen(req)
      return handler(req, res)
    }
    if (pfad === '/dev/anfragen' || pfad === '/dev/mails') {
      const daten = pfad === '/dev/mails' ? mails.map((m) => ({ an: m.to, betreff: m.subject, text: m.text })) :
        upstash.ausfuehren(['HGETALL', 'anfragen'])
      res.setHeader('Content-Type', 'application/json; charset=utf-8')
      return res.end(JSON.stringify(daten, null, 2))
    }
    if (pfad === '/dev/freigeben' && req.method === 'POST') {
      const { id } = JSON.parse(await lesen(req))
      const { default: handler } = await import('../api/bot/freigeben.js')
      req.body = { id, benutzer: 'max.m', passwort: 'Test-Passwort-42', server: 'http://100.1.2.3:8096',
        tailscale: 'https://login.tailscale.com/admin/invite/test', neu: true }
      req.headers.authorization = `Bearer ${UMGEBUNG.BOT_TOKEN}`
      return handler(req, res)
    }
    const datei = normalize(join(WURZEL, pfad === '/' ? 'index.html' : pfad.endsWith('/passwort') ? 'passwort.html' : pfad))
    if (!datei.startsWith(normalize(WURZEL))) throw new Error('ausserhalb')
    const inhalt = await readFile(datei)
    res.setHeader('Content-Type', ARTEN[extname(datei)] || 'application/octet-stream')
    res.end(inhalt)
  } catch {
    res.statusCode = 404
    res.end('nicht gefunden')
  }
}).listen(PORT, () => console.log(`Vorschau: http://localhost:${PORT}  (Code: ${UMGEBUNG.INVITE_CODE})`))
