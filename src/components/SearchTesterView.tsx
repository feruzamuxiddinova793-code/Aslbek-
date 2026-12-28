import {useEffect, useRef, useState} from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Disc3,
  ExternalLink,
  Loader2,
  Music2,
  Pause,
  Play,
  Search,
  Send,
  Volume2,
  XCircle,
} from 'lucide-react';
import {formatDuration, type NormalizedTrack, type SearchMusicResponse} from '../lib/types';

interface SearchTesterViewProps {
  externalQuery?: string | null;
  onClearExternalQuery?: () => void;
  onSearchCompleted: (query: string, count: number) => void;
  onGoToBuilder: () => void;
  botUsername?: string;
}

const SAMPLE_QUERIES = [
  'Shohruhxon',
  'Муниса Ризаева',
  'Jaloliddin Ahmadaliyev mp3 skachat',
  'Konsta Odamlar',
  'Miyagi Kosandra',
  'Xamdam Sobirov',
];

function TrackCover({src, alt}: {src: string; alt: string}) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-slate-100 text-slate-400">
        <Disc3 className="h-5 w-5" aria-hidden="true" />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="h-11 w-11 shrink-0 rounded-md border border-slate-200 object-cover bg-slate-100"
    />
  );
}

export function SearchTesterView({
  externalQuery,
  onClearExternalQuery,
  onSearchCompleted,
  onGoToBuilder,
  botUsername,
}: SearchTesterViewProps) {
  const [query, setQuery] = useState('Муниса Ризаева mp3 skachat');
  const [source, setSource] = useState<'auto' | 'itunes' | 'deezer'>('auto');
  const [normalize, setNormalize] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<SearchMusicResponse | null>(null);
  const [hasSearched, setHasSearched] = useState(false);

  // Audio preview state
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [playProgress, setPlayProgress] = useState(0);
  const [selectedPreviewTrack, setSelectedPreviewTrack] = useState<NormalizedTrack | null>(null);

  const runSearch = async (
    targetQuery: string,
    targetSource: 'auto' | 'itunes' | 'deezer' = source,
    targetNormalize: boolean = normalize
  ) => {
    const trimmed = targetQuery.trim();
    if (!trimmed) {
      setError("Qo'shiq yoki ijrochi nomini kiriting.");
      return;
    }

    stopAudio();
    setLoading(true);
    setError(null);
    setHasSearched(true);

    try {
      const params = new URLSearchParams({
        q: trimmed,
        source: targetSource,
        normalize: targetNormalize ? '1' : '0',
      });
      const res = await fetch(`/api/search-music?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Qidiruvda xato yuz berdi.');
      }
      const typed = data as SearchMusicResponse;
      setResult(typed);
      setSelectedPreviewTrack(typed.tracks[0] ?? null);
      onSearchCompleted(trimmed, typed.tracks.length);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Server bilan aloqa uzildi.');
      setResult(null);
      setSelectedPreviewTrack(null);
    } finally {
      setLoading(false);
    }
  };

  const stopAudio = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    setPlayingId(null);
    setPlayProgress(0);
  };

  const togglePlay = (track: NormalizedTrack) => {
    if (!track.previewUrl) return;
    setSelectedPreviewTrack(track);

    if (playingId === track.id && audioRef.current) {
      audioRef.current.pause();
      setPlayingId(null);
      return;
    }

    if (!audioRef.current) {
      audioRef.current = new Audio();
      audioRef.current.addEventListener('timeupdate', () => {
        const el = audioRef.current;
        if (!el || !el.duration) return;
        setPlayProgress(Math.min(100, (el.currentTime / el.duration) * 100));
      });
      audioRef.current.addEventListener('ended', () => {
        setPlayingId(null);
        setPlayProgress(0);
      });
      audioRef.current.addEventListener('error', () => {
        setPlayingId(null);
        setPlayProgress(0);
      });
    }

    audioRef.current.src = track.previewUrl;
    audioRef.current.play().then(
      () => setPlayingId(track.id),
      () => setPlayingId(null)
    );
  };

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (externalQuery) {
      setQuery(externalQuery);
      void runSearch(externalQuery, source, normalize);
      onClearExternalQuery?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalQuery]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runSearch(query, source, normalize);
  };

  const topTracks = result?.tracks.slice(0, 5) ?? [];
  const activeTrack = playingId
    ? result?.tracks.find((t) => t.id === playingId) ?? null
    : selectedPreviewTrack;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Jonli qidiruv sinovi
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-slate-600">
            Qo‘shiq nomini kirill, lotin yoki shovqin so‘zlar (`mp3`, `skachat`) bilan yozib ko‘ring.
            Aqlli qidiruv zanjiri botingiz nima sababdan “topilmadi” deyishini real API orqali ko‘rsatadi.
          </p>
        </div>
        <button
          type="button"
          onClick={onGoToBuilder}
          className="inline-flex items-center gap-2 self-start rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 whitespace-nowrap shrink-0"
        >
          Tayyor bot kodini olish
          <ArrowRight className="h-4 w-4 text-slate-500" aria-hidden="true" />
        </button>
      </div>

      {/* Search Form Card */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Masalan: Шоҳруҳхон, Jaloliddin Ahmadaliyev mp3..."
                aria-label="Qo'shiq yoki ijrochi nomi"
                className="h-11 w-full rounded-lg border border-slate-300 bg-white pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-600/20"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-sky-600 px-6 text-sm font-medium text-white transition-colors hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 whitespace-nowrap shrink-0"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Qidirilmoqda
                </>
              ) : (
                <>
                  <Search className="h-4 w-4" aria-hidden="true" />
                  Sinab ko‘rish
                </>
              )}
            </button>
          </div>

          <div className="flex flex-col gap-3 border-t border-slate-100 pt-3.5 md:flex-row md:items-center md:justify-between">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1" role="tablist" aria-label="Qidiruv manbasi">
                {([
                  {id: 'auto', label: 'Avto zaxira'},
                  {id: 'itunes', label: 'iTunes'},
                  {id: 'deezer', label: 'Deezer'},
                ] as const).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={source === item.id}
                    onClick={() => {
                      setSource(item.id);
                      if (hasSearched && query.trim()) {
                        void runSearch(query, item.id, normalize);
                      }
                    }}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      source === item.id
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700 select-none">
                <input
                  type="checkbox"
                  checked={normalize}
                  onChange={(e) => {
                    const next = e.target.checked;
                    setNormalize(next);
                    if (hasSearched && query.trim()) {
                      void runSearch(query, source, next);
                    }
                  }}
                  className="h-4 w-4 rounded border-slate-300 text-sky-600 focus:ring-sky-600"
                />
                So‘rovni tozalash va Kirill → Lotin o‘girish
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
              <span>Sinash uchun:</span>
              {SAMPLE_QUERIES.slice(0, 4).map((sample) => (
                <button
                  key={sample}
                  type="button"
                  onClick={() => {
                    setQuery(sample);
                    void runSearch(sample, source, normalize);
                  }}
                  className="font-medium text-slate-700 underline decoration-slate-300 underline-offset-2 transition-colors hover:text-sky-700 hover:decoration-sky-600"
                >
                  {sample}
                </button>
              ))}
            </div>
          </div>
        </form>
      </div>

      {error && (
        <div className="flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
          <div>{error}</div>
        </div>
      )}

      {/* Results & Telegram Preview Split */}
      {loading && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-8">
            {[1, 2, 3, 4].map((idx) => (
              <div
                key={idx}
                className="flex h-16 items-center gap-3 rounded-lg border border-slate-200 bg-white px-4"
              >
                <div className="h-11 w-11 animate-pulse rounded-md bg-slate-100" />
                <div className="flex-1 space-y-2">
                  <div className="h-3.5 w-48 animate-pulse rounded bg-slate-100" />
                  <div className="h-3 w-32 animate-pulse rounded bg-slate-100" />
                </div>
              </div>
            ))}
          </div>
          <div className="h-72 animate-pulse rounded-xl border border-slate-200 bg-white lg:col-span-4" />
        </div>
      )}

      {!loading && !hasSearched && (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-600">
            <Music2 className="h-5 w-5" aria-hidden="true" />
          </div>
          <h2 className="mt-4 text-base font-semibold text-slate-900">
            Musiqa qidiruvini sinab ko‘ring
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-600">
            Yuqoridagi maydonga istalgan qo‘shiq nomini yozing yoki tayyor namunalardan birini tanlang.
            Natijalar bilan birga Telegram botingiz javob ko‘rinishi ham paydo bo‘ladi.
          </p>
          <button
            type="button"
            onClick={() => void runSearch(query, source, normalize)}
            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-slate-800 whitespace-nowrap"
          >
            Namuna qidiruvni ishga tushirish
          </button>
        </div>
      )}

      {!loading && result && (
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          {/* Left: Pipeline trace + tracks table */}
          <div className="space-y-5 lg:col-span-8">
            {/* Query Trace Strip */}
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <h2 className="text-sm font-semibold text-slate-900">Qidiruv zanjiri</h2>
                <span className="font-mono text-xs text-slate-500 tabular-nums">
                  {result.tracks.length} ta noyob natija
                </span>
              </div>

              {result.normalizeEnabled && (
                <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-600">
                  <span className="font-mono text-slate-900">{result.originalQuery}</span>
                  {result.cleanedQuery !== result.originalQuery && (
                    <>
                      <ArrowRight className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                      <span className="font-mono text-sky-700">{result.cleanedQuery}</span>
                    </>
                  )}
                  {result.hadCyrillic && result.transliteratedQuery !== result.cleanedQuery && (
                    <>
                      <ArrowRight className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                      <span className="font-mono text-sky-700">{result.transliteratedQuery}</span>
                    </>
                  )}
                </div>
              )}

              <div className="mt-3 divide-y divide-slate-100">
                {result.steps.map((step, i) => (
                  <div
                    key={`${step.source}-${step.query}-${i}`}
                    className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      {step.status === 'hit' && (
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
                      )}
                      {step.status === 'empty' && (
                        <AlertCircle className="h-3.5 w-3.5 shrink-0 text-amber-600" aria-hidden="true" />
                      )}
                      {step.status === 'error' && (
                        <XCircle className="h-3.5 w-3.5 shrink-0 text-red-600" aria-hidden="true" />
                      )}
                      <span className="font-medium text-slate-800">{step.label}</span>
                      <span className="text-slate-400" aria-hidden="true">·</span>
                      <span className="font-mono text-slate-600">{step.source}</span>
                      <span className="text-slate-400" aria-hidden="true">·</span>
                      <span className="truncate font-mono text-slate-500">“{step.query}”</span>
                    </div>
                    <div className="flex items-center gap-2 font-mono text-slate-600 tabular-nums shrink-0">
                      <span>{step.status === 'error' ? step.note || 'Xato' : `${step.count} ta`}</span>
                      <span className="text-slate-300" aria-hidden="true">·</span>
                      <span className="text-slate-400">{step.durationMs} ms</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Track List */}
            {result.tracks.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
                <p className="text-sm font-semibold text-slate-900">
                  “{result.originalQuery}” bo‘yicha natija topilmadi
                </p>
                <p className="mx-auto mt-1 max-w-md text-sm text-slate-600">
                  {!normalize
                    ? 'So‘rovni tozalash va kirill → lotin o‘girish o‘chirilgan. Uni yoqib qaytadan urinib ko‘ring.'
                    : 'Ijrochi va qo‘shiq nomini qisqaroq yozing yoki Avto zaxira rejimini tanlang.'}
                </p>
                {!normalize && (
                  <button
                    type="button"
                    onClick={() => {
                      setNormalize(true);
                      void runSearch(query, 'auto', true);
                    }}
                    className="mt-4 rounded-lg bg-sky-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-sky-700"
                  >
                    Aqlli qidiruvni yoqib qayta urinish
                  </button>
                )}
              </div>
            ) : (
              <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                  <h2 className="text-sm font-semibold text-slate-900">Topilgan qo‘shiqlar</h2>
                  <span className="text-xs text-slate-500">
                    30 soniyalik rasmiy namuna
                  </span>
                </div>

                <ul className="divide-y divide-slate-100">
                  {result.tracks.map((track) => {
                    const isPlaying = playingId === track.id;
                    const isSelected = selectedPreviewTrack?.id === track.id;
                    return (
                      <li
                        key={track.id}
                        className={`flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-slate-50 ${
                          isSelected ? 'bg-sky-50/50' : ''
                        }`}
                      >
                        <TrackCover src={track.coverUrl} alt={`${track.artist} — ${track.title}`} />

                        <div className="min-w-0 flex-1">
                          <div className="truncate text-sm font-medium text-slate-900">
                            {track.title}
                          </div>
                          <div className="flex items-center gap-1.5 truncate text-xs text-slate-500">
                            <span className="truncate text-slate-700">{track.artist}</span>
                            {track.album && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="truncate">{track.album}</span>
                              </>
                            )}
                            <span aria-hidden="true">·</span>
                            <span className="font-mono">{track.source}</span>
                            {track.releaseYear && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="tabular-nums">{track.releaseYear}</span>
                              </>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <span className="hidden font-mono text-xs text-slate-500 tabular-nums sm:inline">
                            {formatDuration(track.durationSec)}
                          </span>

                          {track.previewUrl && (
                            <button
                              type="button"
                              onClick={() => togglePlay(track)}
                              aria-label={isPlaying ? 'To‘xtatish' : 'Tinglash'}
                              className={`flex h-9 w-9 items-center justify-center rounded-lg border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 ${
                                isPlaying
                                  ? 'border-sky-600 bg-sky-600 text-white'
                                  : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                              }`}
                            >
                              {isPlaying ? (
                                <Pause className="h-4 w-4" aria-hidden="true" />
                              ) : (
                                <Play className="h-4 w-4 translate-x-px" aria-hidden="true" />
                              )}
                            </button>
                          )}

                          {track.externalUrl && (
                            <a
                              href={track.externalUrl}
                              target="_blank"
                              rel="noreferrer"
                              aria-label={`${track.title} manbada ochish`}
                              className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 transition-colors hover:border-slate-300 hover:text-slate-900"
                            >
                              <ExternalLink className="h-4 w-4" aria-hidden="true" />
                            </a>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </div>

          {/* Right: Live Telegram Bot Reply Preview */}
          <aside className="space-y-4 lg:col-span-4 lg:sticky lg:top-6">
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
              <div className="flex items-center gap-2.5 border-b border-slate-200 bg-slate-900 px-4 py-3 text-white">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-sky-500 text-white">
                  <Send className="h-4 w-4 -translate-x-px translate-y-px" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold">
                    {botUsername ? `@${botUsername}` : 'MusiqaBot ko‘rinishi'}
                  </div>
                  <div className="text-xs text-slate-300">Telegram javob namunasi</div>
                </div>
              </div>

              <div className="space-y-3 bg-slate-100 p-4">
                {/* User message */}
                <div className="ml-auto max-w-[85%] rounded-lg bg-sky-600 px-3 py-2 text-xs text-white">
                  {result.originalQuery}
                </div>

                {/* Bot reply */}
                <div className="max-w-[95%] space-y-2">
                  <div className="rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-xs text-slate-800">
                    {topTracks.length > 0 ? (
                      <div className="space-y-1">
                        <div className="font-semibold text-slate-900">Topilgan musiqalar:</div>
                        {topTracks.map((t, idx) => (
                          <div key={t.id} className="truncate text-slate-700 tabular-nums">
                            {idx + 1}. {t.artist} — {t.title} ({formatDuration(t.durationSec)})
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div>
                        “{result.originalQuery}” bo‘yicha musiqa topilmadi. Ijrochi nomini qisqaroq yozib ko‘ring.
                      </div>
                    )}
                  </div>

                  {topTracks.length > 0 && (
                    <div className="grid grid-cols-1 gap-1.5">
                      {topTracks.map((t, idx) => (
                        <button
                          key={`btn-${t.id}`}
                          type="button"
                          onClick={() => togglePlay(t)}
                          className={`flex items-center justify-between gap-2 rounded-md border px-2.5 py-1.5 text-left text-xs font-medium transition-colors ${
                            playingId === t.id
                              ? 'border-sky-600 bg-sky-50 text-sky-900'
                              : 'border-slate-300/80 bg-white/95 text-slate-800 hover:bg-white'
                          }`}
                        >
                          <span className="truncate">
                            {idx + 1}. {t.title}
                          </span>
                          <span className="font-mono text-[11px] text-slate-500 tabular-nums shrink-0">
                            {formatDuration(t.durationSec)}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {activeTrack && (
                <div className="border-t border-slate-200 bg-white p-4">
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => togglePlay(activeTrack)}
                      disabled={!activeTrack.previewUrl}
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-white transition-colors hover:bg-slate-800 disabled:opacity-40"
                      aria-label={playingId === activeTrack.id ? 'Pauza' : 'Ijro etish'}
                    >
                      {playingId === activeTrack.id ? (
                        <Pause className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Play className="h-4 w-4 translate-x-px" aria-hidden="true" />
                      )}
                    </button>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs font-semibold text-slate-900">
                        {activeTrack.title}
                      </div>
                      <div className="truncate text-xs text-slate-500">
                        {activeTrack.artist}
                      </div>
                    </div>
                    <Volume2 className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                  </div>
                  <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full bg-sky-600 transition-transform duration-150 ease-out origin-left"
                      style={{transform: `scaleX(${(playingId === activeTrack.id ? playProgress : 0) / 100})`}}
                    />
                  </div>
                </div>
              )}
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
