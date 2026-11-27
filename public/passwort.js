const token = location.hash.slice(1)
const knopf = document.getElementById('zeigen')
const meldung = document.getElementById('meldung')

function zeige(text, schlecht) {
  meldung.textContent = text
  meldung.classList.toggle('schlecht', Boolean(schlecht))
}

if (!/^[A-Za-z0-9_-]{32,64}$/.test(token)) {
  knopf.hidden = true
  zeige('Dieser Link ist unvollständig. Öffne ihn bitte direkt aus der Mail.', true)
}

knopf.addEventListener('click', async () => {
  knopf.disabled = true
  zeige('Wird geholt …')
  try {
    const antwort = await fetch('/api/passwort', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token }),
    })
    const inhalt = await antwort.json().catch(() => ({}))
    if (!antwort.ok) throw new Error(inhalt.fehler || 'Das hat nicht geklappt. Bitte später nochmals versuchen.')
    history.replaceState(null, '', location.pathname)
    document.getElementById('benutzer').textContent = inhalt.benutzer
    document.getElementById('passwort').textContent = inhalt.passwort
    document.getElementById('ergebnis').hidden = false
    document.getElementById('hinweis').hidden = true
    knopf.hidden = true
    zeige('')
  } catch (err) {
    zeige(err.message || 'Keine Verbindung. Bitte später nochmals versuchen.', true)
    knopf.disabled = false
  }
})

document.getElementById('kopieren').addEventListener('click', async () => {
  const kopiert = document.getElementById('kopiert')
  try {
    await navigator.clipboard.writeText(document.getElementById('passwort').textContent)
    kopiert.textContent = 'Kopiert.'
  } catch {
    kopiert.textContent = 'Kopieren ging nicht, bitte von Hand markieren.'
  }
})
