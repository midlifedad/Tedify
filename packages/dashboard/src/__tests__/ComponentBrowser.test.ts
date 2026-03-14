import { describe, it, expect, vi, beforeEach } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import ComponentBrowser from '../components/ComponentBrowser.vue';

const mockComponents = [
  {
    id: '1',
    name: 'Code Block',
    slug: 'code-block',
    category: 'content',
    description: 'Syntax-highlighted code block',
    vueComponent: 'CodeBlock',
    sourcePackage: '@inspira-ui/code-block',
    parameters: JSON.stringify([
      { name: 'language', type: 'string', description: 'Programming language', required: true },
      { name: 'showLineNumbers', type: 'boolean', description: 'Show line numbers', required: false },
    ]),
    dependencies: JSON.stringify(['shiki', 'vue']),
    exampleUsage: '<CodeBlock language="typescript" :showLineNumbers="true">\nconst x = 1;\n</CodeBlock>',
    createdAt: '2026-01-15T00:00:00Z',
    updatedAt: '2026-01-15T00:00:00Z',
  },
  {
    id: '2',
    name: 'Chart Widget',
    slug: 'chart-widget',
    category: 'visualization',
    description: 'Interactive chart component',
    vueComponent: 'ChartWidget',
    sourcePackage: null,
    parameters: null,
    dependencies: JSON.stringify(['chart.js']),
    exampleUsage: null,
    createdAt: '2026-02-20T00:00:00Z',
    updatedAt: '2026-02-20T00:00:00Z',
  },
  {
    id: '3',
    name: 'Image Gallery',
    slug: 'image-gallery',
    category: 'content',
    description: 'Responsive image gallery',
    vueComponent: 'ImageGallery',
    sourcePackage: null,
    parameters: null,
    dependencies: null,
    exampleUsage: '<ImageGallery :images="images" />',
    createdAt: '2026-03-01T00:00:00Z',
    updatedAt: '2026-03-01T00:00:00Z',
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

import { apiGet } from '../api/client.js';

beforeEach(() => {
  vi.clearAllMocks();
});

describe('ComponentBrowser', () => {
  it('renders component cards', async () => {
    (apiGet as ReturnType<typeof vi.fn>).mockResolvedValueOnce(mockComponents);

    const wrapper = mount(ComponentBrowser);
    await flushPromises();

    const cards = wrapper.findAll('.bg-white.rounded-lg');
    expect(cards).toHaveLength(3);
    expect(wrapper.text()).toContain('Code Block');
    expect(wrapper.text()).toContain('Chart Widget');
    expect(wrapper.text()).toContain('Image Gallery');
  });

  it('shows dependencies for component with deps', async () => {
    (apiGet as ReturnType<typeof vi.fn>).mockResolvedValueOnce(mockComponents);

    const wrapper = mount(ComponentBrowser);
    await flushPromises();

    // Code Block has dependencies: shiki, vue
    expect(wrapper.text()).toContain('shiki');
    expect(wrapper.text()).toContain('chart.js');
  });

  it('searches components on input', async () => {
    (apiGet as ReturnType<typeof vi.fn>).mockResolvedValueOnce(mockComponents);

    const wrapper = mount(ComponentBrowser);
    await flushPromises();

    // Type in the search input
    const input = wrapper.find('input[type="text"]');
    await input.setValue('code');

    // Trigger input event for debounce
    await input.trigger('input');

    // Wait for debounce (300ms)
    (apiGet as ReturnType<typeof vi.fn>).mockResolvedValueOnce([mockComponents[0]]);
    await new Promise((r) => setTimeout(r, 350));
    await flushPromises();

    // apiGet should have been called with search query
    expect(apiGet).toHaveBeenCalledWith('/components/search?q=code');
  });
});
