import { WhisperError } from './errors';
import { TranscriptSegment } from './types';

let whisperModule: any;

function getWhisperModule() {
  if (!whisperModule) {
    try {
      whisperModule = require('@fugood/whisper.node');
    } catch (err) {
      throw new WhisperError(
        `Failed to load @fugood/whisper.node: ${err instanceof Error ? err.message : err}`
      );
    }
  }
  return whisperModule;
}

export class WhisperEngine {
  private context: any = null;

  async init(modelPath: string): Promise<void> {
    const whisper = getWhisperModule();
    try {
      this.context = await whisper.initWhisper({ filePath: modelPath });
    } catch (err) {
      throw new WhisperError(
        `Failed to initialize whisper model: ${err instanceof Error ? err.message : err}`
      );
    }
  }

  async transcribeBuffer(
    pcmBuffer: Buffer,
    options: { language?: string } = {}
  ): Promise<TranscriptSegment[]> {
    if (!this.context) {
      throw new WhisperError('Whisper engine not initialized. Call init() first.');
    }

    try {
      const arrayBuffer = pcmBuffer.buffer.slice(
        pcmBuffer.byteOffset,
        pcmBuffer.byteOffset + pcmBuffer.byteLength
      );

      const { promise } = this.context.transcribeData(arrayBuffer, {
        language: options.language || 'en',
      });

      const result = await promise;

      if (!result || !result.segments || !Array.isArray(result.segments)) {
        return [];
      }

      return result.segments.map((seg: any) => ({
        start: seg.t0 / 100,
        end: seg.t1 / 100,
        text: seg.text || '',
      }));
    } catch (err) {
      throw new WhisperError(
        `Transcription failed: ${err instanceof Error ? err.message : err}`
      );
    }
  }

  async transcribeFile(
    filePath: string,
    options: { language?: string } = {}
  ): Promise<TranscriptSegment[]> {
    if (!this.context) {
      throw new WhisperError('Whisper engine not initialized. Call init() first.');
    }

    try {
      const { promise } = this.context.transcribeFile(filePath, {
        language: options.language || 'en',
      });

      const result = await promise;

      if (!result || !result.segments || !Array.isArray(result.segments)) {
        return [];
      }

      return result.segments.map((seg: any) => ({
        start: seg.t0 / 100,
        end: seg.t1 / 100,
        text: seg.text || '',
      }));
    } catch (err) {
      throw new WhisperError(
        `Transcription failed: ${err instanceof Error ? err.message : err}`
      );
    }
  }

  async release(): Promise<void> {
    if (this.context) {
      try {
        await this.context.release();
      } catch {
        // best-effort cleanup
      }
      this.context = null;
    }
  }
}
