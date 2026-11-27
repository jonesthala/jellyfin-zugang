/**
 * POST /api/bot/freigeben  (Authorization: Bearer BOT_TOKEN)
 * { id, benutzer, passwort, server, tailscale, neu }
 * Der Bot hat das Jellyfin-Konto angelegt: Passwort verschlüsselt für 7 Tage ablegen, Mail mit Anleitung
 * und Einmal-Link schicken, Anfrage löschen. Geht die Mail nicht raus, bleibt die Anfrage stehen und
 * der Bot versucht es später nochmals.
 */
import { verschluesseln, zufall } from '../_lib/geheim.js'
import { Fehler, fehler, json, lies, nurBot, nurMethode, textFeld } from '../_lib/http.js'
import { sende } from '../_lib/mail.js'
import { anfrage, befehl, loescheAnfrage } from '../_lib/speicher.js'
import { freigabeMail } from '../_lib/vorlagen.js'

const SIEBEN_TAGE = 7 * 24 * 3600

function adresse(req) {
  const basis = process.env.PUBLIC_URL || `https://${(req.headers || {}).host}`
  return basis.replace(/\/+$/, '')
}

function link(wert, feld) {
  const text = String(wert || '')
  if (!/^https?:\/\/[^\s<>"']+$/.test(text)) throw new Fehler(400, `${feld} fehlt oder ist keine Adresse.`)
  return text
}

export default async function handler(req, res) {
  try {
    nurMethode(req, 'POST')
    nurBot(req)
    const daten = await lies(req)
    const offen = await anfrage(String(daten.id || ''))
    if (!offen) throw new Fehler(404, 'Diese Anfrage gibt es nicht (mehr).')
    const benutzer = textFeld(daten.benutzer, 'Benutzer', 3, 20)
    const passwort = textFeld(daten.passwort, 'Passwort', 8, 100)
    const server = link(daten.server, 'server')
    const tailscale = link(daten.tailscale, 'tailscale')
    const token = zufall(24)
    await befehl('SET', `geheim:${token}`, verschluesseln(JSON.stringify({ benutzer, passwort })), 'EX', SIEBEN_TAGE)
    const mail = freigabeMail({
      name: offen.name, benutzer, server, tailscale, neu: daten.neu !== false,
      link: `${adresse(req)}/passwort#${token}`,
    })
    try {
      await sende({ an: offen.email, ...mail })
    } catch (err) {
      await befehl('DEL', `geheim:${token}`)
      throw err
    }
    await loescheAnfrage(offen.id)
    return json(res, 200, { ok: true })
  } catch (err) {
    return fehler(res, err)
  }
}
