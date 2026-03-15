import { ref, computed, onMounted } from 'vue';
import { apiGet } from '../api/client.js';

export interface TemplateRow {
  id: string;
  name: string;
  category: string;
  description: string | null;
  layout: string | null;
  markdownTemplate: string | null;
  parameters: string | null;
  createdAt: string;
  updatedAt: string;
}

export function useTemplates() {
  const templates = ref<TemplateRow[]>([]);
  const loading = ref(false);

  const categories = computed(() => {
    const cats = new Set(templates.value.map((t) => t.category));
    return [...cats];
  });

  async function fetchAll(category?: string) {
    loading.value = true;
    try {
      const path =
        '/templates' +
        (category ? '?category=' + encodeURIComponent(category) : '');
      templates.value = await apiGet<TemplateRow[]>(path);
    } finally {
      loading.value = false;
    }
  }

  async function getTemplate(id: string): Promise<TemplateRow> {
    return apiGet<TemplateRow>('/templates/' + id);
  }

  onMounted(() => {
    fetchAll();
  });

  return { templates, loading, categories, fetchAll, getTemplate };
}
