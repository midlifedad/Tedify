<template>
  <div class="border border-gray-300 rounded-lg overflow-hidden">
    <CodeMirror
      v-model="content"
      :extensions="extensions"
      :style="{ minHeight: '300px' }"
    />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import CodeMirror from 'vue-codemirror6';
import { markdown } from '@codemirror/lang-markdown';
import { yamlFrontmatter } from '@codemirror/lang-yaml';

const props = defineProps<{
  modelValue: string;
}>();

const emit = defineEmits<{
  'update:modelValue': [value: string];
}>();

const content = computed({
  get: () => props.modelValue,
  set: (v: string) => emit('update:modelValue', v),
});

const extensions = [yamlFrontmatter({ content: markdown() })];
</script>
