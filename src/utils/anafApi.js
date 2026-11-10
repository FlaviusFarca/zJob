/**
 * Verifică un CUI folosind API-ul DemoANAF (gratuit, fără autentificare).
 * Returnează datele firmei dacă există, sau null.
 */
export async function verificaCUI(cui) {
  const cuiCurat = cui.replace(/\D/g, '')
  if (cuiCurat.length < 4) return null

  try {
    const res = await fetch(`https://demoanaf.ro/api/company/${cuiCurat}`)
    if (!res.ok) return null

    const data = await res.json()
    if (!data?.denumire) return null

    return {
      denumire: data.denumire,
      adresa:   data.adresa || '',
      cui:      cuiCurat,
      activa:   data.stare_inregistrare !== 'RADIATA',
    }
  } catch {
    return null
  }
}
