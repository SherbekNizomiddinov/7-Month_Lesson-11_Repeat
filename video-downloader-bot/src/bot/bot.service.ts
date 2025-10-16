import { Injectable } from '@nestjs/common';
import { Telegraf, Context, Markup } from 'telegraf';
import { ConfigService } from '@nestjs/config';
import { DownloadService } from '../download/download.service';
import { DownloadRepository } from '../database/repositories/download.repository';
import { FileManagementService } from '../file-managment/file-managment.service';

@Injectable()
export class BotService {
  private bot: Telegraf;
  private userStates: Map<number, { url: string; type: string }> = new Map();

  constructor(
    private configService: ConfigService,
    private downloadService: DownloadService,
    private downloadRepository: DownloadRepository,
    private fileManagementService: FileManagementService,
  ) {
    this.bot = new Telegraf(this.configService.get('telegram.token') || '');
    this.setupHandlers();
  }

  private setupHandlers() {
    this.bot.start((ctx) => this.handleStart(ctx));
    this.bot.command('video', (ctx) => this.handleVideoCommand(ctx));
    this.bot.command('audio', (ctx) => this.handleAudioCommand(ctx));
    this.bot.on('text', (ctx) => this.handleMessage(ctx));

    // INLINE BUTTON HANDLER - callback_data formatini to'g'riladik
    this.bot.action(/^(video|audio)_(.+)$/, (ctx) => this.handleInlineButton(ctx));

    this.bot.launch().then(() => {
      console.log('Bot muvaffaqiyatli ishga tushdi');
    }).catch(error => {
      console.error('Bot ishga tushirishda xatolik:', error);
    });
  }

  private async handleStart(ctx: Context) {
    const menu = Markup.keyboard([
      ['🎥 Video Yuklash', '🎵 Audio Yuklash'],
      ['ℹ️ Yordam']
    ]).resize();

    await ctx.reply(
      'Salom! YouTube yoki Instagram linkini yuboring.\n' +
      'Quyidagi tugmalardan foydalanishingiz mumkin:\n\n' +
      '🎥 Video Yuklash - Video faylini yuklab olish uchun\n' +
      '🎵 Audio Yuklash - Audio faylini yuklab olish uchun\n' +
      'ℹ️ Yordam - Qo\'llanma',
      menu
    );
  }

  private async handleVideoCommand(ctx: Context) {
    this.userStates.set(ctx.from.id, { url: '', type: 'waiting_video_url' });
    await ctx.reply('YouTube yoki Instagram video linkini yuboring:');
  }

  private async handleAudioCommand(ctx: Context) {
    this.userStates.set(ctx.from.id, { url: '', type: 'waiting_audio_url' });
    await ctx.reply('YouTube yoki Instagram audio linkini yuboring:');
  }

  private async handleMessage(ctx: Context) {
    const message = (ctx.message as any)?.text;
    if (!message) return;

    const userId = ctx.from?.id;
    if (!userId) return;

    try {
      // Menu tugmalari tekshiruvi
      if (message === '🎥 Video Yuklash') {
        this.userStates.set(userId, { url: '', type: 'waiting_video_url' });
        await ctx.reply('YouTube yoki Instagram video linkini yuboring:');
        return;
      }

      if (message === '🎵 Audio Yuklash') {
        this.userStates.set(userId, { url: '', type: 'waiting_audio_url' });
        await ctx.reply('YouTube yoki Instagram audio linkini yuboring:');
        return;
      }

      if (message === 'ℹ️ Yordam') {
        await this.sendHelp(ctx);
        return;
      }

      // URL yuborilgan
      const userState = this.userStates.get(userId);

      if (userState && (userState.type === 'waiting_video_url' || userState.type === 'waiting_audio_url')) {
        // URL ni state ga saqlash va yuklash
        userState.url = message;
        await this.processDownload(ctx, message, userState.type);
      } else {
        // Agar state yo'q bo'lsa, video va audio yuklashni taklif qilish
        await this.showDownloadOptions(ctx, message);
      }

    } catch (error) {
      console.error('Handle message error:', error);
      await this.sendErrorMessage(ctx, error);
    }
  }

  private async handleInlineButton(ctx: any) {
    try {
      await ctx.answerCbQuery(); // Loading ni to'xtatish

      const callbackData = ctx.match[0];
      const type = ctx.match[1];
      const encodedUrl = ctx.match[2];
      
      // URL ni decode qilish
      const url = decodeURIComponent(encodedUrl);

      console.log(`Inline button: ${type} for ${url}`);

      // Darrov yuklash boshlansin
      const loadingMessage = type === 'video' ? '🎥 Video yuklanmoqda...' : '🎵 Audio yuklanmoqda...';
      await ctx.editMessageText(loadingMessage);

      const result = await this.downloadService.downloadMediaByType(url, type as 'video' | 'audio');

      // Tez yuborish
      if (type === 'video' && result.videoPath) {
        await ctx.replyWithVideo(
          { source: result.videoPath },
          {
            caption: `🎥 ${result.title || 'Instagram Video'}`,
            supports_streaming: true
          }
        );
      } else if (type === 'audio' && result.audioPath) {
        await ctx.replyWithAudio(
          { source: result.audioPath },
          {
            title: result.title || 'Audio',
            performer: result.platform || 'Social Media'
          }
        );
      } else {
        await ctx.reply('❌ Yuklash muvaffaqiyatsiz. Fayl topilmadi.');
      }

      // Fayllarni tozalash
      await this.fileManagementService.cleanupFiles([
        result.videoPath,
        result.audioPath,
      ].filter(Boolean));

    } catch (error) {
      console.error('Inline button error:', error);
      await this.sendErrorMessage(ctx, error);
    }
  }

  private async showDownloadOptions(ctx: Context, url: string) {
    try {
      // URL ni encode qilish (maxsus belgilarni to'g'ri ishlash uchun)
      const encodedUrl = encodeURIComponent(url);

      const menu = Markup.inlineKeyboard([
        [
          Markup.button.callback('🎥 Video Yuklash', `video_${encodedUrl}`),
          Markup.button.callback('🎵 Audio Yuklash', `audio_${encodedUrl}`)
        ]
      ]);

      await ctx.reply(
        'Nima yuklamoqchisiz?',
        menu
      );
    } catch (error) {
      console.error('Show download options error:', error);
      await ctx.reply('❌ Xatolik: Menyu yaratishda muammo');
    }
  }

  private async processDownload(ctx: Context, url: string, type: string) {
    try {
      const loadingMessage = type === 'waiting_video_url' ? '🎥 Video yuklanmoqda...' : '🎵 Audio yuklanmoqda...';
      await ctx.reply(loadingMessage);

      const downloadType = type === 'waiting_video_url' ? 'video' : 'audio';
      const result = await this.downloadService.downloadMediaByType(url, downloadType);

      // Tez yuborish
      if (downloadType === 'video' && result.videoPath) {
        await ctx.replyWithVideo(
          { source: result.videoPath },
          {
            caption: `🎥 ${result.title || 'Video'}`,
            supports_streaming: true
          }
        );
      } else if (downloadType === 'audio' && result.audioPath) {
        await ctx.replyWithAudio(
          { source: result.audioPath },
          {
            title: result.title || 'Audio',
            performer: result.platform || 'Social Media'
          }
        );
      } else {
        await ctx.reply('❌ Yuklash muvaffaqiyatsiz. Fayl topilmadi.');
      }

      // Fayllarni tozalash
      await this.fileManagementService.cleanupFiles([
        result.videoPath,
        result.audioPath,
      ].filter(Boolean));

    } catch (error) {
      console.error('Process download error:', error);
      await this.sendErrorMessage(ctx, error);
    } finally {
      // User state ni tozalash
      this.userStates.delete(ctx.from.id);
    }
  }

  private async sendErrorMessage(ctx: Context, error: any) {
    let errorMessage = `❌ Xatolik: ${error.message}`;
    
    if (error.message.includes('ECONNRESET') || error.message.includes('socket') || error.message.includes('timeout')) {
      errorMessage = '❌ Internet aloqasi uzildi yoki server javob bermadi. Iltimos, qayta urinib ko\'ring.';
    } else if (error.message.includes('cookies') || error.message.includes('rate-limit') || error.message.includes('login required')) {
      errorMessage = '❌ Instagram yuklash vaqtincha ishlamayapti. Iltimos, YouTube linkini sinab ko\'ring yoki keyinroq urinib ko\'ring.';
    } else if (error.message.includes('Noto\'g\'ri link')) {
      errorMessage = '❌ Noto\'g\'ri link. Faqat YouTube yoki Instagram linklarini qabul qilamiz.';
    } else if (error.message.includes('FFmpeg') || error.message.includes('format')) {
      errorMessage = '❌ Media fayl qayta ishlashda xatolik. Server sozlamalarida muammo.';
    }

    await ctx.reply(errorMessage);
  }

  private async sendHelp(ctx: Context) {
    const helpText = `
🤖 **Video Downloader Bot**

**Qo'llanma:**
1. YouTube yoki Instagram linkini yuboring
2. Video yoki Audio tanlang
3. Yuklangan faylni oling

**Qo'llaniladigan link formatlari:**
- YouTube: https://www.youtube.com/watch?v=...
- YouTube Shorts: https://youtube.com/shorts/...
- Instagram: https://www.instagram.com/reel/...
- Instagram Post: https://www.instagram.com/p/...

**Buyruqlar:**
/video - Video yuklash
/audio - Audio yuklash

**Eslatma:** Yuklash 1-2 daqiqa vaqt olishi mumkin
    `;

    await ctx.reply(helpText, { parse_mode: 'Markdown' });
  }

  // Graceful shutdown
  async onModuleDestroy() {
    this.bot.stop();
  }
}