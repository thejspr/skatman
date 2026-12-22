<script setup>
const props = defineProps({
  label: String,
  value: Number,
  suffix: { type: String, default: 'kr' },
  decimals: { type: Number, default: 0 }
})

const format = (n) =>
  new Intl.NumberFormat('da-DK', { maximumFractionDigits: props.decimals }).format(n)
</script>

<template>
  <div class="row">
    <div>{{ label }}</div>
    <div>{{ format(value ?? 0) }} {{ suffix }}</div>
  </div>
</template>
