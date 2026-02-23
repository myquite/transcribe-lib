import { EventEmitter } from 'events';
import * as fs from 'fs';
import { TranscriberOptions, TranscriptResult, TranscriptSegment, ProgressEvent, OutputFormat } from './types';
import { TranscriberError } from './errors';
import { extractAudio } from './audio';
import { WhisperEngine } from './whisper';
import { ModelManager } from './model-manager';
import { removeFiller } from './filler';
import { formatTranscript } from './formatter';

const SAMPLE_RATE = 16000;
const BYTES_PER_SAMPLE = 2;

export class Transcriber extends EventEmitter {
  private options: Required<TranscriberOptions>;
  private engine: WhisperEngine;
  private modelManager: ModelManager;
  private initialized = false;

  constructor(options: TranscriberOptions = {}) {
    super();
    this.options = {
      modelPath: options.modelPath || '',
      ffmpegPath: options.ffmpegPath || '',
      language: options.language || 'en',
      chunkDuration: options.chunkDuration || 30,
      removeFiller: options.removeFiller ?? false,
    };
    this.engine = new WhisperEngine();
    this.modelManager = new ModelManager();
  }

  private emitProgress(phase: ProgressEvent['phase'], percent: number, message: string, chunk?: number, totalChunks?: number) {
    const event: ProgressEvent = { phase, percent, message };
    if (chunk !== undefined) event.chunk = chunk;
    if (totalChunks !== undefined) event.totalChunks = totalChunks;
    this.emit('progress', event);
  }

  async transcribe(inputPath: string): Promise<TranscriptResult> {
    if (!fs.existsSync(inputPath)) {
      throw new TranscriberError(`Input file not found: ${inputPath}`);
    }

    // Extract audio
    this.emitProgress('extracting', 0, 'Extracting audio...');
    const { wavPath, cleanup } = await extractAudio(inputPath, this.options.ffmpegPath || undefined);
    this.emitProgress('extracting', 100, 'Audio extracted');

    try {
      // Ensure model
      this.emitProgress('loading-model', 0, 'Loading whisper model...');
      const modelPath = this.options.modelPath || await this.modelManager.ensureModel((percent) => {
        this.emitProgress('loading-model', percent, `Downloading model: ${percent}%`);
      });

      if (!this.initialized) {
        await this.engine.init(modelPath);
        this.initialized = true;
      }
      this.emitProgress('loading-model', 100, 'Model loaded');

      // Read WAV and skip 44-byte header
      const wavBuffer = fs.readFileSync(wavPath);
      const pcmBuffer = wavBuffer.subarray(44);

      // Chunk PCM buffer
      const chunkBytes = this.options.chunkDuration * SAMPLE_RATE * BYTES_PER_SAMPLE;
      const totalChunks = Math.ceil(pcmBuffer.length / chunkBytes);
      const allSegments: TranscriptSegment[] = [];

      for (let i = 0; i < totalChunks; i++) {
        const start = i * chunkBytes;
        const end = Math.min(start + chunkBytes, pcmBuffer.length);
        const chunk = pcmBuffer.subarray(start, end);
        const chunkOffsetSec = i * this.options.chunkDuration;

        this.emitProgress(
          'transcribing',
          Math.round(((i + 1) / totalChunks) * 100),
          `Transcribing chunk ${i + 1}/${totalChunks}`,
          i + 1,
          totalChunks
        );

        const segments = await this.engine.transcribeBuffer(chunk, {
          language: this.options.language,
        });

        for (const seg of segments) {
          allSegments.push({
            start: seg.start + chunkOffsetSec,
            end: seg.end + chunkOffsetSec,
            text: this.options.removeFiller ? removeFiller(seg.text) : seg.text,
          });
        }
      }

      const fullText = allSegments.map((s) => s.text.trim()).join(' ');
      const duration = pcmBuffer.length / (SAMPLE_RATE * BYTES_PER_SAMPLE);

      return { text: fullText, segments: allSegments, duration };
    } finally {
      cleanup();
    }
  }

  async transcribeToFile(
    inputPath: string,
    outputPath: string,
    format: OutputFormat
  ): Promise<TranscriptResult> {
    const result = await this.transcribe(inputPath);
    const formatted = formatTranscript(result, format);
    fs.writeFileSync(outputPath, formatted, 'utf-8');
    return result;
  }

  async dispose(): Promise<void> {
    await this.engine.release();
    this.initialized = false;
  }
}
