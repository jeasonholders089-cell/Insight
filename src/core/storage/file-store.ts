/**
 * File Store Service
 * Handles file storage operations for exports, cache, and temporary files
 */

import fs from 'fs';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';
import { config } from '../../config/env';
import { logger } from '../../config/logger';

/**
 * File metadata
 */
export interface FileMetadata {
  id: string;
  filename: string;
  filePath: string;
  size: number;
  mimeType: string;
  createdAt: Date;
}

/**
 * File store service class
 */
export class FileStoreService {
  private exportsDir: string;
  private cacheDir: string;
  private tempDir: string;

  constructor() {
    this.exportsDir = config.directories.exports;
    this.cacheDir = config.directories.cache;
    this.tempDir = config.directories.temp;

    this.ensureDirectories();
  }

  /**
   * Ensure all required directories exist
   */
  private ensureDirectories(): void {
    [this.exportsDir, this.cacheDir, this.tempDir].forEach(dir => {
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
        logger.info('Directory created', { dir });
      }
    });
  }

  /**
   * Save data to a file in the exports directory
   * @param filename - Name of the file
   * @param data - Data to write (string or Buffer)
   * @param subdirectory - Optional subdirectory within exports
   * @returns Full path to saved file
   */
  async saveExport(
    filename: string,
    data: string | Buffer,
    subdirectory?: string
  ): Promise<string> {
    const targetDir = subdirectory
      ? path.join(this.exportsDir, subdirectory)
      : this.exportsDir;

    if (!fs.existsSync(targetDir)) {
      fs.mkdirSync(targetDir, { recursive: true });
    }

    const filePath = path.join(targetDir, filename);
    fs.writeFileSync(filePath, data);

    logger.info('File exported', { filename, path: filePath });
    return filePath;
  }

  /**
   * Save JSON data to a file
   * @param filename - Name of the file
   * @param data - Object to stringify and save
   * @param subdirectory - Optional subdirectory
   * @returns Full path to saved file
   */
  async saveJson(
    filename: string,
    data: any,
    subdirectory?: string
  ): Promise<string> {
    return this.saveExport(filename, JSON.stringify(data, null, 2), subdirectory);
  }

  /**
   * Read a file from the exports directory
   * @param filename - Name of the file
   * @param subdirectory - Optional subdirectory
   * @returns File content as Buffer
   */
  readExport(filename: string, subdirectory?: string): Buffer {
    const targetDir = subdirectory
      ? path.join(this.exportsDir, subdirectory)
      : this.exportsDir;

    const filePath = path.join(targetDir, filename);

    if (!fs.existsSync(filePath)) {
      throw new Error(`File not found: ${filePath}`);
    }

    return fs.readFileSync(filePath);
  }

  /**
   * Read JSON file
   * @param filename - Name of the file
   * @param subdirectory - Optional subdirectory
   * @returns Parsed JSON object
   */
  readJson(filename: string, subdirectory?: string): any {
    const content = this.readExport(filename, subdirectory);
    return JSON.parse(content.toString());
  }

  /**
   * Delete a file from the exports directory
   * @param filename - Name of the file
   * @param subdirectory - Optional subdirectory
   */
  deleteExport(filename: string, subdirectory?: string): void {
    const targetDir = subdirectory
      ? path.join(this.exportsDir, subdirectory)
      : this.exportsDir;

    const filePath = path.join(targetDir, filename);

    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
      logger.info('File deleted', { filename, path: filePath });
    }
  }

  /**
   * List all files in the exports directory
   * @param subdirectory - Optional subdirectory
   * @returns Array of file metadata
   */
  listExports(subdirectory?: string): FileMetadata[] {
    const targetDir = subdirectory
      ? path.join(this.exportsDir, subdirectory)
      : this.exportsDir;

    if (!fs.existsSync(targetDir)) {
      return [];
    }

    const files = fs.readdirSync(targetDir);
    const metadata: FileMetadata[] = [];

    for (const file of files) {
      const filePath = path.join(targetDir, file);
      const stats = fs.statSync(filePath);

      metadata.push({
        id: uuidv4(),
        filename: file,
        filePath,
        size: stats.size,
        mimeType: this.getMimeType(file),
        createdAt: stats.birthtime,
      });
    }

    return metadata.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  /**
   * Save data to cache
   * @param key - Cache key
   * @param data - Data to cache
   * @param ttl - Time to live in seconds (optional, uses default if not provided)
   */
  async saveCache(key: string, data: any, ttl?: number): Promise<void> {
    const cacheData = {
      key,
      data,
      expiresAt: Date.now() + (ttl || config.cache.ttl) * 1000,
    };

    const filePath = path.join(this.cacheDir, `${key}.json`);
    fs.writeFileSync(filePath, JSON.stringify(cacheData));

    logger.debug('Data cached', { key, ttl });
  }

  /**
   * Get data from cache
   * @param key - Cache key
   * @returns Cached data or null if not found or expired
   */
  getCache<T = any>(key: string): T | null {
    const filePath = path.join(this.cacheDir, `${key}.json`);

    if (!fs.existsSync(filePath)) {
      return null;
    }

    try {
      const content = fs.readFileSync(filePath, 'utf-8');
      const cacheData = JSON.parse(content);

      // Check if expired
      if (cacheData.expiresAt && Date.now() > cacheData.expiresAt) {
        fs.unlinkSync(filePath);
        logger.debug('Cache expired and removed', { key });
        return null;
      }

      logger.debug('Cache hit', { key });
      return cacheData.data as T;
    } catch (error) {
      logger.warn('Failed to read cache', { key, error: (error as Error).message });
      return null;
    }
  }

  /**
   * Clear cache entry
   * @param key - Cache key (or * for all)
   */
  clearCache(key?: string): void {
    if (key === '*') {
      // Clear all cache
      const files = fs.readdirSync(this.cacheDir);
      files.forEach(file => {
        fs.unlinkSync(path.join(this.cacheDir, file));
      });
      logger.info('All cache cleared');
    } else {
      const filePath = path.join(this.cacheDir, `${key}.json`);
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
        logger.debug('Cache cleared', { key });
      }
    }
  }

  /**
   * Create a temporary file
   * @param data - Data to write
   * @param extension - File extension
   * @returns Path to temporary file
   */
  createTempFile(data: string | Buffer, extension?: string): string {
    const filename = `${uuidv4()}${extension || ''}`;
    const filePath = path.join(this.tempDir, filename);

    fs.writeFileSync(filePath, data);

    logger.debug('Temp file created', { filename });
    return filePath;
  }

  /**
   * Delete a temporary file
   * @param filePath - Path to file (or filename)
   */
  deleteTempFile(filePath: string): void {
    const fullPath = path.isAbsolute(filePath)
      ? filePath
      : path.join(this.tempDir, path.basename(filePath));

    if (fs.existsSync(fullPath)) {
      fs.unlinkSync(fullPath);
      logger.debug('Temp file deleted', { path: fullPath });
    }
  }

  /**
   * Clear all temporary files
   */
  clearTempFiles(): void {
    const files = fs.readdirSync(this.tempDir);
    files.forEach(file => {
      fs.unlinkSync(path.join(this.tempDir, file));
    });
    logger.info('All temp files cleared');
  }

  /**
   * Get file size in human-readable format
   * @param filePath - Path to file
   * @returns Formatted size string
   */
  getFileSize(filePath: string): string {
    if (!fs.existsSync(filePath)) {
      return 'N/A';
    }

    const stats = fs.statSync(filePath);
    const bytes = stats.size;

    const units = ['B', 'KB', 'MB', 'GB'];
    let size = bytes;
    let unitIndex = 0;

    while (size >= 1024 && unitIndex < units.length - 1) {
      size /= 1024;
      unitIndex++;
    }

    return `${size.toFixed(2)} ${units[unitIndex]}`;
  }

  /**
   * Get directory size
   * @param dirPath - Path to directory
   * @returns Size in bytes
   */
  getDirectorySize(dirPath: string): number {
    if (!fs.existsSync(dirPath)) {
      return 0;
    }

    let totalSize = 0;

    const files = fs.readdirSync(dirPath);
    for (const file of files) {
      const filePath = path.join(dirPath, file);
      const stats = fs.statSync(filePath);

      if (stats.isDirectory()) {
        totalSize += this.getDirectorySize(filePath);
      } else {
        totalSize += stats.size;
      }
    }

    return totalSize;
  }

  /**
   * Clean up old exports
   * @param maxAgeDays - Maximum age in days
   */
  cleanupOldExports(maxAgeDays: number = 30): void {
    const now = Date.now();
    const maxAge = maxAgeDays * 24 * 60 * 60 * 1000;

    const cleanupDir = (dir: string) => {
      if (!fs.existsSync(dir)) return;

      const files = fs.readdirSync(dir);
      let deletedCount = 0;

      for (const file of files) {
        const filePath = path.join(dir, file);
        const stats = fs.statSync(filePath);

        if (stats.isFile() && now - stats.mtimeMs > maxAge) {
          fs.unlinkSync(filePath);
          deletedCount++;
        }
      }

      if (deletedCount > 0) {
        logger.info('Old exports cleaned up', { dir, deletedCount });
      }
    };

    cleanupDir(this.exportsDir);
  }

  /**
   * Get MIME type based on file extension
   * @param filename - File name
   * @returns MIME type string
   */
  private getMimeType(filename: string): string {
    const ext = path.extname(filename).toLowerCase();
    const mimeTypes: Record<string, string> = {
      '.pdf': 'application/pdf',
      '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      '.csv': 'text/csv',
      '.json': 'application/json',
      '.txt': 'text/plain',
      '.html': 'text/html',
      '.png': 'image/png',
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
    };

    return mimeTypes[ext] || 'application/octet-stream';
  }
}

/**
 * Singleton file store instance
 */
let fileStoreInstance: FileStoreService | null = null;

/**
 * Get file store instance (singleton)
 * @returns File store service instance
 */
export function getFileStore(): FileStoreService {
  if (!fileStoreInstance) {
    fileStoreInstance = new FileStoreService();
  }
  return fileStoreInstance;
}
