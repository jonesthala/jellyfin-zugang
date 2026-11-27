/**
 * Für Tests und die lokale Vorschau: ein Upstash im Arbeitsspeicher (nur die Befehle, die wir brauchen),
 * ein Resend, das Mails nur sammelt, und Anfrage-/Antwort-Objekte wie auf Vercel.
 */

export class FakeUpstash {
  constructor() {
    this.daten = new Map() // Schlüssel → { wert, bis }
    this.jetzt = () => Date.now()
  }

  lebt(schluessel) {
    const e = this.daten.get(schluessel)
    if (e && e.bis && e.bis <= this.jetzt()) this.daten.delete(schluessel)
    return this.daten.get(schluessel)
  }

  ausfuehren([befehl, ...a]) {
    const e = this.lebt(a[0])
    switch (befehl.toUpperCase()) {
      case 'SET': {
        const ex = a[2] && a[2].toUpperCase() === 'EX' ? Number(a[3]) : 0
        this.daten.set(a[0], { wert: a[1], bis: ex ? this.jetzt() + ex * 1000 : 0 })
        return 'OK'
      }
      case 'GET': return e ? e.wert : null
      case 'GETDEL': this.daten.delete(a[0]); return e ? e.wert : null
      case 'DEL': return this.daten.delete(a[0]) ? 1 : 0
      case 'INCR': {
        const n = Number(e ? e.wert : 0) + 1
        this.daten.set(a[0], { wert: String(n), bis: e ? e.bis : 0 })
        return n
      }
      case 'EXPIRE': if (e) e.bis = this.jetzt() + Number(a[1]) * 1000; return e ? 1 : 0
      case 'TTL': return e ? (e.bis ? Math.ceil((e.bis - this.jetzt()) / 1000) : -1) : -2
      case 'HSET': {
        const h = e ? e.wert : new Map()
        h.set(a[1], a[2])
        this.daten.set(a[0], { wert: h, bis: 0 })
        return 1
      }
      case 'HGET': return e ? e.wert.get(a[1]) ?? null : null
      case 'HDEL': return e && e.wert.delete(a[1]) ? 1 : 0
      case 'HGETALL': return e ? [...e.wert.entries()].flat() : []
      default: throw new Error(`FakeUpstash kennt ${befehl} nicht`)
    }
  }
}

/** Ersetzt fetch: Upstash und Resend gehen an die Fakes, alles andere ist ein Fehler. */
export function falschesNetz(upstash, mails, { resendStatus = 200 } = {}) {
  return async (url, optionen = {}) => {
    const body = optionen.body ? JSON.parse(optionen.body) : null
    if (url === 'https://upstash.test') {
      if (optionen.headers.Authorization !== 'Bearer upstash-token') return antwort(401, { error: 'unauthorized' })
      return antwort(200, { result: upstash.ausfuehren(body) })
    }
    if (url === 'https://api.resend.com/emails') {
      if (resendStatus !== 200) return antwort(resendStatus, { message: 'kaputt' })
      mails.push(body)
      return antwort(200, { id: `mail${mails.length}` })
    }
    throw new Error(`unerwartete Adresse ${url}`)
  }
}

function antwort(status, daten) {
  return { ok: status >= 200 && status < 300, status, json: async () => daten, text: async () => JSON.stringify(daten) }
}

export const UMGEBUNG = {
  KV_REST_API_URL: 'https://upstash.test',
  KV_REST_API_TOKEN: 'upstash-token',
  INVITE_CODE: 'popcorn-2026',
  BOT_TOKEN: 'b'.repeat(40),
  SECRET_KEY: 's'.repeat(40),
  RESEND_API_KEY: 're_test',
  MAIL_FROM: 'Jellyfin <jellyfin@example.test>',
  PUBLIC_URL: 'https://zugang.example.test',
  OWNER_NAME: 'Jo',
}

/** Ruft eine Funktion wie Vercel auf und gibt { status, daten } zurück. */
export async function rufe(handler, { method = 'POST', body, headers = {} } = {}) {
  const req = { method, body, headers: { 'x-real-ip': '1.2.3.4', host: 'zugang.example.test', ...headers } }
  const res = {
    statusCode: 200,
    kopf: {},
    setHeader(k, v) { this.kopf[k.toLowerCase()] = v },
    end(text) { this.text = text },
  }
  await handler(req, res)
  return { status: res.statusCode, daten: res.text ? JSON.parse(res.text) : null, kopf: res.kopf }
}
