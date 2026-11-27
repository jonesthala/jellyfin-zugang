/**
 * POST /api/bot/ablehnen  (Authorization: Bearer BOT_TOKEN)
 * { id, mail }  Anfrage löschen; mit `mail: true` bekommt die Person eine kurze Absage.
 */
import { fehler, json, lies, nurBot, nurMethode } from '../_lib/http.js'
import { sende } from '../_lib/mail.js'
import { anfrage, loescheAnfrage } from '../_lib/speicher.js'
import { ablehnungMail } from '../_lib/vorlagen.js'

export default async function handler(req, res) {
  try {
    nurMethode(req, 'POST')
    nurBot(req)
    const daten = await lies(req)
    const offen = await anfrage(String(daten.id || ''))
    if (!offen) return json(res, 200, { ok: true, schon: true })
    if (daten.mail) await sende({ an: offen.email, ...ablehnungMail({ name: offen.name }) })
    await loescheAnfrage(offen.id)
    return json(res, 200, { ok: true })
  } catch (err) {
    return fehler(res, err)
  }
}
