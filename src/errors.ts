export class TranscriberError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'TranscriberError';
  }
}

export class FfmpegNotFoundError extends TranscriberError {
  constructor(message = 'ffmpeg not found. Install ffmpeg or provide a path via options.ffmpegPath') {
    super(message);
    this.name = 'FfmpegNotFoundError';
  }
}

export class ModelNotFoundError extends TranscriberError {
  constructor(modelPath: string) {
    super(`Whisper model not found at: ${modelPath}`);
    this.name = 'ModelNotFoundError';
  }
}

export class WhisperError extends TranscriberError {
  constructor(message: string) {
    super(message);
    this.name = 'WhisperError';
  }
}
