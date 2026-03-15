import { describe, it, expect, vi, beforeEach } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import TemplateBrowser from '../components/TemplateBrowser.vue';

const mockTemplates = [
  {
    id: '1',
    name: 'Title Slide',
    category: 'intro',
    description: 'A simple title slide',
    layout: 'center',
    markdownTemplate: '# <<title>>\n\n## <<subtitle>>\n\nBy <<author>>',
    parameters: JSON.stringify([
      { name: 'title', type: 'string', description: 'Main title', required: true },
      { name: 'subtitle', type: 'string', description: 'Subtitle', required: false },
      { name: 'author', type: 'string', description: 'Author name', required: true },
    ]),
    createdAt: '2026-01-15T00:00:00Z',
    updatedAt: '2026-01-15T00:00:00Z',
  },
  {
    id: '2',
    name: 'Bullet Points',
    category: 'content',
    description: 'A bullet point slide',
    layout: 'default',
    markdownTemplate: '# <<heading>>\n\n- Point 1\n- Point 2',
    parameters: null,
    createdAt: '2026-02-20T00:00:00Z',
    updatedAt: '2026-02-20T00:00:00Z',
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

describe('TemplateBrowser', () => {
  it('renders template cards', async () => {
    (apiGet as ReturnType<typeof vi.fn>).mockResolvedValueOnce(mockTemplates);

    const wrapper = mount(TemplateBrowser);
    await flushPromises();

    const cards = wrapper.findAll('.bg-white.rounded-lg');
    expect(cards).toHaveLength(2);
    expect(wrapper.text()).toContain('Title Slide');
    expect(wrapper.text()).toContain('Bullet Points');
  });

  it('shows parameter list for template with parameters', async () => {
    (apiGet as ReturnType<typeof vi.fn>).mockResolvedValueOnce(mockTemplates);

    const wrapper = mount(TemplateBrowser);
    await flushPromises();

    expect(wrapper.text()).toContain('title');
    expect(wrapper.text()).toContain('subtitle');
    expect(wrapper.text()).toContain('author');
    expect(wrapper.text()).toContain('(string)');
  });

  it('filters by category when tab clicked', async () => {
    (apiGet as ReturnType<typeof vi.fn>).mockResolvedValueOnce(mockTemplates);

    const wrapper = mount(TemplateBrowser);
    await flushPromises();

    // Find the "intro" category tab button and click it
    const tabs = wrapper.findAll('button');
    const introTab = tabs.find((btn) => btn.text() === 'intro');
    expect(introTab).toBeDefined();

    (apiGet as ReturnType<typeof vi.fn>).mockResolvedValueOnce([mockTemplates[0]]);
    await introTab!.trigger('click');
    await flushPromises();

    // apiGet should have been called with category query param
    expect(apiGet).toHaveBeenCalledWith('/templates?category=intro');
  });
});
