import assert from 'node:assert/strict'
import { afterEach, beforeEach, describe, it } from 'node:test'

import anfrage from '../api/anfrage.js'
import ablehnen from '../api/bot/ablehnen.js'
import anfragen from '../api/bot/anfragen.js'
import freigeben from '../api/bot/freigeben.js'
import passwort from '../api/passwort.js'
import { FakeUpstash, UMGEBUNG, falschesNetz, rufe } from './hilfe.js'

const BOT = { authorization: `Bearer ${UMGEBUNG.BOT_TOKEN}` }
const GUT = { name: 'Max Muster', email: ' Max@Example.test ', benutzer: 'max.m', code: 'popcorn-2026', website: '' }
const FREIGABE = { benutzer: 'max.m', passwort: 'Geheim-1234', server: 'http://100.1.2.3:8096', tailscale: 'https://login.tailscale.com/admin/invite/abc' }

let upstash, mails, altesFetch, alteUmgebung

beforeEach(() => {
  upstash = new FakeUpstash()
  mails = []
  altesFetch = globalThis.fetch
  globalThis.fetch = falschesNetz(upstash, mails)
  alteUmgebung = { ...process.env }
  Object.assign(process.env, UMGEBUNG)
})

afterEach(() => {
  globalThis.fetch = altesFetch
  process.env = alteUmgebung
})

async function offen() {
  return (await rufe(anfragen, { method: 'GET', headers: BOT })).daten.anfragen
}

describe('Anfrage stellen', () => {
  it('speichert eine Anfrage mit richtigem Code, einmal pro Mail', async () => {
    assert.equal((await rufe(anfrage, { body: GUT })).status, 200)
    assert.equal((await rufe(anfrage, { body: { ...GUT, name: 'Max nochmals' } })).status, 200)
    const liste = await offen()
    assert.equal(liste.length, 1)
    assert.deepEqual({ ...liste[0], id: 'x', zeit: 0 }, { id: 'x', name: 'Max Muster', email: 'max@example.test', benutzer: 'max.m', zeit: 0 })
  })

  it('lehnt falschen Code, fehlende Felder und schlechte Namen ab', async () => {
    assert.deepEqual(await rufe(anfrage, { body: { ...GUT, code: 'falsch' } }).then((r) => [r.status, r.daten.fehler]),
      [403, 'Der Einladungscode stimmt nicht.'])
    assert.equal((await rufe(anfrage, { body: { ...GUT, email: 'kein-mail' } })).status, 400)
    assert.equal((await rufe(anfrage, { body: { ...GUT, name: 'x' } })).status, 400)
    assert.equal((await rufe(anfrage, { body: { ...GUT, benutzer: 'a b' } })).status, 400)
    assert.equal((await rufe(anfrage, { method: 'GET' })).status, 405)
    assert.equal((await rufe(anfrage, { body: '{kaputt' })).status, 400)
    assert.deepEqual(await offen(), [])
  })

  it('tut beim Fallen-Feld so, als ob alles gut wäre, speichert aber nichts', async () => {
    assert.equal((await rufe(anfrage, { body: { ...GUT, website: 'spam.example' } })).status, 200)
    assert.deepEqual(await offen(), [])
  })

  it('bremst nach 5 Versuchen pro Stunde und IP', async () => {
    for (let i = 0; i < 5; i++) await rufe(anfrage, { body: { ...GUT, code: 'falsch' } })
    const sechster = await rufe(anfrage, { body: GUT })
    assert.equal(sechster.status, 429)
    const andereIp = await rufe(anfrage, { body: GUT, headers: { 'x-real-ip': '5.6.7.8' } })
    assert.equal(andereIp.status, 200)
  })

  it('ohne Einladungscode in den Einstellungen nimmt das Formular nichts an', async () => {
    delete process.env.INVITE_CODE
    assert.equal((await rufe(anfrage, { body: GUT })).status, 503)
  })
})

describe('Bot', () => {
  it('braucht den richtigen Token', async () => {
    assert.equal((await rufe(anfragen, { method: 'GET' })).status, 401)
    assert.equal((await rufe(anfragen, { method: 'GET', headers: { authorization: 'Bearer falsch' } })).status, 401)
    assert.equal((await rufe(freigeben, { body: {} })).status, 401)
    process.env.BOT_TOKEN = 'kurz'
    assert.equal((await rufe(anfragen, { method: 'GET', headers: { authorization: 'Bearer kurz' } })).status, 500)
  })

  it('Freigabe: Mail mit Einmal-Link, das Passwort gibt es genau einmal', async () => {
    await rufe(anfrage, { body: GUT })
    const [a] = await offen()
    const r = await rufe(freigeben, { headers: BOT, body: { id: a.id, ...FREIGABE, neu: true } })
    assert.equal(r.status, 200)
    assert.deepEqual(await offen(), [])
    assert.equal(mails.length, 1)
    const mail = mails[0]
    assert.deepEqual(mail.to, ['max@example.test'])
    assert.equal(mail.subject, '🎬 Dein Zugang zu Jellyfin')
    assert.match(mail.text, /Benutzer: max\.m/)
    assert.match(mail.text, /login\.tailscale\.com\/admin\/invite\/abc/)
    assert.doesNotMatch(mail.text + mail.html, /Geheim-1234/) // das Passwort steht nie in der Mail
    const token = mail.text.match(/https:\/\/zugang\.example\.test\/passwort#([A-Za-z0-9_-]+)/)[1]

    // im Speicher liegt es nur verschlüsselt
    const roh = [...upstash.daten.values()].map((e) => String(e.wert)).join(' ')
    assert.doesNotMatch(roh, /Geheim-1234/)

    const erstes = await rufe(passwort, { body: { token } })
    assert.deepEqual(erstes.daten, { benutzer: 'max.m', passwort: 'Geheim-1234' })
    const zweites = await rufe(passwort, { body: { token } })
    assert.equal(zweites.status, 404)
    assert.equal((await rufe(passwort, { body: { token: 'kurz' } })).status, 400)
  })

  it('Einmal-Link verfällt nach 7 Tagen', async () => {
    await rufe(anfrage, { body: GUT })
    const [a] = await offen()
    await rufe(freigeben, { headers: BOT, body: { id: a.id, ...FREIGABE } })
    const token = mails[0].text.match(/passwort#([A-Za-z0-9_-]+)/)[1]
    const start = Date.now()
    upstash.jetzt = () => start + 7 * 24 * 3600 * 1000 + 1000
    assert.equal((await rufe(passwort, { body: { token } })).status, 404)
  })

  it('Geht die Mail nicht raus, bleibt die Anfrage stehen und kein Passwort liegt herum', async () => {
    await rufe(anfrage, { body: GUT })
    const [a] = await offen()
    globalThis.fetch = falschesNetz(upstash, mails, { resendStatus: 422 })
    const r = await rufe(freigeben, { headers: BOT, body: { id: a.id, ...FREIGABE } })
    assert.equal(r.status, 500)
    assert.equal((await offen()).length, 1)
    assert.equal([...upstash.daten.keys()].filter((k) => k.startsWith('geheim:')).length, 0)
  })

  it('Wiederholte Anfrage: Betreff für neue Zugangsdaten', async () => {
    await rufe(anfrage, { body: GUT })
    const [a] = await offen()
    await rufe(freigeben, { headers: BOT, body: { id: a.id, ...FREIGABE, neu: false } })
    assert.equal(mails[0].subject, '🎬 Deine Jellyfin-Zugangsdaten')
    assert.match(mails[0].text, /nochmals, mit einem neuen Passwort/)
  })

  it('prüft die Freigabe-Daten', async () => {
    await rufe(anfrage, { body: GUT })
    const [a] = await offen()
    assert.equal((await rufe(freigeben, { headers: BOT, body: { id: 'gibtsnicht', ...FREIGABE } })).status, 404)
    assert.equal((await rufe(freigeben, { headers: BOT, body: { id: a.id, ...FREIGABE, server: 'javascript:alert(1)' } })).status, 400)
    assert.equal(mails.length, 0)
  })

  it('Ablehnen mit und ohne Mail', async () => {
    await rufe(anfrage, { body: GUT })
    await rufe(anfrage, { body: { ...GUT, email: 'eva@example.test' } })
    const [a, b] = await offen()
    assert.equal((await rufe(ablehnen, { headers: BOT, body: { id: a.id, mail: true } })).status, 200)
    assert.equal((await rufe(ablehnen, { headers: BOT, body: { id: b.id, mail: false } })).status, 200)
    assert.deepEqual(await offen(), [])
    assert.equal(mails.length, 1)
    assert.match(mails[0].text, /leider nicht freigegeben\. Bei Fragen melde dich direkt bei Jo\./)
    assert.deepEqual((await rufe(ablehnen, { headers: BOT, body: { id: a.id } })).daten, { ok: true, schon: true })
  })

  it('ohne SECRET_KEY verschlüsselt sie mit einem Schlüssel aus BOT_TOKEN', async () => {
    delete process.env.SECRET_KEY
    await rufe(anfrage, { body: GUT })
    const [a] = await offen()
    assert.equal((await rufe(freigeben, { headers: BOT, body: { id: a.id, ...FREIGABE } })).status, 200)
    const token = mails[0].text.match(/passwort#([A-Za-z0-9_-]+)/)[1]
    assert.doesNotMatch([...upstash.daten.values()].map((e) => String(e.wert)).join(' '), /Geheim-1234/)
    assert.equal((await rufe(passwort, { body: { token } })).daten.passwort, 'Geheim-1234')
  })

  it('HTML-Mail maskiert Namen', async () => {
    await rufe(anfrage, { body: { ...GUT, name: '<b>Max</b>' } })
    const [a] = await offen()
    await rufe(freigeben, { headers: BOT, body: { id: a.id, ...FREIGABE } })
    assert.match(mails[0].html, /Hey &lt;b&gt;Max&lt;\/b&gt;!/)
  })
})
