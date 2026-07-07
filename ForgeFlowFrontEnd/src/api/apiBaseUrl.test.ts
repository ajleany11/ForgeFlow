import { describe, expect, it } from 'vitest';

import { DEFAULT_API_BASE_URL, resolveApiBaseUrl } from './apiBaseUrl';

describe('resolveApiBaseUrl', () => {
  it('accepts a same-origin relative API base', () => {
    expect(resolveApiBaseUrl('/api')).toBe('/api');
  });

  it('retains absolute HTTP API bases', () => {
    expect(resolveApiBaseUrl('https://forgeflow.example/api')).toBe(
      'https://forgeflow.example/api',
    );
  });

  it('rejects protocol-relative and invalid values', () => {
    expect(resolveApiBaseUrl('//example.com/api')).toBe(DEFAULT_API_BASE_URL);
    expect(resolveApiBaseUrl('not a URL')).toBe(DEFAULT_API_BASE_URL);
  });
});
