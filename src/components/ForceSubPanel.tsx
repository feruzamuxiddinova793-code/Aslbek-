import {useEffect, useState} from 'react';
import {AlertCircle, CheckCircle2, Loader2, Plus, ShieldCheck, Trash2, Users} from 'lucide-react';

interface ForceSubChannel {
  id: string;
  title: string;
  inviteUrl: string;
}

interface ForceSubSettings {
  enabled: boolean;
  channels: ForceSubChannel[];
}

interface ChannelTestResult {
  id: string;
  ok: boolean;
  status: string;
  title?: string;
  error?: string;
}

export function ForceSubPanel() {
  const [enabled, setEnabled] = useState(false);
  const [channels, setChannels] = useState<ForceSubChannel[]>([]);
  const [newChannelId, setNewChannelId] = useState('');
  const [newChannelTitle, setNewChannelTitle] = useState('');
  const [newInviteUrl, setNewInviteUrl] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResults, setTestResults] = useState<Record<string, ChannelTestResult>>({});
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/bot/force-sub')
      .then((res) => res.json())
      .then((data: ForceSubSettings) => {
        setEnabled(Boolean(data.enabled));
        setChannels(Array.isArray(data.channels) ? data.channels : []);
      })
      .catch(() => setError('Sozlamalarni yuklab bo‘lmadi.'))
      .finally(() => setLoading(false));
  }, []);

  const persistSettings = async (nextEnabled: boolean, nextChannels: ForceSubChannel[]) => {
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch('/api/bot/force-sub', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({enabled: nextEnabled, channels: nextChannels}),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Saqlashda xato yuz berdi.');
      setEnabled(Boolean(data.enabled));
      setChannels(Array.isArray(data.channels) ? data.channels : []);
      setNotice('Majburiy obuna sozlamalari saqlandi.');
      setTimeout(() => setNotice(null), 2400);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Saqlashda xato.');
    } finally {
      setSaving(false);
    }
  };

  const handleAddChannel = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newChannelId.trim().replace(/^https?:\/\/t\.me\//i, '');
    if (!cleaned) return;
    const id = /^-100\d{5,}$/.test(cleaned)
      ? cleaned
      : `@${cleaned.replace(/^@/, '').replace(/[^a-zA-Z0-9_]/g, '')}`;
    if (!id || id === '@') {
      setError('Kanal @username yoki -100... ID kiriting.');
      return;
    }
    if (channels.some((c) => c.id.toLowerCase() === id.toLowerCase())) {
      setError('Bu kanal allaqachon qo‘shilgan.');
      return;
    }
    if (channels.length >= 5) {
      setError('Maksimum 5 ta kanal qo‘shish mumkin.');
      return;
    }
    const inviteUrl = newInviteUrl.trim() || (id.startsWith('@') ? `https://t.me/${id.slice(1)}` : '');
    const title = newChannelTitle.trim() || id;
    const next = [...channels, {id, title, inviteUrl}];
    setChannels(next);
    setNewChannelId('');
    setNewChannelTitle('');
    setNewInviteUrl('');
    void persistSettings(enabled || true, next);
  };

  const handleRemoveChannel = (id: string) => {
    const next = channels.filter((c) => c.id !== id);
    setChannels(next);
    void persistSettings(next.length > 0 ? enabled : false, next);
  };

  const handleToggle = (checked: boolean) => {
    setEnabled(checked);
    void persistSettings(checked, channels);
  };

  const handleTestAdmins = async () => {
    setTesting(true);
    setError(null);
    try {
      const res = await fetch('/api/bot/force-sub/test', {method: 'POST'});
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Tekshirib bo‘lmadi.');
      const map: Record<string, ChannelTestResult> = {};
      for (const item of (data.results ?? []) as ChannelTestResult[]) {
        map[item.id] = item;
      }
      setTestResults(map);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Adminlikni tekshirishda xato.');
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-slate-600" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-slate-900">Majburiy obuna (kanallar)</h2>
          </div>
          <p className="text-xs text-slate-600">
            Foydalanuvchi botdan foydalanishdan oldin quyidagi kanallarga obuna bo‘lishi shart.
          </p>
        </div>

        <label className="inline-flex cursor-pointer items-center gap-2.5 text-xs font-medium text-slate-800 select-none shrink-0">
          <input
            type="checkbox"
            checked={enabled}
            disabled={loading || saving}
            onChange={(e) => handleToggle(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-sky-600 focus:ring-sky-600"
          />
          <span>{enabled ? 'Yoqilgan' : 'O‘chirilgan'}</span>
        </label>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
          <span>{notice}</span>
        </div>
      )}

      {/* Channel List */}
      {loading ? (
        <div className="flex items-center gap-2 py-2 text-xs text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          Yuklanmoqda...
        </div>
      ) : channels.length > 0 ? (
        <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
          {channels.map((ch) => {
            const check = testResults[ch.id];
            return (
              <div
                key={ch.id}
                className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-xs"
              >
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium text-slate-900">{ch.title}</span>
                    <span className="font-mono text-slate-500">{ch.id}</span>
                  </div>
                  {check && (
                    <div className={check.ok ? 'text-emerald-700' : 'text-amber-700'}>
                      {check.ok
                        ? `Tasdiqlandi: bot admin (${check.title || ch.id})`
                        : check.error || 'Bot admin emas'}
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => handleRemoveChannel(ch.id)}
                  disabled={saving}
                  aria-label={`${ch.id} kanalini o‘chirish`}
                  className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            );
          })}
        </div>
      ) : (
        <p className="text-xs text-slate-500">
          Hozircha kanal qo‘shilmagan. Quyidagi forma orqali kanalingizni qo‘shing.
        </p>
      )}

      {/* Add Channel Form */}
      <form onSubmit={handleAddChannel} className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
        <input
          type="text"
          value={newChannelId}
          onChange={(e) => setNewChannelId(e.target.value)}
          placeholder="@kanal_nomi yoki -100..."
          className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-xs font-mono text-slate-900 placeholder:text-slate-400 focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-600/20 sm:col-span-4"
        />
        <input
          type="text"
          value={newChannelTitle}
          onChange={(e) => setNewChannelTitle(e.target.value)}
          placeholder="Tugma nomi (ixtiyoriy)"
          className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-600/20 sm:col-span-3"
        />
        <input
          type="text"
          value={newInviteUrl}
          onChange={(e) => setNewInviteUrl(e.target.value)}
          placeholder="Havola (yopiq kanal uchun)"
          className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-600/20 sm:col-span-3"
        />
        <button
          type="submit"
          disabled={saving || !newChannelId.trim()}
          className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3 text-xs font-medium text-white transition-colors hover:bg-slate-800 disabled:opacity-50 sm:col-span-2 whitespace-nowrap"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          Qo‘shish
        </button>
      </form>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
        <div className="flex items-start gap-2 text-xs text-slate-600">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-sky-700" aria-hidden="true" />
          <span>
            Muhim: obuna tekshiruvi ishlashi uchun <strong>@musicpro_probot</strong> ni kanalingizga <strong>Admin</strong> qilib qo‘shing.
          </span>
        </div>
        {channels.length > 0 && (
          <button
            type="button"
            onClick={() => void handleTestAdmins()}
            disabled={testing}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50 disabled:opacity-60 whitespace-nowrap"
          >
            {testing ? 'Tekshirilmoqda...' : 'Adminlikni tekshirish'}
          </button>
        )}
      </div>
    </div>
  );
}
