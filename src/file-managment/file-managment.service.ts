import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as fs from 'fs/promises';
import * as path from 'path';

@Injectable()
export class FileManagementService {
  constructor(private configService: ConfigService) {}

  async getStoragePath(): Promise<string> {
    const storagePath = this.configService.get('storage.path') || './downloads';
    
    try {
      await fs.access(storagePath);
    } catch {
      await fs.mkdir(storagePath, { recursive: true });
    }
    
    return storagePath;
  }

  async cleanupFiles(filePaths: (string | null)[]): Promise<void> {
    const cleanupPromises = filePaths
      .filter((filePath): filePath is string => filePath !== null)
      .map(async (filePath) => {
        try {
          await fs.unlink(filePath);
        } catch (error) {
          console.warn(`Faylni o'chirishda xatolik: ${filePath}`, error);
        }
      });

    await Promise.all(cleanupPromises);
  }

  async fileExists(filePath: string): Promise<boolean> {
    try {
      await fs.access(filePath);
      return true;
    } catch {
      return false;
    }
  }
}