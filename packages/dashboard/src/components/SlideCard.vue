<template>
  <div
    class="bg-white rounded-lg border border-gray-200 p-4 cursor-pointer hover:border-blue-400 transition-colors relative aspect-[16/10] flex flex-col"
    @click="$emit('select', slide)"
  >
    <span class="absolute top-2 left-2 text-xs text-gray-400 font-mono">{{
      slide.position
    }}</span>

    <h4 class="text-sm font-medium text-gray-800 mt-4 truncate">
      {{ slide.title || 'Untitled slide' }}
    </h4>

    <div class="mt-auto flex items-center gap-2 flex-wrap">
      <span v-if="slide.layout" class="text-xs text-gray-500">{{
        slide.layout
      }}</span>

      <span
        v-if="slide.templateId"
        class="text-xs bg-purple-100 text-purple-700 px-1.5 py-0.5 rounded"
        >Template</span
      >

      <EmbedBadge v-if="slide.slideType === 'embed'" />
    </div>
  </div>
</template>

<script setup lang="ts">
import EmbedBadge from './EmbedBadge.vue';
import type { SlideRow } from '../composables/useSlides.js';

defineProps<{
  slide: SlideRow;
}>();

defineEmits<{
  select: [slide: SlideRow];
}>();
</script>
