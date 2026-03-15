import { describe, it, expect, vi, beforeEach } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import { defineComponent, h, nextTick } from 'vue';
import DashboardView from '../views/DashboardView.vue';

const mockPresentations = [
  {
    id: '1',
    title: 'First Presentation',
    description: 'A test presentation',
    theme: null,
    userId: 'user1',
    directoryPath: '/tmp/1',
    archived: false,
    createdAt: '2026-01-15T00:00:00Z',
    updatedAt: '2026-01-15T00:00:00Z',
    slideCount: 5,
  },
  {
    id: '2',
    title: 'Second Presentation',
    description: null,
    theme: 'dark',
    userId: 'user1',
    directoryPath: '/tmp/2',
    archived: false,
    createdAt: '2026-02-20T00:00:00Z',
    updatedAt: '2026-02-20T00:00:00Z',
    slideCount: 12,
  },
];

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

// Stub router-link to render as a plain div
const RouterLink = defineComponent({
  props: ['to'],
  setup(props, { slots }) {
    return () => h('a', { href: props.to }, slots.default?.());
  },
});

import { apiGet } from '../api/client.js';

beforeEach(() => {
  vi.clearAllMocks();
});

describe('DashboardView', () => {
  it('renders presentation cards', async () => {
    (apiGet as ReturnType<typeof vi.fn>).mockResolvedValueOnce(mockPresentations);

    const wrapper = mount(DashboardView, {
      global: {
        stubs: {
          'router-link': RouterLink,
        },
      },
    });

    await flushPromises();

    expect(wrapper.text()).toContain('First Presentation');
    expect(wrapper.text()).toContain('Second Presentation');
    expect(wrapper.text()).toContain('5 slides');
    expect(wrapper.text()).toContain('12 slides');
  });

  it('shows empty state when no presentations', async () => {
    (apiGet as ReturnType<typeof vi.fn>).mockResolvedValueOnce([]);

    const wrapper = mount(DashboardView, {
      global: {
        stubs: {
          'router-link': RouterLink,
        },
      },
    });

    await flushPromises();

    expect(wrapper.text()).toContain('No presentations found');
  });

  it('shows loading state', async () => {
    // Create a promise that we can control
    let resolve: (value: unknown) => void;
    const pending = new Promise((r) => {
      resolve = r;
    });
    (apiGet as ReturnType<typeof vi.fn>).mockReturnValueOnce(pending);

    const wrapper = mount(DashboardView, {
      global: {
        stubs: {
          'router-link': RouterLink,
        },
      },
    });

    // Wait for Vue to update DOM after loading.value = true
    await nextTick();

    // Before data resolves, should show loading
    expect(wrapper.text()).toContain('Loading...');

    // Resolve and verify loading disappears
    resolve!(mockPresentations);
    await flushPromises();

    expect(wrapper.text()).not.toContain('Loading...');
  });
});
