import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { BotModule } from './bot/bot.module';
import { DownloadModule } from './download/download.module';
import { DatabaseModule } from './database/database.module';
import { FileManagementModule } from './file-managment/file-managment.module';
import configuration from './config/configuration';

@Module({
  imports: [
    ConfigModule.forRoot({
      load: [configuration],
      isGlobal: true,
    }),
    DatabaseModule,
    BotModule,
    DownloadModule,
    FileManagementModule,
  ],
})
export class AppModule {}