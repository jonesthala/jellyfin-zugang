const formular = document.getElementById('formular')
const meldung = document.getElementById('meldung')
const knopf = formular.querySelector('button')

function zeige(text, schlecht) {
  meldung.textContent = text
  meldung.classList.toggle('schlecht', Boolean(schlecht))
}

formular.addEventListener('submit', async (event) => {
  event.preventDefault()
  if (!formular.checkValidity()) {
    formular.reportValidity()
    return
  }
  const daten = Object.fromEntries(new FormData(formular))
  knopf.disabled = true
  zeige('Wird gesendet …')
  try {
    const antwort = await fetch('/api/anfrage', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(daten),
    })
    const inhalt = await antwort.json().catch(() => ({}))
    if (!antwort.ok) throw new Error(inhalt.fehler || 'Das hat nicht geklappt. Bitte später nochmals versuchen.')
    formular.hidden = true
    document.getElementById('danke').hidden = false
  } catch (err) {
    zeige(err.message || 'Keine Verbindung. Bitte später nochmals versuchen.', true)
    knopf.disabled = false
  }
})
