import { Injectable } from '@nestjs/common';
import { DownloadResult } from './interfaces/download-result.interface';
import { FileManagementService } from '../file-managment/file-managment.service';
import * as path from 'path';
import { exec } from 'child_process';
import { promisify } from 'util';
import * as fs from 'fs';

const execAsync = promisify(exec);

@Injectable()
export class InstagramService {
  constructor(private fileManagementService: FileManagementService) {}

  async downloadVideo(url: string): Promise<DownloadResult> {
    return this.downloadMedia(url, 'video');
  }

  async downloadAudio(url: string): Promise<DownloadResult> {
    return this.downloadMedia(url, 'audio');
  }

  async downloadMedia(url: string, type: 'video' | 'audio'): Promise<DownloadResult> {
    try {
      console.log(`=== Starting Instagram ${type.toUpperCase()} download ===`);
      
      const cleanUrl = this.cleanInstagramUrl(url);
      const storagePath = await this.fileManagementService.getStoragePath();
      const timestamp = Date.now();

      let videoPath: string | null = null;
      let audioPath: string | null = null;

      if (type === 'video') {
        videoPath = path.join(storagePath, `instagram_${timestamp}.mp4`);
        await this.downloadWithYtDlp(cleanUrl, videoPath, type);
        
        // Fayl hajmini tekshirish
        if (!this.isFileValid(videoPath)) {
          throw new Error('Instagram video fayli bo\'sh yoki hajmi 0 byte');
        }
      } else {
        audioPath = path.join(storagePath, `instagram_${timestamp}.mp3`);
        await this.downloadWithYtDlp(cleanUrl, audioPath, type);
        
        // Fayl hajmini tekshirish
        if (!this.isFileValid(audioPath)) {
          throw new Error('Instagram audio fayli bo\'sh yoki hajmi 0 byte');
        }
      }

      console.log(`=== Instagram ${type.toUpperCase()} download COMPLETED ===`);

      return {
        platform: 'instagram',
        title: `Instagram ${type === 'video' ? 'Video' : 'Audio'}`,
        videoPath: videoPath,
        audioPath: audioPath,
        success: true,
      };

    } catch (error) {
      console.error(`=== Instagram ${type.toUpperCase()} download FAILED ===`);
      throw new Error(`Instagram ${type} yuklashda xatolik: ${error.message}`);
    }
  }

  private async downloadWithYtDlp(url: string, outputPath: string, type: 'video' | 'audio'): Promise<void> {
    const commands = type === 'video' ? [
      // VIDEO COMMANDS (ffmpeg siz)
      `yt-dlp -f "best" --no-warnings --no-playlist -o "${outputPath}" "${url}"`,
      `yt-dlp -f "mp4" --no-warnings -o "${outputPath}" "${url}"`,
      `yt-dlp -f "best[height<=720]" --no-warnings -o "${outputPath}" "${url}"`,
      `yt-dlp -f "worst" --no-warnings -o "${outputPath}" "${url}"` // Eng past sifat, lekin tez
    ] : [
      // AUDIO COMMANDS (FFMPEG SIZ - extract audio ishlatilmaydi)
      // 1. To'g'ridan-to'g'ri audio formatlarni yuklash
      `yt-dlp -f "bestaudio/best" --no-warnings -o "${outputPath}" "${url}"`,
      
      // 2. M4A formatini yuklash (Instagram da ko'p m4a audio bor)
      `yt-dlp -f "m4a" --no-warnings -o "${outputPath}" "${url}"`,
      
      // 3. Audio ni video sifatida yuklab, keyin fayl nomini o'zgartirish
      `yt-dlp -f "best[ext=m4a]" --no-warnings -o "${outputPath}" "${url}"`,
      
      // 4. Har qanday audio format
      `yt-dlp -f "ba" --no-warnings -o "${outputPath}" "${url}"`,
      
      // 5. Eng oxirgi urinish - video yuklab, audio path ni video ga aylantirish
      `yt-dlp -f "best" --no-warnings -o "${outputPath.replace('.mp3', '.mp4')}" "${url}"`
    ];

    let lastError;

    for (const command of commands) {
      try {
        console.log(`Trying Instagram ${type} command: ${command}`);
        await execAsync(command, { 
          timeout: 120000, // 2 minut
          maxBuffer: 10 * 1024 * 1024 // 10MB
        });
        
        // Audio uchun: agar oxirgi command ishlatilsa (video yuklansa), fayl nomini o'zgartirish
        if (type === 'audio' && command.includes(outputPath.replace('.mp3', '.mp4'))) {
          const videoPath = outputPath.replace('.mp3', '.mp4');
          if (fs.existsSync(videoPath)) {
            // Video faylini audio sifatida qaytarish
            fs.renameSync(videoPath, outputPath);
            console.log('Video file renamed as audio');
          }
        }
        
        // Download dan keyin fayl hajmini tekshirish
        if (this.isFileValid(outputPath)) {
          console.log(`Instagram ${type} download completed successfully`);
          return;
        } else {
          console.log(`Instagram ${type} file is empty, trying next command...`);
          continue;
        }
      } catch (error) {
        console.log(`Instagram ${type} command failed: ${error.message}`);
        lastError = error;
        continue;
      }
    }

    throw new Error(`Instagram ${type} yuklash muvaffaqiyatsiz: ${lastError?.message}`);
  }

  // Fayl hajmini tekshirish metod
  private isFileValid(filePath: string): boolean {
    try {
      if (!fs.existsSync(filePath)) {
        console.log(`File does not exist: ${filePath}`);
        return false;
      }
      
      const stats = fs.statSync(filePath);
      console.log(`File size: ${stats.size} bytes for ${filePath}`);
      
      // Fayl hajmi kamida 10KB bo'lishi kerak
      return stats.size > 10 * 1024;
    } catch (error) {
      console.log(`File check error: ${error.message}`);
      return false;
    }
  }

  private cleanInstagramUrl(url: string): string {
    try {
      const urlObj = new URL(url);
      // Faqat asosiy path ni olish, lekin ortiqcha slash larni olib tashlash
      let pathname = urlObj.pathname;
      if (pathname.endsWith('//')) {
        pathname = pathname.slice(0, -1);
      }
      return `https://www.instagram.com${pathname}/`;
    } catch (error) {
      // Agar URL noto'g'ri bo'lsa, oddiy tozalash
      return url.split('?')[0].trim().replace('///', '/');
    }
  }
}