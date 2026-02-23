import { TranscriptResult, TranscriptSegment, OutputFormat } from './types';

function pad(n: number, width: number): string {
  return String(n).padStart(width, '0');
}

function formatTimeSrt(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  const ms = Math.round((seconds % 1) * 1000);
  return `${pad(h, 2)}:${pad(m, 2)}:${pad(s, 2)},${pad(ms, 3)}`;
}

function formatTimeVtt(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  const ms = Math.round((seconds % 1) * 1000);
  return `${pad(h, 2)}:${pad(m, 2)}:${pad(s, 2)}.${pad(ms, 3)}`;
}

function toSrt(segments: TranscriptSegment[]): string {
  return segments
    .map((seg, i) =>
      `${i + 1}\n${formatTimeSrt(seg.start)} --> ${formatTimeSrt(seg.end)}\n${seg.text.trim()}\n`
    )
    .join('\n');
}

function toVtt(segments: TranscriptSegment[]): string {
  const cues = segments
    .map(
      (seg) =>
        `${formatTimeVtt(seg.start)} --> ${formatTimeVtt(seg.end)}\n${seg.text.trim()}\n`
    )
    .join('\n');
  return `WEBVTT\n\n${cues}`;
}

function toJson(result: TranscriptResult): string {
  return JSON.stringify({ text: result.text, segments: result.segments }, null, 2);
}

function toTxt(result: TranscriptResult): string {
  return result.text;
}

export function formatTranscript(result: TranscriptResult, format: OutputFormat): string {
  switch (format) {
    case 'srt':
      return toSrt(result.segments);
    case 'vtt':
      return toVtt(result.segments);
    case 'json':
      return toJson(result);
    case 'txt':
      return toTxt(result);
  }
}
