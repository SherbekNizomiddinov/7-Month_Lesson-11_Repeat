import { Module } from '@nestjs/common';
import { DownloadService } from './download.service';
import { YoutubeService } from './youtube.service';
import { InstagramService } from './instagram.service';
import { FileManagementModule } from '../file-managment/file-managment.module';

@Module({
  imports: [FileManagementModule],
  providers: [DownloadService, YoutubeService, InstagramService],
  exports: [DownloadService],
})
export class DownloadModule {}