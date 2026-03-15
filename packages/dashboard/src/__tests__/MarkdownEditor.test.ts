import { describe, it, expect, vi, beforeEach } from 'vitest';
import { mount } from '@vue/test-utils';
import { defineComponent, h } from 'vue';
import MarkdownEditor from '../components/MarkdownEditor.vue';

// vi.mock factories are hoisted -- must not reference top-level variables.
// Define the stub component inline inside the factory.
vi.mock('vue-codemirror6', async () => {
  const { defineComponent: dc, h: hh } = await import('vue');
  return {
    default: dc({
      name: 'CodeMirrorStub',
      props: ['modelValue', 'extensions'],
      emits: ['update:modelValue'],
      setup(props: { modelValue: string }, { emit }: { emit: (e: string, v: string) => void }) {
        return () =>
          hh('div', {
            'data-testid': 'codemirror-stub',
            'textContent': props.modelValue,
            'onInput': (value: string) => emit('update:modelValue', value),
          });
      },
    }),
  };
});

vi.mock('@codemirror/lang-markdown', () => ({
  markdown: () => ({}),
}));

vi.mock('@codemirror/lang-yaml', () => ({
  yamlFrontmatter: () => ({}),
}));

beforeEach(() => {
  vi.clearAllMocks();
});

describe('MarkdownEditor', () => {
  it('renders CodeMirror editor element', () => {
    const wrapper = mount(MarkdownEditor, {
      props: {
        modelValue: '# Hello',
      },
    });

    const stub = wrapper.find('[data-testid="codemirror-stub"]');
    expect(stub.exists()).toBe(true);
  });

  it('emits update:modelValue on content change', async () => {
    const wrapper = mount(MarkdownEditor, {
      props: {
        modelValue: '# Hello',
      },
    });

    // Find the CodeMirrorStub component by name and emit update
    const stubComponent = wrapper.findComponent({ name: 'CodeMirrorStub' });
    stubComponent.vm.$emit('update:modelValue', '# Updated');

    const emitted = wrapper.emitted('update:modelValue');
    expect(emitted).toBeTruthy();
    expect(emitted![0][0]).toBe('# Updated');
  });
});
