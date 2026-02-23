export interface TranscriberOptions {
  modelPath?: string;
  ffmpegPath?: string;
  language?: string;
  chunkDuration?: number;
  removeFiller?: boolean;
}

export interface TranscriptSegment {
  start: number;
  end: number;
  text: string;
}

export interface TranscriptResult {
  text: string;
  segments: TranscriptSegment[];
  duration: number;
}

export interface ProgressEvent {
  phase: 'extracting' | 'loading-model' | 'transcribing';
  percent: number;
  message: string;
  chunk?: number;
  totalChunks?: number;
}

export type OutputFormat = 'txt' | 'srt' | 'vtt' | 'json';
