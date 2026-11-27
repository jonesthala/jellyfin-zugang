/**
 * POST /api/passwort  { token }
 * Zeigt das Passwort aus dem Freigabe-Mail genau einmal: Danach ist es aus dem Speicher gelöscht.
 * POST statt GET, damit Mail-Programme, die Links vorab öffnen, es nicht verbrauchen.
 */
import { entschluesseln } from './_lib/geheim.js'
import { Fehler, fehler, ip, json, lies, nurMethode } from './_lib/http.js'
import { befehl, bremse } from './_lib/speicher.js'

export default async function handler(req, res) {
  try {
    nurMethode(req, 'POST')
    const { token } = await lies(req)
    if (!/^[A-Za-z0-9_-]{32,64}$/.test(String(token || ''))) throw new Fehler(400, 'Dieser Link ist unvollständig.')
    await bremse('passwort', ip(req), 20)
    const paket = await befehl('GETDEL', `geheim:${token}`)
    if (!paket) throw new Fehler(404, 'Dieser Link wurde schon benutzt oder ist abgelaufen.')
    const { benutzer, passwort } = JSON.parse(entschluesseln(paket))
    return json(res, 200, { benutzer, passwort })
  } catch (err) {
    return fehler(res, err)
  }
}
