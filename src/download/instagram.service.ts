import { Injectable } from '@nestjs/common';
import { DownloadResult } from './interfaces/download-result.interface';
import { FileManagementService } from '../file-managment/file-managment.service';
import * as path from 'path';
import { exec } from 'child_process';
import { promisify } from 'util';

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
      } else {
        audioPath = path.join(storagePath, `instagram_${timestamp}.mp3`);
        await this.downloadWithYtDlp(cleanUrl, audioPath, type);
      }

      // Fayl mavjudligini tekshirish
      const fs = require('fs');
      const finalVideoPath = videoPath && fs.existsSync(videoPath) ? videoPath : null;
      const finalAudioPath = audioPath && fs.existsSync(audioPath) ? audioPath : null;

      if ((type === 'video' && !finalVideoPath) || (type === 'audio' && !finalAudioPath)) {
        throw new Error('Instagram fayl yuklanmadi');
      }

      console.log(`=== Instagram ${type.toUpperCase()} download COMPLETED ===`);

      return {
        platform: 'instagram',
        title: `Instagram ${type === 'video' ? 'Video' : 'Audio'}`,
        videoPath: finalVideoPath,
        audioPath: finalAudioPath,
        success: true,
      };

    } catch (error) {
      console.error(`=== Instagram ${type.toUpperCase()} download FAILED ===`);
      throw new Error(`Instagram ${type} yuklashda xatolik: ${error.message}`);
    }
  }

  private async downloadWithYtDlp(url: string, outputPath: string, type: 'video' | 'audio'): Promise<void> {
    const commands = type === 'video' ? [
      // VIDEO COMMANDS
      `yt-dlp -f "best" --no-warnings --no-playlist --socket-timeout 30 -o "${outputPath}" "${url}"`,
      `yt-dlp -f "mp4" --no-warnings --socket-timeout 30 -o "${outputPath}" "${url}"`,
      `yt-dlp -f "best[height<=720]" --no-warnings -o "${outputPath}" "${url}"`
    ] : [
      // AUDIO COMMANDS - video ni yuklab, audio ni ajratish
      `yt-dlp -f "bestaudio" --extract-audio --audio-format mp3 --no-warnings -o "${outputPath}" "${url}"`,
      `yt-dlp -x --audio-format mp3 --audio-quality 0 --no-warnings -o "${outputPath}" "${url}"`,
      `yt-dlp -f "best" --extract-audio --audio-format mp3 --no-warnings -o "${outputPath}" "${url}"`
    ];

    let lastError;

    for (const command of commands) {
      try {
        console.log(`Trying Instagram ${type} command: ${command}`);
        await execAsync(command, { 
          timeout: 120000, // 2 minut
          maxBuffer: 10 * 1024 * 1024 // 10MB
        });
        console.log(`Instagram ${type} download completed`);
        return;
      } catch (error) {
        console.log(`Instagram ${type} command failed: ${error.message}`);
        lastError = error;
        continue;
      }
    }

    throw new Error(`Instagram ${type} yuklash muvaffaqiyatsiz: ${lastError?.message}`);
  }

  private cleanInstagramUrl(url: string): string {
    try {
      const urlObj = new URL(url);
      // Faqat asosiy path ni olish
      return `https://www.instagram.com${urlObj.pathname}/`;
    } catch (error) {
      // Agar URL noto'g'ri bo'lsa, oddiy tozalash
      return url.split('?')[0].trim();
    }
  }
}