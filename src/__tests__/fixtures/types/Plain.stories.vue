<script setup>
import Card from '../Card.vue'
</script>

<template>
  <Meta :component="Card" />
  <Story name="Js Story" :args="{ title: 'From JS' }" />
</template>
