import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { LocalFSAdapter } from '../local-fs';
import { ASSET_URL_PREFIX } from '../adapter';

let tmpDir: string;
let adapter: LocalFSAdapter;

beforeEach(async () => {
  tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'tedify-test-'));
  adapter = new LocalFSAdapter(tmpDir);
});

afterEach(async () => {
  await fs.rm(tmpDir, { recursive: true, force: true });
});

describe('ASSET_URL_PREFIX', () => {
  it('equals /@tedify-assets/', () => {
    expect(ASSET_URL_PREFIX).toBe('/@tedify-assets/');
  });
});

describe('LocalFSAdapter', () => {
  const presId = 'test-pres-123';

  describe('getPresPath', () => {
    it('returns the correct presentation directory', () => {
      const result = adapter.getPresPath(presId);
      expect(result).toBe(path.join(tmpDir, presId));
    });
  });

  describe('writeFile', () => {
    it('creates a file at the correct path', async () => {
      await adapter.writeFile(presId, 'slides/001.md', '# Hello');

      const filePath = path.join(tmpDir, presId, 'slides', '001.md');
      const content = await fs.readFile(filePath, 'utf-8');
      expect(content).toBe('# Hello');
    });

    it('creates nested directories as needed', async () => {
      await adapter.writeFile(presId, 'deep/nested/dir/file.md', 'content');

      const filePath = path.join(tmpDir, presId, 'deep', 'nested', 'dir', 'file.md');
      const content = await fs.readFile(filePath, 'utf-8');
      expect(content).toBe('content');
    });
  });

  describe('readFile', () => {
    it('returns the written content', async () => {
      await adapter.writeFile(presId, 'test.md', '# Test Content');

      const content = await adapter.readFile(presId, 'test.md');
      expect(content).toBe('# Test Content');
    });

    it('throws if file does not exist', async () => {
      await expect(
        adapter.readFile(presId, 'nonexistent.md')
      ).rejects.toThrow();
    });
  });

  describe('deleteFile', () => {
    it('removes the file', async () => {
      await adapter.writeFile(presId, 'to-delete.md', 'bye');
      await adapter.deleteFile(presId, 'to-delete.md');

      const exists = await adapter.exists(presId, 'to-delete.md');
      expect(exists).toBe(false);
    });

    it('does not throw if file is missing', async () => {
      await expect(
        adapter.deleteFile(presId, 'already-gone.md')
      ).resolves.not.toThrow();
    });
  });

  describe('exists', () => {
    it('returns true for existing file', async () => {
      await adapter.writeFile(presId, 'exists.md', 'yes');

      const result = await adapter.exists(presId, 'exists.md');
      expect(result).toBe(true);
    });

    it('returns false for missing file', async () => {
      const result = await adapter.exists(presId, 'nope.md');
      expect(result).toBe(false);
    });
  });

  describe('listFiles', () => {
    it('returns filenames in a directory', async () => {
      await adapter.writeFile(presId, 'slides/001.md', 'slide 1');
      await adapter.writeFile(presId, 'slides/002.md', 'slide 2');
      await adapter.writeFile(presId, 'slides/003.md', 'slide 3');

      const files = await adapter.listFiles(presId, 'slides');
      expect(files.sort()).toEqual(['001.md', '002.md', '003.md']);
    });

    it('returns empty array for missing directory', async () => {
      const files = await adapter.listFiles(presId, 'nonexistent');
      expect(files).toEqual([]);
    });
  });

  describe('resolveAssetUrl', () => {
    it('maps /@tedify-assets/presId/file.png to filesystem path', () => {
      const assetRef = `${ASSET_URL_PREFIX}${presId}/images/hero.png`;
      const result = adapter.resolveAssetUrl(presId, assetRef);
      expect(result).toBe(
        path.join(tmpDir, presId, 'assets', 'images', 'hero.png')
      );
    });

    it('returns non-asset URLs unchanged', () => {
      const externalUrl = 'https://example.com/image.png';
      const result = adapter.resolveAssetUrl(presId, externalUrl);
      expect(result).toBe(externalUrl);
    });

    it('handles asset ref with just a filename', () => {
      const assetRef = `${ASSET_URL_PREFIX}${presId}/photo.jpg`;
      const result = adapter.resolveAssetUrl(presId, assetRef);
      expect(result).toBe(
        path.join(tmpDir, presId, 'assets', 'photo.jpg')
      );
    });
  });
});
