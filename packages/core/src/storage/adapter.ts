/**
 * StorageAdapter interface for Tedify.
 *
 * Abstracts all file I/O so the same operations work with local
 * filesystem (LocalFS) and cloud S3 (Phase 7).
 *
 * Per research Pattern 3: Never use `fs` directly in operations code.
 * All file operations go through this interface.
 */

/** Canonical URL prefix for asset references in Markdown */
export const ASSET_URL_PREFIX = '/@tedify-assets/';

/**
 * Storage abstraction interface.
 *
 * All paths are relative to the presentation's base directory.
 * Implementations handle mapping to the actual filesystem or cloud storage.
 */
export interface StorageAdapter {
  /** Write content to a file path relative to presentation directory */
  writeFile(presId: string, relativePath: string, content: string): Promise<void>;

  /** Read file content. Throws if file does not exist. */
  readFile(presId: string, relativePath: string): Promise<string>;

  /** Delete a file. No error if file is missing. */
  deleteFile(presId: string, relativePath: string): Promise<void>;

  /** Check if a file exists */
  exists(presId: string, relativePath: string): Promise<boolean>;

  /** List files in a directory. Returns empty array if directory is missing. */
  listFiles(presId: string, directory: string): Promise<string[]>;

  /**
   * Resolve a canonical asset URL to an actual path/URL.
   *
   * If assetRef starts with ASSET_URL_PREFIX, strips it and resolves
   * to the storage-specific path. Otherwise returns assetRef unchanged.
   */
  resolveAssetUrl(presId: string, assetRef: string): string;

  /** Get the base path for a presentation */
  getPresPath(presId: string): string;
}
