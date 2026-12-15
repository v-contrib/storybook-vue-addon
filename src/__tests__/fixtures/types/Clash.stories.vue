<script setup lang="ts">
const Primary = { title: 'A binding named like the story' }
</script>

<template>
  <Meta title="No component" />
  <Story name="Primary" :args="Primary" />
  <Story name="1st try" extends="Primary" />
</template>
