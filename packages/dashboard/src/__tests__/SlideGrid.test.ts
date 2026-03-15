import { describe, it, expect, vi, beforeEach } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import { defineComponent, h } from 'vue';
import SlideGrid from '../components/SlideGrid.vue';
import SlideCard from '../components/SlideCard.vue';
import type { SlideRow } from '../composables/useSlides.js';

vi.mock('../api/client.js', () => ({
  apiGet: vi.fn(),
  apiPost: vi.fn(),
  apiPatch: vi.fn(),
  apiPut: vi.fn(),
  apiDelete: vi.fn(),
}));

vi.mock('../composables/useWebSocket.js', () => ({
  useWebSocket: () => ({
    on: vi.fn(),
    off: vi.fn(),
  }),
}));

// Stub VueDraggable to render its slot content without SortableJS DOM dependency
vi.mock('vue-draggable-plus', () => {
  const VueDraggable = defineComponent({
    name: 'VueDraggable',
    props: ['modelValue', 'animation', 'itemKey'],
    emits: ['update:modelValue', 'update'],
    setup(props, { slots }) {
      return () => {
        const items = props.modelValue || [];
        return h(
          'div',
          { class: 'vue-draggable-stub' },
          items.map((item: Record<string, unknown>) =>
            slots.item ? slots.item({ element: item }) : null,
          ),
        );
      };
    },
  });
  return { VueDraggable };
});

const mockSlides: SlideRow[] = [
  {
    id: 'slide-1',
    presentationId: 'pres-1',
    title: 'Introduction',
    layout: 'default',
    position: 1,
    filePath: '/tmp/001.md',
    slideType: 'native',
    embedSource: null,
    templateId: null,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  },
  {
    id: 'slide-2',
    presentationId: 'pres-1',
    title: 'Content',
    layout: 'two-cols',
    position: 2,
    filePath: '/tmp/002.md',
    slideType: 'native',
    embedSource: null,
    templateId: 'tmpl-1',
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  },
  {
    id: 'slide-3',
    presentationId: 'pres-1',
    title: 'Embedded',
    layout: null,
    position: 3,
    filePath: '/tmp/003.md',
    slideType: 'embed',
    embedSource: 'https://docs.google.com/presentation/d/abc123',
    templateId: null,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  },
];

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers();
});

describe('SlideGrid', () => {
  it('renders slide cards for each slide', () => {
    const wrapper = mount(SlideGrid, {
      props: {
        presentationId: 'pres-1',
        slides: mockSlides,
      },
    });

    const cards = wrapper.findAllComponents(SlideCard);
    expect(cards).toHaveLength(3);
    expect(wrapper.text()).toContain('Introduction');
    expect(wrapper.text()).toContain('Content');
    expect(wrapper.text()).toContain('Embedded');
  });

  it('emits select when slide card clicked', async () => {
    const wrapper = mount(SlideGrid, {
      props: {
        presentationId: 'pres-1',
        slides: mockSlides,
      },
    });

    // Click the first SlideCard's root element
    const cards = wrapper.findAllComponents(SlideCard);
    await cards[0].trigger('click');

    await flushPromises();

    const emitted = wrapper.emitted('select');
    expect(emitted).toBeTruthy();
    expect(emitted![0][0]).toEqual(mockSlides[0]);
  });

  it('emits reorder with new order after drag', async () => {
    const wrapper = mount(SlideGrid, {
      props: {
        presentationId: 'pres-1',
        slides: mockSlides,
      },
    });

    // Simulate drag result by mutating localSlides (reverse order)
    const vm = wrapper.vm as unknown as {
      localSlides: SlideRow[];
      onReorder: () => void;
    };
    vm.localSlides = [mockSlides[2], mockSlides[0], mockSlides[1]];
    vm.onReorder();

    // Advance past the 300ms debounce
    vi.advanceTimersByTime(300);
    await flushPromises();

    const emitted = wrapper.emitted('reorder');
    expect(emitted).toBeTruthy();
    expect(emitted![0][0]).toEqual(['slide-3', 'slide-1', 'slide-2']);
  });

  it('shows template indicator on template slides', () => {
    const wrapper = mount(SlideGrid, {
      props: {
        presentationId: 'pres-1',
        slides: mockSlides,
      },
    });

    expect(wrapper.text()).toContain('Template');
  });

  it('shows embed badge on embed slides', () => {
    const wrapper = mount(SlideGrid, {
      props: {
        presentationId: 'pres-1',
        slides: mockSlides,
      },
    });

    expect(wrapper.text()).toContain('Embed');
  });
});
