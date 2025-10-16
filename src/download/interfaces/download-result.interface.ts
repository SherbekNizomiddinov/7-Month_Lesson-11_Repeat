export interface DownloadResult {
  platform: 'youtube' | 'instagram';
  title: string;
  videoPath: string | null;
  audioPath: string | null;
  success: boolean;
  error?: string;
}