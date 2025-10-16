import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Download } from '../schemas/download.schema';

@Injectable()
export class DownloadRepository {
  constructor(
    @InjectModel(Download.name) private downloadModel: any,
  ) {}

  async create(downloadData: any): Promise<any> {
    return this.downloadModel.create(downloadData);
  }

  async findByChatId(chatId: string): Promise<any[]> {
    return this.downloadModel.find({ chatId }).sort({ downloadedAt: -1 }).exec();
  }

  async findAll(): Promise<any[]> {
    return this.downloadModel.find().sort({ downloadedAt: -1 }).exec();
  }
}