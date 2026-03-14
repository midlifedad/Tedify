<template>
  <div class="min-h-screen bg-gray-50 p-8">
    <div class="max-w-7xl mx-auto">
      <div class="flex items-center justify-between mb-8">
        <h1 class="text-3xl font-bold text-gray-900">Presentations</h1>
        <button
          class="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
        >
          New Presentation
        </button>
      </div>

      <div class="mb-6">
        <SearchBar v-model="searchQuery" />
      </div>

      <div v-if="loading" class="text-center py-12 text-gray-500">
        Loading...
      </div>

      <div
        v-else-if="presentations.length === 0"
        class="text-center py-12 text-gray-500"
      >
        No presentations found
      </div>

      <div v-else class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <PresentationCard
          v-for="p in presentations"
          :key="p.id"
          :presentation="p"
        />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue';
import SearchBar from '../components/SearchBar.vue';
import PresentationCard from '../components/PresentationCard.vue';
import { usePresentations } from '../composables/usePresentations.js';

const { presentations, loading, fetchAll, search } = usePresentations();

const searchQuery = ref('');
let debounceTimer: ReturnType<typeof setTimeout> | undefined;

watch(searchQuery, (q) => {
  if (debounceTimer) clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    if (q.length >= 2) {
      search(q);
    } else if (q === '') {
      fetchAll();
    }
  }, 300);
});
</script>
