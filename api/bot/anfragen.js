/**
 * GET /api/bot/anfragen  (Authorization: Bearer BOT_TOKEN)
 * Die offenen Anfragen für den Homelab-Bot. Er holt sie regelmässig ab; der Server muss dafür
 * von aussen nicht erreichbar sein.
 */
import { fehler, json, nurBot, nurMethode } from '../_lib/http.js'
import { offeneAnfragen } from '../_lib/speicher.js'

export default async function handler(req, res) {
  try {
    nurMethode(req, 'GET')
    nurBot(req)
    return json(res, 200, { anfragen: await offeneAnfragen() })
  } catch (err) {
    return fehler(res, err)
  }
}
