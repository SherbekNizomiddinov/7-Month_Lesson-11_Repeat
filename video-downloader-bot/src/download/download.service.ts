import { Injectable } from '@nestjs/common';
import { YoutubeService } from './youtube.service';
import { InstagramService } from './instagram.service';
import { DownloadResult } from './interfaces/download-result.interface';

@Injectable()
export class DownloadService {
  constructor(
    private youtubeService: YoutubeService,
    private instagramService: InstagramService,
  ) {}

  async downloadMedia(url: string): Promise<DownloadResult> {
    return this.downloadMediaByType(url, 'video');
  }

  async downloadMediaByType(url: string, type: 'video' | 'audio'): Promise<DownloadResult> {
    console.log(`Download request: ${type} for ${url}`);

    // Tez URL tekshiruvi
    if (!url || url.length < 10) {
      throw new Error('Noto\'g\'ri link');
    }

    // URL ni tozalash
    const cleanedUrl = this.cleanUrl(url);

    if (this.isYouTubeUrl(cleanedUrl)) {
      console.log(`YouTube ${type} yuklash boshlandi...`);
      return await this.youtubeService.downloadMedia(cleanedUrl, type);
    } else if (this.isInstagramUrl(cleanedUrl)) {
      console.log(`Instagram ${type} yuklash boshlandi...`);
      
      if (type === 'audio') {
        // Instagram audio ni alohida yuklash
        try {
          return await this.instagramService.downloadAudio(cleanedUrl);
        } catch (audioError) {
          console.log('Instagram audio yuklash muvaffaqiyatsiz, video yuklanmoqda...');
          // Agar audio yuklab bo'lmasa, video ni yuklab berish
          const videoResult = await this.instagramService.downloadVideo(cleanedUrl);
          return {
            ...videoResult,
            title: 'Instagram Video (Audio mavjud emas)',
            audioPath: null
          };
        }
      } else {
        return await this.instagramService.downloadVideo(cleanedUrl);
      }
    } else {
      throw new Error('Noto\'g\'ri link. Faqat YouTube yoki Instagram linklarini qabul qilamiz.');
    }
  }

  private isYouTubeUrl(url: string): boolean {
    const youtubePatterns = [
      'youtube.com/watch',
      'youtu.be/',
      'youtube.com/shorts',
      'youtube.com/embed'
    ];
    return youtubePatterns.some(pattern => url.includes(pattern));
  }

  private isInstagramUrl(url: string): boolean {
    const instagramPatterns = [
      'instagram.com/p/',
      'instagram.com/reel/',
      'instagram.com/stories/',
      'instagram.com/tv/'
    ];
    return instagramPatterns.some(pattern => url.includes(pattern));
  }

  private cleanUrl(url: string): string {
    // HTTPS ga convert qilish
    if (url.startsWith('http://')) {
      url = url.replace('http://', 'https://');
    }
    
    // Instagram URL ni maxsus tozalash
    if (url.includes('instagram.com')) {
      try {
        const urlObj = new URL(url);
        // Faqat asosiy path ni olish
        const cleanInstagramUrl = `https://www.instagram.com${urlObj.pathname}/`;
        console.log(`Instagram URL cleaned: ${url} -> ${cleanInstagramUrl}`);
        return cleanInstagramUrl;
      } catch (error) {
        console.log('Instagram URL parse error, using basic cleaning');
        return url.split('?')[0].trim();
      }
    }
    
    return url.trim();
  }
}