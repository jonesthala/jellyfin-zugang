/**
 * Der Speicher: Upstash Redis über seine REST-Schnittstelle, ohne Paket.
 *
 * Vercel setzt beim Verbinden von Upstash (Marketplace) KV_REST_API_URL und KV_REST_API_TOKEN,
 * direkt bei Upstash heissen sie UPSTASH_REDIS_REST_URL und UPSTASH_REDIS_REST_TOKEN. Beides geht.
 *
 * Was liegt wo:
 *   anfragen        Hash: Anfrage-ID → JSON (Name, Mail, Wunschname, Zeit), bis der Bot entscheidet
 *   bremse:<ip>     Zähler pro Stunde gegen Durchprobieren und Spam
 *   geheim:<token>  das verschlüsselte Einmal-Passwort, 7 Tage
 */
import { Fehler } from './http.js'

const ANFRAGEN = 'anfragen'
const ALT_MS = 30 * 24 * 3600 * 1000 // unbeantwortete Anfragen verfallen nach 30 Tagen

export async function befehl(...teile) {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN
  if (!url || !token) throw new Error('Speicher nicht eingerichtet: KV_REST_API_URL und KV_REST_API_TOKEN fehlen.')
  const antwort = await fetch(url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(teile.map(String)),
  })
  const daten = await antwort.json().catch(() => ({}))
  if (!antwort.ok || daten.error) throw new Error(`Upstash: ${daten.error || `HTTP ${antwort.status}`}`)
  return daten.result
}

/** Höchstens `max` Versuche pro Stunde und IP, sonst 429. */
export async function bremse(art, ip, max) {
  const schluessel = `bremse:${art}:${ip}`
  const anzahl = Number(await befehl('INCR', schluessel))
  if (anzahl === 1) await befehl('EXPIRE', schluessel, 3600)
  if (anzahl > max) throw new Fehler(429, 'Zu viele Versuche. Bitte in einer Stunde nochmals.')
}

/** Alle offenen Anfragen, älteste zuerst; zu alte werden dabei gelöscht. */
export async function offeneAnfragen(jetzt = Date.now()) {
  const roh = (await befehl('HGETALL', ANFRAGEN)) || []
  const liste = []
  for (let i = 0; i + 1 < roh.length; i += 2) {
    let anfrage = null
    try {
      anfrage = JSON.parse(roh[i + 1])
    } catch {
      // kaputter Eintrag: weg damit
    }
    if (!anfrage || jetzt - Number(anfrage.zeit || 0) > ALT_MS) {
      await befehl('HDEL', ANFRAGEN, roh[i])
      continue
    }
    liste.push(anfrage)
  }
  return liste.sort((a, b) => a.zeit - b.zeit)
}

export async function anfrage(id) {
  const roh = await befehl('HGET', ANFRAGEN, id)
  return roh ? JSON.parse(roh) : null
}

export async function speichereAnfrage(a) {
  await befehl('HSET', ANFRAGEN, a.id, JSON.stringify(a))
}

export async function loescheAnfrage(id) {
  await befehl('HDEL', ANFRAGEN, id)
}
