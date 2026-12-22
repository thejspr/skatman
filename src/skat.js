import { kommuner } from './kommuner.js'

// Uændrede satser i 2026 og 2027
const fælles = {
  amb: 0.08,
  beskæftigelsesfradrag: 0.1275,
  jobfradrag: 0.045,
  pensionsfradrag: 0.12,
  pensionsfradragTætPåPension: 0.32,
  bundskat: 0.1201,
  mellemskat: 0.075,
  topskat: 0.075,
  toptopskat: 0.05,
  // Loft over kommuneskat + bundskat + mellemskat (personskatteloven § 19)
  skatteloft: 0.4457,
  // Månedslønnet på fuld tid, kr. per måned
  atpEgen: 99,
  atpFirma: 198
}

// Beløb per år. Mellem-, top- og toptopskattegrænser gælder efter AM-bidrag, jobfradragets før.
// Kilde: https://svmn.dk/tal-og-metode/satser/regulering-af-beloebsgraenser/beloebsgraenser-i-skattelovgivningen-der-reguleres-efter-personskattelovens-20-2026-2027
export const satser = {
  2026: {
    ...fælles,
    personfradrag: 54100,
    beskæftigelsesfradragMax: 63300,
    jobfradragGrænse: 235200,
    jobfradragMax: 3100,
    pensionsfradragGrundlagMax: 87800,
    mellemskatGrænse: 641200,
    topskatGrænse: 777900,
    toptopskatGrænse: 2592700
  },
  2027: {
    ...fælles,
    personfradrag: 55700,
    beskæftigelsesfradragMax: 65200,
    jobfradragGrænse: 242100,
    jobfradragMax: 3200,
    pensionsfradragGrundlagMax: 90300,
    mellemskatGrænse: 659900,
    topskatGrænse: 800500,
    toptopskatGrænse: 2668200
  }
}

export const årstal = Object.keys(satser).map(Number)

export const standardÅr = (dato = new Date()) =>
  satser[dato.getFullYear()] ? dato.getFullYear() : Math.max(...årstal)

// Hele kroner. Forstår både dansk (45.000,50) og engelsk (45,000.50) notation
export function parseBeløb(tekst) {
  let t = (tekst ?? '').trim()
  if (t.startsWith('-')) return 0
  if (/^\d{1,3}(,\d{3})+(\.\d*)?$/.test(t)) t = t.replaceAll(',', '')
  if (/^\d{4,}\.\d{1,2}$/.test(t)) t = t.split('.')[0]
  return Number(t.split(',')[0].replace(/\D/g, ''))
}

const over = (beløb, grænse) => Math.max(beløb - grænse, 0)

export function satserFor(år, kommune) {
  const [kommuneskat, kirkeskat] = kommuner[kommune][år]
  const s = { ...satser[år], kommuneskat: kommuneskat / 100, kirkeskat: kirkeskat / 100 }
  // Skatteloftet virker som en nedsættelse af mellemskatteprocenten
  s.mellemskat -= over(s.kommuneskat + s.bundskat + s.mellemskat, s.skatteloft)
  return s
}

// Løn og resultat er per måned, pension i procent af lønnen
export function beregn({
  løn,
  år,
  kommune,
  kirke = false,
  atp: medAtp = true,
  egenPension = 0,
  firmaPension = 0,
  tætPåPension = false
}) {
  const s = satserFor(år, kommune)
  const årsløn = løn * 12
  const pension = årsløn * (egenPension / 100)
  const pensionIAlt = pension + årsløn * (firmaPension / 100)
  const atp = medAtp ? Math.min(s.atpEgen * 12, årsløn - pension) : 0
  const atpFirma = medAtp && løn ? s.atpFirma * 12 : 0

  const ambGrundlag = årsløn - pension - atp
  const amb = ambGrundlag * s.amb
  const personligIndkomst = ambGrundlag - amb

  // Før AM-bidrag og inkl. alle pensions- og ATP-indbetalinger (ligningsloven §§ 9 J og 9 K)
  const fradragsgrundlag = ambGrundlag + pensionIAlt + atp + atpFirma
  const personfradrag = Math.min(s.personfradrag, personligIndkomst)
  const beskæftigelsesfradrag = Math.min(
    fradragsgrundlag * s.beskæftigelsesfradrag,
    s.beskæftigelsesfradragMax
  )
  const jobfradrag = Math.min(
    over(fradragsgrundlag, s.jobfradragGrænse) * s.jobfradrag,
    s.jobfradragMax
  )
  const pensionsfradrag =
    Math.min(pensionIAlt, s.pensionsfradragGrundlagMax) *
    (tætPåPension ? s.pensionsfradragTætPåPension : s.pensionsfradrag)

  const kommunalGrundlag = over(
    personligIndkomst - beskæftigelsesfradrag - jobfradrag - pensionsfradrag,
    personfradrag
  )
  const kommuneskat = kommunalGrundlag * s.kommuneskat
  const kirkeskat = kirke ? kommunalGrundlag * s.kirkeskat : 0
  const bundskat = over(personligIndkomst, personfradrag) * s.bundskat
  const mellemskat = over(personligIndkomst, s.mellemskatGrænse) * s.mellemskat
  const topskat = over(personligIndkomst, s.topskatGrænse) * s.topskat
  const toptopskat = over(personligIndkomst, s.toptopskatGrænse) * s.toptopskat
  const samletSkat = kommuneskat + kirkeskat + bundskat + mellemskat + topskat + toptopskat + amb

  const perÅr = {
    pension,
    atp,
    amb,
    kommuneskat,
    kirkeskat,
    bundskat,
    mellemskat,
    topskat,
    toptopskat,
    samletSkat,
    efterSkat: årsløn - pension - atp - samletSkat,
    personfradrag,
    beskæftigelsesfradrag,
    jobfradrag,
    pensionsfradrag,
    samletFradrag: personfradrag + beskæftigelsesfradrag + jobfradrag + pensionsfradrag
  }
  return {
    ...Object.fromEntries(Object.entries(perÅr).map(([navn, beløb]) => [navn, beløb / 12])),
    skatteprocent: årsløn ? (samletSkat / årsløn) * 100 : 0
  }
}
