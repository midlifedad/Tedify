/**
 * S3Adapter - StorageAdapter implementation for Cloudflare R2.
 *
 * Maps all file operations to S3-compatible API calls against
 * Cloudflare R2 object storage.
 *
 * Presentations are stored at: presentations/<presId>/
 * Assets are stored at: presentations/<presId>/assets/
 */

import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
  HeadObjectCommand,
  ListObjectsV2Command,
} from '@aws-sdk/client-s3';
import type { StorageAdapter } from './adapter';
import { ASSET_URL_PREFIX } from './adapter';

export interface S3AdapterConfig {
  /** R2 bucket name */
  bucket: string;
  /** Cloudflare account ID */
  accountId: string;
  /** R2 API access key ID */
  accessKeyId: string;
  /** R2 API secret access key */
  secretAccessKey: string;
  /** Public URL for the bucket (defaults to https://{bucket}.r2.dev) */
  publicUrl?: string;
}

export class S3Adapter implements StorageAdapter {
  private readonly client: S3Client;
  private readonly bucket: string;
  private readonly publicUrl: string;

  constructor(config: S3AdapterConfig) {
    this.bucket = config.bucket;
    this.publicUrl = config.publicUrl ?? `https://${config.bucket}.r2.dev`;

    this.client = new S3Client({
      region: 'auto',
      endpoint: `https://${config.accountId}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: config.accessKeyId,
        secretAccessKey: config.secretAccessKey,
      },
    });
  }

  /** Get the base S3 key prefix for a presentation */
  getPresPath(presId: string): string {
    return `presentations/${presId}`;
  }

  /** Write content to S3 with markdown content type */
  async writeFile(presId: string, relativePath: string, content: string): Promise<void> {
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: `presentations/${presId}/${relativePath}`,
        Body: content,
        ContentType: 'text/markdown; charset=utf-8',
      })
    );
  }

  /** Read file content from S3. Throws if key does not exist. */
  async readFile(presId: string, relativePath: string): Promise<string> {
    const response = await this.client.send(
      new GetObjectCommand({
        Bucket: this.bucket,
        Key: `presentations/${presId}/${relativePath}`,
      })
    );
    return response.Body!.transformToString('utf-8');
  }

  /** Delete a file from S3. No error if key is missing. */
  async deleteFile(presId: string, relativePath: string): Promise<void> {
    try {
      await this.client.send(
        new DeleteObjectCommand({
          Bucket: this.bucket,
          Key: `presentations/${presId}/${relativePath}`,
        })
      );
    } catch (err: any) {
      // Silently ignore NoSuchKey -- file already gone
      if (err.name !== 'NoSuchKey') {
        throw err;
      }
    }
  }

  /** Check if a file exists using HEAD (more efficient than GET) */
  async exists(presId: string, relativePath: string): Promise<boolean> {
    try {
      await this.client.send(
        new HeadObjectCommand({
          Bucket: this.bucket,
          Key: `presentations/${presId}/${relativePath}`,
        })
      );
      return true;
    } catch (err: any) {
      if (err.name === 'NotFound' || err.name === 'NoSuchKey') {
        return false;
      }
      throw err;
    }
  }

  /** List files in a directory. Returns file names with prefix stripped. */
  async listFiles(presId: string, directory: string): Promise<string[]> {
    const prefix = `presentations/${presId}/${directory}/`;
    const response = await this.client.send(
      new ListObjectsV2Command({
        Bucket: this.bucket,
        Prefix: prefix,
      })
    );

    if (!response.Contents) {
      return [];
    }

    return response.Contents.map((obj) => obj.Key!.slice(prefix.length));
  }

  /**
   * Resolve a canonical asset URL to a full R2 public HTTPS URL.
   *
   * /@tedify-assets/<presId>/images/hero.png
   *   -> {publicUrl}/presentations/<presId>/assets/images/hero.png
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

    return `${this.publicUrl}/presentations/${presId}/assets/${remainder}`;
  }
}
