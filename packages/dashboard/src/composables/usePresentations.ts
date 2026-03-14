import { ref, onMounted, onUnmounted } from 'vue';
import { apiGet } from '../api/client.js';
import { useWebSocket, type WsMessage } from './useWebSocket.js';

export interface PresentationWithSlideCount {
  id: string;
  title: string;
  description: string | null;
  theme: string | null;
  userId: string;
  directoryPath: string;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
  slideCount: number;
}

export function usePresentations() {
  const presentations = ref<PresentationWithSlideCount[]>([]);
  const loading = ref(false);
  const searchQuery = ref('');
  const { on, off } = useWebSocket();

  async function fetchAll() {
    loading.value = true;
    try {
      presentations.value = await apiGet<PresentationWithSlideCount[]>('/presentations');
    } finally {
      loading.value = false;
    }
  }

  async function search(q: string) {
    loading.value = true;
    try {
      presentations.value = await apiGet<PresentationWithSlideCount[]>(
        '/presentations/search?q=' + encodeURIComponent(q),
      );
    } finally {
      loading.value = false;
    }
  }

  function onWsEvent(msg: WsMessage) {
    if (msg.event.startsWith('presentation:') || msg.event.startsWith('slide:')) {
      if (searchQuery.value) {
        search(searchQuery.value);
      } else {
        fetchAll();
      }
    }
  }

  onMounted(() => {
    fetchAll();
    on(onWsEvent);
  });

  onUnmounted(() => {
    off(onWsEvent);
  });

  return { presentations, loading, searchQuery, fetchAll, search };
}
