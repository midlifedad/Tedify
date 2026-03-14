<template>
  <div>
    <!-- Search bar -->
    <div class="mb-4">
      <input
        v-model="localSearchQuery"
        type="text"
        placeholder="Search components..."
        class="w-full px-4 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
        @input="onSearchInput"
      />
    </div>

    <!-- Category tabs -->
    <div class="flex flex-wrap gap-2 mb-6">
      <button
        class="px-3 py-1.5 text-sm rounded-md transition-colors"
        :class="
          selectedCategory === null
            ? 'bg-blue-500 text-white'
            : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
        "
        @click="selectCategory(null)"
      >
        All
      </button>
      <button
        v-for="cat in categories"
        :key="cat"
        class="px-3 py-1.5 text-sm rounded-md transition-colors"
        :class="
          selectedCategory === cat
            ? 'bg-blue-500 text-white'
            : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
        "
        @click="selectCategory(cat)"
      >
        {{ cat }}
      </button>
    </div>

    <!-- Loading state -->
    <div v-if="loading" class="text-center py-12 text-gray-500">
      Loading components...
    </div>

    <!-- Empty state -->
    <div
      v-else-if="components.length === 0"
      class="text-center py-12 text-gray-500"
    >
      No components found
    </div>

    <!-- Component grid -->
    <div v-else class="grid grid-cols-1 md:grid-cols-2 gap-4">
      <div
        v-for="comp in components"
        :key="comp.id"
        class="bg-white rounded-lg border border-gray-200 p-4"
      >
        <div class="flex items-start justify-between gap-2">
          <div>
            <h3 class="text-base font-semibold text-gray-900">
              {{ comp.name }}
            </h3>
            <code class="text-xs text-gray-400">{{ comp.slug }}</code>
          </div>
          <span
            class="text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded shrink-0"
          >
            {{ comp.category }}
          </span>
        </div>

        <p v-if="comp.description" class="text-sm text-gray-500 mt-2">
          {{ comp.description }}
        </p>

        <!-- Dependencies -->
        <div
          v-if="parseDeps(comp.dependencies).length > 0"
          class="mt-3"
        >
          <p class="text-xs font-medium text-gray-700 mb-1">Dependencies</p>
          <div class="flex flex-wrap gap-1">
            <code
              v-for="dep in parseDeps(comp.dependencies)"
              :key="dep"
              class="text-xs bg-orange-50 text-orange-700 px-1.5 py-0.5 rounded"
            >
              {{ dep }}
            </code>
          </div>
        </div>

        <!-- Example usage -->
        <pre
          v-if="comp.exampleUsage"
          class="text-xs text-gray-400 bg-gray-50 p-2 rounded mt-2 overflow-hidden max-h-24"
        >{{ comp.exampleUsage }}</pre>

        <!-- Parameters -->
        <div
          v-if="parseParams(comp.parameters).length > 0"
          class="mt-3"
        >
          <p class="text-xs font-medium text-gray-700 mb-1">Parameters</p>
          <div class="flex flex-wrap gap-1">
            <span
              v-for="param in parseParams(comp.parameters)"
              :key="param.name"
              class="text-xs bg-blue-50 text-blue-700 px-1.5 py-0.5 rounded"
            >
              {{ param.name }}
              <span class="text-blue-400">({{ param.type }})</span>
              <span v-if="param.required" class="text-red-500">*</span>
            </span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { useComponents } from '../composables/useComponents.js';

interface ComponentParameter {
  name: string;
  type: string;
  description: string;
  required: boolean;
  defaultValue?: string;
}

const { components, loading, categories, fetchAll, search } = useComponents();
const selectedCategory = ref<string | null>(null);
const localSearchQuery = ref('');
let debounceTimer: ReturnType<typeof setTimeout> | undefined;

function selectCategory(cat: string | null) {
  selectedCategory.value = cat;
  localSearchQuery.value = '';
  if (cat) {
    fetchAll(cat);
  } else {
    fetchAll();
  }
}

function onSearchInput() {
  if (debounceTimer) clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    const q = localSearchQuery.value.trim();
    if (q.length >= 2) {
      selectedCategory.value = null;
      search(q);
    } else {
      fetchAll(selectedCategory.value ?? undefined);
    }
  }, 300);
}

function parseDeps(deps: string | null): string[] {
  if (!deps) return [];
  try {
    const parsed = JSON.parse(deps);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function parseParams(params: string | null): ComponentParameter[] {
  if (!params) return [];
  try {
    const parsed = JSON.parse(params);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}
</script>
