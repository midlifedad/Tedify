<template>
  <div class="min-h-screen bg-gray-50 p-8">
    <div class="max-w-7xl mx-auto">
      <div class="mb-4">
        <router-link
          to="/"
          class="text-sm text-blue-600 hover:text-blue-800 transition-colors"
        >
          &larr; Back to Dashboard
        </router-link>
      </div>

      <h1 class="text-3xl font-bold text-gray-900 mb-6">Browse</h1>

      <!-- Tab bar -->
      <div class="flex border-b border-gray-200 mb-6">
        <button
          class="px-4 py-2 text-sm font-medium transition-colors -mb-px"
          :class="
            activeTab === 'templates'
              ? 'border-b-2 border-blue-500 text-blue-600'
              : 'text-gray-500 hover:text-gray-700'
          "
          @click="activeTab = 'templates'"
        >
          Templates
        </button>
        <button
          class="px-4 py-2 text-sm font-medium transition-colors -mb-px"
          :class="
            activeTab === 'components'
              ? 'border-b-2 border-blue-500 text-blue-600'
              : 'text-gray-500 hover:text-gray-700'
          "
          @click="activeTab = 'components'"
        >
          Components
        </button>
      </div>

      <!-- Tab content -->
      <TemplateBrowser v-if="activeTab === 'templates'" />
      <ComponentBrowser v-if="activeTab === 'components'" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import TemplateBrowser from '../components/TemplateBrowser.vue';
import ComponentBrowser from '../components/ComponentBrowser.vue';

const activeTab = ref<'templates' | 'components'>('templates');
</script>
