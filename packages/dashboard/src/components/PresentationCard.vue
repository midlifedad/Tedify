<template>
  <router-link :to="'/presentation/' + presentation.id">
    <div
      class="bg-white rounded-xl shadow-sm hover:shadow-md transition-shadow border border-gray-100 p-6 cursor-pointer"
      :class="{ 'opacity-60': presentation.archived }"
    >
      <h3 class="text-lg font-semibold text-gray-900 truncate">
        {{ presentation.title }}
      </h3>
      <p class="text-sm text-gray-500 mt-1 line-clamp-2">
        {{ presentation.description || 'No description' }}
      </p>
      <div class="flex items-center justify-between mt-4">
        <span class="text-xs bg-blue-100 text-blue-700 px-2 py-1 rounded-full">
          {{ presentation.slideCount }} slides
        </span>
        <span class="text-xs text-gray-400">
          {{ formatDate(presentation.createdAt) }}
        </span>
      </div>
    </div>
  </router-link>
</template>

<script setup lang="ts">
defineProps<{
  presentation: {
    id: string;
    title: string;
    description: string | null;
    slideCount: number;
    createdAt: string;
    theme: string | null;
    archived: boolean;
  };
}>();

function formatDate(date: string): string {
  return new Date(date).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}
</script>
