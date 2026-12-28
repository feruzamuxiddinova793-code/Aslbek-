import {useMemo, useState} from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Info,
  XCircle,
} from 'lucide-react';
import {analyzeBotCode, BROKEN_SAMPLES, SYMPTOM_GUIDES} from '../lib/codeAnalyzer';

interface CodeAnalyzerViewProps {
  onGoToBuilder: () => void;
}

export function CodeAnalyzerView({onGoToBuilder}: CodeAnalyzerViewProps) {
  const [code, setCode] = useState(BROKEN_SAMPLES[0].code);
  const [openSymptom, setOpenSymptom] = useState<string>(SYMPTOM_GUIDES[0].id);

  const issues = useMemo(() => analyzeBotCode(code), [code]);

  const criticalCount = issues.filter((i) => i.severity === 'critical').length;
  const warningCount = issues.filter((i) => i.severity === 'warning').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Kodni tekshirish va tuzatish
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-slate-600">
            O‘z bot kodingizni joylashtiring — tizim “topilmadi” xatosiga olib keladigan eng ko‘p
            uchraydigan muammolarni darhol aniqlaydi va to‘g‘ri yechimini ko‘rsatadi.
          </p>
        </div>
        <button
          type="button"
          onClick={onGoToBuilder}
          className="inline-flex items-center gap-2 self-start rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0"
        >
          Tayyor ishlaydigan kod
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* Analyzer Workspace */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 lg:col-span-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="bot-code-input" className="text-sm font-semibold text-slate-900">
              Bot kodingiz (Python / Node.js)
            </label>
            <button
              type="button"
              onClick={() => setCode('')}
              className="text-xs font-medium text-slate-500 transition-colors hover:text-slate-900"
            >
              Tozalash
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span>Namunalar:</span>
            {BROKEN_SAMPLES.map((sample) => (
              <button
                key={sample.id}
                type="button"
                onClick={() => setCode(sample.code)}
                className="font-medium text-sky-700 underline decoration-sky-200 underline-offset-2 transition-colors hover:text-sky-900"
              >
                {sample.label}
              </button>
            ))}
          </div>

          <textarea
            id="bot-code-input"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            spellCheck={false}
            placeholder="Shu yerga Telegram musiqa bot kodingizni joylashtiring..."
            className="code-scroll h-[380px] w-full resize-y rounded-lg border border-slate-800 bg-slate-950 p-4 font-mono text-[12.5px] leading-relaxed text-slate-100 placeholder:text-slate-500 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/30"
          />

          <p className="text-xs text-slate-500">
            Tekshiruv to‘liq brauzeringiz ichida bajariladi — kodingiz hech qayerga yuborilmaydi.
          </p>
        </div>

        {/* Findings List */}
        <div className="space-y-4 lg:col-span-6">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3">
            <h2 className="text-sm font-semibold text-slate-900">Topilgan muammolar</h2>
            <div className="flex items-center gap-2 text-xs text-slate-600 tabular-nums">
              <span>{criticalCount} ta jiddiy</span>
              <span aria-hidden="true">·</span>
              <span>{warningCount} ta ogohlantirish</span>
              <span aria-hidden="true">·</span>
              <span>{issues.length} ta jami</span>
            </div>
          </div>

          {!code.trim() ? (
            <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
              Chapdagi oynaga bot kodingizni joylashtiring yoki yuqoridagi namunalardan birini tanlang.
            </div>
          ) : issues.length === 0 ? (
            <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-5 text-sm text-emerald-900">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" aria-hidden="true" />
              <div>
                <div className="font-semibold">Asosiy qidiruv xatolari topilmadi</div>
                <p className="mt-1 text-xs leading-relaxed text-emerald-800">
                  Kodingizda keng tarqalgan xatolar ko‘rinmayapti. Agar baribir “topilmadi” desa,
                  quyidagi bo‘limdan `ffmpeg` va `yt-dlp` yangilanishini tekshiring.
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {issues.map((issue) => {
                const isCritical = issue.severity === 'critical';
                const isWarning = issue.severity === 'warning';
                return (
                  <div
                    key={issue.id}
                    className="space-y-3 rounded-xl border border-slate-200 bg-white p-4"
                  >
                    <div className="flex items-start gap-2.5">
                      {isCritical && (
                        <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
                      )}
                      {isWarning && (
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
                      )}
                      {!isCritical && !isWarning && (
                        <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-600" aria-hidden="true" />
                      )}
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-x-2 text-xs">
                          <span
                            className={
                              isCritical
                                ? 'font-semibold text-red-700'
                                : isWarning
                                ? 'font-semibold text-amber-700'
                                : 'font-semibold text-sky-700'
                            }
                          >
                            {isCritical ? 'Jiddiy xato' : isWarning ? 'Ogohlantirish' : 'Tavsiya'}
                          </span>
                          <span className="text-slate-300" aria-hidden="true">·</span>
                          <span className="text-slate-500">{issue.fixTitle}</span>
                        </div>
                        <h3 className="text-sm font-semibold text-slate-900">{issue.title}</h3>
                        <p className="text-xs leading-relaxed text-slate-600">{issue.explanation}</p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <div className="rounded-lg border border-red-200/80 bg-red-50/50 p-2.5">
                        <div className="mb-1 text-[11px] font-medium text-red-800">Eski (xato)</div>
                        <pre className="overflow-x-auto font-mono text-[11px] leading-relaxed text-red-950">
                          {issue.beforeCode}
                        </pre>
                      </div>
                      <div className="rounded-lg border border-emerald-200/80 bg-emerald-50/50 p-2.5">
                        <div className="mb-1 text-[11px] font-medium text-emerald-800">To‘g‘ri variant</div>
                        <pre className="overflow-x-auto font-mono text-[11px] leading-relaxed text-emerald-950">
                          {issue.afterCode}
                        </pre>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Symptom Accordion Guide */}
      <div className="rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-100 px-5 py-4">
          <h2 className="text-sm font-semibold text-slate-900">
            Tez-tez uchraydigan muammolar va yechimlar
          </h2>
        </div>

        <div className="divide-y divide-slate-100">
          {SYMPTOM_GUIDES.map((guide) => {
            const expanded = openSymptom === guide.id;
            return (
              <div key={guide.id}>
                <button
                  type="button"
                  onClick={() => setOpenSymptom(expanded ? '' : guide.id)}
                  className="flex w-full items-center justify-between gap-4 px-5 py-3.5 text-left transition-colors hover:bg-slate-50"
                >
                  <span className="text-sm font-medium text-slate-900">{guide.symptom}</span>
                  {expanded ? (
                    <ChevronUp className="h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
                  )}
                </button>
                {expanded && (
                  <div className="space-y-3 bg-slate-50/60 px-5 pb-4 pt-1 text-xs leading-relaxed text-slate-700">
                    <p>
                      <span className="font-semibold text-slate-900">Sababi: </span>
                      {guide.cause}
                    </p>
                    <ol className="list-decimal space-y-1 pl-5">
                      {guide.fixSteps.map((s) => (
                        <li key={s}>{s}</li>
                      ))}
                    </ol>
                    {guide.command && (
                      <pre className="overflow-x-auto rounded-md border border-slate-200 bg-white px-3 py-2 font-mono text-xs text-slate-900">
                        {guide.command}
                      </pre>
                    )}
                    {guide.snippet && (
                      <pre className="overflow-x-auto rounded-md border border-slate-800 bg-slate-950 px-3 py-2.5 font-mono text-xs text-slate-100">
                        {guide.snippet}
                      </pre>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
