import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import * as https from 'https';
import { ModelNotFoundError } from './errors';

const MODEL_FILENAME = 'ggml-small.bin';
const MODEL_URL =
  'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-small.bin';

function getCacheDir(): string {
  const platform = os.platform();
  if (platform === 'darwin') {
    return path.join(os.homedir(), 'Library', 'Caches', 'transcribe-lib', 'models');
  } else if (platform === 'win32') {
    return path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'), 'transcribe-lib', 'models');
  }
  return path.join(os.homedir(), '.cache', 'transcribe-lib', 'models');
}

export class ModelManager {
  private cacheDir: string;

  constructor(cacheDir?: string) {
    this.cacheDir = cacheDir || getCacheDir();
  }

  get modelPath(): string {
    return path.join(this.cacheDir, MODEL_FILENAME);
  }

  isModelDownloaded(): boolean {
    return fs.existsSync(this.modelPath);
  }

  async ensureModel(onProgress?: (percent: number) => void): Promise<string> {
    if (this.isModelDownloaded()) {
      return this.modelPath;
    }

    fs.mkdirSync(this.cacheDir, { recursive: true });

    const tmpPath = this.modelPath + '.download';
    await this.download(tmpPath, onProgress);
    fs.renameSync(tmpPath, this.modelPath);

    return this.modelPath;
  }

  private download(destPath: string, onProgress?: (percent: number) => void): Promise<void> {
    return new Promise((resolve, reject) => {
      const request = (url: string) => {
        https.get(url, (res) => {
          if (res.statusCode && res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
            request(res.headers.location);
            return;
          }

          if (res.statusCode !== 200) {
            reject(new ModelNotFoundError(url));
            return;
          }

          const totalBytes = parseInt(res.headers['content-length'] || '0', 10);
          let downloadedBytes = 0;

          const fileStream = fs.createWriteStream(destPath);
          res.pipe(fileStream);

          res.on('data', (chunk: Buffer) => {
            downloadedBytes += chunk.length;
            if (totalBytes > 0 && onProgress) {
              onProgress(Math.round((downloadedBytes / totalBytes) * 100));
            }
          });

          fileStream.on('finish', () => {
            fileStream.close();
            resolve();
          });

          fileStream.on('error', (err) => {
            fs.unlinkSync(destPath);
            reject(err);
          });
        }).on('error', reject);
      };

      request(MODEL_URL);
    });
  }
}
