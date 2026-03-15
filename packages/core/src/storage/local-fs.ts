/**
 * LocalFS StorageAdapter implementation.
 *
 * Maps all file operations to the local filesystem.
 * Presentations are stored at: basePath/<presId>/
 * Assets are stored at: basePath/<presId>/assets/
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import type { StorageAdapter } from './adapter';
import { ASSET_URL_PREFIX } from './adapter';

export class LocalFSAdapter implements StorageAdapter {
  constructor(private readonly basePath: string) {}

  /** Get the base directory for a presentation */
  getPresPath(presId: string): string {
    return path.join(this.basePath, presId);
  }

  /** Write content to a file, creating directories as needed */
  async writeFile(presId: string, relativePath: string, content: string): Promise<void> {
    const fullPath = path.join(this.basePath, presId, relativePath);
    const dir = path.dirname(fullPath);
    await fs.mkdir(dir, { recursive: true });
    await fs.writeFile(fullPath, content, 'utf-8');
  }

  /** Read file content. Throws if file does not exist. */
  async readFile(presId: string, relativePath: string): Promise<string> {
    const fullPath = path.join(this.basePath, presId, relativePath);
    return fs.readFile(fullPath, 'utf-8');
  }

  /** Delete a file. No error if file is missing. */
  async deleteFile(presId: string, relativePath: string): Promise<void> {
    const fullPath = path.join(this.basePath, presId, relativePath);
    try {
      await fs.unlink(fullPath);
    } catch (err: any) {
      // Ignore ENOENT (file not found) - no error if missing
      if (err.code !== 'ENOENT') {
        throw err;
      }
    }
  }

  /** Check if a file exists */
  async exists(presId: string, relativePath: string): Promise<boolean> {
    const fullPath = path.join(this.basePath, presId, relativePath);
    try {
      await fs.access(fullPath);
      return true;
    } catch {
      return false;
    }
  }

  /** List files in a directory. Returns empty array if directory is missing. */
  async listFiles(presId: string, directory: string): Promise<string[]> {
    const dirPath = path.join(this.basePath, presId, directory);
    try {
      const entries = await fs.readdir(dirPath);
      return entries;
    } catch (err: any) {
      // Return empty array for missing directories
      if (err.code === 'ENOENT') {
        return [];
      }
      throw err;
    }
  }

  /**
   * Resolve a canonical asset URL to a filesystem path.
   *
   * /@tedify-assets/<presId>/images/hero.png
   *   -> basePath/<presId>/assets/images/hero.png
   *
   * Non-asset URLs are returned unchanged.
   */
  resolveAssetUrl(presId: string, assetRef: string): string {
    if (!assetRef.startsWith(ASSET_URL_PREFIX)) {
      return assetRef;
    }

    // Strip the prefix: "/@tedify-assets/" -> ""
    const withoutPrefix = assetRef.slice(ASSET_URL_PREFIX.length);

    // Strip the presId part: "test-pres-123/images/hero.png" -> "images/hero.png"
    const presPrefix = presId + '/';
    const remainder = withoutPrefix.startsWith(presPrefix)
      ? withoutPrefix.slice(presPrefix.length)
      : withoutPrefix;

    return path.join(this.basePath, presId, 'assets', remainder);
  }
}
