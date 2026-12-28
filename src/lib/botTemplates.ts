import type {BotGeneratorConfig} from './types';

export interface GeneratedFile {
  filename: string;
  language: 'python' | 'javascript' | 'text' | 'bash';
  content: string;
}

export interface GeneratedBundle {
  files: GeneratedFile[];
  setupSteps: {
    title: string;
    detail: string;
    command?: string;
  }[];
}

function buildPythonHelpers(config: BotGeneratorConfig): string {
  const lines: string[] = [];

  if (config.transliterate) {
    lines.push(`CYRILLIC_TO_LATIN = {
    "а": "a", "б": "b", "в": "v", "г": "g", "ғ": "g'", "д": "d",
    "е": "e", "ё": "yo", "ж": "j", "з": "z", "и": "i", "й": "y",
    "к": "k", "қ": "q", "л": "l", "м": "m", "н": "n", "о": "o",
    "п": "p", "р": "r", "с": "s", "т": "t", "у": "u", "ў": "o'",
    "ф": "f", "х": "x", "ҳ": "h", "ц": "s", "ч": "ch", "ш": "sh",
    "щ": "sh", "ъ": "'", "ы": "i", "ь": "", "э": "e", "ю": "yu",
    "я": "ya",
}


def has_cyrillic(text: str) -> bool:
    return any("\\u0400" <= ch <= "\\u04FF" for ch in text)


def to_latin(text: str) -> str:
    result = []
    for ch in text:
        low = ch.lower()
        if low in CYRILLIC_TO_LATIN:
            mapped = CYRILLIC_TO_LATIN[low]
            result.append(mapped.capitalize() if ch.isupper() else mapped)
        else:
            result.append(ch)
    return "".join(result)`);
  }

  if (config.cleanQuery) {
    lines.push(`NOISE_WORDS = {
    "mp3", "skachat", "yuklab", "olish", "yuklash", "qoshiq", "qo'shiq",
    "music", "musiqa", "audio", "song", "track", "klip", "clip",
    "video", "official", "lyrics", "text", "matn", "скачать",
    "песня", "музыка", "аудио", "клип", "текст", "мр3", "мп3",
}


def clean_query(raw: str) -> str:
    raw = re.sub(r"https?://\\S+", " ", raw)
    raw = re.sub(r"[\\(\\[][^\\)\\]]{0,40}[\\)\\]]", " ", raw)
    raw = re.sub(r"[^\\w\\s'\\-]", " ", raw, flags=re.UNICODE)
    words = [w for w in raw.split() if w.lower() not in NOISE_WORDS and w != "-"]
    cleaned = " ".join(words).strip()
    return cleaned or raw.strip()`);
  }

  lines.push(`def build_query_variants(raw: str) -> list[str]:
    variants = []
    base = ${config.cleanQuery ? 'clean_query(raw)' : 'raw.strip()'}
    if base:
        variants.append(base)
${
  config.transliterate
    ? `    if has_cyrillic(base):
        latin = to_latin(base)
        if latin and latin.lower() != base.lower():
            variants.append(latin)`
    : ''
}
    parts = [p for p in re.split(r"[\\s\\-]+", variants[-1] if variants else raw) if len(p) >= 2]
    if len(parts) > 2:
        short = " ".join(parts[:2])
        if short.lower() not in {v.lower() for v in variants}:
            variants.append(short)
    return variants or [raw.strip()]`);

  return lines.join('\n\n\n');
}

function buildPythonApiSearch(): string {
  return `def search_deezer(query: str, limit: int = 5) -> list[dict]:
    try:
        r = requests.get(
            "https://api.deezer.com/search",
            params={"q": query, "limit": limit},
            headers={"User-Agent": "MusiqaBot/1.0"},
            timeout=8,
        )
        r.raise_for_status()
        items = r.json().get("data", [])
        return [
            {
                "id": f"dz_{item['id']}",
                "title": item.get("title", "Noma'lum"),
                "artist": (item.get("artist") or {}).get("name", "Noma'lum"),
                "duration": int(item.get("duration") or 0),
                "url": item.get("preview", ""),
                "source": "deezer",
            }
            for item in items
            if item.get("preview")
        ]
    except Exception as exc:
        logger.warning("Deezer xatosi: %s", exc)
        return []


def search_itunes(query: str, limit: int = 5) -> list[dict]:
    try:
        r = requests.get(
            "https://itunes.apple.com/search",
            params={"term": query, "media": "music", "entity": "song", "limit": limit},
            headers={"User-Agent": "MusiqaBot/1.0"},
            timeout=8,
        )
        r.raise_for_status()
        items = r.json().get("results", [])
        return [
            {
                "id": f"it_{item['trackId']}",
                "title": item.get("trackName", "Noma'lum"),
                "artist": item.get("artistName", "Noma'lum"),
                "duration": int((item.get("trackTimeMillis") or 0) // 1000),
                "url": item.get("previewUrl", ""),
                "source": "itunes",
            }
            for item in items
            if item.get("previewUrl")
        ]
    except Exception as exc:
        logger.warning("iTunes xatosi: %s", exc)
        return []`;
}

function buildPythonYtdlpSearch(): string {
  return `YTDLP_SEARCH_OPTS = {
    "quiet": True,
    "no_warnings": True,
    "skip_download": True,
    "extract_flat": True,
    "noplaylist": True,
    "default_search": "ytsearch",
    "socket_timeout": 12,
    "geo_bypass": True,
    "extractor_args": {
        "youtube": {"player_client": ["android", "web"]}
    },
}


def search_youtube(query: str, limit: int = 5) -> list[dict]:
    try:
        with yt_dlp.YoutubeDL(YTDLP_SEARCH_OPTS) as ydl:
            info = ydl.extract_info(f"ytsearch{limit}:{query}", download=False)
            entries = info.get("entries") or [] if isinstance(info, dict) else []
            tracks = []
            for entry in entries:
                if not entry or not entry.get("id"):
                    continue
                vid = entry["id"]
                duration = int(entry.get("duration") or 0)
                if duration > 900:  # 15 daqiqadan uzun videolarni o'tkazib yuboramiz
                    continue
                tracks.append(
                    {
                        "id": f"yt_{vid}",
                        "title": entry.get("title", "Noma'lum"),
                        "artist": entry.get("uploader") or entry.get("channel") or "YouTube",
                        "duration": duration,
                        "url": f"https://www.youtube.com/watch?v={vid}",
                        "source": "youtube",
                    }
                )
            return tracks
    except Exception as exc:
        logger.warning("yt-dlp qidiruv xatosi: %s", exc)
        return []


def download_youtube_mp3(url: str, out_dir: str) -> tuple[str, str, str, int]:
    opts = {
        "format": "bestaudio/best",
        "outtmpl": os.path.join(out_dir, "%(id)s.%(ext)s"),
        "quiet": True,
        "no_warnings": True,
        "noplaylist": True,
        "socket_timeout": 25,
        "extractor_args": {
            "youtube": {"player_client": ["android", "web"]}
        },
        "postprocessors": [
            {
                "key": "FFmpegExtractAudio",
                "preferredcodec": "mp3",
                "preferredquality": "192",
            }
        ],
    }
    # YouTube va Instagram Reels havolalarining ikkalasidan ham MP3 ajratib beradi
    if os.path.exists("cookies.txt"):
        opts["cookiefile"] = "cookies.txt"
    with yt_dlp.YoutubeDL(opts) as ydl:
        info = ydl.extract_info(url, download=True)
        vid = info["id"]
        title = info.get("title") or "Audio"
        artist = info.get("uploader") or info.get("channel") or "Telegram"
        duration = int(info.get("duration") or 0)
        return os.path.join(out_dir, f"{vid}.mp3"), title, artist, duration


def is_social_media_url(text: str) -> str | None:
    match = re.search(r"https?://\\S+", text)
    if not match:
        return None
    url = match.group(0)
    if any(domain in url.lower() for domain in ("youtube.com", "youtu.be", "instagram.com")):
        return url
    return None`;
}

function buildPythonUnifiedSearch(config: BotGeneratorConfig): string {
  const parts: string[] = [];
  if (config.mode === 'hybrid') {
    parts.push(`        results = search_youtube(variant, limit=limit)
        if not results:
            results = search_deezer(variant, limit=limit)
        if not results:
            results = search_itunes(variant, limit=limit)`);
  } else if (config.mode === 'ytdlp') {
    parts.push(`        results = search_youtube(variant, limit=limit)`);
  } else {
    parts.push(`        results = search_deezer(variant, limit=limit)
        if not results:
            results = search_itunes(variant, limit=limit)`);
  }

  return `def find_tracks(raw_query: str, limit: int = 5) -> list[dict]:
    for variant in build_query_variants(raw_query):
        logger.info("Qidirilmoqda: %s", variant)
${parts.join('\n')}
        if results:
            return results
    return []`;
}

function generateAiogram3(config: BotGeneratorConfig): GeneratedBundle {
  const useYtdlp = config.mode === 'hybrid' || config.mode === 'ytdlp';
  const useApi = config.mode === 'hybrid' || config.mode === 'api';

  const imports = [
    'import asyncio',
    'import logging',
    'import os',
    'import re',
    'import tempfile',
    'from dotenv import load_dotenv',
  ];
  if (useApi) imports.push('import requests');
  if (useYtdlp) imports.push('import yt_dlp');
  imports.push(
    'from aiogram import Bot, Dispatcher, F',
    'from aiogram.filters import CommandStart',
    'from aiogram.types import (',
    '    CallbackQuery,',
    '    FSInputFile,',
    '    InlineKeyboardButton,',
    '    InlineKeyboardMarkup,',
    '    Message,',
    ')'
  );

  const searchBlocks = [
    buildPythonHelpers(config),
    useApi ? buildPythonApiSearch() : '',
    useYtdlp ? buildPythonYtdlpSearch() : '',
    buildPythonUnifiedSearch(config),
  ]
    .filter(Boolean)
    .join('\n\n\n');

  const notFoundText = config.detailedErrors
    ? `f"😔 \\"{query}\\" bo'yicha musiqa topilmadi.\\n\\nTavsiya: ijrochi va qo'shiq nomini qisqaroq yozing (masalan: Shohruhxon Yuragim)."`
    : `f"😔 \\"{query}\\" bo'yicha musiqa topilmadi."`;

  const downloadErrText = config.detailedErrors
    ? `"Yuklab olishda xato yuz berdi. Sabab: internet, ffmpeg yoki YouTube cheklovi bo'lishi mumkin."`
    : `"Musiqani yuklab bo'lmadi."`;

  const sendTrackHelper = `async def send_selected_track(message: Message, track: dict) -> None:
    wait_msg = await message.answer("⏳ Musiqa tayyorlanmoqda...")
    try:
        if track["source"] == "youtube":
            with tempfile.TemporaryDirectory() as tmp_dir:
                file_path, mp3_title, mp3_artist, mp3_dur = await asyncio.to_thread(download_youtube_mp3, track["url"], tmp_dir)
                if os.path.getsize(file_path) > 49 * 1024 * 1024:
                    await wait_msg.edit_text("Fayl hajmi 50 MB dan katta (Telegram cheklovi).")
                    return
                await message.answer_audio(
                    audio=FSInputFile(file_path),
                    title=(track["title"] or mp3_title)[:60],
                    performer=(track["artist"] or mp3_artist)[:60],
                    duration=track["duration"] or mp3_dur or None,
                )
        else:
            with tempfile.NamedTemporaryFile(suffix=".mp3", delete=False) as tmp:
                tmp_path = tmp.name
                r = await asyncio.to_thread(requests.get, track["url"], timeout=15)
                r.raise_for_status()
                tmp.write(r.content)
            try:
                await message.answer_audio(
                    audio=FSInputFile(tmp_path),
                    title=track["title"][:60],
                    performer=track["artist"][:60],
                    caption="30 soniyalik namuna (API manbasi)",
                )
            finally:
                if os.path.exists(tmp_path):
                    os.remove(tmp_path)
        await wait_msg.delete()
    except Exception as exc:
        logger.exception("Yuborish xatosi: %s", exc)
        await wait_msg.edit_text(${downloadErrText})`;

  const handlerCode = config.inlineButtons
    ? `@dp.message(F.text & ~F.text.startswith("/"))
async def handle_search(message: Message) -> None:
    query = (message.text or "").strip()
    if len(query) < 2:
        await message.answer("Qo'shiq yoki ijrochi nomini yozing.")
        return

${
  useYtdlp
    ? `    social_url = is_social_media_url(query)
    if social_url:
        await send_selected_track(message, {"id": "link", "title": "", "artist": "", "duration": 0, "url": social_url, "source": "youtube"})
        return
`
    : ''
}
    status = await message.answer("🔎 Qidirilmoqda...")
    tracks = await asyncio.to_thread(find_tracks, query, 5)
    if not tracks:
        await status.edit_text(${notFoundText})
        return

    buttons = []
    lines = ["Topilgan musiqalar:"]
    for idx, track in enumerate(tracks, start=1):
        SEARCH_CACHE[track["id"]] = track
        mins, secs = divmod(track["duration"], 60)
        lines.append(f"{idx}. {track['artist']} — {track['title']} ({mins}:{secs:02d})")
        buttons.append(
            [InlineKeyboardButton(text=f"{idx}. {track['title'][:36]}", callback_data=f"pick:{track['id']}")]
        )

    await status.edit_text(
        "\\n".join(lines),
        reply_markup=InlineKeyboardMarkup(inline_keyboard=buttons),
    )


@dp.callback_query(F.data.startswith("pick:"))
async def handle_pick(callback: CallbackQuery) -> None:
    track_id = callback.data.split(":", 1)[1]
    track = SEARCH_CACHE.get(track_id)
    if not track:
        await callback.answer("Natija eskirgan, qaytadan qidiring.", show_alert=True)
        return
    await callback.answer()
    await send_selected_track(callback.message, track)`
    : `@dp.message(F.text & ~F.text.startswith("/"))
async def handle_search(message: Message) -> None:
    query = (message.text or "").strip()
    if len(query) < 2:
        await message.answer("Qo'shiq yoki ijrochi nomini yozing.")
        return

${
  useYtdlp
    ? `    social_url = is_social_media_url(query)
    if social_url:
        await send_selected_track(message, {"id": "link", "title": "", "artist": "", "duration": 0, "url": social_url, "source": "youtube"})
        return
`
    : ''
}
    status = await message.answer("🔎 Qidirilmoqda...")
    tracks = await asyncio.to_thread(find_tracks, query, 3)
    if not tracks:
        await status.edit_text(${notFoundText})
        return

    await status.delete()
    await send_selected_track(message, tracks[0])`;

  const botPy = `${imports.join('\n')}

load_dotenv()
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("musiqa_bot")

BOT_TOKEN = os.getenv("BOT_TOKEN", "")
if not BOT_TOKEN:
    raise RuntimeError(".env fayliga BOT_TOKEN kiriting!")

dp = Dispatcher()
SEARCH_CACHE: dict[str, dict] = {}
${
  config.forceSub
    ? `
REQUIRED_CHANNELS = [
    # Botni bu kanal(lar)ga Admin qilib qo'shing!
    "@kanalingiz_nomi",
]


async def get_missing_channels(bot: Bot, user_id: int) -> list[str]:
    missing = []
    for ch in REQUIRED_CHANNELS:
        try:
            member = await bot.get_chat_member(ch, user_id)
            if member.status not in ("creator", "administrator", "member", "restricted"):
                missing.append(ch)
        except Exception as exc:
            logger.warning("Obuna tekshirish xatosi (%s): %s", ch, exc)
    return missing


def force_sub_keyboard(channels: list[str]) -> InlineKeyboardMarkup:
    rows = [
        [InlineKeyboardButton(text=f"📢 {ch}", url=f"https://t.me/{ch.lstrip('@')}")]
        for ch in channels
        if ch.startswith("@")
    ]
    rows.append([InlineKeyboardButton(text="✅ Obunani tekshirish", callback_data="check_sub")])
    return InlineKeyboardMarkup(inline_keyboard=rows)


@dp.callback_query(F.data == "check_sub")
async def handle_check_sub(callback: CallbackQuery) -> None:
    missing = await get_missing_channels(callback.bot, callback.from_user.id)
    if missing:
        await callback.answer("Siz hali hamma kanallarga obuna bo'lmadingiz!", show_alert=True)
        return
    await callback.answer("Rahmat! Obuna tasdiqlandi.")
    await callback.message.edit_text("✅ Obuna tasdiqlandi! Endi qo'shiq nomini yuboring.")
`
    : ''
}


${searchBlocks}


${sendTrackHelper.replace(
  useYtdlp ? '' : 'if track["source"] == "youtube":',
  useYtdlp ? '' : 'if False:'
)}


@dp.message(CommandStart())
async def handle_start(message: Message) -> None:
${
  config.forceSub
    ? `    missing = await get_missing_channels(message.bot, message.from_user.id)
    if missing:
        await message.answer(
            "Botdan foydalanish uchun quyidagi kanal(lar)ga obuna bo'ling:",
            reply_markup=force_sub_keyboard(missing),
        )
        return
`
    : ''
}    await message.answer(
        "Salom! Qo'shiq yoki ijrochi nomini yuboring — men uni topib beraman."
    )


${handlerCode}


async def main() -> None:
    bot = Bot(token=BOT_TOKEN)
    logger.info("Bot ishga tushdi...")
    await dp.start_polling(bot)


if __name__ == "__main__":
    asyncio.run(main())
`;

  const reqs = ['aiogram>=3.10.0', 'python-dotenv>=1.0.1'];
  if (useApi) reqs.push('requests>=2.32.0');
  if (useYtdlp) reqs.push('yt-dlp>=2024.10.0');

  const setupSteps = [
    {
      title: '1. Kutubxonalarni o‘rnating',
      detail: 'Terminal yoki VS Code ichida quyidagi buyruqni bering.',
      command: 'pip install -U -r requirements.txt',
    },
    ...(useYtdlp
      ? [
          {
            title: '2. ffmpeg dasturini o‘rnating',
            detail: 'YouTube audioni MP3 formatiga aylantirish uchun ffmpeg kerak.',
            command: 'sudo apt install ffmpeg   # Ubuntu/Debian (Windows: winget install Gyan.FFmpeg)',
          },
        ]
      : []),
    {
      title: `${useYtdlp ? '3' : '2'}. Tokenni .env fayliga yozing`,
      detail: '@BotFather dan olgan tokeningizni .env fayliga joylang (.env.example nomini .env ga o‘zgartiring).',
      command: 'BOT_TOKEN=123456:ABC-Def...',
    },
    {
      title: `${useYtdlp ? '4' : '3'}. Botni ishga tushiring`,
      detail: 'Har doim yt-dlp ni yangilab turing — YouTube yangilanganda "topilmadi" xatosini shu bartaraf etadi.',
      command: 'python bot.py',
    },
  ];

  return {
    files: [
      {filename: 'bot.py', language: 'python', content: botPy},
      {filename: 'requirements.txt', language: 'text', content: reqs.join('\n') + '\n'},
      {filename: '.env.example', language: 'text', content: 'BOT_TOKEN=BU_YERGA_BOTFATHER_TOKENINI_QOYING\n'},
    ],
    setupSteps,
  };
}

function generateTelebot(config: BotGeneratorConfig): GeneratedBundle {
  const useYtdlp = config.mode === 'hybrid' || config.mode === 'ytdlp';
  const useApi = config.mode === 'hybrid' || config.mode === 'api';

  const imports = [
    'import logging',
    'import os',
    'import re',
    'import tempfile',
    'from dotenv import load_dotenv',
  ];
  if (useApi) imports.push('import requests');
  if (useYtdlp) imports.push('import yt_dlp');
  imports.push('import telebot', 'from telebot import types');

  const searchBlocks = [
    buildPythonHelpers(config),
    useApi ? buildPythonApiSearch() : '',
    useYtdlp ? buildPythonYtdlpSearch() : '',
    buildPythonUnifiedSearch(config),
  ]
    .filter(Boolean)
    .join('\n\n\n');

  const sendFn = `def send_track(chat_id: int, track: dict) -> None:
    wait = bot.send_message(chat_id, "⏳ Musiqa tayyorlanmoqda...")
    try:
        if track["source"] == "youtube":
            with tempfile.TemporaryDirectory() as tmp_dir:
                path, mp3_title, mp3_artist, mp3_dur = download_youtube_mp3(track["url"], tmp_dir)
                if os.path.getsize(path) > 49 * 1024 * 1024:
                    bot.edit_message_text("Fayl 50 MB dan katta.", chat_id, wait.message_id)
                    return
                with open(path, "rb") as audio_file:
                    bot.send_audio(
                        chat_id,
                        audio_file,
                        title=(track["title"] or mp3_title)[:60],
                        performer=(track["artist"] or mp3_artist)[:60],
                        duration=track["duration"] or mp3_dur or None,
                    )
        else:
            r = requests.get(track["url"], timeout=15)
            r.raise_for_status()
            with tempfile.NamedTemporaryFile(suffix=".mp3", delete=False) as tmp:
                tmp_path = tmp.name
                tmp.write(r.content)
            try:
                with open(tmp_path, "rb") as audio_file:
                    bot.send_audio(
                        chat_id,
                        audio_file,
                        title=track["title"][:60],
                        performer=track["artist"][:60],
                        caption="30 soniyalik namuna (API manbasi)",
                    )
            finally:
                if os.path.exists(tmp_path):
                    os.remove(tmp_path)
        bot.delete_message(chat_id, wait.message_id)
    except Exception as exc:
        logger.exception("Yuborish xatosi: %s", exc)
        bot.edit_message_text("Yuklab olishda xato yuz berdi.", chat_id, wait.message_id)`;

  const handlerCode = config.inlineButtons
    ? `@bot.message_handler(func=lambda m: bool(m.text) and not m.text.startswith("/"))
def handle_text(message):
    query = message.text.strip()
    if len(query) < 2:
        bot.reply_to(message, "Qo'shiq yoki ijrochi nomini yozing.")
        return

${
  useYtdlp
    ? `    social_url = is_social_media_url(query)
    if social_url:
        send_track(message.chat.id, {"id": "link", "title": "", "artist": "", "duration": 0, "url": social_url, "source": "youtube"})
        return
`
    : ''
}
    wait = bot.reply_to(message, "🔎 Qidirilmoqda...")
    tracks = find_tracks(query, limit=5)
    if not tracks:
        bot.edit_message_text(
            f"😔 \\"{query}\\" bo'yicha musiqa topilmadi.\\n"
            "Ijrochi va qo'shiq nomini qisqaroq yozib ko'ring.",
            message.chat.id,
            wait.message_id,
        )
        return

    markup = types.InlineKeyboardMarkup()
    lines = ["Topilgan musiqalar:"]
    for idx, track in enumerate(tracks, start=1):
        SEARCH_CACHE[track["id"]] = track
        mins, secs = divmod(track["duration"], 60)
        lines.append(f"{idx}. {track['artist']} — {track['title']} ({mins}:{secs:02d})")
        markup.add(types.InlineKeyboardButton(f"{idx}. {track['title'][:36]}", callback_data=f"pick:{track['id']}"))

    bot.edit_message_text("\\n".join(lines), message.chat.id, wait.message_id, reply_markup=markup)


@bot.callback_query_handler(func=lambda call: call.data.startswith("pick:"))
def handle_pick(call):
    track_id = call.data.split(":", 1)[1]
    track = SEARCH_CACHE.get(track_id)
    if not track:
        bot.answer_callback_query(call.id, "Natija eskirgan, qaytadan qidiring.", show_alert=True)
        return
    bot.answer_callback_query(call.id)
    send_track(call.message.chat.id, track)`
    : `@bot.message_handler(func=lambda m: bool(m.text) and not m.text.startswith("/"))
def handle_text(message):
    query = message.text.strip()
${
  useYtdlp
    ? `    social_url = is_social_media_url(query)
    if social_url:
        send_track(message.chat.id, {"id": "link", "title": "", "artist": "", "duration": 0, "url": social_url, "source": "youtube"})
        return
`
    : ''
}
    wait = bot.reply_to(message, "🔎 Qidirilmoqda...")
    tracks = find_tracks(query, limit=3)
    if not tracks:
        bot.edit_message_text(f"😔 \\"{query}\\" topilmadi.", message.chat.id, wait.message_id)
        return
    bot.delete_message(message.chat.id, wait.message_id)
    send_track(message.chat.id, tracks[0])`;

  const botPy = `${imports.join('\n')}

load_dotenv()
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("musiqa_bot")

BOT_TOKEN = os.getenv("BOT_TOKEN", "")
if not BOT_TOKEN:
    raise RuntimeError(".env fayliga BOT_TOKEN kiriting!")

bot = telebot.TeleBot(BOT_TOKEN)
SEARCH_CACHE: dict[str, dict] = {}


${searchBlocks}


${sendFn}


@bot.message_handler(commands=["start"])
def handle_start(message):
    bot.reply_to(message, "Salom! Qo'shiq yoki ijrochi nomini yuboring.")


${handlerCode}


if __name__ == "__main__":
    logger.info("Bot ishga tushdi...")
    bot.infinity_polling(skip_pending=True)
`;

  const reqs = ['pyTelegramBotAPI>=4.23.0', 'python-dotenv>=1.0.1'];
  if (useApi) reqs.push('requests>=2.32.0');
  if (useYtdlp) reqs.push('yt-dlp>=2024.10.0');

  return {
    files: [
      {filename: 'bot.py', language: 'python', content: botPy},
      {filename: 'requirements.txt', language: 'text', content: reqs.join('\n') + '\n'},
      {filename: '.env.example', language: 'text', content: 'BOT_TOKEN=BU_YERGA_BOTFATHER_TOKENINI_QOYING\n'},
    ],
    setupSteps: [
      {
        title: '1. Kutubxonalarni o‘rnating',
        detail: 'pyTelegramBotAPI va kerakli modullarni o‘rnating.',
        command: 'pip install -U -r requirements.txt',
      },
      ...(useYtdlp
        ? [
            {
              title: '2. ffmpeg o‘rnating',
              detail: 'MP3 formatga o‘girish uchun ffmpeg talab qilinadi.',
              command: 'sudo apt install ffmpeg   # Windows: winget install Gyan.FFmpeg',
            },
          ]
        : []),
      {
        title: `${useYtdlp ? '3' : '2'}. .env fayl yaratib tokenni kiriting`,
        detail: 'Tokenni kod ichiga yozmaslik xavfsizroq.',
        command: 'BOT_TOKEN=123456:ABC-Def...',
      },
      {
        title: `${useYtdlp ? '4' : '3'}. Ishga tushiring`,
        detail: 'Skriptni ishga tushirib Telegramda qo‘shiq nomini yozib tekshiring.',
        command: 'python bot.py',
      },
    ],
  };
}

function generateTelegraf(config: BotGeneratorConfig): GeneratedBundle {
  const useYtdlp = config.mode === 'hybrid' || config.mode === 'ytdlp';

  const botJs = `import 'dotenv/config';
import { Telegraf, Markup } from 'telegraf';
${useYtdlp ? "import { execFile } from 'node:child_process';\nimport { promisify } from 'node:util';\nconst execFileAsync = promisify(execFile);\n" : ''}
const BOT_TOKEN = process.env.BOT_TOKEN;
if (!BOT_TOKEN) {
  throw new Error('.env fayliga BOT_TOKEN kiriting!');
}

const bot = new Telegraf(BOT_TOKEN);
const cache = new Map();

${
  config.transliterate
    ? `const CYR_MAP = {
  а:'a', б:'b', в:'v', г:'g', ғ:"g'", д:'d', е:'e', ё:'yo', ж:'j', з:'z',
  и:'i', й:'y', к:'k', қ:'q', л:'l', м:'m', н:'n', о:'o', п:'p', р:'r',
  с:'s', т:'t', у:'u', ў:"o'", ф:'f', х:'x', ҳ:'h', ц:'s', ч:'ch', ш:'sh',
  щ:'sh', ъ:"'", ы:'i', ь:'', э:'e', ю:'yu', я:'ya',
};
const toLatin = (s) => [...s].map((c) => {
  const m = CYR_MAP[c.toLowerCase()];
  if (!m) return c;
  return c === c.toUpperCase() ? m[0].toUpperCase() + m.slice(1) : m;
}).join('');`
    : ''
}

${
  config.cleanQuery
    ? `const NOISE = new Set(['mp3','skachat','yuklab','olish','qoshiq','music','musiqa','audio','song','klip','скачать','песня','музыка']);
const cleanQuery = (raw) =>
  raw.replace(/https?:\\/\\/\\S+/gi, ' ')
     .replace(/[^\\p{L}\\p{N}\\s'-]/gu, ' ')
     .split(/\\s+/)
     .filter((w) => w && !NOISE.has(w.toLowerCase()))
     .join(' ')
     .trim() || raw.trim();`
    : ''
}

function buildVariants(raw) {
  const base = ${config.cleanQuery ? 'cleanQuery(raw)' : 'raw.trim()'};
  const list = [base];
${
  config.transliterate
    ? `  if (/[\\u0400-\\u04FF]/.test(base)) list.push(toLatin(base));`
    : ''
}
  const parts = list[list.length - 1].split(/[\\s-]+/).filter((p) => p.length >= 2);
  if (parts.length > 2) list.push(parts.slice(0, 2).join(' '));
  return [...new Set(list.filter(Boolean))];
}

async function searchDeezer(query) {
  const res = await fetch(\`https://api.deezer.com/search?q=\${encodeURIComponent(query)}&limit=5\`);
  if (!res.ok) return [];
  const data = await res.json();
  return (data.data || [])
    .filter((i) => i.preview)
    .map((i) => ({
      id: \`dz_\${i.id}\`,
      title: i.title,
      artist: i.artist?.name || "Noma'lum",
      duration: i.duration || 0,
      url: i.preview,
      source: 'deezer',
    }));
}

async function searchItunes(query) {
  const res = await fetch(\`https://itunes.apple.com/search?term=\${encodeURIComponent(query)}&media=music&entity=song&limit=5\`);
  if (!res.ok) return [];
  const data = await res.json();
  return (data.results || [])
    .filter((i) => i.previewUrl)
    .map((i) => ({
      id: \`it_\${i.trackId}\`,
      title: i.trackName,
      artist: i.artistName,
      duration: Math.round((i.trackTimeMillis || 0) / 1000),
      url: i.previewUrl,
      source: 'itunes',
    }));
}
${
  useYtdlp
    ? `
async function searchYouTube(query) {
  try {
    const { stdout } = await execFileAsync('yt-dlp', [
      '--dump-json',
      '--flat-playlist',
      '--no-playlist',
      \`ytsearch5:\${query}\`,
    ], { timeout: 15000 });
    return stdout
      .trim()
      .split('\\n')
      .filter(Boolean)
      .map((line) => JSON.parse(line))
      .filter((e) => e.id)
      .map((e) => ({
        id: \`yt_\${e.id}\`,
        title: e.title || "Noma'lum",
        artist: e.uploader || e.channel || 'YouTube',
        duration: Math.round(e.duration || 0),
        url: \`https://www.youtube.com/watch?v=\${e.id}\`,
        source: 'youtube',
      }));
  } catch (err) {
    console.warn('yt-dlp xatosi:', err.message);
    return [];
  }
}`
    : ''
}

async function findTracks(raw) {
  for (const variant of buildVariants(raw)) {
${
  config.mode === 'hybrid'
    ? `    let tracks = await searchYouTube(variant);
    if (!tracks.length) tracks = await searchDeezer(variant);
    if (!tracks.length) tracks = await searchItunes(variant);`
    : config.mode === 'ytdlp'
    ? `    const tracks = await searchYouTube(variant);`
    : `    let tracks = await searchDeezer(variant);
    if (!tracks.length) tracks = await searchItunes(variant);`
}
    if (tracks.length) return tracks;
  }
  return [];
}

bot.start((ctx) => ctx.reply("Salom! Qo'shiq yoki ijrochi nomini yuboring."));

bot.on('text', async (ctx) => {
  const query = ctx.message.text.trim();
  if (query.startsWith('/')) return;

  const status = await ctx.reply('🔎 Qidirilmoqda...');
  const tracks = await findTracks(query);
  if (!tracks.length) {
    await ctx.telegram.editMessageText(
      ctx.chat.id,
      status.message_id,
      undefined,
      \`😔 "\${query}" bo'yicha musiqa topilmadi.\`
    );
    return;
  }

  ${
    config.inlineButtons
      ? `const lines = ['Topilgan musiqalar:'];
  const buttons = tracks.map((t, i) => {
    cache.set(t.id, t);
    const m = Math.floor(t.duration / 60);
    const s = String(t.duration % 60).padStart(2, '0');
    lines.push(\`\${i + 1}. \${t.artist} — \${t.title} (\${m}:\${s})\`);
    return [Markup.button.callback(\`\${i + 1}. \${t.title.slice(0, 36)}\`, \`pick:\${t.id}\`)];
  });
  await ctx.telegram.editMessageText(
    ctx.chat.id,
    status.message_id,
    undefined,
    lines.join('\\n'),
    Markup.inlineKeyboard(buttons)
  );`
      : `await ctx.deleteMessage(status.message_id);
  const t = tracks[0];
  await ctx.replyWithAudio({ url: t.url }, { title: t.title, performer: t.artist });`
  }
});

${
  config.inlineButtons
    ? `bot.action(/^pick:(.+)$/, async (ctx) => {
  const track = cache.get(ctx.match[1]);
  if (!track) {
    return ctx.answerCbQuery('Natija eskirgan, qaytadan qidiring.', { show_alert: true });
  }
  await ctx.answerCbQuery();
  if (track.source === 'youtube') {
    await ctx.reply(\`YouTube havola: \${track.url}\\n(To‘liq MP3 yuborish uchun Python yt-dlp + ffmpeg tavsiya etiladi)\`);
    return;
  }
  await ctx.replyWithAudio(
    { url: track.url },
    { title: track.title, performer: track.artist, caption: '30 soniyalik namuna' }
  );
});`
    : ''
}

bot.launch();
process.once('SIGINT', () => bot.stop('SIGINT'));
process.once('SIGTERM', () => bot.stop('SIGTERM'));
`;

  const pkgJson = JSON.stringify(
    {
      name: 'telegram-musiqa-bot',
      type: 'module',
      scripts: {
        start: 'node bot.js',
      },
      dependencies: {
        dotenv: '^16.4.5',
        telegraf: '^4.16.3',
      },
    },
    null,
    2
  );

  return {
    files: [
      {filename: 'bot.js', language: 'javascript', content: botJs},
      {filename: 'package.json', language: 'text', content: pkgJson + '\n'},
      {filename: '.env.example', language: 'text', content: 'BOT_TOKEN=BU_YERGA_BOTFATHER_TOKENINI_QOYING\n'},
    ],
    setupSteps: [
      {
        title: '1. Paketlarni o‘rnating',
        detail: 'Node.js 18+ kerak bo‘ladi.',
        command: 'npm install',
      },
      ...(useYtdlp
        ? [
            {
              title: '2. yt-dlp dasturini tizimga o‘rnating',
              detail: 'YouTube qidiruvi ishlashi uchun yt-dlp kerak.',
              command: 'pip install -U yt-dlp',
            },
          ]
        : []),
      {
        title: `${useYtdlp ? '3' : '2'}. .env fayliga tokenni yozing`,
        detail: '.env.example faylini .env ga nusxalang va tokeningizni kiriting.',
        command: 'BOT_TOKEN=123456:ABC-Def...',
      },
      {
        title: `${useYtdlp ? '4' : '3'}. Botni ishga tushiring`,
        detail: 'Ishga tushgach Telegramda qo‘shiq nomini yozib tekshiring.',
        command: 'npm start',
      },
    ],
  };
}

export function generateBotBundle(config: BotGeneratorConfig, botUsername = ''): GeneratedBundle {
  const base =
    config.stack === 'telebot'
      ? generateTelebot(config)
      : config.stack === 'telegraf'
      ? generateTelegraf(config)
      : generateAiogram3(config);

  const clean = botUsername.trim().replace(/^@/, '').replace(/[^a-zA-Z0-9_]/g, '');
  if (!clean) return base;

  const isJs = config.stack === 'telegraf';
  const commentPrefix = isJs ? '//' : '#';
  const files = base.files.map((file) => {
    if (file.filename === 'bot.py' || file.filename === 'bot.js') {
      return {
        ...file,
        content: `${commentPrefix} Bot: @${clean} (https://t.me/${clean})\n${file.content}`,
      };
    }
    if (file.filename === '.env.example') {
      return {
        ...file,
        content: `BOT_USERNAME=${clean}\n${file.content}`,
      };
    }
    return file;
  });

  return {...base, files};
}
