export interface NormalizedTrack {
  id: string;
  title: string;
  artist: string;
  album: string;
  durationSec: number;
  coverUrl: string;
  previewUrl: string;
  source: 'itunes' | 'deezer';
  externalUrl: string;
  releaseYear: string;
}

export interface SearchStep {
  label: string;
  query: string;
  source: 'itunes' | 'deezer';
  count: number;
  durationMs: number;
  status: 'hit' | 'empty' | 'error';
  note?: string;
}

export interface SearchMusicResponse {
  originalQuery: string;
  cleanedQuery: string;
  transliteratedQuery: string;
  hadCyrillic: boolean;
  normalizeEnabled: boolean;
  source: 'auto' | 'itunes' | 'deezer';
  tracks: NormalizedTrack[];
  steps: SearchStep[];
  warnings: string[];
}

export interface SearchHistoryItem {
  query: string;
  resultCount: number;
  timestamp: number;
}

export type BotStack = 'aiogram3' | 'telebot' | 'telegraf';
export type SearchMode = 'hybrid' | 'ytdlp' | 'api';

export interface BotGeneratorConfig {
  stack: BotStack;
  mode: SearchMode;
  transliterate: boolean;
  cleanQuery: boolean;
  inlineButtons: boolean;
  detailedErrors: boolean;
  forceSub?: boolean;
}

export interface AnalyzerIssue {
  id: string;
  severity: 'critical' | 'warning' | 'tip';
  title: string;
  explanation: string;
  fixTitle: string;
  beforeCode: string;
  afterCode: string;
}

export interface SymptomGuide {
  id: string;
  symptom: string;
  cause: string;
  fixSteps: string[];
  command?: string;
  snippet?: string;
}

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '0:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}
