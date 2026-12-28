import type {AnalyzerIssue, SymptomGuide} from './types';

export const BROKEN_SAMPLES = [
  {
    id: 'py-ytdl',
    label: "Eski youtube_dl + ytsearch yo'q",
    code: `import telebot
import youtube_dl

bot = telebot.TeleBot("123456789:AAExampleFakeTokenForDemoOnly")

@bot.message_handler(func=lambda m: True)
def find_music(message):
    ydl_opts = {'format': 'bestaudio'}
    try:
        with youtube_dl.YoutubeDL(ydl_opts) as ydl:
            info = ydl.extract_info(message.text, download=False)
            url = info['url']
            bot.send_audio(message.chat.id, url)
    except Exception:
        bot.reply_to(message, "Topilmadi")

bot.polling()`,
  },
  {
    id: 'py-scrape',
    label: "Ishlamay qolgan sayt scraping",
    code: `import requests
from bs4 import BeautifulSoup

def search_song(query):
    res = requests.get(f"https://muzmo.org/search?q={query}")
    soup = BeautifulSoup(res.text, "html.parser")
    items = soup.select(".track")
    if not items:
        return "Musiqa topilmadi"
    return items[0]["href"]`,
  },
  {
    id: 'js-no-fallback',
    label: "Node.js bitta manba + xato yashirilgan",
    code: `import { Telegraf } from 'telegraf';
const bot = new Telegraf(process.env.BOT_TOKEN);

bot.on('text', async (ctx) => {
  try {
    const res = await fetch('https://example-api.invalid/music?q=' + ctx.message.text);
    const data = await res.json();
    if (!data.url) return ctx.reply('Topilmadi');
    await ctx.replyWithAudio(data.url);
  } catch (e) {
    return ctx.reply('Topilmadi');
  }
});`,
  },
];

export const SYMPTOM_GUIDES: SymptomGuide[] = [
  {
    id: 'always-not-found',
    symptom: 'Hamma qo‘shiqqa "topilmadi" deyapti',
    cause: 'Odatda yt-dlp qidiruv prefiksi (`ytsearch5:`) qo‘yilmagan yoki eski `youtube_dl` / `pytube` kutubxonasi ishlatilmoqda.',
    fixSteps: [
      '`youtube_dl` yoki `pytube` ni o‘chirib, `yt-dlp` ning eng so‘nggi versiyasini o‘rnating.',
      '`extract_info(query)` o‘rniga `extract_info(f"ytsearch5:{query}")` deb yozing.',
      'YouTube javob bermasa, zaxira sifatida Deezer API va iTunes Search API qo‘shing.',
    ],
    command: 'pip install -U yt-dlp',
  },
  {
    id: 'yt-403',
    symptom: 'yt-dlp 403 Forbidden / Sign in to confirm xatosi',
    cause: 'Hosting yoki VPS IP manzilidan YouTube botga shubha qiladi yoki eski yt-dlp versiyasi bloklangan.',
    fixSteps: [
      'Avval `yt-dlp` ni yangilang — har oyda YouTube himoyasi o‘zgaradi.',
      '`extractor_args: {"youtube": {"player_client": ["android", "web"]}}` parametrini qo‘shing.',
      'Shunda ham xato bersa, Deezer/iTunes API zaxira qidiruvidan foydalaning.',
    ],
    snippet: `YTDLP_OPTS = {\n    "default_search": "ytsearch",\n    "noplaylist": True,\n    "geo_bypass": True,\n    "extractor_args": {"youtube": {"player_client": ["android", "web"]}},\n}`,
  },
  {
    id: 'cyrillic-bug',
    symptom: 'Kirillcha yozsam topmaydi, lotincha yozsam topadi',
    cause: 'Ko‘plab musiqa API lari (iTunes, Deezer) o‘zbekcha kirill yozuvini (`Шоҳруҳхон`, `Ғ`, `Қ`, `Ҳ`, `Ў`) to‘g‘ri qidira olmaydi.',
    fixSteps: [
      'Qidiruvdan oldin `mp3`, `skachat`, `qo‘shiq` kabi ortiqcha so‘zlarni olib tashlang.',
      'Kirill harflarini avtomatik lotincha transliteratsiya qilib qayta qidiring.',
      'Shu saytning "Jonli qidiruv sinovi" bo‘limida farqni darhol ko‘rishingiz mumkin.',
    ],
  },
  {
    id: 'ffmpeg-missing',
    symptom: 'Topadi, lekin yuborishda xato beradi (ffmpeg)',
    cause: 'Kompyuter yoki serverda `ffmpeg` o‘rnatilmagan, shuning uchun yt-dlp audioni MP3 ga aylantira olmayapti.',
    fixSteps: [
      'Ubuntu/Debian serverda `sudo apt install ffmpeg` buyrug‘ini bering.',
      'Windows kompyuterda `winget install Gyan.FFmpeg` o‘rnating va terminalni qayta oching.',
      'Termux da `pkg install ffmpeg` buyrug‘i yetarli.',
    ],
    command: 'ffmpeg -version',
  },
  {
    id: 'only-links',
    symptom: 'Faqat YouTube havola yuborsam ishlaydi',
    cause: 'Kodingiz foydalanuvchi yuborgan qo‘shiq nomini havola deb o‘ylab qidiryapti (`default_search` yo‘q).',
    fixSteps: [
      'Qidiruv matni `http` bilan boshlanmasa, oldiga `ytsearch5:` qo‘shing.',
      'Natija bitta obyekt emas, `info["entries"]` ro‘yxati bo‘lib qaytadi — birinchisini yoki inline tugma orqali tanlanganini oling.',
    ],
  },
  {
    id: 'reels-video-only',
    symptom: 'YouTube / Instagram Reels havola tashlasam faqat video chiqadi, musiqasi chiqmaydi',
    cause: 'Bot video oqimini (`format: "best"` yoki `send_video`) yuboryapti, lekin `ffmpeg` / `FFmpegExtractAudio` bilan MP3 audioni alohida ajratib `send_audio` bilan yubormayapti.',
    fixSteps: [
      'Havolani `yt-dlp` bilan `format: "bestaudio/best"` va `FFmpegExtractAudio` (`preferredcodec: "mp3"`) orqali yuklab oling.',
      'Yuklangan videoning tagiga **"🎵 Musiqasini yuklash (MP3)"** inline tugmasini qo‘ying yoki ikkalasini (`send_video` + `send_audio`) yuboring.',
      'Instagram Reels uchun ba’zida `cookies.txt` (yoki yangi `yt-dlp`) talab qilinadi — aks holda faqat video yoki xato qaytadi.',
    ],
    snippet: `MP3_OPTS = {\n    "format": "bestaudio/best",\n    "postprocessors": [{\n        "key": "FFmpegExtractAudio",\n        "preferredcodec": "mp3",\n        "preferredquality": "192",\n    }],\n}`,
  },
];

export function analyzeBotCode(rawCode: string): AnalyzerIssue[] {
  const code = rawCode.trim();
  if (!code) return [];

  const issues: AnalyzerIssue[] = [];
  const lower = code.toLowerCase();

  // 1. Outdated YouTube libraries
  if (/\b(youtube_dl|pytube|pafy|pytubefix)\b/i.test(code)) {
    issues.push({
      id: 'outdated-lib',
      severity: 'critical',
      title: 'Eski yoki bloklangan YouTube kutubxonasi ishlatilgan',
      explanation:
        'youtube_dl, pytube va pafy hozir deyarli har doim "topilmadi" yoki 403 xatosini beradi. Zamonaviy botlarda faqat yt-dlp ishlatilishi kerak.',
      fixTitle: 'yt-dlp ga o‘ting',
      beforeCode: 'import youtube_dl\nwith youtube_dl.YoutubeDL(opts) as ydl:',
      afterCode: 'import yt_dlp\nwith yt_dlp.YoutubeDL(opts) as ydl:',
    });
  }

  // 2. Missing ytsearch prefix / default_search
  const usesYtdlp = /yt_dlp|youtubedl|extract_info/i.test(code);
  const hasYtSearch = /ytsearch\d*:|default_search/i.test(code);
  if (usesYtdlp && !hasYtSearch) {
    issues.push({
      id: 'missing-ytsearch',
      severity: 'critical',
      title: 'Qidiruv prefiksi (ytsearch:) qo‘yilmagan',
      explanation:
        'Agar `extract_info(query)` ga oddiy qo‘shiq nomi berilsa, yt-dlp uni URL havola deb o‘ylaydi va xato berib "topilmadi" ga tushib qoladi.',
      fixTitle: 'ytsearch5: prefiksini qo‘shing',
      beforeCode: 'info = ydl.extract_info(query, download=False)',
      afterCode: 'info = ydl.extract_info(f"ytsearch5:{query}", download=False)\nentries = info.get("entries") or []',
    });
  }

  // 3. Direct info['url'] instead of entries
  if (/info\s*\[\s*['"]url['"]\s*\]/.test(code) && !/entries/.test(code)) {
    issues.push({
      id: 'missing-entries',
      severity: 'critical',
      title: 'info["entries"] o‘rniga info["url"] olingan',
      explanation:
        'Qidiruv natijasida yt-dlp to‘g‘ridan-to‘g‘ri `url` emas, `entries` ro‘yxatini qaytaradi. Shu sababli KeyError chiqib bot "topilmadi" deydi.',
      fixTitle: 'entries ro‘yxatidan oling',
      beforeCode: "url = info['url']",
      afterCode: "entries = info.get('entries') or []\nif entries:\n    track = entries[0]",
    });
  }

  // 4. Dead scraping sites
  if (/muzmo|myzuka|zaycev|hitmos|mp3xa|sefon/i.test(code)) {
    issues.push({
      id: 'dead-scraping',
      severity: 'critical',
      title: 'Eski musiqa saytlarini scraping qilish ishlamaydi',
      explanation:
        'Ko‘plab bepul MP3 saytlar Cloudflare himoyasi qo‘ygan yoki HTML tuzilishini o‘zgartirgan. `BeautifulSoup` bo‘sh ro‘yxat qaytarib "topilmadi" deyapti.',
      fixTitle: 'Rasmiy ochiq API + yt-dlp ishlating',
      beforeCode: 'res = requests.get(f"https://muzmo.org/search?q={query}")',
      afterCode: 'res = requests.get("https://api.deezer.com/search", params={"q": query, "limit": 5})',
    });
  }

  // 5. Swallowed exception hiding the real error
  if (/except\s*(Exception)?\s*:/i.test(code) && !/(logger\.|print\(|logging\.)/i.test(code)) {
    issues.push({
      id: 'swallowed-error',
      severity: 'warning',
      title: 'Haqiqiy xato logga yozilmasdan "Topilmadi" deb yashirilgan',
      explanation:
        '`except:` ichida xato matni konsolga chiqarilmagani uchun muammo internetdami, ffmpegdami yoki token/API dami — bilib bo‘lmaydi.',
      fixTitle: 'Xatoni konsolga chiqaring',
      beforeCode: 'except Exception:\n    bot.reply_to(message, "Topilmadi")',
      afterCode: 'except Exception as exc:\n    print("XATO:", exc)\n    bot.reply_to(message, "Topilmadi")',
    });
  } else if (/catch\s*\([^)]*\)\s*\{[^}]*topilmadi/i.test(code) && !/console\.(log|error|warn)/i.test(code)) {
    issues.push({
      id: 'js-swallowed-error',
      severity: 'warning',
      title: 'catch blokida haqiqiy xato yashirilgan',
      explanation:
        'Xato sababi `console.error` bilan chiqarilmagan, shu sabab har qanday texnik xato "Topilmadi" bo‘lib ko‘rinadi.',
      fixTitle: 'Xatoni console.error bilan chiqaring',
      beforeCode: "} catch (e) {\n  return ctx.reply('Topilmadi');\n}",
      afterCode: "} catch (e) {\n  console.error('Qidiruv xatosi:', e);\n  return ctx.reply('Topilmadi');\n}",
    });
  }

  // 6. Hardcoded Telegram token
  if (/\d{7,12}:[A-Za-z0-9_-]{25,}/.test(code)) {
    issues.push({
      id: 'hardcoded-token',
      severity: 'critical',
      title: 'Bot tokeni kod ichiga ochiq yozilgan',
      explanation:
        'Tokenni kod ichida saqlash xavfli. Uni `.env` fayliga ko‘chiring va agar tokenni boshqa joyga yuborgan bo‘lsangiz @BotFather da yangilang.',
      fixTitle: 'Tokenni .env fayliga ko‘chiring',
      beforeCode: 'bot = telebot.TeleBot("123456:ABC...")',
      afterCode: 'import os\nbot = telebot.TeleBot(os.getenv("BOT_TOKEN"))',
    });
  }

  // 7. No fallback source
  const sourceMatches = [
    /yt_dlp|youtube/i.test(lower),
    /deezer/i.test(lower),
    /itunes/i.test(lower),
    /soundcloud/i.test(lower),
  ].filter(Boolean).length;
  if (sourceMatches <= 1) {
    issues.push({
      id: 'no-fallback',
      severity: 'warning',
      title: 'Zaxira musiqa manbasi (fallback) yo‘q',
      explanation:
        'Faqat bitta manbaga (masalan, faqat YouTube) tayanish xavfli: u vaqtincha bloklansa yoki javob bermasa, hamma foydalanuvchi "topilmadi" oladi.',
      fixTitle: 'Deezer + iTunes zaxira API qo‘shing',
      beforeCode: 'tracks = search_youtube(query)',
      afterCode: 'tracks = search_youtube(query) or search_deezer(query) or search_itunes(query)',
    });
  }

  // 8. No Cyrillic/Latin normalization
  if (!/(cyrillic|latin|translit|0400)/i.test(code)) {
    issues.push({
      id: 'no-translit',
      severity: 'tip',
      title: 'Kirill → Lotin o‘girish qo‘shilmagan',
      explanation:
        'Foydalanuvchilar ko‘pincha `Шоҳруҳхон` yoki `Муниса Ризаева` deb yozadi. Kirillcha so‘rovni lotinchaga o‘girish qidiruv aniqligini keskin oshiradi.',
      fixTitle: 'Kirillcha so‘rovni lotinchaga o‘giring',
      beforeCode: 'results = search(message.text)',
      afterCode: 'results = search(query) or search(to_latin(query))',
    });
  }

  // 9. No query timeout or extractor_args
  if (usesYtdlp && !/extractor_args|player_client/i.test(code)) {
    issues.push({
      id: 'no-player-client',
      severity: 'tip',
      title: 'yt-dlp uchun player_client sozlamasi yo‘q',
      explanation:
        'Hosting/VPS serverlarda YouTube cheklovlarini kamaytirish uchun `android` va `web` mijozlarini belgilab qo‘yish foydali.',
      fixTitle: 'extractor_args qo‘shing',
      beforeCode: "ydl_opts = {'format': 'bestaudio'}",
      afterCode: "ydl_opts = {\n    'format': 'bestaudio/best',\n    'noplaylist': True,\n    'extractor_args': {'youtube': {'player_client': ['android', 'web']}},\n}",
    });
  }

  // 10. Video sent without MP3 audio extraction (YouTube / Reels)
  if (/(send_video|answer_video|replyWithVideo)/i.test(code) && !/(FFmpegExtractAudio|send_audio|answer_audio|replyWithAudio)/i.test(code)) {
    issues.push({
      id: 'video-only-no-mp3',
      severity: 'critical',
      title: 'Faqat video yuboriladi — MP3 musiqa ajratilmagan',
      explanation:
        'Kodingizda video yuborish bor (`send_video`), lekin `FFmpegExtractAudio` bilan audioni MP3 ga ajratish va `send_audio` yuborish yo‘q. Shuning uchun YouTube/Instagram Reels havolasida faqat video chiqadi.',
      fixTitle: 'FFmpegExtractAudio + send_audio qo‘shing',
      beforeCode: "ydl_opts = {'format': 'best'}\nbot.send_video(chat_id, video_file)",
      afterCode: "ydl_opts = {\n    'format': 'bestaudio/best',\n    'postprocessors': [{'key': 'FFmpegExtractAudio', 'preferredcodec': 'mp3'}],\n}\nbot.send_audio(chat_id, audio_file)",
    });
  }

  return issues;
}
