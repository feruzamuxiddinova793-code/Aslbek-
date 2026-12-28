import {useEffect, useState} from 'react';
import {Code2, Clock, Menu, Search, Send, Trash2, Wrench, X} from 'lucide-react';
import {BotBuilderView} from './components/BotBuilderView';
import {CodeAnalyzerView} from './components/CodeAnalyzerView';
import {ConnectBotView} from './components/ConnectBotView';
import {SearchTesterView} from './components/SearchTesterView';
import type {SearchHistoryItem} from './lib/types';

type ActiveTab = 'tester' | 'connect' | 'builder' | 'analyzer';

const HISTORY_STORAGE_KEY = 'musiqabot_search_history_v1';
const BOT_USERNAME_KEY = 'musiqabot_username_v1';

const NAV_ITEMS: Array<{
  id: ActiveTab;
  label: string;
  breadcrumb: string;
  icon: typeof Search;
}> = [
  {id: 'tester', label: 'Qidiruv sinovi', breadcrumb: 'Jonli qidiruv sinovi', icon: Search},
  {id: 'connect', label: 'Botni ulash', breadcrumb: 'Botni ulash', icon: Send},
  {id: 'builder', label: 'Tayyor bot kodi', breadcrumb: 'Tayyor bot kodi', icon: Code2},
  {id: 'analyzer', label: 'Kodni tekshirish', breadcrumb: 'Xatolarni tahlil qilish', icon: Wrench},
];

function loadHistory(): SearchHistoryItem[] {
  try {
    const raw = window.localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.slice(0, 10).filter(
      (item): item is SearchHistoryItem =>
        item &&
        typeof item.query === 'string' &&
        typeof item.resultCount === 'number' &&
        typeof item.timestamp === 'number'
    );
  } catch {
    return [];
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('connect');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [history, setHistory] = useState<SearchHistoryItem[]>(() => loadHistory());
  const [rerunQuery, setRerunQuery] = useState<string | null>(null);
  const [botUsername, setBotUsername] = useState<string>(() => {
    try {
      return window.localStorage.getItem(BOT_USERNAME_KEY) || 'musicpro_probot';
    } catch {
      return 'musicpro_probot';
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(BOT_USERNAME_KEY, botUsername);
    } catch {
      // Ignore storage quota errors
    }
  }, [botUsername]);

  useEffect(() => {
    try {
      window.localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(history));
    } catch {
      // Ignore storage quota errors
    }
  }, [history]);

  const handleSearchCompleted = (query: string, resultCount: number) => {
    setHistory((prev) => {
      const filtered = prev.filter((item) => item.query.toLowerCase() !== query.toLowerCase());
      return [{query, resultCount, timestamp: Date.now()}, ...filtered].slice(0, 8);
    });
  };

  const handlePickHistory = (query: string) => {
    setActiveTab('tester');
    setRerunQuery(query);
    setMobileMenuOpen(false);
  };

  const handleClearHistory = () => {
    setHistory([]);
  };

  const currentNav = NAV_ITEMS.find((item) => item.id === activeTab) ?? NAV_ITEMS[0];

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-slate-200 bg-white transition-transform duration-200 ease-out lg:static lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-14 items-center justify-between border-b border-slate-200 px-5">
          <button
            type="button"
            onClick={() => {
              setActiveTab('tester');
              setMobileMenuOpen(false);
            }}
            className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            MusiqaBot
          </button>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Menyuni yopish"
            className="rounded-md p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900 lg:hidden"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <nav className="space-y-1 p-3" aria-label="Asosiy bo‘limlar">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-sky-50 text-sky-700'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="mt-2 flex min-h-0 flex-1 flex-col border-t border-slate-100 px-4 py-4">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              Oxirgi qidiruvlar
            </span>
            {history.length > 0 && (
              <button
                type="button"
                onClick={handleClearHistory}
                aria-label="Tarixni tozalash"
                className="rounded p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          {history.length === 0 ? (
            <p className="mt-3 text-xs leading-relaxed text-slate-400">
              Sinalgan qo‘shiqlar shu yerda saqlanadi.
            </p>
          ) : (
            <ul className="mt-2.5 space-y-0.5 overflow-y-auto">
              {history.map((item) => (
                <li key={item.query}>
                  <button
                    type="button"
                    onClick={() => handlePickHistory(item.query)}
                    className="flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left text-xs transition-colors hover:bg-slate-100"
                  >
                    <span className="truncate text-slate-700">{item.query}</span>
                    <span className="font-mono text-[11px] text-slate-400 tabular-nums shrink-0">
                      {item.resultCount}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="border-t border-slate-100 px-4 py-3 text-xs text-slate-500">
          Telegram musiqa qidiruv yechimi
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-8 border-b border-slate-200 bg-white/95 px-4 backdrop-blur-xs sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Menyuni ochish"
              className="rounded-md p-1.5 text-slate-600 hover:bg-slate-100 hover:text-slate-900 lg:hidden"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
            <div className="flex min-w-0 items-center gap-2 text-sm">
              <span className="text-slate-400 whitespace-nowrap hidden sm:inline">MusiqaBot</span>
              <span className="text-slate-300 hidden sm:inline" aria-hidden="true">/</span>
              <span className="truncate font-medium text-slate-900 whitespace-nowrap">
                {currentNav.breadcrumb}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setActiveTab(activeTab === 'builder' ? 'analyzer' : 'builder')}
            className="rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            {activeTab === 'builder' ? 'Kodni tekshirish' : 'Tayyor kod olish'}
          </button>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
          {activeTab === 'tester' && (
            <SearchTesterView
              externalQuery={rerunQuery}
              onClearExternalQuery={() => setRerunQuery(null)}
              onSearchCompleted={handleSearchCompleted}
              onGoToBuilder={() => setActiveTab('builder')}
              botUsername={botUsername}
            />
          )}
          {activeTab === 'connect' && (
            <ConnectBotView
              botUsername={botUsername}
              onBotUsernameChange={setBotUsername}
              onGoToBuilder={() => setActiveTab('builder')}
            />
          )}
          {activeTab === 'builder' && <BotBuilderView botUsername={botUsername} />}
          {activeTab === 'analyzer' && (
            <CodeAnalyzerView onGoToBuilder={() => setActiveTab('builder')} />
          )}
        </main>
      </div>
    </div>
  );
}
