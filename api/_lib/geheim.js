/**
 * Verschlüsselung für das Einmal-Passwort und Vergleiche ohne Zeitverrat.
 *
 * Das Passwort liegt höchstens 7 Tage im Speicher (Upstash), verschlüsselt mit SECRET_KEY aus den
 * Vercel-Einstellungen. Wer nur an den Speicher kommt, kann es also nicht lesen.
 */
import { createCipheriv, createDecipheriv, createHash, randomBytes, timingSafeEqual } from 'node:crypto'

/** SECRET_KEY, oder wenn der fehlt ein eigener Schlüssel aus BOT_TOKEN (ein Wert weniger zum Eintragen). */
function schluessel() {
  const eigener = process.env.SECRET_KEY || ''
  const geheim = eigener || (process.env.BOT_TOKEN ? `jellyfin-zugang:geheim:${process.env.BOT_TOKEN}` : '')
  if ((eigener || process.env.BOT_TOKEN || '').length < 32) {
    throw new Error('SECRET_KEY oder BOT_TOKEN fehlt oder ist zu kurz (mindestens 32 Zeichen).')
  }
  return createHash('sha256').update(geheim).digest()
}

export function verschluesseln(text) {
  const iv = randomBytes(12)
  const c = createCipheriv('aes-256-gcm', schluessel(), iv)
  const daten = Buffer.concat([c.update(text, 'utf8'), c.final()])
  return [iv, c.getAuthTag(), daten].map((b) => b.toString('base64url')).join('.')
}

export function entschluesseln(paket) {
  const [iv, tag, daten] = String(paket).split('.').map((s) => Buffer.from(s, 'base64url'))
  const d = createDecipheriv('aes-256-gcm', schluessel(), iv)
  d.setAuthTag(tag)
  return Buffer.concat([d.update(daten), d.final()]).toString('utf8')
}

/** Vergleicht zwei Texte, ohne über die Laufzeit zu verraten, wie viel stimmt. */
export function gleich(a, b) {
  const x = createHash('sha256').update(String(a)).digest()
  const y = createHash('sha256').update(String(b)).digest()
  return timingSafeEqual(x, y)
}

export function zufall(bytes = 24) {
  return randomBytes(bytes).toString('base64url')
}
