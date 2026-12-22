import assert from 'node:assert/strict'
import { test } from 'node:test'
import { beregn, parseBeløb, standardÅr } from './skat.js'

// Forventede tal er regnet i hånden ud fra satserne, per måned
const nær = (faktisk, forventet) =>
  assert.ok(Math.abs(faktisk - forventet) < 0.01, `${faktisk} != ${forventet}`)
const basis = { år: 2026, kommune: 'Aarhus', atp: false }

test('fradrag beregnes af løn før AM-bidrag', () => {
  const r = beregn({ ...basis, løn: 30000 })
  nær(r.beskæftigelsesfradrag, 45900 / 12)
  nær(r.jobfradrag, 3100 / 12)
  nær(r.kommuneskat, 55930.12 / 12)
  nær(r.bundskat, 33279.71 / 12)
  nær(r.efterSkat, 241990.17 / 12)
})

test('2027-satser', () => {
  // 331200 - 45900 - 3200 - 55700 = 226400; 331200 - 55700 = 275500
  const r = beregn({ ...basis, år: 2027, løn: 30000 })
  nær(r.kommuneskat, (226400 * 0.2452) / 12)
  nær(r.bundskat, (275500 * 0.1201) / 12)
})

test('mellem-, top- og toptopskat regnes efter AM-bidrag', () => {
  // 3.600.000 * 0,92 = 3.312.000
  const r = beregn({ ...basis, løn: 300000 })
  nær(r.mellemskat, ((3312000 - 641200) * 0.075) / 12)
  nær(r.topskat, ((3312000 - 777900) * 0.075) / 12)
  nær(r.toptopskat, ((3312000 - 2592700) * 0.05) / 12)
})

test('skatteloft nedsætter kun mellemskatten', () => {
  // Læsø: 26,30 + 12,01 + 7,5 = 45,81, dvs. 1,24 over loftet på 44,57
  const r = beregn({ ...basis, kommune: 'Læsø', løn: 100000 })
  nær(r.mellemskat, ((1104000 - 641200) * 0.0626) / 12)
  nær(r.topskat, ((1104000 - 777900) * 0.075) / 12)
})

test('kirkeskat følger kommunen', () => {
  nær(beregn({ ...basis, løn: 30000 }).kirkeskat, 0)
  nær(beregn({ ...basis, løn: 30000, kirke: true }).kirkeskat, (228100 * 0.0074) / 12)
})

test('pension trækkes før AM-bidrag, men tæller med i fradragene', () => {
  // Egen 5 % = 18.000, arbejdsgiver 10 % = 36.000
  const r = beregn({ ...basis, løn: 30000, egenPension: 5, firmaPension: 10 })
  nær(r.pension, 1500)
  nær(r.amb, (342000 * 0.08) / 12)
  nær(r.beskæftigelsesfradrag, (396000 * 0.1275) / 12)
  nær(r.pensionsfradrag, (54000 * 0.12) / 12)
  const senior = beregn({ ...basis, løn: 30000, egenPension: 5, firmaPension: 10, tætPåPension: true })
  nær(senior.pensionsfradrag, (54000 * 0.32) / 12)
})

test('ekstra pensionsfradrag har loft', () => {
  const r = beregn({ ...basis, løn: 100000, egenPension: 20 })
  nær(r.pensionsfradrag, 10536 / 12)
})

test('ATP trækkes før AM-bidrag', () => {
  const r = beregn({ ...basis, løn: 30000, atp: true })
  nær(r.atp, 99)
  nær(r.amb, (30000 - 99) * 0.08)
  nær(r.beskæftigelsesfradrag, (30000 + 198) * 0.1275)
})

test('udbetalt, skat, pension og ATP summer til lønnen', () => {
  for (const løn of [0, 50, 4000, 30000, 75000, 400000]) {
    const r = beregn({ ...basis, løn, atp: true, kirke: true, egenPension: 5, firmaPension: 10 })
    nær(r.efterSkat + r.samletSkat + r.pension + r.atp, løn)
    assert.ok(r.efterSkat >= 0)
  }
})

test('parseBeløb', () => {
  const tilfælde = {
    '': 0, 45000: 45000, '45.000': 45000, '45.000,50': 45000, '45000,50': 45000,
    '45000.50': 45000, '45,000.50': 45000, '45,000': 45000, '45.00': 4500,
    '45 000 kr.': 45000, '-5000': 0, abc: 0
  }
  for (const [tekst, tal] of Object.entries(tilfælde)) assert.equal(parseBeløb(tekst), tal, tekst)
  assert.equal(parseBeløb(null), 0)
})

test('standardÅr skifter ved nytår og falder tilbage til nyeste satser', () => {
  assert.equal(standardÅr(new Date(2026, 11, 31)), 2026)
  assert.equal(standardÅr(new Date(2027, 0, 1)), 2027)
  assert.equal(standardÅr(new Date(2030, 0, 1)), 2027)
})
