import { ref, computed, onMounted } from 'vue';
import { apiGet } from '../api/client.js';

export interface ComponentRow {
  id: string;
  name: string;
  slug: string;
  category: string;
  description: string | null;
  vueComponent: string | null;
  sourcePackage: string | null;
  parameters: string | null;
  dependencies: string | null;
  exampleUsage: string | null;
  createdAt: string;
  updatedAt: string;
}

export function useComponents() {
  const components = ref<ComponentRow[]>([]);
  const loading = ref(false);
  const searchQuery = ref('');

  const categories = computed(() => {
    const cats = new Set(components.value.map((c) => c.category));
    return [...cats];
  });

  async function fetchAll(category?: string) {
    loading.value = true;
    try {
      const path =
        '/components' +
        (category ? '?category=' + encodeURIComponent(category) : '');
      components.value = await apiGet<ComponentRow[]>(path);
    } finally {
      loading.value = false;
    }
  }

  async function search(q: string) {
    loading.value = true;
    try {
      components.value = await apiGet<ComponentRow[]>(
        '/components/search?q=' + encodeURIComponent(q),
      );
    } finally {
      loading.value = false;
    }
  }

  async function getComponent(slug: string): Promise<ComponentRow> {
    return apiGet<ComponentRow>('/components/' + slug);
  }

  onMounted(() => {
    fetchAll();
  });

  return { components, loading, searchQuery, categories, fetchAll, search, getComponent };
}
