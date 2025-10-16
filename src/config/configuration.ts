export default () => ({
  port: parseInt(process.env.PORT || '3000', 10),
  database: {
    uri: process.env.MONGODB_URI || 'mongodb://localhost:27017/video-downloader',
  },
  telegram: {
    token: process.env.TELEGRAM_BOT_TOKEN || '',
  },
  storage: {
    path: process.env.STORAGE_PATH || './downloads',
  },
});
