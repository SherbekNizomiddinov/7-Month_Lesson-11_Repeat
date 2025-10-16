import { Module } from '@nestjs/common';
import { BotService } from './bot.service';
import { BotController } from './bot.controller';
import { DownloadModule } from '../download/download.module';
import { DatabaseModule } from '../database/database.module';
import { FileManagementModule } from '../file-managment/file-managment.module';

@Module({
  imports: [DownloadModule, DatabaseModule, FileManagementModule],
  providers: [BotService],
  controllers: [BotController],
})
export class BotModule {}