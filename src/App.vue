<script setup>
import { computed, reactive, ref, watch } from 'vue'
import ValueRow from './components/ValueRow.vue'
import { kommuner } from './kommuner.js'
import { beregn, parseBeløb, satserFor, standardÅr, årstal } from './skat.js'

const formatInput = (n) => (n ? new Intl.NumberFormat('da-DK').format(n) : '')
const procent = (v) => Math.min(Math.max(Number(v) || 0, 0), 100)

const params = new URLSearchParams(window.location.search)
const tekst = ref(formatInput(parseBeløb(params.get('loen'))))
const valg = reactive({
  år: årstal.find((år) => String(år) === params.get('aar')) ?? standardÅr(),
  kommune: Object.hasOwn(kommuner, params.get('kommune') ?? '') ? params.get('kommune') : 'Aarhus',
  kirke: params.get('kirke') === '1',
  atp: params.get('atp') !== '0',
  egenPension: procent(params.get('pension')) || '',
  firmaPension: procent(params.get('firmapension')) || '',
  tætPåPension: params.get('senior') === '1'
})

const input = computed(() => ({
  ...valg,
  løn: parseBeløb(tekst.value),
  egenPension: procent(valg.egenPension),
  firmaPension: procent(valg.firmaPension)
}))
const harPension = computed(() => input.value.egenPension + input.value.firmaPension > 0)

// Kun valg, der afviger fra standard, gemmes i URL'en
watch(input, (i) => {
  const query = new URLSearchParams()
  if (i.løn) query.set('loen', i.løn)
  if (i.år !== standardÅr()) query.set('aar', i.år)
  if (i.kommune !== 'Aarhus') query.set('kommune', i.kommune)
  if (i.kirke) query.set('kirke', '1')
  if (!i.atp) query.set('atp', '0')
  if (i.egenPension) query.set('pension', i.egenPension)
  if (i.firmaPension) query.set('firmapension', i.firmaPension)
  if (i.tætPåPension) query.set('senior', '1')
  window.history.replaceState({}, '', query.size ? `?${query}` : window.location.pathname)
})

// Alle beløb er per måned
const r = computed(() => beregn(input.value))
const satser = computed(() => satserFor(valg.år, valg.kommune))
</script>

<template>
  <main>
    <h1>Skatman</h1>

    <form class="card" @submit.prevent>
      <div class="center">
        <label for="loen">Månedsløn før skat</label>
        <input
          id="loen"
          v-model="tekst"
          class="salary"
          type="text"
          inputmode="numeric"
          autocomplete="off"
          @blur="tekst = formatInput(input.løn)"
        />
        <span>kr</span>
      </div>
      <div class="fields">
        <label>
          Kommune
          <select v-model="valg.kommune">
            <option v-for="(_, navn) in kommuner" :key="navn">{{ navn }}</option>
          </select>
        </label>
        <label>
          År
          <select v-model="valg.år">
            <option v-for="år in årstal" :key="år" :value="år">{{ år }}</option>
          </select>
        </label>
        <label>
          Egen pension (%)
          <input
            v-model="valg.egenPension" type="number" min="0" max="100" step="any" placeholder="0"
          />
        </label>
        <label>
          Arbejdsgivers pension (%)
          <input
            v-model="valg.firmaPension" type="number" min="0" max="100" step="any" placeholder="0"
          />
        </label>
      </div>
      <label class="check"><input v-model="valg.kirke" type="checkbox" /> Medlem af folkekirken</label>
      <label class="check"><input v-model="valg.atp" type="checkbox" /> Betaler ATP (fuld tid)</label>
      <label v-if="harPension" class="check">
        <input v-model="valg.tætPåPension" type="checkbox" /> Højst 15 år til folkepensionsalderen
      </label>
    </form>

    <div class="card large">
      <ValueRow label="Udbetalt per måned" :value="r.efterSkat" />
    </div>

    <div class="columns">
      <div class="card">
        <h2>Skatter</h2>
        <ValueRow label="Kommuneskat" :value="r.kommuneskat" />
        <ValueRow v-if="valg.kirke" label="Kirkeskat" :value="r.kirkeskat" />
        <ValueRow label="Bundskat" :value="r.bundskat" />
        <ValueRow label="Mellemskat" :value="r.mellemskat" />
        <ValueRow label="Topskat" :value="r.topskat" />
        <ValueRow v-if="r.toptopskat" label="Toptopskat" :value="r.toptopskat" />
        <ValueRow label="Arbejdsmarkedsbidrag" :value="r.amb" />
        <ValueRow class="total" label="Samlet" :value="r.samletSkat" />
        <ValueRow label="Skatteprocent" :value="r.skatteprocent" suffix="%" :decimals="1" />
      </div>
      <div class="card">
        <h2>Fradrag</h2>
        <ValueRow label="Personfradrag" :value="r.personfradrag" />
        <ValueRow label="Beskæftigelsesfradrag" :value="r.beskæftigelsesfradrag" />
        <ValueRow label="Jobfradrag" :value="r.jobfradrag" />
        <ValueRow v-if="harPension" label="Ekstra pensionsfradrag" :value="r.pensionsfradrag" />
        <ValueRow class="total" label="Samlet" :value="r.samletFradrag" />
        <template v-if="r.pension || r.atp">
          <h2 class="next">Trukket før skat</h2>
          <ValueRow v-if="r.pension" label="Egen pension" :value="r.pension" />
          <ValueRow v-if="r.atp" label="ATP" :value="r.atp" />
        </template>
      </div>
    </div>

    <div class="card">
      <h2>Satser {{ valg.år }}</h2>
      <ValueRow :label="`Kommuneskat (${valg.kommune})`" :value="satser.kommuneskat * 100" suffix="%" :decimals="2" />
      <ValueRow :label="`Kirkeskat (${valg.kommune})`" :value="satser.kirkeskat * 100" suffix="%" :decimals="2" />
      <ValueRow label="Bundskat" :value="satser.bundskat * 100" suffix="%" :decimals="2" />
      <ValueRow label="Mellemskat (efter skatteloft)" :value="satser.mellemskat * 100" suffix="%" :decimals="2" />
      <ValueRow label="Topskat" :value="satser.topskat * 100" suffix="%" :decimals="2" />
      <ValueRow label="Toptopskat" :value="satser.toptopskat * 100" suffix="%" :decimals="2" />
      <ValueRow label="Arbejdsmarkedsbidrag" :value="satser.amb * 100" suffix="%" :decimals="2" />
      <p class="note">
        Vejledende beregning for lønmodtagere. Øvrige fradrag, fx befordring, fagforening og renter,
        og særlige fradrag for seniorer og enlige forsørgere er ikke medregnet.
      </p>
    </div>

    <footer>
      &middot; Lavet af <a href="https://webyard.dk" target="_blank">webyard</a> &middot;
      {{ new Date().getFullYear() }} &middot; <a href="mailto:j@webyard.dk">kontakt</a> &middot;
    </footer>
  </main>
</template>

<style>
* {
  box-sizing: border-box;
}
body {
  margin: 0;
  min-height: 100vh;
  font-family: system-ui, sans-serif;
  line-height: 1.5;
  background: url('/img/bg2.jpg') center / cover fixed;
}
main {
  max-width: 42rem;
  margin: 1rem auto 0;
  padding: 0 1rem 1rem;
}
h1 {
  margin: 0 0 1rem;
  color: white;
  font-size: 2.25rem;
  text-align: center;
}
h2 {
  margin: 0 0 0.5rem;
  font-size: 1.25rem;
  font-weight: normal;
}
.card {
  margin-bottom: 1rem;
  padding: 1rem;
  background: white;
  border-radius: 0.375rem;
  box-shadow: 0 25px 50px -12px rgb(0 0 0 / 0.25);
}
.center {
  text-align: center;
}
.large {
  font-size: 1.5rem;
}
.salary {
  margin: 0 0.25rem 0 0.5rem;
  padding: 0.5rem;
  border: 1px solid #e5e7eb;
  border-radius: 0.375rem;
  font: inherit;
  font-size: 1.25rem;
  text-align: right;
}
.fields {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr));
  gap: 0.75rem 1rem;
  margin: 1rem 0;
}
.fields input,
.fields select {
  display: block;
  width: 100%;
  height: 2.5rem;
  padding: 0 0.5rem;
  background: white;
  border: 1px solid #e5e7eb;
  border-radius: 0.375rem;
  font: inherit;
}
.check {
  display: block;
  margin-top: 0.25rem;
}
.next {
  margin-top: 1rem;
}
.note {
  margin: 0.75rem 0 0;
  color: #4b5563;
  font-size: 0.875rem;
}
.columns {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  margin-bottom: 1rem;
}
.columns .card {
  flex: 1;
  margin: 0;
}
@media (min-width: 768px) {
  .columns {
    flex-direction: row;
  }
}
.row {
  display: flex;
  gap: 0.75rem;
  justify-content: space-between;
  align-items: center;
}
.row > :last-child {
  white-space: nowrap;
}
.total {
  margin-top: 0.75rem;
  text-decoration: underline;
}
footer {
  color: white;
  text-align: center;
}
footer a {
  color: #3b82f6;
  text-decoration: none;
}
</style>
