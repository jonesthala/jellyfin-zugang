/**
 * Mails über Resend (https://resend.com), ohne Paket.
 * RESEND_API_KEY, MAIL_FROM (z.B. "Jellyfin <jellyfin@example.com>", Domain bei Resend bestätigt),
 * optional MAIL_REPLY_TO: Antworten gehen dorthin statt an die Absenderadresse.
 */
export async function sende({ an, betreff, text, html }) {
  const key = process.env.RESEND_API_KEY
  const von = process.env.MAIL_FROM
  if (!key || !von) throw new Error('Mailversand nicht eingerichtet: RESEND_API_KEY und MAIL_FROM fehlen.')
  const inhalt = { from: von, to: [an], subject: betreff, text, html }
  if (process.env.MAIL_REPLY_TO) inhalt.reply_to = process.env.MAIL_REPLY_TO
  const antwort = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(inhalt),
  })
  if (!antwort.ok) {
    const grund = await antwort.text().catch(() => '')
    throw new Error(`Resend HTTP ${antwort.status}: ${grund.slice(0, 200)}`)
  }
}
