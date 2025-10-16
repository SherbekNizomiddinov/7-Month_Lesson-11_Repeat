import { Injectable } from '@nestjs/common';
import { DownloadResult } from './interfaces/download-result.interface';
import { FileManagementService } from '../file-managment/file-managment.service';
import * as path from 'path';
import { exec } from 'child_process';
import { promisify } from 'util';
import * as fs from 'fs';

const execAsync = promisify(exec);

@Injectable()
export class YoutubeService {
  constructor(private fileManagementService: FileManagementService) {}

  async downloadMedia(url: string, type: 'video' | 'audio'): Promise<DownloadResult> {
    try {
      console.log(`=== Starting YouTube ${type.toUpperCase()} download ===`);
      
      const cleanUrl = this.cleanYouTubeUrl(url);
      const storagePath = await this.fileManagementService.getStoragePath();

      // Title ni olish
      const title = await this.getVideoTitle(cleanUrl);
      const safeTitle = this.sanitizeFileName(title);
      const timestamp = Date.now();

      let videoPath: string | null = null;
      let audioPath: string | null = null;

      if (type === 'video') {
        videoPath = path.join(storagePath, `youtube_${timestamp}_${safeTitle}.mp4`);
        await this.downloadVideo(cleanUrl, videoPath);
        
        // FAYL HAJMINI TEKSHRISH
        if (!this.isFileValid(videoPath)) {
          throw new Error('Yuklangan video fayli bo\'sh yoki hajmi 0 byte');
        }
      } else {
        audioPath = path.join(storagePath, `youtube_${timestamp}_${safeTitle}.mp3`);
        await this.downloadAudio(cleanUrl, audioPath);
        
        // FAYL HAJMINI TEKSHRISH
        if (!this.isFileValid(audioPath)) {
          throw new Error('Yuklangan audio fayli bo\'sh yoki hajmi 0 byte');
        }
      }

      console.log(`=== YouTube ${type.toUpperCase()} download COMPLETED ===`);

      return {
        platform: 'youtube',
        title: title,
        videoPath: videoPath,
        audioPath: audioPath,
        success: true,
      };

    } catch (error) {
      console.error(`=== YouTube ${type.toUpperCase()} download FAILED ===`);
      console.error('Error details:', error);
      throw new Error(`YouTube ${type} yuklashda xatolik: ${error.message}`);
    }
  }

  private async downloadVideo(url: string, outputPath: string): Promise<void> {
    console.log('Starting YouTube video download...');
    
    // Video uchun optimal formatlar ketma-ketligi
    const videoCommands = [
      // 1. Eng yaxshi format (720p gacha) + merge
      `yt-dlp -f "bestvideo[height<=720]+bestaudio" --merge-output-format mp4 --no-warnings -o "${outputPath}" "${url}"`,
      
      // 2. Eng yaxshi format
      `yt-dlp -f "best[height<=720]" --no-warnings -o "${outputPath}" "${url}"`,
      
      // 3. MP4 format
      `yt-dlp -f "mp4" --no-warnings -o "${outputPath}" "${url}"`,
      
      // 4. Har qanday format
      `yt-dlp -f "best" --no-warnings -o "${outputPath}" "${url}"`
    ];

    let lastError;

    for (const command of videoCommands) {
      try {
        console.log('Trying video command:', command);
        await execAsync(command, { 
          timeout: 120000, // 2 minut
          maxBuffer: 10 * 1024 * 1024 // 10MB
        });
        
        // Download dan keyin fayl hajmini tekshirish
        if (this.isFileValid(outputPath)) {
          console.log('YouTube video download completed successfully');
          return;
        } else {
          console.log('Video file is empty, trying next command...');
          continue;
        }
      } catch (error) {
        console.log('Video command failed:', error.message);
        lastError = error;
        continue;
      }
    }

    throw new Error(`YouTube video yuklash muvaffaqiyatsiz: ${lastError?.message}`);
  }

  private async downloadAudio(url: string, outputPath: string): Promise<void> {
    console.log('Starting YouTube audio download...');
    
    // Audio uchun optimal formatlar ketma-ketligi
    const audioCommands = [
      // 1. Eng yaxshi audio + MP3 conversion
      `yt-dlp -f "bestaudio" --extract-audio --audio-format mp3 --audio-quality 0 --no-warnings -o "${outputPath}" "${url}"`,
      
      // 2. Audio extract
      `yt-dlp -x --audio-format mp3 --audio-quality 0 --no-warnings -o "${outputPath}" "${url}"`,
      
      // 3. Oddiy audio
      `yt-dlp -f "bestaudio" --no-warnings -o "${outputPath}" "${url}"`
    ];

    let lastError;

    for (const command of audioCommands) {
      try {
        console.log('Trying audio command:', command);
        await execAsync(command, { 
          timeout: 120000, // 2 minut
          maxBuffer: 10 * 1024 * 1024 // 10MB
        });
        
        // Download dan keyin fayl hajmini tekshirish
        if (this.isFileValid(outputPath)) {
          console.log('YouTube audio download completed successfully');
          return;
        } else {
          console.log('Audio file is empty, trying next command...');
          continue;
        }
      } catch (error) {
        console.log('Audio command failed:', error.message);
        lastError = error;
        continue;
      }
    }

    throw new Error(`YouTube audio yuklash muvaffaqiyatsiz: ${lastError?.message}`);
  }

  // YANGI: Fayl hajmini tekshirish metod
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

  private async getVideoTitle(url: string): Promise<string> {
    try {
      const { stdout } = await execAsync(`yt-dlp --get-title --no-warnings "${url}"`, { 
        timeout: 15000 // 15 sekund
      });
      const title = stdout.trim();
      return title || 'YouTube Video';
    } catch (error) {
      console.log('Title olishda xatolik, default title ishlatiladi');
      return 'YouTube Video';
    }
  }

  private cleanYouTubeUrl(url: string): string {
    // URL ni tozalash va standartlashtirish
    try {
      if (url.includes('youtu.be')) {
        const videoId = url.split('/').pop()?.split('?')[0];
        if (videoId) {
          return `https://www.youtube.com/watch?v=${videoId}`;
        }
      }
      
      // Boshqa parametrlarni saqlab qolish
      return url.trim();
    } catch (error) {
      return url.split('?')[0].trim();
    }
  }

  private sanitizeFileName(name: string): string {
    return name
      .replace(/[^a-z0-9\s_-]/gi, '') // Faqat allowed belgilar
      .replace(/\s+/g, '_')
      .substring(0, 50);
  }
}