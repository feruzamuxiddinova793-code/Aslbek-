import {useEffect, useState} from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Copy,
  Check,
  ExternalLink,
  Loader2,
  Play,
  RefreshCw,
  ShieldCheck,
  Square,
} from 'lucide-react';
import {ForceSubPanel} from './ForceSubPanel';

interface BotStatusResponse {
  configured: boolean;
  running: boolean;
  mode: 'idle' | 'polling' | 'webhook';
  webhookUrl: string | null;
  appUrlConfigured: boolean;
  username: string | null;
  verified: boolean;
  handledQueries: number;
  tracksSent: number;
  lastError: string | null;
}

interface ConnectBotViewProps {
  botUsername: string;
  onBotUsernameChange: (username: string) => void;
  onGoToBuilder: () => void;
}

export function ConnectBotView({
  botUsername,
  onBotUsernameChange,
  onGoToBuilder,
}: ConnectBotViewProps) {
  const [usernameInput, setUsernameInput] = useState(botUsername);
  const [savedNotice, setSavedNotice] = useState(false);
  const [status, setStatus] = useState<BotStatusResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const cleanUsername = (raw: string) => raw.trim().replace(/^https?:\/\/t\.me\//i, '').replace(/^@/, '').replace(/[^a-zA-Z0-9_]/g, '');

  const fetchStatus = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/bot/status');
      const data = (await res.json()) as BotStatusResponse;
      if (!res.ok) throw new Error('Bot holatini olib bo‘lmadi.');
      setStatus(data);
      if (data.username && !botUsername) {
        onBotUsernameChange(data.username);
        setUsernameInput(data.username);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Server bilan aloqa xatosi.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchStatus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSaveUsername = (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = cleanUsername(usernameInput);
    onBotUsernameChange(normalized);
    setUsernameInput(normalized);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 1800);
  };

  const handleControl = async (action: 'start' | 'stop' | 'verify' | 'webhook') => {
    setActionLoading(action);
    setError(null);
    try {
      const res = await fetch('/api/bot/control', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({action}),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Amal bajarilmadi.');
      }
      setStatus(data as BotStatusResponse);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Xatolik yuz berdi.');
    } finally {
      setActionLoading(null);
    }
  };

  const handleCopy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const effectiveUsername = status?.verified && status.username
    ? status.username
    : cleanUsername(botUsername);

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Botni ulash
        </h1>
        <p className="max-w-2xl text-sm leading-relaxed text-slate-600">
          Botingizning ochiq <span className="font-mono text-slate-800">@username</span> nomini kiriting.
          Xavfsizlik uchun API token faqat server muhitida (<span className="font-mono text-slate-800">TELEGRAM_BOT_TOKEN</span>) saqlanadi.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Public Username Form */}
        <div className="space-y-5 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-6">
          <div className="space-y-1">
            <h2 className="text-sm font-semibold text-slate-900">Bot username nomi</h2>
            <p className="text-xs leading-relaxed text-slate-600">
              Bu ochiq manzil (@BotFather dan olingan) — namuna ko‘rinishi va bot havolasida ishlatiladi.
            </p>
          </div>

          <form onSubmit={handleSaveUsername} className="space-y-3">
            <div>
              <label htmlFor="bot-username" className="mb-1.5 block text-xs font-medium text-slate-700">
                Telegram username
              </label>
              <div className="flex items-center rounded-lg border border-slate-300 bg-white focus-within:border-sky-600 focus-within:ring-2 focus-within:ring-sky-600/20">
                <span className="select-none pl-3.5 text-sm font-medium text-slate-400">@</span>
                <input
                  id="bot-username"
                  type="text"
                  value={usernameInput}
                  onChange={(e) => setUsernameInput(e.target.value)}
                  placeholder="mening_musiqa_bot"
                  className="h-10 w-full rounded-r-lg bg-transparent px-2 text-sm font-mono text-slate-900 placeholder:text-slate-400 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="submit"
                className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-slate-800 whitespace-nowrap"
              >
                Saqlash
              </button>
              {savedNotice && (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Saqlandi
                </span>
              )}
              {effectiveUsername && (
                <a
                  href={`https://t.me/${effectiveUsername}`}
                  target="_blank"
                  rel="noreferrer"
                  className="ml-auto inline-flex items-center gap-1 text-xs font-medium text-sky-700 hover:text-sky-900 whitespace-nowrap"
                >
                  t.me/{effectiveUsername}
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              )}
            </div>
          </form>

          <div className="flex items-start gap-2.5 rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs leading-relaxed text-slate-700">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-sky-700" aria-hidden="true" />
            <div>
              <div className="font-semibold text-slate-900">Nega tokenni shu yerga yozmaymiz?</div>
              <p className="mt-0.5 text-slate-600">
                Bot tokeningiz — parol kabi maxfiy kalit. Uni veb-sahifa formasiga yoki oddiy chatga
                yozish xavfsiz emas. Shu sababli tokenni faqat <strong>Secrets</strong> paneli yoki
                serverdagi <code className="font-mono">.env</code> fayliga kiritish tavsiya etiladi.
              </p>
            </div>
          </div>
        </div>

        {/* Right: Server Connection Status */}
        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-6">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-900">Serverdagi bot holati</h2>
            <button
              type="button"
              onClick={() => void fetchStatus()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60 whitespace-nowrap"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
              Yangilash
            </button>
          </div>

          {error && (
            <div className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          {loading && !status ? (
            <div className="flex items-center gap-2 py-6 text-xs text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Holat tekshirilmoqda...
            </div>
          ) : status ? (
            <div className="space-y-4">
              <div className="divide-y divide-slate-100 rounded-lg border border-slate-100 bg-slate-50/70 px-4">
                <div className="flex items-center justify-between py-2.5 text-xs">
                  <span className="text-slate-600">TELEGRAM_BOT_TOKEN</span>
                  <span className={`font-medium ${status.configured ? 'text-emerald-700' : 'text-amber-700'}`}>
                    {status.configured ? 'Sozlangan' : 'Kiritilmagan'}
                  </span>
                </div>
                <div className="flex items-center justify-between py-2.5 text-xs">
                  <span className="text-slate-600">Bot holati</span>
                  <span className={`font-medium ${status.running ? 'text-emerald-700' : 'text-slate-700'}`}>
                    {status.running
                      ? status.mode === 'webhook'
                        ? 'Ishlamoqda (24/7 Webhook)'
                        : 'Ishlamoqda (Sinov · Polling)'
                      : 'To‘xtatilgan'}
                  </span>
                </div>
                {status.webhookUrl && (
                  <div className="flex items-center justify-between gap-2 py-2.5 text-xs">
                    <span className="text-slate-600 shrink-0">Webhook manzil</span>
                    <span className="truncate font-mono text-[11px] text-slate-800">
                      {status.webhookUrl}
                    </span>
                  </div>
                )}
                <div className="flex items-center justify-between py-2.5 text-xs">
                  <span className="text-slate-600">Tasdiqlangan username</span>
                  <span className="font-mono text-slate-900">
                    {status.username ? `@${status.username}` : '—'}
                  </span>
                </div>
                <div className="flex items-center justify-between py-2.5 text-xs">
                  <span className="text-slate-600">Qidiruvlar / yuborilgan audio</span>
                  <span className="font-mono text-slate-900 tabular-nums">
                    {status.handledQueries} / {status.tracksSent}
                  </span>
                </div>
              </div>

              {status.lastError && (
                <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
                  <span className="break-words">{status.lastError}</span>
                </div>
              )}

              {status.configured ? (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    {status.mode !== 'webhook' && (
                      <button
                        type="button"
                        onClick={() => void handleControl('webhook')}
                        disabled={actionLoading !== null}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-sky-700 disabled:opacity-60 whitespace-nowrap"
                      >
                        <Play className="h-3.5 w-3.5" aria-hidden="true" />
                        {actionLoading === 'webhook' ? 'Ulanmoqda...' : '24/7 Webhook yoqish'}
                      </button>
                    )}

                    {status.mode !== 'polling' && (
                      <button
                        type="button"
                        onClick={() => void handleControl('start')}
                        disabled={actionLoading !== null}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50 disabled:opacity-60 whitespace-nowrap"
                      >
                        <Play className="h-3.5 w-3.5" aria-hidden="true" />
                        {actionLoading === 'start' ? 'Yoqilmoqda...' : 'Polling yoqish'}
                      </button>
                    )}

                    {status.running && (
                      <button
                        type="button"
                        onClick={() => void handleControl('stop')}
                        disabled={actionLoading !== null}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50 disabled:opacity-60 whitespace-nowrap"
                      >
                        <Square className="h-3.5 w-3.5" aria-hidden="true" />
                        {actionLoading === 'stop' ? 'To‘xtatilmoqda...' : 'To‘xtatish'}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => void handleControl('verify')}
                      disabled={actionLoading !== null}
                      className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60 whitespace-nowrap"
                    >
                      Tekshirish
                    </button>
                  </div>

                  <p className="text-xs leading-relaxed text-slate-600">
                    24/7 uzluksiz ishlash uchun ilovani <strong>Publish</strong> qiling — server
                    ishga tushganda avtomatik <strong>Webhook</strong> rejimiga o‘tadi va Telegram
                    xabar yuborganda darhol uyg‘onib javob beradi.
                  </p>
                </div>
              ) : (
                <p className="text-xs leading-relaxed text-slate-600">
                  Serverda botni bevosita yoqish uchun quyidagi qadamlarni bajaring yoki tayyor
                  Python/Node.js kodini o‘zingizda ishga tushiring.
                </p>
              )}
            </div>
          ) : null}
        </div>
      </div>

      {/* Live Mandatory Subscription Panel */}
      <ForceSubPanel />

      {/* Secure Setup Instructions */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <h2 className="text-sm font-semibold text-slate-900">
            TELEGRAM_BOT_TOKEN ni xavfsiz kiritish
          </h2>
          <button
            type="button"
            onClick={onGoToBuilder}
            className="text-xs font-medium text-sky-700 hover:text-sky-900 whitespace-nowrap"
          >
            Yoki tayyor Python/Node.js kodni yuklab olish
          </button>
        </div>

        <ol className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
          <li className="space-y-2 rounded-lg border border-slate-100 bg-slate-50/70 p-4">
            <div className="text-xs font-semibold text-slate-900">1. Token oling</div>
            <p className="text-xs leading-relaxed text-slate-600">
              Telegramda <span className="font-mono">@BotFather</span> ga kirib <span className="font-mono">/mybots</span> → botingiz → <strong>API Token</strong> ni nusxa oling.
            </p>
          </li>

          <li className="space-y-2 rounded-lg border border-slate-100 bg-slate-50/70 p-4">
            <div className="text-xs font-semibold text-slate-900">2. Secrets ga qo‘shing</div>
            <p className="text-xs leading-relaxed text-slate-600">
              AI Studio <strong>Secrets</strong> panelida (yoki lokal <code className="font-mono">.env</code> faylida) quyidagi nom bilan saqlang:
            </p>
            <div className="flex items-center justify-between gap-2 rounded-md border border-slate-200 bg-white px-2.5 py-1.5">
              <code className="font-mono text-xs text-slate-900">TELEGRAM_BOT_TOKEN</code>
              <button
                type="button"
                onClick={() => void handleCopy('TELEGRAM_BOT_TOKEN', 'env-token')}
                aria-label="Nusxa olish"
                className="text-slate-500 hover:text-slate-900"
              >
                {copiedKey === 'env-token' ? (
                  <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </button>
            </div>
          </li>

          <li className="space-y-2 rounded-lg border border-slate-100 bg-slate-50/70 p-4">
            <div className="text-xs font-semibold text-slate-900">3. Botni yoqing</div>
            <p className="text-xs leading-relaxed text-slate-600">
              Token saqlangach, yuqoridagi <strong>Yangilash</strong> va <strong>Botni ishga tushirish</strong> tugmasini bosing. Botingiz Telegramda musiqa topishni boshlaydi.
            </p>
          </li>
        </ol>
      </div>
    </div>
  );
}
