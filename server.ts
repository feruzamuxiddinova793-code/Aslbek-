import 'dotenv/config';
import crypto from 'crypto';
import express from 'express';
import path from 'path';
import {fileURLToPath} from 'url';
import fs from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

interface NormalizedTrack {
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

interface SearchStep {
  label: string;
  query: string;
  source: 'itunes' | 'deezer';
  count: number;
  durationMs: number;
  status: 'hit' | 'empty' | 'error';
  note?: string;
}

const CYRILLIC_TO_LATIN: Record<string, string> = {
  'а': 'a', 'б': 'b', 'в': 'v', 'г': 'g', 'ғ': "g'", 'д': 'd',
  'е': 'e', 'ё': 'yo', 'ж': 'j', 'з': 'z', 'и': 'i', 'й': 'y',
  'к': 'k', 'қ': 'q', 'л': 'l', 'м': 'm', 'н': 'n', 'о': 'o',
  'п': 'p', 'р': 'r', 'с': 's', 'т': 't', 'у': 'u', 'ў': "o'",
  'ф': 'f', 'х': 'x', 'ҳ': 'h', 'ц': 's', 'ч': 'ch', 'ш': 'sh',
  'щ': 'sh', 'ъ': "'", 'ы': 'i', 'ь': '', 'э': 'e', 'ю': 'yu',
  'я': 'ya',
  'А': 'A', 'Б': 'B', 'В': 'V', 'Г': 'G', 'Ғ': "G'", 'Д': 'D',
  'Е': 'E', 'Ё': 'Yo', 'Ж': 'J', 'З': 'Z', 'И': 'I', 'Й': 'Y',
  'К': 'K', 'Қ': 'Q', 'Л': 'L', 'М': 'M', 'Н': 'N', 'О': 'O',
  'П': 'P', 'Р': 'R', 'С': 'S', 'Т': 'T', 'У': 'U', 'Ў': "O'",
  'Ф': 'F', 'Х': 'X', 'Ҳ': 'H', 'Ц': 'S', 'Ч': 'Ch', 'Ш': 'Sh',
  'Щ': 'Sh', 'Ъ': "'", 'Ы': 'I', 'Ь': '', 'Э': 'E', 'Ю': 'Yu',
  'Я': 'Ya',
};

const NOISE_WORDS = new Set([
  'mp3', 'skachat', 'skachatqilish', 'yuklab', 'olish', 'yuklash',
  'qoshiq', "qo'shiq", 'qoshiqi', 'music', 'musiqa', 'audio', 'song',
  'track', 'trek', 'download', 'free', 'new', 'yangi', 'xit', 'hit',
  'full', 'hd', 'hq', 'klip', 'clip', 'video', 'official', 'lyrics',
  'text', 'matn', 'скачать', 'песня', 'музыка', 'аудио', 'клип',
  'текст', 'бесплатно', 'новинка', 'хит', 'мр3', 'мп3',
]);

function hasCyrillicScript(input: string): boolean {
  return /[\u0400-\u04FF]/.test(input);
}

function transliterateCyrillicToLatin(input: string): string {
  let out = '';
  for (const ch of input) {
    out += CYRILLIC_TO_LATIN[ch] ?? ch;
  }
  return out;
}

function cleanQuery(raw: string): string {
  const withoutUrls = raw.replace(/https?:\/\/\S+/gi, ' ');
  const withoutBrackets = withoutUrls.replace(/[\[\(][^\]\)]{0,40}[\]\)]/g, ' ');
  const normalizedSeparators = withoutBrackets
    .replace(/[_|]+/g, ' ')
    .replace(/[–—]/g, '-')
    .replace(/[^\p{L}\p{N}\s'-]/gu, ' ');

  const tokens = normalizedSeparators
    .split(/\s+/)
    .map((t) => t.trim())
    .filter(Boolean)
    .filter((t) => {
      const lower = t.toLowerCase();
      if (lower === '-') return false;
      return !NOISE_WORDS.has(lower);
    });

  const joined = tokens.join(' ').replace(/\s+/g, ' ').trim();
  return joined || raw.trim();
}

function relaxToKeywords(query: string): string {
  const parts = query
    .split(/[\s-]+/)
    .map((p) => p.trim())
    .filter((p) => p.length >= 2);
  if (parts.length <= 2) return query;
  return parts.slice(0, 2).join(' ');
}

function deduplicateTracks(tracks: NormalizedTrack[]): NormalizedTrack[] {
  const seen = new Set<string>();
  const result: NormalizedTrack[] = [];
  for (const track of tracks) {
    const key = `${track.artist.toLowerCase().trim()}::${track.title.toLowerCase().trim()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(track);
  }
  return result;
}

async function fetchJsonWithTimeout(url: string, timeoutMs = 6500): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'MusiqaBotStudio/1.0 (https://example.local)',
        'Accept': 'application/json',
      },
    });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

async function searchItunes(query: string, limit = 12): Promise<NormalizedTrack[]> {
  const url = `https://itunes.apple.com/search?term=${encodeURIComponent(query)}&media=music&entity=song&limit=${limit}`;
  const data = (await fetchJsonWithTimeout(url)) as {results?: Array<Record<string, unknown>>};
  const items = Array.isArray(data?.results) ? data.results : [];
  return items
    .filter((item) => typeof item.trackName === 'string' && typeof item.artistName === 'string')
    .map((item) => {
      const art = typeof item.artworkUrl100 === 'string'
        ? item.artworkUrl100.replace('100x100bb', '300x300bb')
        : '';
      const ms = typeof item.trackTimeMillis === 'number' ? item.trackTimeMillis : 0;
      const release = typeof item.releaseDate === 'string' ? item.releaseDate.slice(0, 4) : '';
      return {
        id: `itunes-${String(item.trackId ?? Math.random())}`,
        title: String(item.trackName),
        artist: String(item.artistName),
        album: typeof item.collectionName === 'string' ? item.collectionName : '',
        durationSec: Math.round(ms / 1000),
        coverUrl: art,
        previewUrl: typeof item.previewUrl === 'string' ? item.previewUrl : '',
        source: 'itunes' as const,
        externalUrl: typeof item.trackViewUrl === 'string' ? item.trackViewUrl : '',
        releaseYear: release,
      };
    });
}

async function searchDeezer(query: string, limit = 12): Promise<NormalizedTrack[]> {
  const url = `https://api.deezer.com/search?q=${encodeURIComponent(query)}&limit=${limit}`;
  const data = (await fetchJsonWithTimeout(url)) as {data?: Array<Record<string, unknown>>};
  const items = Array.isArray(data?.data) ? data.data : [];
  return items
    .filter((item) => typeof item.title === 'string')
    .map((item) => {
      const artistObj = (item.artist ?? {}) as Record<string, unknown>;
      const albumObj = (item.album ?? {}) as Record<string, unknown>;
      return {
        id: `deezer-${String(item.id ?? Math.random())}`,
        title: String(item.title),
        artist: typeof artistObj.name === 'string' ? artistObj.name : "Noma'lum ijrochi",
        album: typeof albumObj.title === 'string' ? albumObj.title : '',
        durationSec: typeof item.duration === 'number' ? item.duration : 0,
        coverUrl: typeof albumObj.cover_medium === 'string' ? albumObj.cover_medium : '',
        previewUrl: typeof item.preview === 'string' ? item.preview : '',
        source: 'deezer' as const,
        externalUrl: typeof item.link === 'string' ? item.link : '',
        releaseYear: '',
      };
    });
}

const app = express();
app.use(express.json({limit: '1mb'}));

app.get('/api/health', (_req, res) => {
  res.json({ok: true});
});

async function performMusicSearch(
  rawQuery: string,
  allowedSource: 'auto' | 'itunes' | 'deezer' = 'auto',
  normalizeParam = true
) {
  const hadCyrillic = hasCyrillicScript(rawQuery);
  const cleaned = normalizeParam ? cleanQuery(rawQuery) : rawQuery;
  const transliterated = hadCyrillic ? transliterateCyrillicToLatin(cleaned) : cleaned;
  const relaxed = relaxToKeywords(transliterated);

  const steps: SearchStep[] = [];
  const warnings: string[] = [];
  let tracks: NormalizedTrack[] = [];

  const runSearch = async (
    label: string,
    query: string,
    source: 'itunes' | 'deezer'
  ): Promise<NormalizedTrack[]> => {
    const start = Date.now();
    try {
      const results = source === 'itunes' ? await searchItunes(query) : await searchDeezer(query);
      steps.push({
        label,
        query,
        source,
        count: results.length,
        durationMs: Date.now() - start,
        status: results.length > 0 ? 'hit' : 'empty',
      });
      return results;
    } catch (err) {
      const message = err instanceof Error ? err.message : "Tarmoq xatosi";
      warnings.push(`${source.toUpperCase()} (${query}): ${message}`);
      steps.push({
        label,
        query,
        source,
        count: 0,
        durationMs: Date.now() - start,
        status: 'error',
        note: message,
      });
      return [];
    }
  };

  if (allowedSource === 'auto') {
    const primaryQuery = normalizeParam ? cleaned : rawQuery;
    const [itunesRes, deezerRes] = await Promise.all([
      runSearch('Asosiy qidiruv', primaryQuery, 'itunes'),
      runSearch('Zaxira qidiruv', primaryQuery, 'deezer'),
    ]);
    tracks = deduplicateTracks([...itunesRes, ...deezerRes]);

    if (tracks.length === 0 && normalizeParam && transliterated.toLowerCase() !== primaryQuery.toLowerCase()) {
      const [itTr, dzTr] = await Promise.all([
        runSearch('Kirill → Lotin o‘girildi', transliterated, 'itunes'),
        runSearch('Kirill → Lotin o‘girildi', transliterated, 'deezer'),
      ]);
      tracks = deduplicateTracks([...itTr, ...dzTr]);
    }

    if (tracks.length === 0 && normalizeParam && relaxed.toLowerCase() !== transliterated.toLowerCase()) {
      const [itRl, dzRl] = await Promise.all([
        runSearch('Qisqartirilgan so‘rov', relaxed, 'itunes'),
        runSearch('Qisqartirilgan so‘rov', relaxed, 'deezer'),
      ]);
      tracks = deduplicateTracks([...itRl, ...dzRl]);
    }
  } else {
    const primaryQuery = normalizeParam ? cleaned : rawQuery;
    const res1 = await runSearch('Asosiy qidiruv', primaryQuery, allowedSource);
    tracks = deduplicateTracks(res1);

    if (tracks.length === 0 && normalizeParam && transliterated.toLowerCase() !== primaryQuery.toLowerCase()) {
      const res2 = await runSearch('Kirill → Lotin o‘girildi', transliterated, allowedSource);
      tracks = deduplicateTracks(res2);
    }

    if (tracks.length === 0 && normalizeParam && relaxed.toLowerCase() !== transliterated.toLowerCase()) {
      const res3 = await runSearch('Qisqartirilgan so‘rov', relaxed, allowedSource);
      tracks = deduplicateTracks(res3);
    }
  }

  return {
    originalQuery: rawQuery,
    cleanedQuery: cleaned,
    transliteratedQuery: transliterated,
    hadCyrillic,
    normalizeEnabled: normalizeParam,
    source: allowedSource,
    tracks: tracks.slice(0, 18),
    steps,
    warnings,
  };
}

// --- Server-side Telegram Bot Runner (reads ONLY process.env.TELEGRAM_BOT_TOKEN) ---
const BOT_TOKEN = (process.env.TELEGRAM_BOT_TOKEN || '').trim();
const ENV_BOT_USERNAME = (process.env.TELEGRAM_BOT_USERNAME || 'musicpro_probot').trim().replace(/^@/, '');
const ENV_APP_URL = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
const WEBHOOK_SECRET = BOT_TOKEN
  ? crypto.createHmac('sha256', BOT_TOKEN).update('musiqabot-webhook-v1').digest('hex').slice(0, 48)
  : '';

const SETTINGS_FILE = path.resolve(__dirname, 'data', 'bot_settings.json');

interface ForceSubChannel {
  id: string;
  title: string;
  inviteUrl: string;
}

interface ForceSubSettings {
  enabled: boolean;
  channels: ForceSubChannel[];
}

function normalizeChannelId(raw: string): string {
  const cleaned = raw.trim().replace(/^https?:\/\/t\.me\//i, '');
  if (/^-100\d{5,}$/.test(cleaned)) return cleaned;
  const user = cleaned.replace(/^@/, '').replace(/[^a-zA-Z0-9_]/g, '');
  return user ? `@${user}` : '';
}

function normalizeInviteUrl(channelId: string, rawUrl?: string): string {
  const candidate = (rawUrl || '').trim();
  if (/^https:\/\/t\.me\//i.test(candidate)) return candidate;
  if (channelId.startsWith('@')) return `https://t.me/${channelId.slice(1)}`;
  return '';
}

function loadForceSubSettings(): ForceSubSettings {
  try {
    if (fs.existsSync(SETTINGS_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(SETTINGS_FILE, 'utf-8')) as Partial<ForceSubSettings>;
      const channels = Array.isArray(parsed.channels)
        ? parsed.channels
            .filter((c): c is ForceSubChannel => Boolean(c && typeof c.id === 'string'))
            .map((c) => {
              const id = normalizeChannelId(c.id);
              return {
                id,
                title: (typeof c.title === 'string' && c.title.trim()) || id,
                inviteUrl: normalizeInviteUrl(id, c.inviteUrl),
              };
            })
            .filter((c) => Boolean(c.id))
            .slice(0, 5)
        : [];
      return {enabled: Boolean(parsed.enabled), channels};
    }
  } catch {
    // Ignore corrupt file and fall back to env/default
  }

  const envList = (process.env.FORCE_SUB_CHANNELS || '')
    .split(',')
    .map((s) => normalizeChannelId(s))
    .filter(Boolean)
    .slice(0, 5);
  return {
    enabled: envList.length > 0,
    channels: envList.map((id) => ({
      id,
      title: id,
      inviteUrl: normalizeInviteUrl(id),
    })),
  };
}

function saveForceSubSettings(settings: ForceSubSettings): void {
  const dir = path.dirname(SETTINGS_FILE);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, {recursive: true});
  }
  fs.writeFileSync(SETTINGS_FILE, JSON.stringify(settings, null, 2), 'utf-8');
}

const botState = {
  running: false,
  mode: 'idle' as 'idle' | 'polling' | 'webhook',
  webhookUrl: null as string | null,
  offset: 0,
  verifiedUsername: null as string | null,
  handledQueries: 0,
  tracksSent: 0,
  lastError: null as string | null,
  abortController: null as AbortController | null,
  trackCache: new Map<string, NormalizedTrack>(),
  forceSub: loadForceSubSettings(),
};

async function getMissingSubscriptions(userId: number): Promise<ForceSubChannel[]> {
  if (!botState.forceSub.enabled || botState.forceSub.channels.length === 0) return [];
  const missing: ForceSubChannel[] = [];
  for (const ch of botState.forceSub.channels) {
    try {
      const member = (await telegramApi(
        'getChatMember',
        {chat_id: ch.id, user_id: userId},
        7000
      )) as {status?: string};
      const status = member?.status || '';
      if (!['creator', 'administrator', 'member', 'restricted'].includes(status)) {
        missing.push(ch);
      }
    } catch (err) {
      botState.lastError =
        `Majburiy obuna xatosi (${ch.id}): bot kanalga admin qilinganini tekshiring — ` +
        (err instanceof Error ? err.message : 'xato');
    }
  }
  return missing;
}

function buildForceSubMarkup(missing: ForceSubChannel[]) {
  const rows: Array<Array<{text: string; url?: string; callback_data?: string}>> = [];
  missing.forEach((ch, idx) => {
    const url = ch.inviteUrl || (ch.id.startsWith('@') ? `https://t.me/${ch.id.slice(1)}` : '');
    if (url) {
      rows.push([{text: `📢 ${idx + 1}. ${ch.title.slice(0, 32)}`, url}]);
    }
  });
  rows.push([{text: '✅ Obunani tekshirish', callback_data: 'check_sub'}]);
  return {inline_keyboard: rows};
}

function formatSec(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

async function telegramApi(method: string, body?: Record<string, unknown>, timeoutMs = 15000) {
  if (!BOT_TOKEN) throw new Error('TELEGRAM_BOT_TOKEN sozlanmagan');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/${method}`, {
      method: body ? 'POST' : 'GET',
      headers: body ? {'Content-Type': 'application/json'} : undefined,
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
    const data = (await res.json()) as {ok: boolean; result?: unknown; description?: string};
    if (!data.ok) {
      throw new Error(data.description || `Telegram API xatosi (${res.status})`);
    }
    return data.result;
  } finally {
    clearTimeout(timer);
  }
}

async function verifyTelegramBot(): Promise<string | null> {
  if (!BOT_TOKEN) return null;
  try {
    const me = (await telegramApi('getMe', undefined, 8000)) as {username?: string};
    botState.verifiedUsername = typeof me?.username === 'string' ? me.username : null;
    botState.lastError = null;
    return botState.verifiedUsername;
  } catch (err) {
    botState.lastError = err instanceof Error ? err.message : 'Telegram bilan aloqa xatosi';
    return null;
  }
}

function extractSocialUrl(text: string): {kind: 'youtube' | 'instagram'; url: string} | null {
  const match = text.match(/https?:\/\/[^\s]+/i);
  if (!match) return null;
  const rawUrl = match[0];
  try {
    const parsed = new URL(rawUrl);
    const host = parsed.hostname.toLowerCase();
    if (host.includes('youtube.com') || host.includes('youtu.be')) {
      return {kind: 'youtube', url: rawUrl};
    }
    if (host.includes('instagram.com') && /\/(reel|reels|p|tv)\//i.test(parsed.pathname)) {
      return {kind: 'instagram', url: rawUrl};
    }
  } catch {
    return null;
  }
  return null;
}

async function fetchYoutubeTitle(url: string): Promise<string | null> {
  try {
    const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(url)}&format=json`;
    const data = (await fetchJsonWithTimeout(oembedUrl, 5000)) as {title?: string; author_name?: string};
    const title = typeof data?.title === 'string' ? data.title.trim() : '';
    if (!title) return null;
    return title;
  } catch {
    return null;
  }
}

async function handleTelegramMessage(message: Record<string, unknown>) {
  const chat = (message.chat ?? {}) as {id?: number};
  const from = (message.from ?? {}) as {id?: number};
  const chatId = chat.id;
  const userId = from.id;
  const text = typeof message.text === 'string' ? message.text.trim() : '';
  if (!chatId || !text) return;

  if (userId && botState.forceSub.enabled && botState.forceSub.channels.length > 0) {
    const missing = await getMissingSubscriptions(userId);
    if (missing.length > 0) {
      await telegramApi('sendMessage', {
        chat_id: chatId,
        text:
          'Botdan foydalanish uchun quyidagi kanal(lar)ga obuna bo‘ling va «✅ Obunani tekshirish» tugmasini bosing:',
        reply_markup: buildForceSubMarkup(missing),
      });
      return;
    }
  }

  if (text.startsWith('/start')) {
    await telegramApi('sendMessage', {
      chat_id: chatId,
      text: "Salom! Qo'shiq/ijrochi nomini yoki YouTube havolasini yuboring — men musiqasini topib beraman.",
    });
    return;
  }

  if (text.startsWith('/')) return;

  const socialLink = extractSocialUrl(text);
  let searchQuery = text;
  let linkNote = '';

  if (socialLink?.kind === 'instagram') {
    await telegramApi('sendMessage', {
      chat_id: chatId,
      text:
        "Instagram Reels havolasidan to'g'ridan-to'g'ri MP3 ajratish uchun serverda yt-dlp + ffmpeg ishlashi kerak (hozirgi veb-serverda yt-dlp yo'q).\n\n" +
        "Qo'shiq nomini yozib yuboring — men audio namunasini darhol topib beraman. " +
        "Yoki ilovadagi \"Tayyor bot kodi\" bo'limidan Reels → MP3 ajratuvchi Python kodini yuklab olishingiz mumkin.",
    });
    return;
  }

  botState.handledQueries += 1;
  const waitMsg = (await telegramApi('sendMessage', {
    chat_id: chatId,
    text: socialLink?.kind === 'youtube' ? '🔎 YouTube videosidan musiqa nomi aniqlanmoqda...' : '🔎 Qidirilmoqda...',
  })) as {message_id?: number};

  if (socialLink?.kind === 'youtube') {
    const ytTitle = await fetchYoutubeTitle(socialLink.url);
    if (!ytTitle) {
      await telegramApi('editMessageText', {
        chat_id: chatId,
        message_id: waitMsg.message_id,
        text:
          "YouTube havolasidan musiqa nomini olib bo'lmadi (video yopiq yoki cheklangan).\n" +
          "Qo'shiq yoki ijrochi nomini matn bilan yuboring.",
      });
      return;
    }
    searchQuery = ytTitle;
    linkNote = `🎬 Video: ${ytTitle}\n\n`;
  }

  const result = await performMusicSearch(searchQuery, 'auto', true);
  const topTracks = result.tracks.filter((t) => Boolean(t.previewUrl)).slice(0, 5);

  if (topTracks.length === 0) {
    await telegramApi('editMessageText', {
      chat_id: chatId,
      message_id: waitMsg.message_id,
      text: `${linkNote}😔 "${searchQuery}" bo'yicha musiqa topilmadi.\nIjrochi va qo'shiq nomini qisqaroq yozib ko'ring.`,
    });
    return;
  }

  const lines = [`${linkNote}Topilgan musiqalar:`];
  const inlineKeyboard: Array<Array<{text: string; callback_data: string}>> = [];
  topTracks.forEach((track, idx) => {
    const shortId = track.id.slice(0, 48);
    botState.trackCache.set(shortId, track);
    if (botState.trackCache.size > 500) {
      const oldestKey = botState.trackCache.keys().next().value;
      if (oldestKey) botState.trackCache.delete(oldestKey);
    }
    lines.push(`${idx + 1}. ${track.artist} — ${track.title} (${formatSec(track.durationSec)})`);
    inlineKeyboard.push([
      {
        text: `${idx + 1}. ${track.title.slice(0, 36)}`,
        callback_data: `pick:${shortId}`,
      },
    ]);
  });

  await telegramApi('editMessageText', {
    chat_id: chatId,
    message_id: waitMsg.message_id,
    text: lines.join('\n'),
    reply_markup: {inline_keyboard: inlineKeyboard},
  });
}

async function lookupTrackStateless(shortId: string): Promise<NormalizedTrack | null> {
  const cached = botState.trackCache.get(shortId);
  if (cached && cached.previewUrl) return cached;

  try {
    if (shortId.startsWith('itunes-')) {
      const numericId = shortId.slice(7);
      if (!/^\d+$/.test(numericId)) return null;
      const data = (await fetchJsonWithTimeout(
        `https://itunes.apple.com/lookup?id=${encodeURIComponent(numericId)}&entity=song`
      )) as {results?: Array<Record<string, unknown>>};
      const item = data?.results?.[0];
      if (!item || typeof item.previewUrl !== 'string') return null;
      return {
        id: shortId,
        title: typeof item.trackName === 'string' ? item.trackName : "Noma'lum",
        artist: typeof item.artistName === 'string' ? item.artistName : "Noma'lum",
        album: typeof item.collectionName === 'string' ? item.collectionName : '',
        durationSec: typeof item.trackTimeMillis === 'number' ? Math.round(item.trackTimeMillis / 1000) : 0,
        coverUrl: '',
        previewUrl: item.previewUrl,
        source: 'itunes',
        externalUrl: typeof item.trackViewUrl === 'string' ? item.trackViewUrl : '',
        releaseYear: '',
      };
    }

    if (shortId.startsWith('deezer-')) {
      const numericId = shortId.slice(7);
      if (!/^\d+$/.test(numericId)) return null;
      const item = (await fetchJsonWithTimeout(
        `https://api.deezer.com/track/${encodeURIComponent(numericId)}`
      )) as Record<string, unknown>;
      if (!item || typeof item.preview !== 'string' || !item.preview) return null;
      const artistObj = (item.artist ?? {}) as Record<string, unknown>;
      return {
        id: shortId,
        title: typeof item.title === 'string' ? item.title : "Noma'lum",
        artist: typeof artistObj.name === 'string' ? artistObj.name : "Noma'lum",
        album: '',
        durationSec: typeof item.duration === 'number' ? item.duration : 0,
        coverUrl: '',
        previewUrl: item.preview,
        source: 'deezer',
        externalUrl: typeof item.link === 'string' ? item.link : '',
        releaseYear: '',
      };
    }
  } catch (err) {
    botState.lastError = err instanceof Error ? err.message : 'Track lookup xatosi';
  }

  return null;
}

async function handleTelegramCallback(callback: Record<string, unknown>) {
  const callbackId = typeof callback.id === 'string' ? callback.id : '';
  const data = typeof callback.data === 'string' ? callback.data : '';
  const from = (callback.from ?? {}) as {id?: number};
  const userId = from.id;
  const msg = (callback.message ?? {}) as {chat?: {id?: number}; message_id?: number};
  const chatId = msg.chat?.id;
  if (!callbackId || !chatId) return;

  if (data === 'check_sub') {
    if (!userId) return;
    const missing = await getMissingSubscriptions(userId);
    if (missing.length > 0) {
      await telegramApi('answerCallbackQuery', {
        callback_query_id: callbackId,
        text: 'Siz hali hamma kanallarga obuna bo‘lmadingiz!',
        show_alert: true,
      });
      return;
    }
    await telegramApi('answerCallbackQuery', {
      callback_query_id: callbackId,
      text: 'Rahmat! Obuna tasdiqlandi.',
    });
    if (msg.message_id) {
      await telegramApi('editMessageText', {
        chat_id: chatId,
        message_id: msg.message_id,
        text: '✅ Obuna tasdiqlandi! Endi qo‘shiq nomini yoki YouTube havolasini yuborishingiz mumkin.',
      });
    }
    return;
  }

  if (!data.startsWith('pick:')) return;

  if (userId && botState.forceSub.enabled && botState.forceSub.channels.length > 0) {
    const missing = await getMissingSubscriptions(userId);
    if (missing.length > 0) {
      await telegramApi('answerCallbackQuery', {
        callback_query_id: callbackId,
        text: 'Avval kanalga obuna bo‘ling!',
        show_alert: true,
      });
      await telegramApi('sendMessage', {
        chat_id: chatId,
        text: 'Audio olish uchun quyidagi kanal(lar)ga obuna bo‘ling:',
        reply_markup: buildForceSubMarkup(missing),
      });
      return;
    }
  }

  const trackId = data.slice(5);
  const track = await lookupTrackStateless(trackId);
  if (!track || !track.previewUrl) {
    await telegramApi('answerCallbackQuery', {
      callback_query_id: callbackId,
      text: 'Audio topilmadi, qaytadan qidiring.',
      show_alert: true,
    });
    return;
  }

  await telegramApi('answerCallbackQuery', {callback_query_id: callbackId});
  await telegramApi('sendAudio', {
    chat_id: chatId,
    audio: track.previewUrl,
    title: track.title.slice(0, 60),
    performer: track.artist.slice(0, 60),
    caption: `Manba: ${track.source.toUpperCase()} (30 soniyalik namuna)`,
  });
  botState.tracksSent += 1;
}

async function processTelegramUpdate(update: Record<string, unknown>) {
  if (update.message && typeof update.message === 'object') {
    await handleTelegramMessage(update.message as Record<string, unknown>);
  } else if (update.callback_query && typeof update.callback_query === 'object') {
    await handleTelegramCallback(update.callback_query as Record<string, unknown>);
  }
}

function getSafeBaseUrl(candidate?: string): string | null {
  const raw = (candidate || ENV_APP_URL).trim().replace(/\/+$/, '');
  if (!raw.startsWith('https://')) return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:') return null;
    return parsed.origin;
  } catch {
    return null;
  }
}

function isValidWebhookSecret(headerValue: string | undefined): boolean {
  if (!WEBHOOK_SECRET || !headerValue) return false;
  const a = Buffer.from(WEBHOOK_SECRET);
  const b = Buffer.from(headerValue);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

async function enableTelegramWebhook(baseUrl?: string): Promise<boolean> {
  if (!BOT_TOKEN) return false;
  const safeOrigin = getSafeBaseUrl(baseUrl);
  if (!safeOrigin) {
    botState.lastError = '24/7 Webhook uchun HTTPS APP_URL kerak (avval ilovani Publish qiling).';
    return false;
  }
  if (/^https:\/\/ais-dev-/i.test(safeOrigin)) {
    botState.lastError =
      'Bu sinov (ais-dev) manzili Telegram uchun yopiq (302 himoya). 24/7 Webhook ishlashi uchun avval ilovani Publish qiling. Hozircha bot Polling rejimida ishlaydi.';
    return false;
  }
  const username = await verifyTelegramBot();
  if (!username) return false;

  stopTelegramPolling();
  const webhookUrl = `${safeOrigin}/api/telegram/webhook`;
  try {
    await telegramApi('setWebhook', {
      url: webhookUrl,
      secret_token: WEBHOOK_SECRET,
      allowed_updates: ['message', 'callback_query'],
      drop_pending_updates: false,
    });
    botState.running = true;
    botState.mode = 'webhook';
    botState.webhookUrl = webhookUrl;
    botState.lastError = null;
    return true;
  } catch (err) {
    botState.lastError = err instanceof Error ? err.message : 'setWebhook xatosi';
    return false;
  }
}

async function startTelegramPolling() {
  if (!BOT_TOKEN || (botState.running && botState.mode === 'polling')) return;
  const username = await verifyTelegramBot();
  if (!username) return;

  try {
    await telegramApi('deleteWebhook', {drop_pending_updates: false}, 8000);
  } catch {
    // Non-fatal if no webhook was set
  }

  botState.running = true;
  botState.mode = 'polling';
  botState.webhookUrl = null;
  botState.lastError = null;
  const loop = async () => {
    while (botState.running && botState.mode === 'polling') {
      const controller = new AbortController();
      botState.abortController = controller;
      try {
        const res = await fetch(
          `https://api.telegram.org/bot${BOT_TOKEN}/getUpdates?offset=${botState.offset}&timeout=20`,
          {signal: controller.signal}
        );
        const payload = (await res.json()) as {
          ok: boolean;
          result?: Array<Record<string, unknown>>;
          description?: string;
        };
        if (!payload.ok) {
          throw new Error(payload.description || 'getUpdates xatosi');
        }
        const updates = Array.isArray(payload.result) ? payload.result : [];
        for (const update of updates) {
          const updateId = typeof update.update_id === 'number' ? update.update_id : 0;
          if (updateId >= botState.offset) botState.offset = updateId + 1;
          try {
            await processTelegramUpdate(update);
          } catch (handlerErr) {
            botState.lastError =
              handlerErr instanceof Error ? handlerErr.message : 'Xabarni qayta ishlashda xato';
          }
        }
      } catch (err) {
        if (!botState.running || botState.mode !== 'polling') break;
        botState.lastError = err instanceof Error ? err.message : 'Polling xatosi';
        await new Promise((resolve) => setTimeout(resolve, 3000));
      }
    }
  };
  void loop();
}

function stopTelegramPolling() {
  botState.running = false;
  if (botState.mode === 'polling') {
    botState.mode = 'idle';
  }
  if (botState.abortController) {
    botState.abortController.abort();
    botState.abortController = null;
  }
}

function getBotStatusPayload() {
  return {
    configured: Boolean(BOT_TOKEN),
    running: botState.running,
    mode: botState.mode,
    webhookUrl: botState.webhookUrl,
    appUrlConfigured: Boolean(getSafeBaseUrl()),
    username: botState.verifiedUsername || ENV_BOT_USERNAME || null,
    verified: Boolean(botState.verifiedUsername),
    handledQueries: botState.handledQueries,
    tracksSent: botState.tracksSent,
    lastError: botState.lastError,
  };
}

app.post('/api/telegram/webhook', async (req, res) => {
  if (!BOT_TOKEN) {
    res.status(503).json({ok: false, error: 'Bot token not configured'});
    return;
  }
  const secretHeader = req.header('X-Telegram-Bot-Api-Secret-Token');
  if (!isValidWebhookSecret(secretHeader)) {
    res.status(401).json({ok: false, error: 'Invalid secret token'});
    return;
  }
  try {
    if (req.body && typeof req.body === 'object') {
      await processTelegramUpdate(req.body as Record<string, unknown>);
    }
  } catch (err) {
    botState.lastError = err instanceof Error ? err.message : 'Webhook xatosi';
  }
  res.json({ok: true});
});

app.get('/api/search-music', async (req, res) => {
  const rawQuery = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  const sourceParam = typeof req.query.source === 'string' ? req.query.source : 'auto';
  const normalizeParam = req.query.normalize !== '0';

  if (!rawQuery) {
    res.status(400).json({error: "Qidiruv matni bo'sh."});
    return;
  }

  if (rawQuery.length > 160) {
    res.status(400).json({error: "Qidiruv matni juda uzun (maksimum 160 belgi)."});
    return;
  }

  const allowedSource = sourceParam === 'itunes' || sourceParam === 'deezer' ? sourceParam : 'auto';
  const payload = await performMusicSearch(rawQuery, allowedSource, normalizeParam);
  res.json(payload);
});

app.get('/api/bot/status', async (_req, res) => {
  if (BOT_TOKEN && !botState.verifiedUsername && !botState.lastError) {
    await verifyTelegramBot();
  }
  res.json(getBotStatusPayload());
});

app.get('/api/bot/force-sub', (_req, res) => {
  res.json(botState.forceSub);
});

app.post('/api/bot/force-sub', (req, res) => {
  const enabled = Boolean(req.body?.enabled);
  const rawChannels = Array.isArray(req.body?.channels) ? req.body.channels : [];
  const channels: ForceSubChannel[] = rawChannels
    .slice(0, 5)
    .map((item: unknown) => {
      const obj = (item ?? {}) as Record<string, unknown>;
      const id = normalizeChannelId(typeof obj.id === 'string' ? obj.id : '');
      if (!id) return null;
      const title =
        typeof obj.title === 'string' && obj.title.trim() ? obj.title.trim().slice(0, 40) : id;
      const inviteUrl = normalizeInviteUrl(
        id,
        typeof obj.inviteUrl === 'string' ? obj.inviteUrl : ''
      );
      return {id, title, inviteUrl};
    })
    .filter((c: ForceSubChannel | null): c is ForceSubChannel => c !== null);

  botState.forceSub = {enabled, channels};
  try {
    saveForceSubSettings(botState.forceSub);
  } catch (err) {
    res.status(500).json({error: err instanceof Error ? err.message : 'Saqlashda xato yuz berdi'});
    return;
  }
  res.json(botState.forceSub);
});

app.post('/api/bot/force-sub/test', async (_req, res) => {
  if (!BOT_TOKEN) {
    res.status(400).json({error: 'TELEGRAM_BOT_TOKEN sozlanmagan.'});
    return;
  }
  const results: Array<{id: string; ok: boolean; status: string; title?: string; error?: string}> = [];
  for (const ch of botState.forceSub.channels) {
    try {
      const chatInfo = (await telegramApi('getChat', {chat_id: ch.id}, 7000)) as {title?: string};
      const admins = (await telegramApi('getChatAdministrators', {chat_id: ch.id}, 7000)) as Array<{
        user?: {username?: string};
      }>;
      const botUser = (botState.verifiedUsername || ENV_BOT_USERNAME || '').toLowerCase();
      const isAdmin = admins.some((a) => (a.user?.username || '').toLowerCase() === botUser);
      results.push({
        id: ch.id,
        ok: isAdmin,
        status: isAdmin ? 'admin' : 'not_admin',
        title: chatInfo?.title || ch.title,
        error: isAdmin ? undefined : 'Bot kanalga admin qilib qo‘shilmagan.',
      });
    } catch (err) {
      results.push({
        id: ch.id,
        ok: false,
        status: 'error',
        error: err instanceof Error ? err.message : 'Kanalni tekshirib bo‘lmadi.',
      });
    }
  }
  res.json({results});
});

app.post('/api/bot/control', async (req, res) => {
  const action = typeof req.body?.action === 'string' ? req.body.action : '';
  if (!BOT_TOKEN) {
    res.status(400).json({
      error: "TELEGRAM_BOT_TOKEN sozlanmagan. Uni AI Studio Secrets bo'limiga yoki .env fayliga qo'shing.",
    });
    return;
  }

  if (action === 'start') {
    await startTelegramPolling();
  } else if (action === 'webhook') {
    const requestOrigin = req.header('origin');
    const ok = await enableTelegramWebhook(requestOrigin || undefined);
    if (!ok) {
      res.status(400).json({
        error: botState.lastError || 'Webhook yoqib bo‘lmadi.',
        ...getBotStatusPayload(),
      });
      return;
    }
  } else if (action === 'stop') {
    stopTelegramPolling();
    try {
      await telegramApi('deleteWebhook', {drop_pending_updates: false}, 8000);
    } catch {
      // Non-fatal
    }
    botState.mode = 'idle';
    botState.webhookUrl = null;
  } else if (action === 'verify') {
    await verifyTelegramBot();
  } else {
    res.status(400).json({error: "Noto'g'ri amal."});
    return;
  }

  res.json(getBotStatusPayload());
});

async function startServer() {
  if (!IS_PROD) {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MusiqaBot server listening on http://localhost:${PORT}`);
    if (BOT_TOKEN) {
      const publicOrigin = getSafeBaseUrl();
      if (publicOrigin && !/^https:\/\/ais-dev-/i.test(publicOrigin)) {
        void enableTelegramWebhook(publicOrigin).then((ok) => {
          if (!ok) void startTelegramPolling();
        });
      } else {
        void startTelegramPolling();
      }
    }
  });
}

startServer().catch((err) => {
  console.error('Server failed to start:', err);
  process.exit(1);
});
