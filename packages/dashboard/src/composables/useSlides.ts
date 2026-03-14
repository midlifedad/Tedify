import { ref, onMounted, onUnmounted } from 'vue';
import { apiGet, apiPut, apiPatch } from '../api/client.js';
import { useWebSocket, type WsMessage } from './useWebSocket.js';

export interface SlideRow {
  id: string;
  presentationId: string;
  title: string | null;
  layout: string | null;
  position: number;
  filePath: string;
  slideType: string;
  embedSource: string | null;
  templateId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SlideWithContent extends SlideRow {
  content: string;
}

export function useSlides() {
  const slides = ref<SlideRow[]>([]);
  const loading = ref(false);
  const selectedSlide = ref<SlideWithContent | null>(null);
  let currentPresentationId: string | null = null;

  const { on, off } = useWebSocket();

  async function fetchSlides(presentationId: string) {
    currentPresentationId = presentationId;
    loading.value = true;
    try {
      const data = await apiGet<SlideRow[]>(
        '/presentations/' + presentationId + '/slides',
      );
      slides.value = data.sort((a, b) => a.position - b.position);
    } finally {
      loading.value = false;
    }
  }

  async function reorder(presentationId: string, slideIds: string[]) {
    try {
      await apiPut('/presentations/' + presentationId + '/slides/reorder', {
        slideIds,
      });
    } catch {
      // On error, refetch to reconcile
      await fetchSlides(presentationId);
    }
  }

  async function selectSlide(id: string) {
    selectedSlide.value = await apiGet<SlideWithContent>('/slides/' + id);
  }

  async function updateSlideContent(id: string, content: string) {
    await apiPatch('/slides/' + id, { content });
    if (selectedSlide.value && selectedSlide.value.id === id) {
      selectedSlide.value = { ...selectedSlide.value, content };
    }
  }

  function deselectSlide() {
    selectedSlide.value = null;
  }

  function onWsEvent(msg: WsMessage) {
    if (!currentPresentationId) return;
    const relevant =
      msg.event.startsWith('slide:') || msg.event === 'slides:reordered';
    if (relevant) {
      fetchSlides(currentPresentationId);
    }
  }

  onMounted(() => {
    on(onWsEvent);
  });

  onUnmounted(() => {
    off(onWsEvent);
  });

  return {
    slides,
    loading,
    selectedSlide,
    fetchSlides,
    reorder,
    selectSlide,
    updateSlideContent,
    deselectSlide,
  };
}
