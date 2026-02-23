import * as path from 'path';
import * as os from 'os';
import * as fs from 'fs';
import ffmpeg from 'fluent-ffmpeg';
import { FfmpegNotFoundError } from './errors';

function resolveFfmpegPath(explicitPath?: string): string {
  if (explicitPath) return explicitPath;

  try {
    const ffmpegStatic = require('ffmpeg-static') as string;
    if (ffmpegStatic) return ffmpegStatic;
  } catch {
    // ffmpeg-static not installed, fall through
  }

  return 'ffmpeg';
}

export interface ExtractedAudio {
  wavPath: string;
  cleanup: () => void;
}

export async function extractAudio(
  inputPath: string,
  ffmpegPath?: string
): Promise<ExtractedAudio> {
  const resolvedFfmpeg = resolveFfmpegPath(ffmpegPath);
  ffmpeg.setFfmpegPath(resolvedFfmpeg);

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'transcribe-'));
  const wavPath = path.join(tmpDir, 'audio.wav');

  return new Promise<ExtractedAudio>((resolve, reject) => {
    ffmpeg(inputPath)
      .audioFrequency(16000)
      .audioChannels(1)
      .audioCodec('pcm_s16le')
      .format('wav')
      .output(wavPath)
      .on('end', () => {
        resolve({
          wavPath,
          cleanup: () => {
            try {
              fs.unlinkSync(wavPath);
              fs.rmdirSync(tmpDir);
            } catch {
              // best-effort cleanup
            }
          },
        });
      })
      .on('error', (err: Error) => {
        if (err.message.includes('ENOENT') || err.message.includes('not found')) {
          reject(new FfmpegNotFoundError());
        } else {
          reject(err);
        }
      })
      .run();
  });
}
