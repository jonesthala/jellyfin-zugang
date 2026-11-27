/**
 * POST /api/anfrage  { name, email, benutzer?, code, website }
 * Ein Freund fragt nach Zugang. Gespeichert wird nur mit richtigem Einladungscode; `website` ist ein
 * unsichtbares Fallen-Feld: Wer es ausfüllt, ist ein Bot und bekommt ein falsches «ok».
 * Pro E-Mail gibt es höchstens eine offene Anfrage. Entscheiden tut der Homelab-Bot.
 */
import { gleich, zufall } from './_lib/geheim.js'
import { Fehler, benutzerFeld, fehler, ip, json, lies, mailFeld, nurMethode, textFeld } from './_lib/http.js'
import { bremse, offeneAnfragen, speichereAnfrage } from './_lib/speicher.js'

const MAX_OFFEN = 50

export default async function handler(req, res) {
  try {
    nurMethode(req, 'POST')
    const daten = await lies(req)
    if (String(daten.website || '').trim()) return json(res, 200, { ok: true })
    await bremse('anfrage', ip(req), 5)
    const code = process.env.INVITE_CODE || ''
    if (code.length < 6) throw new Fehler(503, 'Das Formular ist noch nicht eingerichtet.')
    if (!gleich(String(daten.code || '').trim(), code)) throw new Fehler(403, 'Der Einladungscode stimmt nicht.')
    const name = textFeld(daten.name, 'Name', 2, 60)
    const email = mailFeld(daten.email)
    const benutzer = benutzerFeld(daten.benutzer)
    const offen = await offeneAnfragen()
    if (!offen.some((a) => a.email === email)) {
      if (offen.length >= MAX_OFFEN) throw new Fehler(503, 'Gerade warten zu viele Anfragen. Bitte später nochmals.')
      await speichereAnfrage({ id: zufall(12), name, email, benutzer, zeit: Date.now() })
    }
    return json(res, 200, { ok: true })
  } catch (err) {
    return fehler(res, err)
  }
}
