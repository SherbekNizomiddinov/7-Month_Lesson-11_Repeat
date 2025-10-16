export interface DownloadRequest {
  url: string;
  chatId: string;
  platform: 'youtube' | 'instagram';
}