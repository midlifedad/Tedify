import { describe, it, expect, vi, beforeEach } from 'vitest';
import { mount } from '@vue/test-utils';
import TemplateParamForm from '../components/TemplateParamForm.vue';
import type { TemplateParameter } from '../components/TemplateParamForm.vue';

beforeEach(() => {
  vi.clearAllMocks();
});

const mockParams: TemplateParameter[] = [
  {
    name: 'title',
    type: 'string',
    description: 'Slide title',
    required: true,
  },
  {
    name: 'count',
    type: 'number',
    description: 'Number of items',
    required: false,
  },
  {
    name: 'showFooter',
    type: 'boolean',
    description: 'Show footer section',
    required: false,
  },
];

describe('TemplateParamForm', () => {
  it('renders form fields for each parameter', () => {
    const wrapper = mount(TemplateParamForm, {
      props: {
        parameters: mockParams,
        values: {},
        templateName: 'Test Template',
      },
    });

    expect(wrapper.text()).toContain('Title');
    expect(wrapper.text()).toContain('Count');
    expect(wrapper.text()).toContain('Show footer section');

    // Check input types
    const textInput = wrapper.find('input[type="text"]');
    expect(textInput.exists()).toBe(true);

    const numberInput = wrapper.find('input[type="number"]');
    expect(numberInput.exists()).toBe(true);

    const checkbox = wrapper.find('input[type="checkbox"]');
    expect(checkbox.exists()).toBe(true);
  });

  it('toggles between form and raw mode', async () => {
    const wrapper = mount(TemplateParamForm, {
      props: {
        parameters: mockParams,
        values: {},
        templateName: 'Test Template',
      },
    });

    // Initially in form mode
    expect(wrapper.find('input[type="text"]').exists()).toBe(true);
    expect(wrapper.text()).toContain('Raw Markdown');

    // Click toggle button
    const toggleBtn = wrapper.find('button');
    await toggleBtn.trigger('click');

    // Now in raw mode - form fields should be hidden
    expect(wrapper.find('input[type="text"]').exists()).toBe(false);
    expect(wrapper.text()).toContain('Form');

    // Click back
    await toggleBtn.trigger('click');
    expect(wrapper.find('input[type="text"]').exists()).toBe(true);
  });

  it('emits apply with current values', async () => {
    const wrapper = mount(TemplateParamForm, {
      props: {
        parameters: mockParams,
        values: {},
        templateName: 'Test Template',
      },
    });

    // Fill the text input
    const textInput = wrapper.find('input[type="text"]');
    await textInput.setValue('My Title');

    // Click apply button
    const applyBtn = wrapper.findAll('button').find(
      (b) => b.text() === 'Apply Template',
    )!;
    await applyBtn.trigger('click');

    const emitted = wrapper.emitted('apply');
    expect(emitted).toBeTruthy();
    expect(emitted![0][0]).toHaveProperty('title', 'My Title');
  });

  it('shows default values from parameter definitions', () => {
    const paramsWithDefaults: TemplateParameter[] = [
      {
        name: 'heading',
        type: 'string',
        description: 'Page heading',
        required: true,
        defaultValue: 'Welcome',
      },
      {
        name: 'columns',
        type: 'number',
        description: 'Number of columns',
        required: false,
        defaultValue: '3',
      },
      {
        name: 'showNav',
        type: 'boolean',
        description: 'Show navigation',
        required: false,
        defaultValue: 'true',
      },
    ];

    const wrapper = mount(TemplateParamForm, {
      props: {
        parameters: paramsWithDefaults,
        values: {},
        templateName: 'Defaults Template',
      },
    });

    const textInput = wrapper.find('input[type="text"]');
    expect((textInput.element as HTMLInputElement).value).toBe('Welcome');

    const numberInput = wrapper.find('input[type="number"]');
    expect((numberInput.element as HTMLInputElement).value).toBe('3');

    const checkbox = wrapper.find('input[type="checkbox"]');
    expect((checkbox.element as HTMLInputElement).checked).toBe(true);
  });
});
