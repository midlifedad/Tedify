<template>
  <div class="min-h-screen bg-gray-50 p-8">
    <!-- Header -->
    <div class="mb-6">
      <router-link
        to="/"
        class="text-sm text-blue-600 hover:text-blue-800 mb-2 inline-block"
      >
        &larr; Back to Dashboard
      </router-link>
      <div v-if="presentation">
        <h1 class="text-2xl font-bold text-gray-900">
          {{ presentation.title }}
        </h1>
        <p v-if="presentation.description" class="text-gray-600 mt-1">
          {{ presentation.description }}
        </p>
      </div>
    </div>

    <!-- Loading -->
    <div v-if="slidesState.loading.value" class="text-gray-500">
      Loading slides...
    </div>

    <!-- Main content: two-panel layout -->
    <div v-else class="flex gap-6">
      <!-- Left panel: Slide grid (2/3 width) -->
      <div class="w-2/3">
        <SlideGrid
          :presentation-id="presentationId"
          :slides="slidesState.slides.value"
          @reorder="onReorder"
          @select="onSelectSlide"
        />

        <p
          v-if="slidesState.slides.value.length === 0"
          class="text-gray-400 text-center py-12"
        >
          No slides yet
        </p>
      </div>

      <!-- Right panel: Editor sidebar (1/3 width) -->
      <div class="w-1/3">
        <div
          v-if="slidesState.selectedSlide.value"
          class="bg-white rounded-lg border border-gray-200 p-4"
        >
          <!-- Slide header -->
          <div class="flex items-center justify-between mb-4">
            <h3 class="text-lg font-semibold text-gray-800">
              {{
                slidesState.selectedSlide.value.title || 'Untitled slide'
              }}
            </h3>
            <button
              class="text-gray-400 hover:text-gray-600 text-xl"
              @click="slidesState.deselectSlide()"
            >
              &times;
            </button>
          </div>

          <!-- Template-based slide -->
          <div v-if="slidesState.selectedSlide.value.templateId && currentTemplate">
            <TemplateParamForm
              :parameters="templateParams"
              :values="paramValues"
              :template-name="currentTemplate.name"
              @update:values="onParamValuesUpdate"
              @apply="onApplyTemplate"
            >
              <MarkdownEditor
                :model-value="editorContent"
                @update:model-value="onContentChange"
              />
            </TemplateParamForm>
          </div>

          <!-- Non-template slide: direct Markdown editor -->
          <div v-else>
            <MarkdownEditor
              :model-value="editorContent"
              @update:model-value="onContentChange"
            />
          </div>
        </div>

        <!-- No slide selected -->
        <div
          v-else
          class="bg-white rounded-lg border border-gray-200 p-8 text-center text-gray-400"
        >
          Click a slide to edit
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, watch, onMounted } from 'vue';
import { useRoute } from 'vue-router';
import { apiGet, apiPost } from '../api/client.js';
import { useSlides } from '../composables/useSlides.js';
import SlideGrid from '../components/SlideGrid.vue';
import MarkdownEditor from '../components/MarkdownEditor.vue';
import TemplateParamForm from '../components/TemplateParamForm.vue';
import type { TemplateParameter } from '../components/TemplateParamForm.vue';
import type { SlideRow } from '../composables/useSlides.js';

interface PresentationDetail {
  id: string;
  title: string;
  description: string | null;
  theme: string | null;
}

interface TemplateDetail {
  id: string;
  name: string;
  category: string | null;
  description: string | null;
  layout: string | null;
  markdownTemplate: string;
  parameters: string | null;
}

const route = useRoute();
const presentationId = route.params.id as string;

const presentation = ref<PresentationDetail | null>(null);
const currentTemplate = ref<TemplateDetail | null>(null);
const templateParams = ref<TemplateParameter[]>([]);
const paramValues = ref<Record<string, string | number | boolean>>({});
const editorContent = ref('');

const slidesState = useSlides();

// Debounce timer for auto-save
let saveTimeout: ReturnType<typeof setTimeout> | null = null;

onMounted(async () => {
  presentation.value = await apiGet<PresentationDetail>(
    '/presentations/' + presentationId,
  );
  await slidesState.fetchSlides(presentationId);
});

// When a slide is selected, sync editor content and load template if needed
watch(
  () => slidesState.selectedSlide.value,
  async (slide) => {
    if (!slide) {
      editorContent.value = '';
      currentTemplate.value = null;
      templateParams.value = [];
      paramValues.value = {};
      return;
    }

    editorContent.value = slide.content;

    if (slide.templateId) {
      try {
        const tmpl = await apiGet<TemplateDetail>(
          '/templates/' + slide.templateId,
        );
        currentTemplate.value = tmpl;
        templateParams.value = JSON.parse(tmpl.parameters || '[]');
      } catch {
        currentTemplate.value = null;
        templateParams.value = [];
      }
    } else {
      currentTemplate.value = null;
      templateParams.value = [];
    }
  },
);

function onReorder(slideIds: string[]) {
  slidesState.reorder(presentationId, slideIds);
}

async function onSelectSlide(slide: SlideRow) {
  await slidesState.selectSlide(slide.id);
}

function onContentChange(newContent: string) {
  editorContent.value = newContent;

  // Auto-save with 1-second debounce
  if (saveTimeout) {
    clearTimeout(saveTimeout);
  }
  saveTimeout = setTimeout(() => {
    if (slidesState.selectedSlide.value) {
      slidesState.updateSlideContent(
        slidesState.selectedSlide.value.id,
        newContent,
      );
    }
  }, 1000);
}

function onParamValuesUpdate(
  values: Record<string, string | number | boolean>,
) {
  paramValues.value = values;
}

async function onApplyTemplate(
  values: Record<string, string | number | boolean>,
) {
  if (!slidesState.selectedSlide.value?.templateId) return;

  await apiPost(
    '/templates/' + slidesState.selectedSlide.value.templateId + '/apply',
    {
      presentationId,
      params: values,
    },
  );

  // Refresh the selected slide to get updated content
  await slidesState.selectSlide(slidesState.selectedSlide.value.id);
}
</script>
