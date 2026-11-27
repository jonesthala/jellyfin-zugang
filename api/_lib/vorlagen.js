/**
 * Die Mails an Freunde: Zugang freigegeben (mit Anleitung und Einmal-Link fürs Passwort) und abgelehnt.
 * Jede Mail gibt es als Text und als schlichtes HTML.
 */

const NAME = () => process.env.OWNER_NAME || 'mir'

function esc(text) {
  return String(text).replace(/[&<>"']/g, (z) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[z])
}

function html(absaetze) {
  const teile = absaetze.map(([art, inhalt]) => {
    if (art === 'h') return `<h2 style="font-size:16px;margin:24px 0 6px;color:#17181a">${inhalt}</h2>`
    if (art === 'knopf') {
      const [link, beschriftung] = inhalt
      return `<p style="margin:14px 0"><a href="${esc(link)}" style="display:inline-block;background:#f0561c;color:#1b0d06;` +
        `font-weight:700;text-decoration:none;padding:10px 16px;border-radius:4px">${esc(beschriftung)}</a></p>`
    }
    if (art === 'code') return `<p style="margin:4px 0;font-family:ui-monospace,Consolas,monospace;font-size:14px">${inhalt}</p>`
    return `<p style="margin:8px 0;line-height:1.5">${inhalt}</p>`
  })
  return '<!doctype html><html><body style="margin:0;background:#e3e4e0;padding:24px">' +
    '<div style="max-width:560px;margin:0 auto;background:#fbfbf7;border-radius:6px;padding:24px 28px;' +
    'font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;font-size:15px;color:#26282c">' +
    teile.join('') + '</div></body></html>'
}

/** Mail nach der Freigabe. `neu`: das Konto gab es vorher noch nicht. */
export function freigabeMail({ name, benutzer, server, tailscale, link, neu }) {
  const besitzer = NAME()
  const einleitung = neu
    ? `Dein Zugang zu meinem Jellyfin ist freigegeben, wie ein kleines privates Netflix. Das Einrichten dauert etwa 10 Minuten.`
    : `Hier sind deine Zugangsdaten zu meinem Jellyfin nochmals, mit einem neuen Passwort.`
  const text = [
    `Hey ${name}!`,
    '',
    einleitung,
    '',
    '1) TAILSCALE INSTALLIEREN',
    'Tailscale ist ein privater, verschlüsselter Tunnel zu meinem Server. Du kommst damit nur an Jellyfin, an nichts anderes.',
    '  iPhone/iPad: App Store → «Tailscale»',
    '  Android/TV: Play Store → «Tailscale»',
    '  Windows/Mac: https://tailscale.com/download',
    'App öffnen und mit Google, Microsoft oder Apple anmelden.',
    '',
    '2) EINLADUNG ANNEHMEN',
    `  ${tailscale}`,
    'Mit demselben Konto anmelden wie in der App, dann «Accept invite».',
    '',
    '3) JELLYFIN-APP INSTALLIEREN',
    '  iPhone/iPad: «Jellyfin Mobile» oder «Swiftfin»',
    '  Android: «Jellyfin»',
    '  Android TV/Fire TV: «Jellyfin for Android TV»',
    `  PC/Mac: keine App nötig, im Browser ${server} öffnen (nur mit Tailscale)`,
    '',
    '4) VERBINDEN (Tailscale muss eingeschaltet sein)',
    `  Server:   ${server}`,
    `  Benutzer: ${benutzer}`,
    `  Passwort: einmal hier anzeigen → ${link}`,
    'Der Link zeigt das Passwort genau einmal und gilt 7 Tage. Speichere es danach gut.',
    '',
    'Am Fernseher: In der TV-App «Quick Connect» wählen, dann am Handy in der Jellyfin-App unter deinem Profil',
    '→ «Quick Connect» den angezeigten Code eingeben. So musst du am TV kein Passwort tippen.',
    'Zusammen schauen: Mit SyncPlay (Gruppen-Symbol oben in der App) schaut ihr denselben Film gleichzeitig.',
    '',
    'WENN ETWAS NICHT KLAPPT',
    '• «Server nicht erreichbar» → Ist Tailscale eingeschaltet?',
    '• Passwort-Link schon benutzt oder abgelaufen → einfach das Formular nochmals ausfüllen.',
    '',
    'Bitte gib Link und Login nicht weiter.',
    '',
    'Viel Spass! 🍿',
    besitzer === 'mir' ? '' : besitzer,
  ].join('\n').trim()

  const absaetze = [
    ['p', `Hey ${esc(name)}!`],
    ['p', esc(einleitung)],
    ['h', '1. Tailscale installieren'],
    ['p', 'Tailscale ist ein privater, verschlüsselter Tunnel zu meinem Server. Du kommst damit nur an Jellyfin, an nichts anderes.'],
    ['p', 'iPhone/iPad: App Store → «Tailscale»<br>Android/TV: Play Store → «Tailscale»<br>' +
      'Windows/Mac: <a href="https://tailscale.com/download">tailscale.com/download</a>'],
    ['p', 'App öffnen und mit Google, Microsoft oder Apple anmelden.'],
    ['h', '2. Einladung annehmen'],
    ['knopf', [tailscale, 'Einladung öffnen']],
    ['p', 'Mit demselben Konto anmelden wie in der App, dann «Accept invite».'],
    ['h', '3. Jellyfin-App installieren'],
    ['p', 'iPhone/iPad: «Jellyfin Mobile» oder «Swiftfin»<br>Android: «Jellyfin»<br>Android TV/Fire TV: «Jellyfin for Android TV»<br>' +
      `PC/Mac: keine App nötig, im Browser <b>${esc(server)}</b> öffnen (nur mit Tailscale)`],
    ['h', '4. Verbinden'],
    ['p', 'Tailscale muss eingeschaltet sein.'],
    ['code', `Server: ${esc(server)}`],
    ['code', `Benutzer: ${esc(benutzer)}`],
    ['knopf', [link, 'Passwort einmal anzeigen']],
    ['p', 'Der Link zeigt das Passwort genau einmal und gilt 7 Tage. Speichere es danach gut.'],
    ['p', '📺 <b>Am Fernseher:</b> In der TV-App «Quick Connect» wählen, dann am Handy in der Jellyfin-App unter deinem Profil → ' +
      '«Quick Connect» den angezeigten Code eingeben.<br>🍿 <b>Zusammen schauen:</b> Mit SyncPlay (Gruppen-Symbol oben in der App) ' +
      'schaut ihr denselben Film gleichzeitig.'],
    ['h', 'Wenn etwas nicht klappt'],
    ['p', '«Server nicht erreichbar» → Ist Tailscale eingeschaltet?<br>Passwort-Link schon benutzt oder abgelaufen → einfach das Formular nochmals ausfüllen.'],
    ['p', 'Bitte gib Link und Login nicht weiter. Viel Spass! 🍿' + (besitzer === 'mir' ? '' : `<br>${esc(besitzer)}`)],
  ]
  return { betreff: neu ? '🎬 Dein Zugang zu Jellyfin' : '🎬 Deine Jellyfin-Zugangsdaten', text, html: html(absaetze) }
}

export function ablehnungMail({ name }) {
  const besitzer = NAME()
  const zeilen = [
    `Hey ${name}!`,
    '',
    besitzer === 'mir'
      ? 'Deine Anfrage für einen Zugang zu Jellyfin wurde leider nicht freigegeben.'
      : `Deine Anfrage für einen Zugang zu Jellyfin wurde leider nicht freigegeben. Bei Fragen melde dich direkt bei ${besitzer}.`,
  ]
  return {
    betreff: 'Deine Anfrage für Jellyfin',
    text: zeilen.join('\n'),
    html: html(zeilen.filter(Boolean).map((z) => ['p', esc(z)])),
  }
}
