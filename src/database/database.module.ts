import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ConfigService } from '@nestjs/config';
import { DownloadRepository } from './repositories/download.repository';
import { Download, DownloadSchema } from './schemas/download.schema';

@Module({
  imports: [
    MongooseModule.forRootAsync({
      useFactory: (configService: ConfigService) => ({
        uri: configService.get('database.uri'),
      }),
      inject: [ConfigService],
    }),
    MongooseModule.forFeature([{ name: Download.name, schema: DownloadSchema }]),
  ],
  providers: [DownloadRepository],
  exports: [DownloadRepository, MongooseModule],
})
export class DatabaseModule {}