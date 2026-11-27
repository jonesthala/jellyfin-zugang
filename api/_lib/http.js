/**
 * Kleine Helfer für die Funktionen: JSON lesen und schreiben, Fehler mit Text für die Seite,
 * Absender-IP und die Prüfung, ob der Bot fragt.
 */
import { gleich } from './geheim.js'

const MAX_BODY = 10_000

/** Ein Fehler, dessen Text die Seite so anzeigen darf. */
export class Fehler extends Error {
  constructor(status, text) {
    super(text)
    this.status = status
  }
}

export function json(res, status, daten) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.end(JSON.stringify(daten))
}

/** Antwortet auf einen Fehler: eigener Text bei `Fehler`, sonst nur ein allgemeiner (Details ins Log). */
export function fehler(res, err) {
  if (err instanceof Fehler) return json(res, err.status, { fehler: err.message })
  console.error(err)
  return json(res, 500, { fehler: 'Da ist etwas schiefgegangen. Bitte später nochmals versuchen.' })
}

/** Der Inhalt einer Anfrage als Objekt (Vercel liefert ihn meist schon gelesen). */
export async function lies(req) {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) return req.body
  let text = typeof req.body === 'string' ? req.body : Buffer.isBuffer(req.body) ? req.body.toString('utf8') : ''
  if (!text && typeof req[Symbol.asyncIterator] === 'function') {
    for await (const teil of req) {
      text += teil
      if (text.length > MAX_BODY) throw new Fehler(413, 'Zu viele Daten.')
    }
  }
  if (text.length > MAX_BODY) throw new Fehler(413, 'Zu viele Daten.')
  if (!text) return {}
  try {
    const daten = JSON.parse(text)
    if (daten && typeof daten === 'object' && !Array.isArray(daten)) return daten
  } catch {
    // unten
  }
  throw new Fehler(400, 'Ungültige Anfrage.')
}

export function nurMethode(req, methode) {
  if (req.method !== methode) throw new Fehler(405, 'Nicht erlaubt.')
}

/** Die IP des Besuchers (Vercel setzt x-real-ip), nur für die Bremse. */
export function ip(req) {
  const h = req.headers || {}
  return String(h['x-real-ip'] || String(h['x-forwarded-for'] || '').split(',')[0] || 'unbekannt').trim()
}

/** Nur der Homelab-Bot mit BOT_TOKEN darf die Anfragen sehen und entscheiden. */
export function nurBot(req) {
  const erwartet = process.env.BOT_TOKEN || ''
  if (erwartet.length < 32) throw new Fehler(500, 'BOT_TOKEN fehlt oder ist zu kurz (mindestens 32 Zeichen).')
  const kopf = String((req.headers || {}).authorization || '')
  const gegeben = kopf.startsWith('Bearer ') ? kopf.slice(7) : ''
  if (!gegeben || !gleich(gegeben, erwartet)) throw new Fehler(401, 'Nicht erlaubt.')
}

/** Ein Textfeld: getrimmt, ohne Steuerzeichen, mit Längengrenzen. */
export function textFeld(wert, name, min, max) {
  const text = String(wert ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim()
  if (text.length < min || text.length > max) throw new Fehler(400, `${name}: bitte ${min} bis ${max} Zeichen.`)
  return text
}

export function mailFeld(wert) {
  const mail = String(wert ?? '').trim().toLowerCase()
  if (mail.length > 120 || !/^[^\s@<>,;"]+@[^\s@<>,;"]+\.[a-z]{2,}$/.test(mail)) {
    throw new Fehler(400, 'Bitte eine gültige E-Mail-Adresse angeben.')
  }
  return mail
}

/** Wunsch-Benutzername für Jellyfin, leer wenn keiner (der Bot schlägt dann einen vor). */
export function benutzerFeld(wert) {
  const name = String(wert ?? '').trim()
  if (!name) return ''
  if (!/^[A-Za-z0-9._-]{3,20}$/.test(name)) {
    throw new Fehler(400, 'Benutzername: 3 bis 20 Zeichen, nur Buchstaben, Zahlen, Punkt, Strich oder Unterstrich.')
  }
  return name
}
