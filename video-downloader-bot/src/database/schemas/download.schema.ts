import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

@Schema({ timestamps: true })
export class Download extends Document {
  @Prop({ required: true })
  url: string;

  @Prop({ required: true })
  chatId: string;

  @Prop({ required: true, enum: ['youtube', 'instagram'] })
  platform: string;

  @Prop({ required: true })
  title: string;

  @Prop({ type: String }) // null bo'lishi mumkin
  videoPath: string;

  @Prop({ type: String }) // null bo'lishi mumkin
  audioPath: string;

  @Prop({ required: true })
  downloadedAt: Date;
}

export const DownloadSchema = SchemaFactory.createForClass(Download);