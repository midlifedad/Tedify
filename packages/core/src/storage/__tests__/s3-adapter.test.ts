/**
 * S3Adapter unit tests.
 *
 * All AWS SDK calls are mocked -- no actual S3/R2 communication.
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { ASSET_URL_PREFIX } from '../adapter';

// ── Mock @aws-sdk/client-s3 ──────────────────────────────────────────────

const mockSend = vi.fn();

vi.mock('@aws-sdk/client-s3', () => {
  return {
    S3Client: vi.fn().mockImplementation(() => ({
      send: mockSend,
    })),
    PutObjectCommand: vi.fn().mockImplementation((params: any) => ({ ...params, _type: 'PutObject' })),
    GetObjectCommand: vi.fn().mockImplementation((params: any) => ({ ...params, _type: 'GetObject' })),
    DeleteObjectCommand: vi.fn().mockImplementation((params: any) => ({ ...params, _type: 'DeleteObject' })),
    HeadObjectCommand: vi.fn().mockImplementation((params: any) => ({ ...params, _type: 'HeadObject' })),
    ListObjectsV2Command: vi.fn().mockImplementation((params: any) => ({ ...params, _type: 'ListObjectsV2' })),
  };
});

// Import after mocks
import { S3Adapter } from '../s3';
import { S3Client } from '@aws-sdk/client-s3';

describe('S3Adapter', () => {
  let adapter: S3Adapter;
  const presId = 'test-pres-123';

  const config = {
    bucket: 'tedify-assets',
    accountId: 'abc123',
    accessKeyId: 'AKIATEST',
    secretAccessKey: 'secret123',
    publicUrl: 'https://cdn.example.com',
  };

  beforeEach(() => {
    vi.clearAllMocks();
    adapter = new S3Adapter(config);
  });

  describe('constructor', () => {
    it('creates S3Client with R2 endpoint', () => {
      expect(S3Client).toHaveBeenCalledWith(
        expect.objectContaining({
          region: 'auto',
          endpoint: `https://${config.accountId}.r2.cloudflarestorage.com`,
        })
      );
    });

    it('uses r2.dev URL when publicUrl not provided', () => {
      const noUrlAdapter = new S3Adapter({
        bucket: 'my-bucket',
        accountId: 'xyz',
        accessKeyId: 'key',
        secretAccessKey: 'secret',
      });
      // The adapter should default to https://my-bucket.r2.dev
      expect(noUrlAdapter).toBeDefined();
    });
  });

  describe('getPresPath', () => {
    it('returns presentations/{presId}', () => {
      expect(adapter.getPresPath(presId)).toBe(`presentations/${presId}`);
    });
  });

  describe('writeFile', () => {
    it('calls PutObjectCommand with correct params', async () => {
      mockSend.mockResolvedValueOnce({});

      await adapter.writeFile(presId, 'slides/001.md', '# Hello');

      expect(mockSend).toHaveBeenCalledWith(
        expect.objectContaining({
          Bucket: config.bucket,
          Key: `presentations/${presId}/slides/001.md`,
          Body: '# Hello',
          ContentType: 'text/markdown; charset=utf-8',
        })
      );
    });
  });

  describe('readFile', () => {
    it('calls GetObjectCommand and returns body as string', async () => {
      mockSend.mockResolvedValueOnce({
        Body: {
          transformToString: vi.fn().mockResolvedValueOnce('# Content'),
        },
      });

      const result = await adapter.readFile(presId, 'test.md');
      expect(result).toBe('# Content');
      expect(mockSend).toHaveBeenCalledWith(
        expect.objectContaining({
          Bucket: config.bucket,
          Key: `presentations/${presId}/test.md`,
        })
      );
    });
  });

  describe('deleteFile', () => {
    it('calls DeleteObjectCommand', async () => {
      mockSend.mockResolvedValueOnce({});

      await adapter.deleteFile(presId, 'old.md');

      expect(mockSend).toHaveBeenCalledWith(
        expect.objectContaining({
          Bucket: config.bucket,
          Key: `presentations/${presId}/old.md`,
        })
      );
    });

    it('does not throw on NoSuchKey error', async () => {
      const err = new Error('NoSuchKey');
      err.name = 'NoSuchKey';
      mockSend.mockRejectedValueOnce(err);

      await expect(
        adapter.deleteFile(presId, 'already-gone.md')
      ).resolves.not.toThrow();
    });
  });

  describe('exists', () => {
    it('returns true when HeadObjectCommand succeeds', async () => {
      mockSend.mockResolvedValueOnce({});

      const result = await adapter.exists(presId, 'exists.md');
      expect(result).toBe(true);
    });

    it('returns false on NotFound error', async () => {
      const err = new Error('NotFound');
      err.name = 'NotFound';
      mockSend.mockRejectedValueOnce(err);

      const result = await adapter.exists(presId, 'nope.md');
      expect(result).toBe(false);
    });
  });

  describe('listFiles', () => {
    it('returns file names with prefix stripped', async () => {
      mockSend.mockResolvedValueOnce({
        Contents: [
          { Key: `presentations/${presId}/slides/001.md` },
          { Key: `presentations/${presId}/slides/002.md` },
          { Key: `presentations/${presId}/slides/003.md` },
        ],
      });

      const result = await adapter.listFiles(presId, 'slides');
      expect(result).toEqual(['001.md', '002.md', '003.md']);
    });

    it('returns empty array when no Contents in response', async () => {
      mockSend.mockResolvedValueOnce({});

      const result = await adapter.listFiles(presId, 'empty');
      expect(result).toEqual([]);
    });

    it('uses correct Prefix in ListObjectsV2Command', async () => {
      mockSend.mockResolvedValueOnce({});

      await adapter.listFiles(presId, 'slides');

      expect(mockSend).toHaveBeenCalledWith(
        expect.objectContaining({
          Bucket: config.bucket,
          Prefix: `presentations/${presId}/slides/`,
        })
      );
    });
  });

  describe('resolveAssetUrl', () => {
    it('converts asset URLs to full R2 public HTTPS URLs', () => {
      const assetRef = `${ASSET_URL_PREFIX}${presId}/images/hero.png`;
      const result = adapter.resolveAssetUrl(presId, assetRef);
      expect(result).toBe(
        `${config.publicUrl}/presentations/${presId}/assets/images/hero.png`
      );
    });

    it('returns non-asset URLs unchanged', () => {
      const url = 'https://example.com/image.png';
      expect(adapter.resolveAssetUrl(presId, url)).toBe(url);
    });

    it('uses default r2.dev URL when publicUrl not provided', () => {
      const noUrlAdapter = new S3Adapter({
        bucket: 'my-bucket',
        accountId: 'xyz',
        accessKeyId: 'key',
        secretAccessKey: 'secret',
      });
      const assetRef = `${ASSET_URL_PREFIX}pres-1/images/hero.png`;
      const result = noUrlAdapter.resolveAssetUrl('pres-1', assetRef);
      expect(result).toBe(
        'https://my-bucket.r2.dev/presentations/pres-1/assets/images/hero.png'
      );
    });
  });
});
