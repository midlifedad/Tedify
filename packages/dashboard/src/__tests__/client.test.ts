import { describe, it, expect, vi, beforeEach } from 'vitest';
import { apiGet, apiPost, apiPatch, apiPut, apiDelete } from '../api/client.js';

const mockFetch = vi.fn();
globalThis.fetch = mockFetch;

beforeEach(() => {
  mockFetch.mockReset();
});

describe('apiGet', () => {
  it('unwraps ok response', async () => {
    mockFetch.mockResolvedValueOnce({
      json: () => Promise.resolve({ ok: true, data: [1, 2, 3] }),
    });

    const result = await apiGet('/presentations');
    expect(result).toEqual([1, 2, 3]);
    expect(mockFetch).toHaveBeenCalledWith('/api/presentations', undefined);
  });

  it('throws on error response', async () => {
    mockFetch.mockResolvedValueOnce({
      json: () => Promise.resolve({ ok: false, error: 'Not found' }),
    });

    await expect(apiGet('/presentations/123')).rejects.toThrow('Not found');
  });
});

describe('apiPost', () => {
  it('sends JSON body', async () => {
    mockFetch.mockResolvedValueOnce({
      json: () => Promise.resolve({ ok: true, data: { id: '1', title: 'Test' } }),
    });

    const result = await apiPost('/presentations', { title: 'Test' });
    expect(result).toEqual({ id: '1', title: 'Test' });
    expect(mockFetch).toHaveBeenCalledWith('/api/presentations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Test' }),
    });
  });
});

describe('apiPatch', () => {
  it('sends PATCH with JSON body', async () => {
    mockFetch.mockResolvedValueOnce({
      json: () => Promise.resolve({ ok: true, data: { id: '1', title: 'Updated' } }),
    });

    await apiPatch('/presentations/1', { title: 'Updated' });
    expect(mockFetch).toHaveBeenCalledWith('/api/presentations/1', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Updated' }),
    });
  });
});

describe('apiPut', () => {
  it('sends PUT with JSON body', async () => {
    mockFetch.mockResolvedValueOnce({
      json: () => Promise.resolve({ ok: true, data: { reordered: true } }),
    });

    await apiPut('/presentations/1/slides/reorder', { slideIds: ['a', 'b'] });
    expect(mockFetch).toHaveBeenCalledWith('/api/presentations/1/slides/reorder', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ slideIds: ['a', 'b'] }),
    });
  });
});

describe('apiDelete', () => {
  it('calls with DELETE method', async () => {
    mockFetch.mockResolvedValueOnce({
      json: () => Promise.resolve({ ok: true, data: { deleted: true } }),
    });

    const result = await apiDelete('/presentations/1');
    expect(result).toEqual({ deleted: true });
    expect(mockFetch).toHaveBeenCalledWith('/api/presentations/1', {
      method: 'DELETE',
    });
  });
});
