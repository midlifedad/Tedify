<template>
  <div>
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
      Loading templates...
    </div>

    <!-- Empty state -->
    <div
      v-else-if="templates.length === 0"
      class="text-center py-12 text-gray-500"
    >
      No templates found
    </div>

    <!-- Template grid -->
    <div v-else class="grid grid-cols-1 md:grid-cols-2 gap-4">
      <div
        v-for="template in templates"
        :key="template.id"
        class="bg-white rounded-lg border border-gray-200 p-4"
      >
        <div class="flex items-start justify-between gap-2">
          <h3 class="text-base font-semibold text-gray-900">
            {{ template.name }}
          </h3>
          <span
            class="text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded shrink-0"
          >
            {{ template.category }}
          </span>
        </div>

        <p v-if="template.description" class="text-sm text-gray-500 mt-2">
          {{ template.description }}
        </p>

        <!-- Parameters -->
        <div
          v-if="parseParams(template.parameters).length > 0"
          class="mt-3"
        >
          <p class="text-xs font-medium text-gray-700 mb-1">Parameters</p>
          <div class="flex flex-wrap gap-1">
            <span
              v-for="param in parseParams(template.parameters)"
              :key="param.name"
              class="text-xs bg-blue-50 text-blue-700 px-1.5 py-0.5 rounded"
            >
              {{ param.name }}
              <span class="text-blue-400">({{ param.type }})</span>
              <span v-if="param.required" class="text-red-500">*</span>
            </span>
          </div>
        </div>

        <!-- Preview -->
        <pre
          v-if="template.markdownTemplate"
          class="text-xs text-gray-400 bg-gray-50 p-2 rounded mt-2 overflow-hidden max-h-20"
        >{{ previewLines(template.markdownTemplate) }}</pre>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { useTemplates } from '../composables/useTemplates.js';

interface TemplateParameter {
  name: string;
  type: string;
  description: string;
  required: boolean;
  defaultValue?: string;
}

const { templates, loading, categories, fetchAll } = useTemplates();
const selectedCategory = ref<string | null>(null);

function selectCategory(cat: string | null) {
  selectedCategory.value = cat;
  if (cat) {
    fetchAll(cat);
  } else {
    fetchAll();
  }
}

function parseParams(params: string | null): TemplateParameter[] {
  if (!params) return [];
  try {
    const parsed = JSON.parse(params);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function previewLines(content: string): string {
  return content.split('\n').slice(0, 3).join('\n');
}
</script>
