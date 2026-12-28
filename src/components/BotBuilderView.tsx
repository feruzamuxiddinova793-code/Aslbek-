import {useMemo, useState} from 'react';
import {Check, Copy, Download, ShieldAlert, Terminal} from 'lucide-react';
import {generateBotBundle} from '../lib/botTemplates';
import type {BotGeneratorConfig, BotStack, SearchMode} from '../lib/types';

interface BotBuilderViewProps {
  botUsername?: string;
}

export function BotBuilderView({botUsername = ''}: BotBuilderViewProps) {
  const [config, setConfig] = useState<BotGeneratorConfig>({
    stack: 'aiogram3',
    mode: 'hybrid',
    transliterate: true,
    cleanQuery: true,
    inlineButtons: true,
    detailedErrors: true,
    forceSub: true,
  });

  const [activeFilename, setActiveFilename] = useState<string>('bot.py');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const bundle = useMemo(() => generateBotBundle(config, botUsername), [config, botUsername]);

  const currentFile =
    bundle.files.find((f) => f.filename === activeFilename) ?? bundle.files[0];

  const handleCopy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800);
    } catch {
      // Fallback ignored silently if clipboard blocked
    }
  };

  const handleDownload = (filename: string, content: string) => {
    const blob = new Blob([content], {type: 'text/plain;charset=utf-8'});
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handleStackChange = (stack: BotStack) => {
    setConfig((prev) => ({...prev, stack}));
    setActiveFilename(stack === 'telegraf' ? 'bot.js' : 'bot.py');
  };

  const codeLines = currentFile.content.split('\n');

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Tayyor tuzatilgan bot kodi
        </h1>
        <p className="max-w-2xl text-sm leading-relaxed text-slate-600">
          Botingiz “topilmadi” demasligi uchun ko‘p manbali qidiruv (`yt-dlp` + Deezer + iTunes),
          kirill/lotin o‘girish va so‘rovni tozalash tayyor holda qo‘shilgan.
        </p>
      </div>

      {/* Config Panel */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-5 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-4">
          <div className="space-y-2.5">
            <label className="text-xs font-semibold text-slate-900">Kutubxona / til</label>
            <div className="grid grid-cols-1 gap-1.5" role="radiogroup" aria-label="Kutubxona">
              {([
                {id: 'aiogram3', label: 'Python · aiogram 3', desc: 'Zamonaviy va tezkor (tavsiya etiladi)'},
                {id: 'telebot', label: 'Python · telebot', desc: 'pyTelegramBotAPI — oddiy va ommabop'},
                {id: 'telegraf', label: 'Node.js · telegraf', desc: 'JavaScript ishlatadiganlar uchun'},
              ] as const).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role="radio"
                  aria-checked={config.stack === item.id}
                  onClick={() => handleStackChange(item.id)}
                  className={`flex flex-col rounded-lg border px-3 py-2.5 text-left transition-colors ${
                    config.stack === item.id
                      ? 'border-sky-600 bg-sky-50/70 text-slate-900'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <span className="text-sm font-medium">{item.label}</span>
                  <span className="text-xs text-slate-500">{item.desc}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2.5 border-t border-slate-100 pt-4">
            <label className="text-xs font-semibold text-slate-900">Qidiruv manbasi</label>
            <div className="flex flex-col gap-1.5" role="radiogroup" aria-label="Qidiruv manbasi">
              {([
                {id: 'hybrid', label: 'Aralash (YouTube + Deezer + iTunes)'},
                {id: 'ytdlp', label: 'Faqat YouTube (to‘liq MP3)'},
                {id: 'api', label: 'Faqat API (ffmpeg kerak emas)'},
              ] as Array<{id: SearchMode; label: string}>).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  role="radio"
                  aria-checked={config.mode === m.id}
                  onClick={() => setConfig((prev) => ({...prev, mode: m.id}))}
                  className={`rounded-lg border px-3 py-2 text-left text-xs font-medium transition-colors ${
                    config.mode === m.id
                      ? 'border-sky-600 bg-sky-50/70 text-sky-900'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3 border-t border-slate-100 pt-4">
            <div className="text-xs font-semibold text-slate-900">Himoya va qulayliklar</div>
            {([
              {key: 'transliterate', label: 'Kirill → Lotin o‘girish'},
              {key: 'cleanQuery', label: 'Ortiqcha so‘zlarni tozalash (mp3, skachat)'},
              {key: 'inlineButtons', label: 'Inline tugmalar bilan tanlash'},
              {key: 'detailedErrors', label: 'Tushunarli xato xabarlari'},
              {key: 'forceSub', label: 'Majburiy obuna (kanal tekshiruvi)'},
            ] as const).map((toggle) => (
              <label
                key={toggle.key}
                className="flex cursor-pointer items-center gap-2.5 text-xs text-slate-700 select-none"
              >
                <input
                  type="checkbox"
                  checked={Boolean(config[toggle.key])}
                  onChange={(e) =>
                    setConfig((prev) => ({...prev, [toggle.key]: e.target.checked}))
                  }
                  className="h-4 w-4 rounded border-slate-300 text-sky-600 focus:ring-sky-600"
                />
                <span>{toggle.label}</span>
              </label>
            ))}
          </div>

          <div className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50/80 p-3 text-xs leading-relaxed text-amber-900">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
            <span>
              Bot tokeningizni kod ichiga yozmang — <code className="font-mono">.env</code> faylida saqlang.
            </span>
          </div>
        </div>

        {/* Code Viewer */}
        <div className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-slate-950 lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-slate-900 px-3 py-2">
            <div className="flex items-center gap-1 overflow-x-auto">
              {bundle.files.map((file) => (
                <button
                  key={file.filename}
                  type="button"
                  onClick={() => setActiveFilename(file.filename)}
                  className={`rounded-md px-3 py-1.5 font-mono text-xs transition-colors whitespace-nowrap shrink-0 ${
                    currentFile.filename === file.filename
                      ? 'bg-slate-800 text-white'
                      : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-200'
                  }`}
                >
                  {file.filename}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => void handleCopy(currentFile.content, currentFile.filename)}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:bg-slate-700 whitespace-nowrap"
              >
                {copiedKey === currentFile.filename ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                    Nusxa olindi
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    Nusxa olish
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => handleDownload(currentFile.filename, currentFile.content)}
                className="inline-flex items-center gap-1.5 rounded-md bg-sky-600 px-2.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-sky-500 whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Yuklab olish
              </button>
            </div>
          </div>

          <div className="code-scroll max-h-[560px] overflow-auto p-4 font-mono text-[12.5px] leading-relaxed text-slate-100">
            <table className="w-full border-collapse">
              <tbody>
                {codeLines.map((line, i) => (
                  <tr key={i} className="hover:bg-slate-900/70">
                    <td className="w-10 select-none pr-4 text-right align-top text-slate-600 tabular-nums">
                      {i + 1}
                    </td>
                    <td className="whitespace-pre text-slate-100">{line || ' '}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Setup Steps */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
          <Terminal className="h-4 w-4 text-slate-500" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-slate-900">Ishga tushirish bosqichlari</h2>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
          {bundle.setupSteps.map((step) => (
            <div key={step.title} className="space-y-2 rounded-lg border border-slate-100 bg-slate-50/70 p-3.5">
              <div className="text-sm font-medium text-slate-900">{step.title}</div>
              <p className="text-xs leading-relaxed text-slate-600">{step.detail}</p>
              {step.command && (
                <div className="flex items-center justify-between gap-2 rounded-md border border-slate-200 bg-white px-3 py-2">
                  <code className="overflow-x-auto font-mono text-xs text-slate-800 whitespace-nowrap">
                    {step.command}
                  </code>
                  <button
                    type="button"
                    onClick={() => void handleCopy(step.command!, step.title)}
                    aria-label="Buyruqdan nusxa olish"
                    className="shrink-0 text-slate-500 transition-colors hover:text-slate-900"
                  >
                    {copiedKey === step.title ? (
                      <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
