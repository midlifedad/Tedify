<template>
  <div class="bg-white p-6 rounded-lg border border-gray-200 space-y-4">
    <div class="flex items-center justify-between">
      <h3 class="text-lg font-semibold text-gray-800">{{ templateName }}</h3>
      <button
        class="text-sm px-3 py-1 rounded border border-gray-300 hover:bg-gray-50 transition-colors"
        @click="rawMode = !rawMode"
      >
        {{ rawMode ? 'Form' : 'Raw Markdown' }}
      </button>
    </div>

    <template v-if="!rawMode">
      <div
        v-for="param in parameters"
        :key="param.name"
        class="space-y-1"
      >
        <label class="block text-sm font-medium text-gray-700">
          {{ capitalize(param.name) }}
          <span v-if="param.required" class="text-red-500">*</span>
        </label>

        <input
          v-if="param.type === 'string'"
          type="text"
          :value="localValues[param.name] ?? ''"
          :placeholder="param.description"
          :required="param.required"
          class="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
          @input="onInput(param.name, ($event.target as HTMLInputElement).value)"
        />

        <input
          v-else-if="param.type === 'number'"
          type="number"
          :value="localValues[param.name] ?? ''"
          :placeholder="param.description"
          :required="param.required"
          class="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
          @input="onInput(param.name, Number(($event.target as HTMLInputElement).value))"
        />

        <label
          v-else-if="param.type === 'boolean'"
          class="flex items-center gap-2 cursor-pointer"
        >
          <input
            type="checkbox"
            :checked="localValues[param.name] === true || localValues[param.name] === 'true'"
            class="w-4 h-4 text-blue-600 rounded"
            @change="onInput(param.name, ($event.target as HTMLInputElement).checked)"
          />
          <span class="text-sm text-gray-600">{{ param.description }}</span>
        </label>

        <p
          v-if="param.type !== 'boolean' && param.description"
          class="text-xs text-gray-500"
        >
          {{ param.description }}
        </p>
      </div>

      <button
        class="w-full mt-4 px-4 py-2 bg-blue-600 text-white rounded-md text-sm font-medium hover:bg-blue-700 transition-colors"
        @click="$emit('apply', { ...localValues })"
      >
        Apply Template
      </button>
    </template>

    <template v-else>
      <slot />
    </template>
  </div>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue';

export interface TemplateParameter {
  name: string;
  type: 'string' | 'number' | 'boolean';
  description: string;
  required: boolean;
  defaultValue?: string;
}

const props = defineProps<{
  parameters: TemplateParameter[];
  values: Record<string, string | number | boolean>;
  templateName: string;
}>();

const emit = defineEmits<{
  'update:values': [values: Record<string, string | number | boolean>];
  apply: [values: Record<string, string | number | boolean>];
}>();

const rawMode = ref(false);

// Initialize local values from props with defaults
function buildInitialValues(): Record<string, string | number | boolean> {
  const result: Record<string, string | number | boolean> = { ...props.values };
  for (const param of props.parameters) {
    if (result[param.name] === undefined && param.defaultValue !== undefined) {
      if (param.type === 'number') {
        result[param.name] = Number(param.defaultValue);
      } else if (param.type === 'boolean') {
        result[param.name] = param.defaultValue === 'true';
      } else {
        result[param.name] = param.defaultValue;
      }
    }
  }
  return result;
}

const localValues = ref<Record<string, string | number | boolean>>(
  buildInitialValues(),
);

watch(
  () => props.values,
  (newValues) => {
    localValues.value = { ...newValues };
  },
);

function onInput(name: string, value: string | number | boolean) {
  localValues.value = { ...localValues.value, [name]: value };
  emit('update:values', { ...localValues.value });
}

function capitalize(str: string): string {
  return str.charAt(0).toUpperCase() + str.slice(1);
}
</script>
