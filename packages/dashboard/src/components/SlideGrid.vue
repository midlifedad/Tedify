<template>
  <VueDraggable
    v-model="localSlides"
    :animation="200"
    class="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4"
    item-key="id"
    @update="onReorder"
  >
    <template #item="{ element }">
      <SlideCard :slide="element" @select="(s) => $emit('select', s)" />
    </template>
  </VueDraggable>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue';
import { VueDraggable } from 'vue-draggable-plus';
import SlideCard from './SlideCard.vue';
import type { SlideRow } from '../composables/useSlides.js';

const props = defineProps<{
  presentationId: string;
  slides: SlideRow[];
}>();

const emit = defineEmits<{
  reorder: [slideIds: string[]];
  select: [slide: SlideRow];
}>();

const localSlides = ref<SlideRow[]>([...props.slides]);

watch(
  () => props.slides,
  (newSlides) => {
    localSlides.value = [...newSlides];
  },
);

let reorderTimeout: ReturnType<typeof setTimeout> | null = null;

function onReorder() {
  if (reorderTimeout) {
    clearTimeout(reorderTimeout);
  }
  reorderTimeout = setTimeout(() => {
    emit(
      'reorder',
      localSlides.value.map((s) => s.id),
    );
  }, 300);
}
</script>
