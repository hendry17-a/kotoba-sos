/* ==========================================================================
   KOTOBA SOS v3 — 100% Offline Trilingual Grammar, Romaji & Typo Engine
   (Indonesian <-> English <-> Japanese)
   - Smart Romaji <-> Hiragana <-> Katakana (context-aware wa->は, o/wo->を, e->へ)
   - Fuzzy Levenshtein typo correction (e.g., "butanika" -> "butaniku" / 豚肉)
   - Full Romaji & Japanese sentence parsing (kore wa X desu ka, etc.)
   - 45+ multi-slot ID/EN/JP sentence templates + SVO <-> SOV clause builder
   - iOS Safari-safe Offline Web Speech TTS (Normal & Slow 0.65x)
   ========================================================================== */

(function (global) {
  "use strict";

  // --------------------------------------------------------------------------
  // 1. KANA & CONTEXT-AWARE ROMAJI CONVERTER
  // --------------------------------------------------------------------------
  const KANA_TO_ROMAJI = {
    "きゃ":"kya","きゅ":"kyu","きょ":"kyo","しゃ":"sha","しゅ":"shu","しょ":"sho",
    "ちゃ":"cha","ちゅ":"chu","ちょ":"cho","にゃ":"nya","にゅ":"nyu","にょ":"nyo",
    "ひゃ":"hya","ひゅ":"hyu","ひょ":"hyo","みゃ":"mya","みゅ":"myu","みょ":"myo",
    "りゃ":"rya","りゅ":"ryu","りょ":"ryo","ぎゃ":"gya","ぎゅ":"gyu","ぎょ":"gyo",
    "じゃ":"ja","じゅ":"ju","じょ":"jo","びゃ":"bya","びゅ":"byu","びょ":"byo",
    "ぴゃ":"pya","ぴゅ":"pyu","ぴょ":"pyo","ふぁ":"fa","ふぃ":"fi","ふぇ":"fe","ふぉ":"fo",
    "てぃ":"ti","でぃ":"di","うぃ":"wi","うぇ":"we","うぉ":"wo","ゔぁ":"va","ゔぃ":"vi","ゔぇ":"ve","ゔぉ":"vo",
    "あ":"a","い":"i","う":"u","え":"e","お":"o",
    "か":"ka","き":"ki","く":"ku","け":"ke","こ":"ko",
    "さ":"sa","し":"shi","す":"su","せ":"se","そ":"so",
    "た":"ta","ち":"chi","つ":"tsu","て":"te","と":"to",
    "な":"na","に":"ni","ぬ":"nu","ね":"ne","の":"no",
    "は":"ha","ひ":"hi","ふ":"fu","へ":"he","ほ":"ho",
    "ま":"ma","み":"mi","む":"mu","め":"me","も":"mo",
    "や":"ya","ゆ":"yu","よ":"yo",
    "ら":"ra","り":"ri","る":"ru","れ":"re","ろ":"ro",
    "わ":"wa","を":"wo","ん":"n",
    "が":"ga","ぎ":"gi","ぐ":"gu","げ":"ge","ご":"go",
    "ざ":"za","じ":"ji","ず":"zu","ぜ":"ze","ぞ":"zo",
    "だ":"da","ぢ":"ji","づ":"zu","で":"de","ど":"do",
    "ば":"ba","び":"bi","ぶ":"bu","べ":"be","ぼ":"bo",
    "ぱ":"pa","ぴ":"pi","ぷ":"pu","ぺ":"pe","ぽ":"po",
    "ぁ":"a","ぃ":"i","ぅ":"u","ぇ":"e","ぉ":"o","ゃ":"ya","ゅ":"yu","ょ":"yo",
    "。":". ","、":", ","？":"?","！":"!","「":"\"","」":"\""
  };

  const ROMAJI_TO_HIRA = {
    "kya":"きゃ","kyu":"きゅ","kyo":"きょ","sha":"しゃ","shu":"しゅ","sho":"しょ",
    "sya":"しゃ","syu":"しゅ","syo":"しょ","cha":"ちゃ","chu":"ちゅ","cho":"ちょ",
    "tya":"ちゃ","tyu":"ちゅ","tyo":"ちょ","nya":"にゃ","nyu":"にゅ","nyo":"にょ",
    "hya":"ひゃ","hyu":"ひゅ","hyo":"ひょ","mya":"みゃ","myu":"みゅ","myo":"みょ",
    "rya":"りゃ","ryu":"りゅ","ryo":"りょ","gya":"ぎゃ","gyu":"ぎゅ","gyo":"ぎょ",
    "jya":"じゃ","jyu":"じゅ","jyo":"じょ","ja":"じゃ","ju":"じゅ","jo":"じょ",
    "bya":"びゃ","byu":"びゅ","byo":"びょ","pya":"ぴゃ","pyu":"ぴゅ","pyo":"ぴょ",
    "shi":"し","chi":"ち","tsu":"つ","fu":"ふ","ji":"じ",
    "ka":"か","ki":"き","ku":"く","ke":"け","ko":"こ",
    "sa":"さ","si":"し","su":"す","se":"せ","so":"そ",
    "ta":"た","ti":"ち","tu":"つ","te":"て","to":"と",
    "na":"な","ni":"に","nu":"ぬ","ne":"ね","no":"の",
    "ha":"は","hi":"ひ","hu":"ふ","he":"へ","ho":"ほ",
    "ma":"ま","mi":"み","mu":"む","me":"め","mo":"も",
    "ya":"や","yu":"ゆ","yo":"よ",
    "ra":"ら","ri":"り","ru":"る","re":"れ","ro":"ろ",
    "wa":"わ","wo":"を","nn":"ん","n'":"ん",
    "ga":"が","gi":"ぎ","gu":"ぐ","ge":"げ","go":"ご",
    "za":"ざ","zi":"じ","zu":"ず","ze":"ぜ","zo":"zo",
    "da":"だ","di":"ぢ","du":"づ","de":"で","do":"ど",
    "ba":"ば","bi":"び","bu":"ぶ","be":"べ","bo":"ぼ",
    "pa":"ぱ","pi":"ぴ","pu":"ぷ","pe":"ぺ","po":"ぽ",
    "fa":"ふぁ","fi":"ふぃ","fe":"ふぇ","fo":"ふぉ",
    "a":"あ","i":"い","u":"う","e":"え","o":"お","-":"ー"
  };

  function kataToHira(str) {
    return (str || "").replace(/[\u30A1-\u30F6]/g, (ch) =>
      String.fromCharCode(ch.charCodeAt(0) - 0x60)
    );
  }

  function hiraToKata(str) {
    return (str || "").replace(/[\u3041-\u3096]/g, (ch) =>
      String.fromCharCode(ch.charCodeAt(0) + 0x60)
    );
  }

  function kanaToRomaji(input) {
    if (!input) return "";
    const s = kataToHira(input);
    let out = "";
    let i = 0;
    while (i < s.length) {
      const ch = s[i];
      if (ch === "っ") {
        const next2 = s.slice(i + 1, i + 3);
        const next1 = s[i + 1] || "";
        const nextRom = KANA_TO_ROMAJI[next2] || KANA_TO_ROMAJI[next1] || "";
        if (nextRom && /^[a-z]/.test(nextRom)) {
          out += nextRom[0] === "c" ? "t" : nextRom[0];
        }
        i += 1;
        continue;
      }
      if (ch === "ー") {
        if (out.length > 0 && /[aeiou]$/.test(out)) out += out[out.length - 1];
        i += 1;
        continue;
      }
      const pair = s.slice(i, i + 2);
      if (KANA_TO_ROMAJI[pair]) {
        out += KANA_TO_ROMAJI[pair];
        i += 2;
      } else if (KANA_TO_ROMAJI[ch]) {
        out += KANA_TO_ROMAJI[ch];
        i += 1;
      } else {
        out += ch;
        i += 1;
      }
    }
    return out.trim();
  }

  function romajiWordToKana(word, toKatakana) {
    const s = (word || "").toLowerCase();
    // Standalone Japanese particles in Romaji!
    if (!toKatakana) {
      if (s === "wa") return "は";
      if (s === "wo" || s === "o") return "を";
      if (s === "e") return "へ";
    }
    let out = "";
    let i = 0;
    while (i < s.length) {
      const c = s[i];
      const next = s[i + 1] || "";
      if (/[bcdfghjklmpqrstvwxyz]/.test(c) && c === next && c !== "n") {
        out += "っ";
        i += 1;
        continue;
      }
      const s3 = s.slice(i, i + 3);
      const s2 = s.slice(i, i + 2);
      if (ROMAJI_TO_HIRA[s3]) {
        out += ROMAJI_TO_HIRA[s3];
        i += 3;
      } else if (ROMAJI_TO_HIRA[s2]) {
        out += ROMAJI_TO_HIRA[s2];
        i += 2;
      } else if (c === "n" && (!next || !/[aeiouy]/.test(next))) {
        out += "ん";
        i += 1;
      } else if (ROMAJI_TO_HIRA[c]) {
        out += ROMAJI_TO_HIRA[c];
        i += 1;
      } else {
        out += c;
        i += 1;
      }
    }
    return toKatakana ? hiraToKata(out) : out;
  }

  function romajiToKana(input, toKatakana) {
    if (!input) return "";
    // Process word-by-word so standalone particles wa->は, o/wo->を, e->へ work!
    return input.split(/(\s+)/).map((part) => {
      if (/^\s+$/.test(part)) return toKatakana ? " " : "";
      return romajiWordToKana(part, toKatakana);
    }).join("");
  }

  // --------------------------------------------------------------------------
  // 2. NORMALIZATION, LEVENSHTEIN FUZZY MATCHING & LEXICON
  // --------------------------------------------------------------------------
  function norm(str) {
    return (str || "")
      .toLowerCase()
      .replace(/[?!.,。？！、'"()（）「」]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function cap(s) {
    if (!s) return "";
    return s.charAt(0).toUpperCase() + s.slice(1);
  }

  function hasJapaneseScript(str) {
    return /[\u3040-\u30FF\u4E00-\u9FAF]/.test(str || "");
  }

  function levenshtein(a, b) {
    if (a === b) return 0;
    const m = a.length, n = b.length;
    if (Math.abs(m - n) > 2) return 99;
    const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
    for (let i = 0; i <= m; i++) dp[i][0] = i;
    for (let j = 0; j <= n; j++) dp[0][j] = j;
    for (let i = 1; i <= m; i++) {
      for (let j = 1; j <= n; j++) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
      }
    }
    return dp[m][n];
  }

  const EXTRA_LEXICON = [
    // Pronouns & Determiners
    { jp: "私", kana: "わたし", romaji: "watashi", en: "I", id: "saya", aliases_id: ["aku", "gw", "gue", "ku"], aliases_en: ["i", "me", "my"] },
    { jp: "あなた", kana: "あなた", romaji: "anata", en: "you", id: "anda", aliases_id: ["kamu", "lo", "lu", "kau"], aliases_en: ["you", "your"] },
    { jp: "私たち", kana: "わたしたち", romaji: "watashitachi", en: "we", id: "kami", aliases_id: ["kita"], aliases_en: ["we", "us", "our"] },
    { jp: "これ", kana: "これ", romaji: "kore", en: "this", id: "ini", aliases_id: ["ini"], aliases_en: ["this"] },
    { jp: "それ", kana: "それ", romaji: "sore", en: "that", id: "itu", aliases_id: ["itu"], aliases_en: ["that"] },
    { jp: "あれ", kana: "あれ", romaji: "are", en: "that over there", id: "itu (di sana)", aliases_id: ["itu di sana"], aliases_en: ["that over there"] },
    { jp: "ここ", kana: "ここ", romaji: "koko", en: "here", id: "di sini", aliases_id: ["sini", "disini"], aliases_en: ["here"] },
    { jp: "そこ", kana: "そこ", romaji: "soko", en: "there", id: "di sana", aliases_id: ["sana", "disana", "situ"], aliases_en: ["there"] },

    // Question words
    { jp: "どう", kana: "どう", romaji: "dou", en: "how", id: "bagaimana", aliases_id: ["gimana", "bagaimanakah"], aliases_en: ["how"] },
    { jp: "どこ", kana: "どこ", romaji: "doko", en: "where", id: "di mana", aliases_id: ["dimana", "mana"], aliases_en: ["where"] },
    { jp: "いくら", kana: "いくら", romaji: "ikura", en: "how much", id: "berapa", aliases_id: ["berapa harga", "brp"], aliases_en: ["how much", "how many"] },
    { jp: "何時", kana: "なんじ", romaji: "nanji", en: "what time", id: "jam berapa", aliases_id: ["pukul berapa"], aliases_en: ["what time"] },
    { jp: "どのくらい", kana: "どのくらい", romaji: "dono kurai", en: "how long", id: "berapa lama", aliases_id: ["seberapa lama"], aliases_en: ["how long"] },
    { jp: "何", kana: "なに", romaji: "nani", en: "what", id: "apa", aliases_id: ["apakah"], aliases_en: ["what"] },
    { jp: "誰", kana: "だれ", romaji: "dare", en: "who", id: "siapa", aliases_id: ["siapakah"], aliases_en: ["who"] },
    { jp: "いつ", kana: "いつ", romaji: "itsu", en: "when", id: "kapan", aliases_id: ["kapankah"], aliases_en: ["when"] },
    { jp: "どうして", kana: "どうして", romaji: "doushite", en: "why", id: "mengapa", aliases_id: ["kenapa", "knp"], aliases_en: ["why"] },

    // Function words (noRomaji: true so Japanese particles like 'ka'/'de'/'ni'/'to' don't hijack JP->EN!)
    { jp: "で", kana: "で", romaji: "de", en: "in", id: "di", aliases_id: ["di", "pada"], aliases_en: ["in", "at"], isFunc: true, noRomaji: true },
    { jp: "に", kana: "に", romaji: "ni", en: "to", id: "ke", aliases_id: ["ke", "menuju"], aliases_en: ["to", "toward"], isFunc: true, noRomaji: true },
    { jp: "から", kana: "から", romaji: "kara", en: "from", id: "dari", aliases_id: ["dari", "sejak"], aliases_en: ["from", "since"], isFunc: true, noRomaji: true },
    { jp: "まで", kana: "まで", romaji: "made", en: "until", id: "sampai", aliases_id: ["hingga", "sampai ke"], aliases_en: ["until", "till"], isFunc: true, noRomaji: true },
    { jp: "と", kana: "と", romaji: "to", en: "and", id: "dan", aliases_id: ["dan", "bersama"], aliases_en: ["and"], isFunc: true, noRomaji: true },
    { jp: "それとも", kana: "それとも", romaji: "soretomo", en: "or", id: "atau", aliases_id: ["atau"], aliases_en: ["or"], isFunc: true, noRomaji: true },
    { jp: "と", kana: "と", romaji: "to", en: "with", id: "dengan", aliases_id: ["dengan", "pakai", "memakai"], aliases_en: ["with", "using"], isFunc: true, noRomaji: true },
    { jp: "のために", kana: "のために", romaji: "no tame ni", en: "for", id: "untuk", aliases_id: ["untuk", "buat"], aliases_en: ["for"], isFunc: true, noRomaji: true },
    { jp: "でも", kana: "でも", romaji: "demo", en: "but", id: "tetapi", aliases_id: ["tapi", "namun"], aliases_en: ["but", "however"], isFunc: true },
    { jp: "もし", kana: "もし", romaji: "moshi", en: "if", id: "jika", aliases_id: ["kalau", "apabila"], aliases_en: ["if"], isFunc: true },
    { jp: "も", kana: "も", romaji: "mo", en: "also", id: "juga", aliases_id: ["juga", "pun"], aliases_en: ["also", "too"], isFunc: true, noRomaji: true },
    { jp: "だけ", kana: "だけ", romaji: "dake", en: "only", id: "hanya", aliases_id: ["cuma"], aliases_en: ["only", "just"], isFunc: true },
    { jp: "もう", kana: "もう", romaji: "mou", en: "already", id: "sudah", aliases_id: ["telah"], aliases_en: ["already"], isFunc: true },
    { jp: "まだ", kana: "まだ", romaji: "mada", en: "not yet", id: "belum", aliases_id: ["masih"], aliases_en: ["still", "yet"], isFunc: true },
    { jp: "今", kana: "いま", romaji: "ima", en: "currently", id: "sedang", aliases_id: ["lagi"], aliases_en: ["currently"], isFunc: true, noRomaji: true },
    { jp: "もっと", kana: "もっと", romaji: "motto", en: "more", id: "lebih", aliases_id: ["lagi"], aliases_en: ["more"], isFunc: true },
    { jp: "一番", kana: "いちばん", romaji: "ichiban", en: "most", id: "paling", aliases_id: ["ter"], aliases_en: ["most", "best"], isFunc: true },
    { jp: "とても", kana: "とても", romaji: "totemo", en: "very", id: "sangat", aliases_id: ["banget", "sekali"], aliases_en: ["very", "really", "so"] },
    { jp: "少し", kana: "すこし", romaji: "sukoshi", en: "a little", id: "sedikit", aliases_id: ["dikit", "agak", "sebentar"], aliases_en: ["a little", "a bit", "slightly"] },
    { jp: "いいえ", kana: "いいえ", romaji: "iie", en: "not", id: "tidak", aliases_id: ["nggak", "gak", "ga", "enggak", "bukan", "tak"], aliases_en: ["no", "not"] },
    { jp: "はい", kana: "はい", romaji: "hai", en: "yes", id: "ya", aliases_id: ["iya", "yap"], aliases_en: ["yes", "yeah"] },
    { jp: "できる", kana: "できる", romaji: "dekiru", en: "can", id: "bisa", aliases_id: ["dapat", "mampu"], aliases_en: ["can", "able"] },
    { jp: "必要", kana: "ひつよう", romaji: "hitsuyou", en: "need", id: "butuh", aliases_id: ["perlu", "membutuhkan"], aliases_en: ["need"] },
    { jp: "欲しい", kana: "ほしい", romaji: "hoshii", en: "want", id: "ingin", aliases_id: ["mau", "pengen"], aliases_en: ["want"] },
    { jp: "ある", kana: "ある", romaji: "aru", en: "there is", id: "ada", aliases_id: ["terdapat", "tersedia"], aliases_en: ["exist", "available"] },
    { jp: "持つ", kana: "もつ", romaji: "motsu", en: "have", id: "punya", aliases_id: ["memiliki", "membawa"], aliases_en: ["have", "hold"] },
    { jp: "お願い", kana: "おねがい", romaji: "onegai", en: "please", id: "tolong", aliases_id: ["mohon", "silakan", "plis"], aliases_en: ["please"] },
    { jp: "ありがとう", kana: "ありがとう", romaji: "arigatou", en: "thank you", id: "terima kasih", aliases_id: ["makasih", "trims"], aliases_en: ["thanks", "thank you"] },
    { jp: "すみません", kana: "すみません", romaji: "sumimasen", en: "excuse me", id: "permisi", aliases_id: ["maaf", "punten"], aliases_en: ["excuse me", "sorry"] },
    { jp: "一番近い", kana: "いちばんちかい", romaji: "ichiban chikai", en: "nearest", id: "terdekat", aliases_id: ["paling dekat"], aliases_en: ["nearest", "closest"] },

    // Time expressions
    { jp: "今日", kana: "きょう", romaji: "kyou", en: "today", id: "hari ini", aliases_id: ["hr ini"], aliases_en: ["today"], isTime: true },
    { jp: "明日", kana: "あした", romaji: "ashita", en: "tomorrow", id: "besok", aliases_id: ["esok", "bsk"], aliases_en: ["tomorrow"], isTime: true },
    { jp: "昨日", kana: "きのう", romaji: "kinou", en: "yesterday", id: "kemarin", aliases_id: ["kmrn"], aliases_en: ["yesterday"], isTime: true },
    { jp: "今", kana: "いま", romaji: "ima", en: "now", id: "sekarang", aliases_id: ["saat ini", "skrg"], aliases_en: ["now", "right now"], isTime: true },
    { jp: "今朝", kana: "けさ", romaji: "kesa", en: "this morning", id: "pagi ini", aliases_id: ["tadi pagi"], aliases_en: ["this morning"], isTime: true },
    { jp: "今夜", kana: "こんや", romaji: "konya", en: "tonight", id: "malam ini", aliases_id: ["nanti malam"], aliases_en: ["tonight", "this evening"], isTime: true },
    { jp: "今週", kana: "こんしゅう", romaji: "konshuu", en: "this week", id: "minggu ini", aliases_id: ["pekan ini"], aliases_en: ["this week"], isTime: true },
    { jp: "来週", kana: "らいしゅう", romaji: "raishuu", en: "next week", id: "minggu depan", aliases_id: ["pekan depan"], aliases_en: ["next week"], isTime: true },
    { jp: "後で", kana: "あとで", romaji: "ato de", en: "later", id: "nanti", aliases_id: ["nanti saja"], aliases_en: ["later"], isTime: true },

    // Common nouns & travel aliases
    { jp: "食べ物", kana: "たべもの", romaji: "tabemono", en: "food", id: "makanan", aliases_id: ["makanan", "hidangan", "kuliner"], aliases_en: ["food", "dish", "meal"] },
    { jp: "ご飯", kana: "ごはん", romaji: "gohan", en: "rice", id: "nasi", aliases_id: ["nasi"], aliases_en: ["rice"] },
    { jp: "豚肉", kana: "ぶたにく", romaji: "butaniku", en: "pork", id: "daging babi", aliases_id: ["babi"], aliases_en: ["pork", "pig"] },
    { jp: "牛肉", kana: "ぎゅうにく", romaji: "gyuuniku", en: "beef", id: "daging sapi", aliases_id: ["sapi"], aliases_en: ["beef"] },
    { jp: "鶏肉", kana: "とりにく", romaji: "toriniku", en: "chicken", id: "daging ayam", aliases_id: ["ayam"], aliases_en: ["chicken"] },
    { jp: "海老", kana: "えび", romaji: "ebi", en: "shrimp", id: "udang", aliases_id: ["udang"], aliases_en: ["shrimp", "prawn"] },
    { jp: "ピーナッツ", kana: "ぴーなっつ", romaji: "piinattsu", en: "peanuts", id: "kacang", aliases_id: ["kacang tanah"], aliases_en: ["peanut", "peanuts", "nuts"] },
    { jp: "携帯電話", kana: "けいたいでんわ", romaji: "keitai denwa", en: "phone", id: "HP", aliases_id: ["hp", "ponsel", "handphone", "telepon"], aliases_en: ["phone", "cellphone", "mobile", "iphone"] },
    { jp: "駅", kana: "えき", romaji: "eki", en: "station", id: "stasiun", aliases_id: ["stasiun kereta"], aliases_en: ["station", "train station"] },
    { jp: "トイレ", kana: "といれ", romaji: "toire", en: "toilet", id: "toilet", aliases_id: ["wc", "kamar mandi", "kamar kecil"], aliases_en: ["toilet", "restroom", "bathroom", "washroom"] },
    { jp: "病院", kana: "びょういん", romaji: "byouin", en: "hospital", id: "rumah sakit", aliases_id: ["rs", "klinik"], aliases_en: ["hospital", "clinic"] },
    { jp: "コンビニ", kana: "こんびに", romaji: "konbini", en: "convenience store", id: "minimarket", aliases_id: ["konbini", "7-eleven"], aliases_en: ["convenience store", "konbini"] },
    { jp: "お金", kana: "おかね", romaji: "okane", en: "money", id: "uang", aliases_id: ["duit"], aliases_en: ["money"] },
    { jp: "水", kana: "みず", romaji: "mizu", en: "water", id: "air", aliases_id: ["air putih", "air minum"], aliases_en: ["water"] },
    { jp: "英語", kana: "えいご", romaji: "eigo", en: "English", id: "bahasa Inggris", aliases_id: ["inggris", "b inggris"], aliases_en: ["english"] },
    { jp: "日本語", kana: "にほんご", romaji: "nihongo", en: "Japanese", id: "bahasa Jepang", aliases_id: ["jepang", "b jepang"], aliases_en: ["japanese"] },
    { jp: "インドネシア語", kana: "いんどねしあご", romaji: "indoneshiago", en: "Indonesian", id: "bahasa Indonesia", aliases_id: ["indo"], aliases_en: ["indonesian"] },
    { jp: "ホテル", kana: "ほてる", romaji: "hoteru", en: "hotel", id: "hotel", aliases_id: ["penginapan"], aliases_en: ["hotel"] },
    { jp: "空港", kana: "くうこう", romaji: "kuukou", en: "airport", id: "bandara", aliases_id: ["lapangan terbang"], aliases_en: ["airport"] },
    { jp: "薬局", kana: "やっきょく", romaji: "yakkyoku", en: "pharmacy", id: "apotek", aliases_id: ["apotik", "toko obat"], aliases_en: ["pharmacy", "drugstore"] },
    { jp: "警察", kana: "けいさつ", romaji: "keisatsu", en: "police", id: "polisi", aliases_id: ["kantor polisi"], aliases_en: ["police"] },
    { jp: "救急車", kana: "きゅうきゅうしゃ", romaji: "kyuukyuusha", en: "ambulance", id: "ambulans", aliases_id: ["ambulan"], aliases_en: ["ambulance"] },
    { jp: "医者", kana: "いしゃ", romaji: "isha", en: "doctor", id: "dokter", aliases_id: ["dokter"], aliases_en: ["doctor"] },
    { jp: "パスポート", kana: "ぱすぽーと", romaji: "pasupooto", en: "passport", id: "paspor", aliases_id: ["paspor", "passport"], aliases_en: ["passport"] },
    { jp: "財布", kana: "さいふ", romaji: "saifu", en: "wallet", id: "dompet", aliases_id: ["dompet"], aliases_en: ["wallet", "purse"] },
    { jp: "カバン", kana: "かばん", romaji: "kaban", en: "bag", id: "tas", aliases_id: ["tas", "ransel"], aliases_en: ["bag", "backpack"] },
    { jp: "荷物", kana: "にもつ", romaji: "nimotsu", en: "luggage", id: "koper", aliases_id: ["bagasi", "barang"], aliases_en: ["luggage", "baggage", "suitcase"] },
    { jp: "鍵", kana: "かぎ", romaji: "kagi", en: "key", id: "kunci", aliases_id: ["kunci kamar"], aliases_en: ["key", "keys"] },
    { jp: "地下鉄", kana: "ちかてつ", romaji: "chikatetsu", en: "subway", id: "kereta bawah tanah", aliases_id: ["mrt", "subway"], aliases_en: ["subway", "metro"] },
    { jp: "電車", kana: "でんしゃ", romaji: "densha", en: "train", id: "kereta", aliases_id: ["kereta api"], aliases_en: ["train"] },
    { jp: "新幹線", kana: "しんかんせん", romaji: "shinkansen", en: "bullet train", id: "shinkansen", aliases_id: ["kereta cepat"], aliases_en: ["shinkansen", "bullet train"] },
    { jp: "タクシー", kana: "たくしー", romaji: "takushii", en: "taxi", id: "taksi", aliases_id: ["taxi"], aliases_en: ["taxi", "cab"] },
    { jp: "バス", kana: "ばす", romaji: "basu", en: "bus", id: "bus", aliases_id: ["bis"], aliases_en: ["bus"] },
    { jp: "切符", kana: "きっぷ", romaji: "kippu", en: "ticket", id: "tiket", aliases_id: ["karcis"], aliases_en: ["ticket", "tickets"] },
    { jp: "ATM", kana: "えーてぃーえむ", romaji: "eetiiemu", en: "ATM", id: "ATM", aliases_id: ["atm"], aliases_en: ["atm"] },
    { jp: "Wi-Fi", kana: "わいふぁい", romaji: "waifai", en: "Wi-Fi", id: "Wi-Fi", aliases_id: ["wifi", "internet"], aliases_en: ["wifi", "wi-fi", "internet"] },
    { jp: "価格", kana: "かかく", romaji: "kakaku", en: "price", id: "harga", aliases_id: ["biaya", "tarif"], aliases_en: ["price", "cost", "fare"] },
    { jp: "味", kana: "あじ", romaji: "aji", en: "taste", id: "rasa", aliases_id: ["rasanya"], aliases_en: ["taste", "flavor"] },
    { jp: "交通", kana: "こうつう", romaji: "koutsuu", en: "transportation", id: "transportasi", aliases_id: ["angkutan"], aliases_en: ["transport", "transportation", "traffic"] },
    { jp: "ジャカルタ", kana: "じゃかるた", romaji: "Jakaruta", en: "Jakarta", id: "Jakarta", aliases_id: ["jakarta"], aliases_en: ["jakarta"] },
    { jp: "バリ", kana: "ばり", romaji: "Bari", en: "Bali", id: "Bali", aliases_id: ["bali"], aliases_en: ["bali"] }
  ];

  const ID_STEM_MAP = {
    "membeli": "beli", "memakan": "makan", "meminum": "minum", "melihat": "melihat",
    "menonton": "melihat", "mencari": "mencari", "menemukan": "menemukan",
    "menunggu": "menunggu", "memanggil": "memanggil", "membantu": "membantu",
    "membayar": "membayar", "menulis": "menulis", "membaca": "membaca",
    "berbicara": "berbicara", "bicara": "berbicara", "berjalan": "berjalan kaki",
    "bekerja": "bekerja", "kerja": "bekerja", "menggunakan": "menggunakan",
    "memakai": "menggunakan", "meminjam": "meminjam", "pinjam": "meminjam",
    "membuka": "membuka", "menutup": "menutup", "berangkat": "berangkat",
    "datang": "datang", "pergi": "pergi", "pulang": "pulang", "menginap": "menginap",
    "memesan": "memesan", "pesan": "memesan", "menukar": "penukaran uang",
    "tukar": "penukaran uang", "mengerti": "mengerti", "paham": "mengerti",
    "mengetahui": "tahu", "tahu": "tahu", "mengambil": "mengambil",
    "menunjukkan": "menunjukkan", "tunjukkan": "menunjukkan", "tidur": "tidur",
    "bangun": "bangun tidur", "duduk": "duduk", "berdiri": "berdiri",
    "berhenti": "berhenti", "masuk": "masuk", "keluar": "keluar", "naik": "naik", "turun": "turun"
  };

  let LEX_BY_ID = new Map();
  let LEX_BY_EN = new Map();
  let LEX_BY_JP = new Map();
  let LEX_BY_ROMAJI = new Map();
  let ALL_SENTENCES = [];

  function registerLex(map, key, item) {
    const k = norm(key);
    if (!k) return;
    if (!map.has(k)) map.set(k, item);
  }

  function initIndices() {
    const data = global.KOTOBA_DATA || { vocab: [], kanji: [], phrases: [] };
    LEX_BY_ID = new Map();
    LEX_BY_EN = new Map();
    LEX_BY_JP = new Map();
    LEX_BY_ROMAJI = new Map();
    ALL_SENTENCES = [];

    EXTRA_LEXICON.forEach((item) => {
      registerLex(LEX_BY_ID, item.id, item);
      (item.aliases_id || []).forEach((a) => registerLex(LEX_BY_ID, a, item));
      registerLex(LEX_BY_EN, item.en, item);
      (item.aliases_en || []).forEach((a) => registerLex(LEX_BY_EN, a, item));
      if (!item.noRomaji) {
        registerLex(LEX_BY_JP, item.jp, item);
        registerLex(LEX_BY_JP, item.kana, item);
        registerLex(LEX_BY_ROMAJI, item.romaji, item);
      }
    });

    data.vocab.forEach((v) => {
      const idParts = v.id.split("/").map((s) => s.replace(/\(.*?\)/g, "").trim());
      const enParts = v.en.split("/").map((s) => s.replace(/\(.*?\)/g, "").replace(/^to\s+/i, "").trim());
      const jpParts = v.jp.split("/").map((s) => s.trim());
      const kanaParts = v.kana.split("/").map((s) => s.trim());
      const romParts = v.romaji.split("/").map((s) => s.trim());

      idParts.forEach((p) => registerLex(LEX_BY_ID, p, v));
      enParts.forEach((p) => {
        registerLex(LEX_BY_EN, p, v);
        registerLex(LEX_BY_EN, "to " + p, v);
      });
      jpParts.forEach((p) => registerLex(LEX_BY_JP, p, v));
      kanaParts.forEach((p) => registerLex(LEX_BY_JP, p, v));
      romParts.forEach((p) => registerLex(LEX_BY_ROMAJI, p, v));

      if (v.ex) {
        ALL_SENTENCES.push({
          id: v.ex.id, en: v.ex.en, jp: v.ex.jp, kana: v.ex.kana, romaji: v.ex.romaji,
          source: "Contoh Kamus"
        });
      }
    });

    data.phrases.forEach((p) => {
      ALL_SENTENCES.unshift({
        id: p.id, en: p.en, jp: p.jp, kana: p.kana, romaji: p.romaji,
        note: p.note, source: "Phrasebook Darurat"
      });
    });
  }

  // Fuzzy lookup in a lexicon map (catches 1-letter typos like "butanika" -> "butaniku")
  function fuzzyMapLookup(map, word) {
    if (!word || word.length < 4) return null;
    let bestKey = null, bestVal = null, bestDist = 2;
    const maxAllowed = word.length >= 6 ? 2 : 1;
    for (const [k, v] of map.entries()) {
      if (Math.abs(k.length - word.length) > maxAllowed) continue;
      if (k[0] !== word[0]) continue;
      const d = levenshtein(word, k);
      if (d <= maxAllowed && d < bestDist) {
        bestDist = d;
        bestKey = k;
        bestVal = v;
        if (d === 1) break;
      }
    }
    return bestVal ? { item: bestVal, correctedFrom: word, correctedTo: bestKey } : null;
  }

  // --------------------------------------------------------------------------
  // 3. LANGUAGE AUTO-DETECTION
  // --------------------------------------------------------------------------
  const ID_MARKERS = new Set([
    "saya","aku","gw","gue","kamu","anda","dia","kami","kita","mereka",
    "di","ke","dari","yang","dan","atau","dengan","untuk","pada","adalah",
    "tidak","gak","ga","nggak","bukan","belum","sudah","sedang","akan","mau","ingin","bisa","boleh","harus",
    "tolong","maaf","permisi","terima","kasih","dimana","mana","berapa","apa","siapa","kapan","kenapa","mengapa","bagaimana","gimana","apakah",
    "ini","itu","sini","sana","ada","punya","butuh","perlu","hilang","kehilangan","sakit","alergi","makan","minum","pergi","pulang","beli","cari","panggil","tunjukkan","pinjam","lupa","suka","harga","cuaca","hari","besok","kemarin","jam","pukul","buka","tutup","berangkat","tiba"
  ]);

  const JP_ROMAJI_MARKERS = new Set([
    "watashi","anata","kore","sore","are","koko","soko","wa","desu","desuka","masu","kudasai","arigatou","sumimasen","konnichiwa","ohayou","konbanwa",
    "doko","ikura","nani","dare","itsu","hai","iie","tasukete","onegaishimasu","onegai","wakarimasen","wakarimashita",
    "arimasu","arimasen","imasu","ikitai","tabetai","nomitai","byouin","keisatsu","kyuukyuusha","toire","eki","hoteru","tenki","dou","butaniku","gyuuniku","toriniku"
  ]);

  function detectLang(text) {
    if (!text) return "id";
    if (hasJapaneseScript(text)) return "jp";
    const words = norm(text).split(" ").filter(Boolean);
    let idScore = 0, enScore = 0, jpRomScore = 0;

    for (const w of words) {
      if (ID_MARKERS.has(w)) idScore += 2.2;
      if (LEX_BY_ID.has(w)) idScore += 1;
      if (LEX_BY_EN.has(w)) enScore += 1.2;
      if (JP_ROMAJI_MARKERS.has(w)) jpRomScore += 2.6;
      if (LEX_BY_ROMAJI.has(w)) jpRomScore += 1.2;
    }

    const enCommon = ["the","is","are","am","was","were","will","does","do","did","where","what","how","when","who","why","please","help","need","want","can","could","may","have","lost","my","your","this","that","there","here","to","from","for","in","on","at","with","not","don't","cannot","can't","weather","today","tomorrow"];
    for (const w of words) {
      if (enCommon.includes(w)) enScore += 2.2;
    }

    if (jpRomScore > idScore && jpRomScore > enScore && jpRomScore >= 2.5) return "jp";
    if (idScore >= enScore) return "id";
    return "en";
  }

  // --------------------------------------------------------------------------
  // 4. SMART PHRASE & SLOT TRANSLATOR (WITH TYPO TOLERANCE)
  // --------------------------------------------------------------------------
  function extractPrimary(found, correctionNote) {
    return {
      id: found.id.split("/")[0].replace(/\(.*?\)/g, "").trim(),
      en: found.en.split("/")[0].replace(/\(.*?\)/g, "").replace(/^to\s+/i, "").trim(),
      jp: found.jp.split("/")[0].trim(),
      kana: found.kana.split("/")[0].trim(),
      romaji: found.romaji.split("/")[0].trim(),
      pos: found.pos || "",
      matched: true,
      correctionNote: correctionNote || ""
    };
  }

  function lookupSingle(term, fromLang) {
    const clean = norm(term);
    if (!clean) return null;

    if (fromLang === "id") {
      if (LEX_BY_ID.has(clean)) return { item: LEX_BY_ID.get(clean) };
      if (ID_STEM_MAP[clean] && LEX_BY_ID.has(ID_STEM_MAP[clean])) return { item: LEX_BY_ID.get(ID_STEM_MAP[clean]) };
      if (clean.endsWith("nya") && LEX_BY_ID.has(clean.slice(0, -3))) return { item: LEX_BY_ID.get(clean.slice(0, -3)) };
      if (LEX_BY_EN.has(clean)) return { item: LEX_BY_EN.get(clean) };
      const fz = fuzzyMapLookup(LEX_BY_ID, clean);
      if (fz) return fz;
    } else if (fromLang === "en") {
      if (LEX_BY_EN.has(clean)) return { item: LEX_BY_EN.get(clean) };
      if (clean.endsWith("s") && LEX_BY_EN.has(clean.slice(0, -1))) return { item: LEX_BY_EN.get(clean.slice(0, -1)) };
      if (clean.endsWith("ing") && LEX_BY_EN.has(clean.slice(0, -3))) return { item: LEX_BY_EN.get(clean.slice(0, -3)) };
      if (LEX_BY_ID.has(clean)) return { item: LEX_BY_ID.get(clean) };
      const fz = fuzzyMapLookup(LEX_BY_EN, clean);
      if (fz) return fz;
    } else if (fromLang === "jp") {
      const jpClean = term.replace(/[？?！!。、\s]/g, "");
      if (LEX_BY_JP.has(jpClean)) return { item: LEX_BY_JP.get(jpClean) };
      if (LEX_BY_JP.has(kataToHira(jpClean))) return { item: LEX_BY_JP.get(kataToHira(jpClean)) };
      if (LEX_BY_ROMAJI.has(clean)) return { item: LEX_BY_ROMAJI.get(clean) };
      // Fuzzy typo match on Romaji (e.g. "butanika" -> "butaniku")!
      const fzRom = fuzzyMapLookup(LEX_BY_ROMAJI, clean);
      if (fzRom) return fzRom;
    }
    return null;
  }

  function translateSlot(rawSlot, fromLang) {
    const trimmed = (rawSlot || "").trim().replace(/[?？!！。.]+$/g, "").trim();
    if (!trimmed) return { id: "", en: "", jp: "", kana: "", romaji: "", matched: false, correctionNote: "" };

    const direct = lookupSingle(trimmed, fromLang);
    if (direct) {
      const note = direct.correctedFrom ? `Koreksi typo: "${direct.correctedFrom}" → "${direct.correctedTo}"` : "";
      return extractPrimary(direct.item, note);
    }

    let dem = null;
    let core = trimmed;
    if (fromLang === "id") {
      if (/\s+ini$/i.test(core)) { dem = "this"; core = core.replace(/\s+ini$/i, "").trim(); }
      else if (/\s+itu$/i.test(core)) { dem = "that"; core = core.replace(/\s+itu$/i, "").trim(); }
      core = core.replace(/\s+(saya|aku|ku)$/i, "").trim();
    } else if (fromLang === "en") {
      if (/^this\s+/i.test(core)) { dem = "this"; core = core.replace(/^this\s+/i, "").trim(); }
      else if (/^that\s+/i.test(core)) { dem = "that"; core = core.replace(/^that\s+/i, "").trim(); }
      core = core.replace(/^(the|a|an|my|some|any)\s+/i, "").trim();
    } else if (fromLang === "jp") {
      if (core.startsWith("この") || /^kono\s+/i.test(core)) { dem = "this"; core = core.replace(/^(この|kono\s+)/i, "").trim(); }
      else if (core.startsWith("その") || /^sono\s+/i.test(core)) { dem = "that"; core = core.replace(/^(その|sono\s+)/i, "").trim(); }
    }

    const coreHit = lookupSingle(core, fromLang);
    if (coreHit) {
      const note = coreHit.correctedFrom ? `Koreksi typo: "${coreHit.correctedFrom}" → "${coreHit.correctedTo}"` : "";
      const p = extractPrimary(coreHit.item, note);
      if (dem === "this") return { id: `${p.id} ini`, en: `this ${p.en}`, jp: `この${p.jp}`, kana: `この${p.kana}`, romaji: `kono ${p.romaji}`, matched: true, correctionNote: note };
      if (dem === "that") return { id: `${p.id} itu`, en: `that ${p.en}`, jp: `その${p.jp}`, kana: `その${p.kana}`, romaji: `sono ${p.romaji}`, matched: true, correctionNote: note };
      return p;
    }

    // Two-part Noun + Modifier reordering (ID)
    if (fromLang === "id") {
      const words = norm(core).split(" ").filter(Boolean);
      if (words.length >= 2) {
        for (let split = words.length - 1; split >= 1; split--) {
          const lHit = lookupSingle(words.slice(0, split).join(" "), "id");
          const rHit = lookupSingle(words.slice(split).join(" "), "id");
          if (lHit && rHit) {
            const L = extractPrimary(lHit.item);
            const R = extractPrimary(rHit.item);
            if (L.jp === "駅" || L.jp === "空港" || L.jp === "ホテル" || L.jp === "公園") {
              return { id: `${cap(L.id)} ${cap(R.id)}`, en: `${cap(R.en)} ${L.en}`, jp: `${R.jp}${L.jp}`, kana: `${R.kana}${L.kana}`, romaji: `${R.romaji} ${L.romaji}`, matched: true, correctionNote: "" };
            }
            const needsNo = R.pos !== "Kata Sifat" && !R.jp.endsWith("い");
            return {
              id: `${L.id} ${R.id}`, en: `${R.en} ${L.en}`,
              jp: needsNo ? `${R.jp}の${L.jp}` : `${R.jp}${L.jp}`,
              kana: needsNo ? `${R.kana}の${L.kana}` : `${R.kana}${L.kana}`,
              romaji: needsNo ? `${R.romaji} no ${L.romaji}` : `${R.romaji} ${L.romaji}`,
              matched: true, correctionNote: ""
            };
          }
        }
      }
    }

    // Two-part Modifier + Noun (EN)
    if (fromLang === "en") {
      const words = norm(core).split(" ").filter(Boolean);
      if (words.length >= 2) {
        const lHit = lookupSingle(words[0], "en");
        const rHit = lookupSingle(words.slice(1).join(" "), "en");
        if (lHit && rHit) {
          const L = extractPrimary(lHit.item);
          const R = extractPrimary(rHit.item);
          const needsNo = L.pos !== "Kata Sifat" && !L.jp.endsWith("い");
          return {
            id: `${R.id} ${L.id}`, en: `${L.en} ${R.en}`,
            jp: needsNo ? `${L.jp}の${R.jp}` : `${L.jp}${R.jp}`,
            kana: needsNo ? `${L.kana}の${R.kana}` : `${L.kana}${R.kana}`,
            romaji: needsNo ? `${L.romaji} no ${R.romaji}` : `${L.romaji} ${R.romaji}`,
            matched: true, correctionNote: ""
          };
        }
      }
    }

    if (hasJapaneseScript(core)) {
      const rom = kanaToRomaji(core);
      return { id: rom || core, en: rom || core, jp: core, kana: kataToHira(core), romaji: rom || core, matched: false, correctionNote: "" };
    }
    const kata = romajiToKana(core, true);
    return { id: core, en: core, jp: kata, kana: kata, romaji: core, matched: false, correctionNote: "" };
  }

  const TIME_REGEX_ID = /\b(hari ini|besok|kemarin|sekarang|pagi ini|malam ini|minggu ini|minggu depan|nanti)\b/i;
  const TIME_REGEX_EN = /\b(today|tomorrow|yesterday|now|this morning|tonight|this week|next week|later)\b/i;
  const TIME_REGEX_JP = /(今日|明日|昨日|今朝|今夜|今週|来週|今|\bkyou\b|\bashita\b|\bkinou\b|\bima\b)/i;

  function extractTime(str, lang) {
    const rx = lang === "id" ? TIME_REGEX_ID : lang === "en" ? TIME_REGEX_EN : TIME_REGEX_JP;
    const m = (str || "").match(rx);
    if (!m) return { clean: (str || "").trim(), time: null };
    const tSlot = translateSlot(m[1], lang);
    const cleaned = str.replace(rx, " ").replace(/^[,.\sの]+|[,.\sの]+$/g, "").replace(/\s+/g, " ").trim();
    return { clean: cleaned, time: tSlot };
  }

  // --------------------------------------------------------------------------
  // 5. MULTI-SLOT PARAMETRIC SENTENCE TEMPLATES (ID + EN + JP Kana + JP Romaji!)
  // --------------------------------------------------------------------------
  const TEMPLATES = [
    // --- JAPANESE & ROMAJI COPULA: "Kore wa X desu ka?" / "X wa Y desu ka?" ---
    {
      name: "Pertanyaan Identitas / Benda (Apakah ini ...?)",
      id: [/^apakah\s+(ini|itu)\s+(.+?)\??$/i],
      en: [/^is\s+(this|that)\s+(?:a\s+|an\s+|the\s+)?(.+?)\??$/i],
      jp: [
        /^(これ|それ|あれ)は(.+?)ですか[？?]?$/,
        /^(kore|sore|are)\s+wa\s+(.+?)\s+desu\s*ka\??$/i
      ],
      run: (m, lang) => {
        const demRaw = m[1].toLowerCase();
        const isThat = demRaw === "itu" || demRaw === "that" || demRaw === "それ" || demRaw === "sore" || demRaw === "あれ" || demRaw === "are";
        const obj = translateSlot(m[2], lang);
        return {
          confidence: obj.matched ? 97 : 85,
          id: `Apakah ${isThat ? "itu" : "ini"} ${obj.id}?`,
          en: `Is ${isThat ? "that" : "this"} ${obj.en}?`,
          jp: `${isThat ? "それ" : "これ"}は${obj.jp}ですか？`,
          kana: `${isThat ? "それ" : "これ"}は${obj.kana}ですか？`,
          romaji: `${isThat ? "Sore" : "Kore"} wa ${obj.romaji} desu ka?`,
          note: obj.correctionNote
        };
      }
    },
    {
      name: "Pernyataan Identitas / Benda (Ini adalah ...)",
      id: [/^(ini|itu)\s+(?:adalah\s+)?(.+?)[.!]*$/i],
      en: [/^(this|that)\s+is\s+(?:a\s+|an\s+|the\s+)?(.+?)[.!]*$/i],
      jp: [
        /^(これ|それ|あれ)は(.+?)です[。.]?$/,
        /^(kore|sore|are)\s+wa\s+(.+?)\s+desu\.?$/i
      ],
      run: (m, lang) => {
        const demRaw = m[1].toLowerCase();
        const isThat = demRaw === "itu" || demRaw === "that" || demRaw === "それ" || demRaw === "sore" || demRaw === "あれ" || demRaw === "are";
        const obj = translateSlot(m[2], lang);
        return {
          confidence: obj.matched ? 96 : 84,
          id: `${isThat ? "Itu" : "Ini"} adalah ${obj.id}.`,
          en: `${isThat ? "That" : "This"} is ${obj.en}.`,
          jp: `${isThat ? "それ" : "これ"}は${obj.jp}です。`,
          kana: `${isThat ? "それ" : "これ"}は${obj.kana}です。`,
          romaji: `${isThat ? "Sore" : "Kore"} wa ${obj.romaji} desu.`,
          note: obj.correctionNote
        };
      }
    },

    // --- WEATHER & CONDITIONS ---
    {
      name: "Menanyakan Kondisi / Cuaca di Tempat",
      id: [/^(?:bagaimana|gimana)\s+(.+?)\s+di\s+(.+?)\??$/i, /^(.+?)\s+di\s+(.+?)\s+(?:bagaimana|gimana)\??$/i],
      en: [/^how\s+(?:is|are|'s)\s+(?:the\s+)?(.+?)\s+in\s+(.+?)\??$/i],
      jp: [
        /^(?:(?:今日|明日|昨日|今朝|今夜|今週|来週|今)の)?(.+?)の(.+?)はどうですか[？?]?$/,
        /^(?:(?:kyou|ashita|kinou)\s+no\s+)?(.+?)\s+no\s+(.+?)\s+wa\s+dou\s+desu\s*ka\??$/i
      ],
      run: (m, lang, rawText) => {
        const t = extractTime(rawText, lang).time;
        const place = translateSlot(extractTime(lang === "jp" ? m[1] : m[2], lang).clean, lang);
        const topic = translateSlot(extractTime(lang === "jp" ? m[2] : m[1], lang).clean, lang);
        return {
          confidence: (topic.matched && place.matched) ? 97 : 88,
          id: `Bagaimana ${topic.id} di ${cap(place.id)}${t ? " " + t.id : ""}?`,
          en: `How is the ${topic.en} in ${cap(place.en)}${t ? " " + t.en : ""}?`,
          jp: `${t ? t.jp + "の" : ""}${place.jp}の${topic.jp}はどうですか？`,
          kana: `${t ? t.kana + "の" : ""}${place.kana}の${topic.kana}はどうですか？`,
          romaji: `${t ? cap(t.romaji) + " no " : ""}${t ? place.romaji : cap(place.romaji)} no ${topic.romaji} wa dou desu ka?`
        };
      }
    },
    {
      name: "Menanyakan Suhu di Tempat",
      id: [/^berapa\s+suhu\s+di\s+(.+?)\??$/i],
      en: [/^what\s+(?:is|'s)\s+the\s+temperature\s+in\s+(.+?)\??$/i],
      jp: [/^(.+?)の気温は何度ですか[？?]?$/],
      run: (m, lang, rawText) => {
        const t = extractTime(rawText, lang).time;
        const place = translateSlot(extractTime(m[1], lang).clean, lang);
        return {
          confidence: 96,
          id: `Berapa suhu di ${cap(place.id)}${t ? " " + t.id : ""}?`,
          en: `What is the temperature in ${cap(place.en)}${t ? " " + t.en : ""}?`,
          jp: `${t ? t.jp + "の" : ""}${place.jp}の気温は何度ですか？`,
          kana: `${t ? t.kana + "の" : ""}${place.kana}のきおんはなんどですか？`,
          romaji: `${t ? cap(t.romaji) + " no " : ""}${place.romaji} no kion wa nando desu ka?`
        };
      }
    },
    {
      name: "Apakah di Tempat [Sifat / Cuaca]?",
      id: [/^apakah\s+(?:(?:hari ini|besok|kemarin|sekarang|malam ini)\s+)?di\s+(.+?)\s+(?:sedang\s+)?(dingin|panas|hujan|salju|cerah|mendung|hangat|sejuk|ramai|aman|berbahaya|mahal|murah|jauh|dekat)\??$/i],
      en: [/^is\s+it\s+(cold|hot|raining|rain|snowing|snow|sunny|cloudy|warm|cool|crowded|safe|dangerous|expensive|cheap|far|near)\s+in\s+(.+?)\??$/i],
      jp: [/^(.+?)は(寒い|暑い|雨|雪|晴れ|曇り|暖かい|涼しい|安全|危ない|高い|安い)ですか[？?]?$/],
      run: (m, lang, rawText) => {
        const t = extractTime(rawText, lang).time;
        const place = translateSlot(extractTime(lang === "en" ? m[2] : m[1], lang).clean, lang);
        const cond = translateSlot((lang === "en" ? m[1] : m[2]).replace(/ing$/i, ""), lang);
        return {
          confidence: 96,
          id: `Apakah di ${cap(place.id)} ${cond.id}${t ? " " + t.id : ""}?`,
          en: `Is it ${cond.en} in ${cap(place.en)}${t ? " " + t.en : ""}?`,
          jp: `${t ? t.jp + "、" : ""}${place.jp}は${cond.jp}ですか？`,
          kana: `${t ? t.kana + "、" : ""}${place.kana}は${cond.kana}ですか？`,
          romaji: `${t ? cap(t.romaji) + ", " : ""}${place.romaji} wa ${cond.romaji} desu ka?`
        };
      }
    },
    {
      name: "Apakah [Subjek] [Sifat]?",
      id: [/^apakah\s+(.+?)\s+(pedas|manis|enak|mahal|murah|halal|aman|berbahaya|jauh|dekat|dingin|panas|buka|tutup|gratis|penuh|ramai|besar|kecil|baru|lama|sulit|mudah)\??$/i],
      en: [/^is\s+(.+?)\s+(spicy|sweet|delicious|expensive|cheap|halal|safe|dangerous|far|near|cold|hot|open|closed|free|full|crowded|big|small|new|old|difficult|easy)\??$/i],
      jp: [
        /^(.+?)は(辛い|甘い|美味しい|高い|安い|安全|危ない|遠い|近い|冷たい|熱い|無料|大きい|小さい|難しい|簡単)ですか[？?]?$/,
        /^(.+?)\s+wa\s+(karai|amai|oishii|takai|yasui|anzen|abunai|tooi|chikai|tsumetai|atsui|muryou|ookii|chiisai|muzukashii|kantan|haraaru)\s+desu\s*ka\??$/i
      ],
      run: (m, lang) => {
        const subj = translateSlot(m[1], lang);
        const adj = translateSlot(m[2], lang);
        return {
          confidence: 95,
          id: `Apakah ${subj.id} ${adj.id}?`,
          en: `Is ${subj.en} ${adj.en}?`,
          jp: `${subj.jp}は${adj.jp}ですか？`,
          kana: `${subj.kana}は${adj.kana}ですか？`,
          romaji: `${cap(subj.romaji)} wa ${adj.romaji} desu ka?`,
          note: subj.correctionNote || adj.correctionNote
        };
      }
    },

    // --- ROUTES, DIRECTIONS & TRANSIT ---
    {
      name: "Cara Pergi dari A ke B",
      id: [/^(?:bagaimana|gimana)\s+cara\s+(?:pergi\s+)?ke\s+(.+?)\s+dari\s+(.+?)\??$/i, /^(?:bagaimana|gimana)\s+cara\s+(?:pergi\s+)?dari\s+(.+?)\s+ke\s+(.+?)\??$/i],
      en: [/^how\s+(?:do\s+i|can\s+i)\s+get\s+to\s+(.+?)\s+from\s+(.+?)\??$/i, /^how\s+(?:do\s+i|can\s+i)\s+get\s+from\s+(.+?)\s+to\s+(.+?)\??$/i],
      jp: [/^(.+?)から(.+?)までどうやって行きますか[？?]?$/, /^(.+?)\s+kara\s+(.+?)\s+made\s+douyatte\s+ikimasu\s*ka\??$/i],
      run: (m, lang, rawText) => {
        const isFromFirst = lang === "jp" || /\bdari\b.*\bke\b|\bfrom\b.*\bto\b/i.test(rawText);
        const orig = translateSlot(isFromFirst ? m[1] : m[2], lang);
        const dest = translateSlot(isFromFirst ? m[2] : m[1], lang);
        return {
          confidence: 96,
          id: `Bagaimana cara pergi dari ${cap(orig.id)} ke ${cap(dest.id)}?`,
          en: `How do I get from ${cap(orig.en)} to ${cap(dest.en)}?`,
          jp: `${orig.jp}から${dest.jp}までどうやって行きますか？`,
          kana: `${orig.kana}から${dest.kana}までどうやっていきますか？`,
          romaji: `${cap(orig.romaji)} kara ${dest.romaji} made douyatte ikimasu ka?`
        };
      }
    },
    {
      name: "Cara Pergi ke Tujuan",
      id: [/^(?:bagaimana|gimana)\s+cara\s+(?:pergi\s+)?ke\s+(.+?)\??$/i],
      en: [/^how\s+(?:do\s+i|can\s+i)\s+get\s+to\s+(?:the\s+)?(.+?)\??$/i],
      jp: [/^(.+?)までどうやって行きますか[？?]?$/, /^(.+?)\s+made\s+douyatte\s+ikimasu\s*ka\??$/i],
      run: (m, lang) => {
        const dest = translateSlot(m[1], lang);
        return {
          confidence: 96,
          id: `Bagaimana cara pergi ke ${cap(dest.id)}?`,
          en: `How do I get to ${dest.en}?`,
          jp: `${dest.jp}までどうやって行きますか？`,
          kana: `${dest.kana}までどうやっていきますか？`,
          romaji: `${cap(dest.romaji)} made douyatte ikimasu ka?`
        };
      }
    },
    {
      name: "Durasi Perjalanan",
      id: [/^berapa\s+lama\s+dari\s+(.+?)\s+ke\s+(.+?)\??$/i, /^berapa\s+lama\s+(?:perjalanan\s+)?ke\s+(.+?)\??$/i],
      en: [/^how\s+long\s+(?:does\s+it\s+take\s+)?from\s+(.+?)\s+to\s+(.+?)\??$/i, /^how\s+long\s+(?:does\s+it\s+take\s+)?to\s+(?:get\s+to\s+)?(.+?)\??$/i],
      jp: [/^(.+?)から(.+?)までどのくらいかかりますか[？?]?$/, /^(.+?)までどのくらいかかりますか[？?]?$/],
      run: (m, lang) => {
        if (m[2]) {
          const orig = translateSlot(m[1], lang), dest = translateSlot(m[2], lang);
          return {
            confidence: 96,
            id: `Berapa lama dari ${cap(orig.id)} ke ${cap(dest.id)}?`,
            en: `How long does it take from ${cap(orig.en)} to ${cap(dest.en)}?`,
            jp: `${orig.jp}から${dest.jp}までどのくらいかかりますか？`,
            kana: `${orig.kana}から${dest.kana}までどのくらいかかりますか？`,
            romaji: `${cap(orig.romaji)} kara ${dest.romaji} made dono kurai kakarimasu ka?`
          };
        }
        const dest = translateSlot(m[1], lang);
        return {
          confidence: 96,
          id: `Berapa lama ke ${cap(dest.id)}?`,
          en: `How long does it take to ${dest.en}?`,
          jp: `${dest.jp}までどのくらいかかりますか？`,
          kana: `${dest.kana}までどのくらいかかりますか？`,
          romaji: `${cap(dest.romaji)} made dono kurai kakarimasu ka?`
        };
      }
    },
    {
      name: "Jadwal Buka / Tutup / Berangkat / Tiba",
      id: [/^(?:jam|pukul)\s+berapa\s+(.+?)\s+(buka|tutup|berangkat|tiba|sampai)\??$/i],
      en: [/^what\s+time\s+does\s+(?:the\s+)?(.+?)\s+(open|close|depart|leave|arrive)\??$/i],
      jp: [/^(.+?)は何時に(開きます|閉まります|出発します|到着します)か[？?]?$/],
      run: (m, lang) => {
        const subj = translateSlot(m[1], lang);
        const ACTS = {
          buka: { id: "buka", en: "open", jp: "開きます", kana: "あきます", rom: "akimasu" },
          open: { id: "buka", en: "open", jp: "開きます", kana: "あきます", rom: "akimasu" },
          "開きます": { id: "buka", en: "open", jp: "開きます", kana: "あきます", rom: "akimasu" },
          tutup: { id: "tutup", en: "close", jp: "閉まります", kana: "しまります", rom: "shimarimasu" },
          close: { id: "tutup", en: "close", jp: "閉まります", kana: "しまります", rom: "shimarimasu" },
          "閉まります": { id: "tutup", en: "close", jp: "閉まります", kana: "しまります", rom: "shimarimasu" },
          berangkat: { id: "berangkat", en: "depart", jp: "出発します", kana: "しゅっぱつします", rom: "shuppatsu shimasu" },
          depart: { id: "berangkat", en: "depart", jp: "出発します", kana: "しゅっぱつします", rom: "shuppatsu shimasu" },
          leave: { id: "berangkat", en: "depart", jp: "出発します", kana: "しゅっぱつします", rom: "shuppatsu shimasu" },
          "出発します": { id: "berangkat", en: "depart", jp: "出発します", kana: "しゅっぱつします", rom: "shuppatsu shimasu" },
          tiba: { id: "tiba", en: "arrive", jp: "到着します", kana: "とうちゃくします", rom: "touchaku shimasu" },
          sampai: { id: "tiba", en: "arrive", jp: "到着します", kana: "とうちゃくします", rom: "touchaku shimasu" },
          arrive: { id: "tiba", en: "arrive", jp: "到着します", kana: "とうちゃくします", rom: "touchaku shimasu" },
          "到着します": { id: "tiba", en: "arrive", jp: "到着します", kana: "とうちゃくします", rom: "touchaku shimasu" }
        };
        const A = ACTS[m[2].toLowerCase()] || ACTS.buka;
        return {
          confidence: 97,
          id: `Jam berapa ${subj.id} ${A.id}?`,
          en: `What time does ${subj.en} ${A.en}?`,
          jp: `${subj.jp}は何時に${A.jp}か？`,
          kana: `${subj.kana}はなんじに${A.kana}か？`,
          romaji: `${cap(subj.romaji)} wa nanji ni ${A.rom} ka?`
        };
      }
    },
    {
      name: "Pergi ke Tujuan Naik Kendaraan",
      id: [/^(?:saya|aku|gw)\s+(?:mau|ingin|akan)\s+(?:pergi\s+)?ke\s+(.+?)\s+(?:naik|dengan|pakai)\s+(.+)$/i],
      en: [/^i\s+(?:want\s+to|will)\s+go\s+to\s+(.+?)\s+by\s+(.+)$/i],
      jp: [/^(.+?)で(.+?)に行きたい(?:です)?[。.]?$/],
      run: (m, lang, rawText) => {
        const t = extractTime(rawText, lang).time;
        const dest = translateSlot(extractTime(lang === "jp" ? m[2] : m[1], lang).clean, lang);
        const veh = translateSlot(extractTime(lang === "jp" ? m[1] : m[2], lang).clean, lang);
        return {
          confidence: 96,
          id: `Saya ingin pergi ke ${cap(dest.id)} naik ${veh.id}${t ? " " + t.id : ""}.`,
          en: `I want to go to ${cap(dest.en)} by ${veh.en}${t ? " " + t.en : ""}.`,
          jp: `${t ? t.jp + "、" : ""}${veh.jp}で${dest.jp}に行きたいです。`,
          kana: `${t ? t.kana + "、" : ""}${veh.kana}で${dest.kana}にいきたいです。`,
          romaji: `${t ? cap(t.romaji) + ", " : ""}${veh.romaji} de ${dest.romaji} ni ikitai desu.`
        };
      }
    },

    // --- SURVIVAL TEMPLATES (KANA + KANJI + ROMAJI!) ---
    {
      name: "Menanyakan Lokasi",
      id: [/^(?:permisi[,\s]*)?(?:di\s*mana|dimana)\s+(.+?)\??$/i, /^(.+?)\s+ada\s+di\s*mana\??$/i],
      en: [/^(?:excuse me[,\s]*)?where\s+(?:is|are)\s+(?:the\s+)?(.+?)\??$/i],
      jp: [/^(.+?)はどこ(?:ですか|にありますか)?[？?]?$/, /^(.+?)\s+wa\s+doko\s+(?:desu\s*ka)?\??$/i],
      run: (m, lang) => {
        const s = translateSlot(m[1], lang);
        return {
          confidence: s.matched ? 96 : 86,
          id: `Di mana ${s.id}?`,
          en: `Where is the ${s.en}?`,
          jp: `${s.jp}はどこですか？`,
          kana: `${s.kana}はどこですか？`,
          romaji: `${cap(s.romaji)} wa doko desu ka?`,
          note: s.correctionNote
        };
      }
    },
    {
      name: "Ingin Pergi ke Tempat",
      id: [/^(?:saya|aku|gw|gue)\s+(?:mau|ingin|pengen|akan)\s+(?:pergi\s+)?ke\s+(.+)$/i, /^tolong\s+antar\s+(?:saya\s+)?ke\s+(.+)$/i],
      en: [/^i\s+(?:want|would like|will)\s+(?:to\s+)?go\s+to\s+(?:the\s+)?(.+)$/i, /^please\s+take\s+me\s+to\s+(?:the\s+)?(.+)$/i],
      jp: [/^(?:私は)?(.+?)に行きたい(?:です)?[。.]?$/, /^(?:watashi\s+wa\s+)?(.+?)\s+ni\s+ikitai(?:\s+desu)?\.?$/i],
      run: (m, lang, rawText) => {
        const t = extractTime(rawText, lang).time;
        const s = translateSlot(extractTime(m[1], lang).clean, lang);
        return {
          confidence: s.matched ? 96 : 86,
          id: `Saya ingin pergi ke ${s.id}${t ? " " + t.id : ""}.`,
          en: `I want to go to ${s.en}${t ? " " + t.en : ""}.`,
          jp: `${t ? t.jp + "、" : ""}${s.jp}に行きたいです。`,
          kana: `${t ? t.kana + "、" : ""}${s.kana}にいきたいです。`,
          romaji: `${t ? cap(t.romaji) + ", " : ""}${s.romaji} ni ikitai desu.`,
          note: s.correctionNote
        };
      }
    },
    {
      name: "Membutuhkan Sesuatu",
      id: [/^(?:saya|aku|gw|gue)\s+(?:butuh|perlu|membutuhkan)\s+(.+)$/i],
      en: [/^i\s+need\s+(?:a\s+|an\s+|some\s+|the\s+)?(.+)$/i],
      jp: [/^(?:私は)?(.+?)が必要(?:です)?[。.]?$/, /^(.+?)\s+ga\s+hitsuyou(?:\s+desu)?\.?$/i],
      run: (m, lang) => {
        const s = translateSlot(m[1], lang);
        return {
          confidence: s.matched ? 96 : 86,
          id: `Saya membutuhkan ${s.id}.`,
          en: `I need ${s.en}.`,
          jp: `${s.jp}が必要です。`,
          kana: `${s.kana}がひつようです。`,
          romaji: `${cap(s.romaji)} ga hitsuyou desu.`,
          note: s.correctionNote
        };
      }
    },
    {
      name: "Memanggil Darurat / Layanan",
      id: [/^(?:tolong|mohon)\s+panggil(?:kan)?\s+(.+)$/i],
      en: [/^please\s+call\s+(?:a\s+|an\s+|the\s+)?(.+)$/i],
      jp: [/^(.+?)を呼んでください[。！!.]?$/, /^(.+?)\s+(?:wo|o)\s+yonde\s+kudasai!?$/i],
      run: (m, lang) => {
        const s = translateSlot(m[1], lang);
        return {
          confidence: 97,
          id: `Tolong panggil ${s.id}!`,
          en: `Please call ${s.en}!`,
          jp: `${s.jp}を呼んでください！`,
          kana: `${s.kana}をよんでください！`,
          romaji: `${cap(s.romaji)} wo yonde kudasai!`,
          note: s.correctionNote
        };
      }
    },
    {
      name: "Alergi Makanan / Obat",
      id: [/^(?:saya|aku|gw|gue)\s+(?:punya\s+)?alergi\s+(?:terhadap\s+|sama\s+)?(.+)$/i],
      en: [/^i\s+(?:am|'m)\s+allergic\s+to\s+(.+)$/i, /^i\s+have\s+(?:a|an)\s+(.+?)\s+allergy$/i],
      jp: [/^(?:私は)?(.+?)アレルギーがあります[。.]?$/, /^(.+?)\s+arerugii\s+ga\s+arimasu\.?$/i],
      run: (m, lang) => {
        const s = translateSlot(m[1], lang);
        return {
          confidence: 97,
          id: `Saya alergi ${s.id}.`,
          en: `I am allergic to ${s.en}.`,
          jp: `${s.jp}アレルギーがあります。`,
          kana: `${s.kana}あれるぎーがあります。`,
          romaji: `${cap(s.romaji)} arerugii ga arimasu.`,
          note: s.correctionNote
        };
      }
    },
    {
      name: "Tidak Bisa Makan (Pantangan)",
      id: [/^(?:saya|aku|gw|gue)\s+(?:tidak|gak|ga|nggak)\s+bisa\s+makan\s+(.+)$/i],
      en: [/^i\s+(?:can't|cannot|can not)\s+eat\s+(.+)$/i],
      jp: [/^(?:私は)?(.+?)(?:は|を)食べられません[。.]?$/, /^(.+?)\s+(?:wa|wo|o)\s+taberaremasen\.?$/i],
      run: (m, lang) => {
        const s = translateSlot(m[1], lang);
        return {
          confidence: 97,
          id: `Saya tidak bisa makan ${s.id}.`,
          en: `I cannot eat ${s.en}.`,
          jp: `${s.jp}は食べられません。`,
          kana: `${s.kana}はたべられません。`,
          romaji: `${cap(s.romaji)} wa taberaremasen.`,
          note: s.correctionNote
        };
      }
    },
    {
      name: "Menanyakan Kandungan Makanan",
      id: [/^apakah\s+(?:ini|makanan ini)\s+(?:mengandung|ada|pakai)\s+(.+?)\??$/i],
      en: [/^does\s+(?:this|it)\s+(?:contain|have)\s+(.+?)\??$/i],
      jp: [/^(?:これに)?(.+?)は入っていますか[？?]?$/, /^(?:kore\s+ni\s+)?(.+?)\s+(?:wa|ga)\s+haitte\s*imasu\s*ka\??$/i],
      run: (m, lang) => {
        const s = translateSlot(m[1], lang);
        return {
          confidence: 96,
          id: `Apakah ini mengandung ${s.id}?`,
          en: `Does this contain ${s.en}?`,
          jp: `これに${s.jp}は入っていますか？`,
          kana: `これに${s.kana}ははいっていますか？`,
          romaji: `Kore ni ${s.romaji} wa haitte imasu ka?`,
          note: s.correctionNote
        };
      }
    },
    {
      name: "Menanyakan Harga",
      id: [/^berapa\s+(?:harga\s+)?(.+?)\??$/i, /^(.+?)\s+berapa(?:\s+harganya)?\??$/i],
      en: [/^how\s+much\s+(?:is|are)\s+(.+?)\??$/i],
      jp: [/^(.+?)はいくらですか[？?]?$/, /^(.+?)\s+wa\s+ikura\s+desu\s*ka\??$/i],
      run: (m, lang) => {
        const s = translateSlot(m[1], lang);
        return {
          confidence: 96,
          id: `Berapa harga ${s.id}?`,
          en: `How much is ${s.en}?`,
          jp: `${s.jp}はいくらですか？`,
          kana: `${s.kana}はいくらですか？`,
          romaji: `${cap(s.romaji)} wa ikura desu ka?`,
          note: s.correctionNote
        };
      }
    },
    {
      name: "Kehilangan Barang",
      id: [/^(?:saya|aku|gw|gue)\s+kehilangan\s+(.+)$/i, /^(.+?)\s+(?:saya|aku|gw)\s+hilang$/i],
      en: [/^i\s+lost\s+(?:my\s+)?(.+)$/i],
      jp: [/^(.+?)をなくしました[。.]?$/, /^(.+?)\s+(?:wo|o)\s+nakushimashita\.?$/i],
      run: (m, lang) => {
        const s = translateSlot(m[1], lang);
        return {
          confidence: 97,
          id: `Saya kehilangan ${s.id}.`,
          en: `I lost my ${s.en}.`,
          jp: `${s.jp}をなくしました。`,
          kana: `${s.kana}をなくしました。`,
          romaji: `${cap(s.romaji)} wo nakushimashita.`,
          note: s.correctionNote
        };
      }
    },
    {
      name: "Bagian Tubuh Sakit",
      id: [/^(.+?)\s+(?:saya|aku|gw)\s+sakit$/i, /^(?:saya|aku|gw)\s+sakit\s+(.+)$/i],
      en: [/^my\s+(.+?)\s+hurts?$/i, /^i\s+have\s+a\s+(.+?)\s+(?:ache|pain)$/i],
      jp: [/^(.+?)が痛いです[。.]?$/, /^(.+?)\s+ga\s+itai(?:\s+desu)?\.?$/i],
      run: (m, lang) => {
        const s = translateSlot(m[1], lang);
        return {
          confidence: 97,
          id: `${cap(s.id)} saya sakit.`,
          en: `My ${s.en} hurts.`,
          jp: `${s.jp}が痛いです。`,
          kana: `${s.kana}がいたいです。`,
          romaji: `${cap(s.romaji)} ga itai desu.`,
          note: s.correctionNote
        };
      }
    },
    {
      name: "Menanyakan Ketersediaan",
      id: [/^(?:apakah\s+)?ada\s+(.+?)(?:\s+di\s*sini|\s+dekat\s+sini)?\??$/i],
      en: [/^(?:is|are)\s+there\s+(?:a\s+|an\s+|any\s+)?(.+?)(?:\s+here|\s+nearby)?\??$/i, /^do\s+you\s+have\s+(?:a\s+|an\s+|any\s+)?(.+?)\??$/i],
      jp: [/^(?:ここに|近くに)?(.+?)はありますか[？?]?$/, /^(?:koko\s+ni\s+)?(.+?)\s+(?:wa|ga)\s+arimasu\s*ka\??$/i],
      run: (m, lang) => {
        const s = translateSlot(m[1], lang);
        return {
          confidence: 95,
          id: `Apakah ada ${s.id} di sini?`,
          en: `Is there ${s.en} here?`,
          jp: `ここに${s.jp}はありますか？`,
          kana: `ここに${s.kana}はありますか？`,
          romaji: `Koko ni ${s.romaji} wa arimasu ka?`,
          note: s.correctionNote
        };
      }
    },
    {
      name: "Ingin Makan / Minum / Membeli",
      id: [/^(?:saya|aku|gw|gue)\s+(?:mau|ingin|pengen)\s+(makan|minum|beli|membeli)\s+(.+)$/i],
      en: [/^i\s+(?:want|would like)\s+to\s+(eat|drink|buy)\s+(?:a\s+|an\s+|some\s+)?(.+)$/i],
      jp: [/^(?:私は)?(.+?)を(食べたい|飲みたい|買いたい)(?:です)?[。.]?$/, /^(.+?)\s+(?:wo|o)\s+(tabetai|nomitai|kaitai)(?:\s+desu)?\.?$/i],
      run: (m, lang) => {
        const verbRaw = (lang === "jp" ? m[2] : m[1]).toLowerCase();
        const obj = translateSlot(lang === "jp" ? m[1] : m[2], lang);
        const V = {
          makan: { id: "makan", en: "eat", jp: "食べたい", kana: "たべたい", rom: "tabetai" },
          eat: { id: "makan", en: "eat", jp: "食べたい", kana: "たべたい", rom: "tabetai" },
          "食べたい": { id: "makan", en: "eat", jp: "食べたい", kana: "たべたい", rom: "tabetai" },
          tabetai: { id: "makan", en: "eat", jp: "食べたい", kana: "たべたい", rom: "tabetai" },
          minum: { id: "minum", en: "drink", jp: "飲みたい", kana: "のみたい", rom: "nomitai" },
          drink: { id: "minum", en: "drink", jp: "飲みたい", kana: "のみたい", rom: "nomitai" },
          "飲みたい": { id: "minum", en: "drink", jp: "飲みたい", kana: "のみたい", rom: "nomitai" },
          nomitai: { id: "minum", en: "drink", jp: "飲みたい", kana: "のみたい", rom: "nomitai" },
          beli: { id: "membeli", en: "buy", jp: "買いたい", kana: "かいたい", rom: "kaitai" },
          membeli: { id: "membeli", en: "buy", jp: "買いたい", kana: "かいたい", rom: "kaitai" },
          buy: { id: "membeli", en: "buy", jp: "買いたい", kana: "かいたい", rom: "kaitai" },
          "買いたい": { id: "membeli", en: "buy", jp: "買いたい", kana: "かいたい", rom: "kaitai" },
          kaitai: { id: "membeli", en: "buy", jp: "買いたい", kana: "かいたい", rom: "kaitai" }
        }[verbRaw];
        return {
          confidence: 96,
          id: `Saya ingin ${V.id} ${obj.id}.`,
          en: `I want to ${V.en} ${obj.en}.`,
          jp: `${obj.jp}を${V.jp}です。`,
          kana: `${obj.kana}を${V.kana}です。`,
          romaji: `${cap(obj.romaji)} wo ${V.rom} desu.`,
          note: obj.correctionNote
        };
      }
    },
    {
      name: "Meminta Sesuatu (Kudasai)",
      id: [/^(?:tolong\s+)?(?:minta|beri saya|kasih saya)\s+(.+)$/i],
      en: [/^please\s+give\s+me\s+(?:a\s+|an\s+|some\s+)?(.+)$/i, /^(.+?),?\s+please$/i],
      jp: [/^(.+?)をください[。.]?$/, /^(.+?)\s+(?:wo|o)?\s*kudasai\.?$/i],
      run: (m, lang) => {
        const s = translateSlot(m[1], lang);
        return {
          confidence: 96,
          id: `Tolong minta ${s.id}.`,
          en: `${cap(s.en)}, please.`,
          jp: `${s.jp}をください。`,
          kana: `${s.kana}をください。`,
          romaji: `${cap(s.romaji)} wo kudasai.`,
          note: s.correctionNote
        };
      }
    },
    {
      name: "Meminjam Sesuatu",
      id: [/^(?:boleh|bolehkah|bisa)\s+(?:saya\s+)?pinjam\s+(.+?)\??$/i],
      en: [/^(?:may|can|could)\s+i\s+borrow\s+(?:a\s+|an\s+|your\s+)?(.+?)\??$/i],
      jp: [/^(.+?)を借りてもいいですか[？?]?$/],
      run: (m, lang) => {
        const s = translateSlot(m[1], lang);
        return {
          confidence: 96,
          id: `Bolehkah saya pinjam ${s.id}?`,
          en: `May I borrow ${s.en}?`,
          jp: `${s.jp}を借りてもいいですか？`,
          kana: `${s.kana}をかりてもいいですか？`,
          romaji: `${cap(s.romaji)} wo karite mo ii desu ka?`
        };
      }
    },
    {
      name: "Sedang Mencari",
      id: [/^(?:saya|aku|gw|gue)\s+(?:sedang\s+|lagi\s+)?(?:mencari|cari)\s+(.+)$/i],
      en: [/^i\s+(?:am|'m)\s+looking\s+for\s+(?:a\s+|an\s+|the\s+|my\s+)?(.+)$/i],
      jp: [/^(.+?)を探しています[。.]?$/],
      run: (m, lang) => {
        const s = translateSlot(m[1], lang);
        return {
          confidence: 96,
          id: `Saya sedang mencari ${s.id}.`,
          en: `I am looking for ${s.en}.`,
          jp: `${s.jp}を探しています。`,
          kana: `${s.kana}をさがしています。`,
          romaji: `${cap(s.romaji)} wo sagashite imasu.`
        };
      }
    },
    {
      name: "Menyukai / Tidak Menyukai",
      id: [/^(?:saya|aku|gw|gue)\s+(tidak\s+)?suka\s+(.+)$/i],
      en: [/^i\s+(don't\s+|do not\s+)?like\s+(.+)$/i],
      jp: [/^(?:私は)?(.+?)が(好き|嫌い)(?:です)?[。.]?$/, /^(.+?)\s+ga\s+(suki|kirai)(?:\s+desu)?\.?$/i],
      run: (m, lang) => {
        const isNeg = lang === "jp" ? (m[2] === "嫌い" || m[2].toLowerCase() === "kirai") : Boolean(m[1]);
        const s = translateSlot(lang === "jp" ? m[1] : m[2], lang);
        return {
          confidence: 96,
          id: isNeg ? `Saya tidak suka ${s.id}.` : `Saya suka ${s.id}.`,
          en: isNeg ? `I don't like ${s.en}.` : `I like ${s.en}.`,
          jp: isNeg ? `私は${s.jp}が嫌いです。` : `私は${s.jp}が好きです。`,
          kana: isNeg ? `わたしは${s.kana}がきらいです。` : `わたしは${s.kana}がすきです。`,
          romaji: isNeg ? `Watashi wa ${s.romaji} ga kirai desu.` : `Watashi wa ${s.romaji} ga suki desu.`
        };
      }
    },
    {
      name: "Perasaan / Kondisi Diri",
      id: [/^(?:saya|aku|gw|gue)\s+(?:merasa\s+|sangat\s+)?(lapar|haus|lelah|capek|mengantuk|ngantuk|senang|pusing|mual|demam|sakit|tersesat)$/i],
      en: [/^i\s+(?:am|'m|feel)\s+(?:very\s+)?(hungry|thirsty|tired|sleepy|happy|dizzy|nauseous|sick|lost)$/i],
      jp: [],
      run: (m, lang, rawText) => {
        const very = /\b(sangat|very|really)\b/i.test(rawText);
        const s = translateSlot(m[1], lang);
        return {
          confidence: 96,
          id: `Saya ${very ? "sangat " : ""}${s.id}.`,
          en: `I am ${very ? "very " : ""}${s.en}.`,
          jp: `${very ? "とても" : ""}${s.jp}です。`,
          kana: `${very ? "とても" : ""}${s.kana}です。`,
          romaji: `${very ? "Totemo " : ""}${very ? s.romaji : cap(s.romaji)} desu.`
        };
      }
    },
    {
      name: "Perkenalan & Asal",
      id: [/^nama\s+(?:saya|aku|gw|gue)\s+(?:adalah\s+)?(.+)$/i, /^(?:saya|aku|gw|gue)\s+(?:berasal\s+)?dari\s+(.+)$/i],
      en: [/^my\s+name\s+is\s+(.+)$/i, /^i\s+(?:am|'m|came)\s+from\s+(.+)$/i],
      jp: [/^私の名前は(.+?)です[。.]?$/, /^(?:私は)?(.+?)から来ました[。.]?$/],
      run: (m, lang, rawText) => {
        const isName = /nama|name|名前/i.test(rawText);
        const s = translateSlot(m[1], lang);
        if (isName) {
          return {
            confidence: 96,
            id: `Nama saya ${cap(s.id)}.`, en: `My name is ${cap(s.en)}.`,
            jp: `私の名前は${s.jp}です。`, kana: `わたしのなまえは${s.kana}です。`,
            romaji: `Watashi no namae wa ${s.romaji} desu.`
          };
        }
        return {
          confidence: 96,
          id: `Saya berasal dari ${cap(s.id)}.`, en: `I am from ${cap(s.en)}.`,
          jp: `私は${s.jp}から来ました。`, kana: `わたしは${s.kana}からきました。`,
          romaji: `Watashi wa ${s.romaji} kara kimashita.`
        };
      }
    },
    {
      name: "Sedang Belajar",
      id: [/^(?:saya|aku|gw|gue)\s+(?:sedang\s+|lagi\s+)?belajar\s+(.+)$/i],
      en: [/^i\s+(?:am|'m)\s+(?:studying|learning)\s+(.+)$/i],
      jp: [/^(?:私は)?(.+?)を勉強しています[。.]?$/],
      run: (m, lang) => {
        const s = translateSlot(m[1], lang);
        return {
          confidence: 96,
          id: `Saya sedang belajar ${s.id}.`, en: `I am studying ${s.en}.`,
          jp: `私は${s.jp}を勉強しています。`, kana: `わたしは${s.kana}をべんきょうしています。`,
          romaji: `Watashi wa ${s.romaji} wo benkyou shite imasu.`
        };
      }
    },
    {
      name: "Di Mana Bisa [Aksi] [Objek]?",
      id: [/^(?:di\s*mana|dimana)\s+(?:saya\s+)?bisa\s+(beli|membeli|menukar|tukar|makan|minum|menemukan|mencari)\s+(.+?)\??$/i],
      en: [/^where\s+can\s+i\s+(buy|exchange|eat|drink|find)\s+(?:a\s+|an\s+|some\s+)?(.+?)\??$/i],
      jp: [/^どこで(.+?)を(買え|食べ|飲め)ますか[？?]?$/],
      run: (m, lang) => {
        const vRaw = (lang === "jp" ? m[2] : m[1]).toLowerCase();
        const obj = translateSlot(lang === "jp" ? m[1] : m[2], lang);
        const V = {
          beli: { id: "membeli", en: "buy", jp: "買えます", kana: "かえます", rom: "kaemasu" },
          membeli: { id: "membeli", en: "buy", jp: "買えます", kana: "かえます", rom: "kaemasu" },
          buy: { id: "membeli", en: "buy", jp: "買えます", kana: "かえます", rom: "kaemasu" },
          "買え": { id: "membeli", en: "buy", jp: "買えます", kana: "かえます", rom: "kaemasu" },
          menukar: { id: "menukar", en: "exchange", jp: "両替できます", kana: "りょうがえできます", rom: "ryougae dekimasu" },
          tukar: { id: "menukar", en: "exchange", jp: "両替できます", kana: "りょうがえできます", rom: "ryougae dekimasu" },
          exchange: { id: "menukar", en: "exchange", jp: "両替できます", kana: "りょうがえできます", rom: "ryougae dekimasu" },
          makan: { id: "makan", en: "eat", jp: "食べられます", kana: "たべられます", rom: "taberaremasu" },
          eat: { id: "makan", en: "eat", jp: "食べられます", kana: "たべられます", rom: "taberaremasu" },
          "食べ": { id: "makan", en: "eat", jp: "食べられます", kana: "たべられます", rom: "taberaremasu" },
          minum: { id: "minum", en: "drink", jp: "飲めます", kana: "のめます", rom: "nomemasu" },
          drink: { id: "minum", en: "drink", jp: "飲めます", kana: "のめます", rom: "nomemasu" },
          "飲め": { id: "minum", en: "drink", jp: "飲めます", kana: "のめます", rom: "nomemasu" },
          menemukan: { id: "menemukan", en: "find", jp: "見つけられます", kana: "みつけられます", rom: "mitsukeraremasu" },
          mencari: { id: "menemukan", en: "find", jp: "見つけられます", kana: "みつけられます", rom: "mitsukeraremasu" },
          find: { id: "menemukan", en: "find", jp: "見つけられます", kana: "みつけられます", rom: "mitsukeraremasu" }
        }[vRaw];
        return {
          confidence: 96,
          id: `Di mana saya bisa ${V.id} ${obj.id}?`, en: `Where can I ${V.en} ${obj.en}?`,
          jp: `どこで${obj.jp}を${V.jp}か？`, kana: `どこで${obj.kana}を${V.kana}か？`,
          romaji: `Doko de ${obj.romaji} wo ${V.rom} ka?`
        };
      }
    }
  ];

  // --------------------------------------------------------------------------
  // 6. TOKENIZER & CLEAN GRAMMAR FALLBACK (NEVER LEAKS WA/DESU/KA AS GARBAGE!)
  // --------------------------------------------------------------------------
  const ROMAJI_PARTICLES = {
    "wa": { jp: "は", en: "[topic]", id: "[topik]", particle: true },
    "ga": { jp: "が", en: "[subject]", id: "[subjek]", particle: true },
    "wo": { jp: "を", en: "[object]", id: "[objek]", particle: true },
    "o": { jp: "を", en: "[object]", id: "[objek]", particle: true },
    "ni": { jp: "に", en: "to/at", id: "ke/di", particle: true },
    "de": { jp: "で", en: "at/by", id: "di/dengan", particle: true },
    "no": { jp: "の", en: "of", id: "dari", particle: true },
    "e": { jp: "へ", en: "toward", id: "ke", particle: true },
    "to": { jp: "と", en: "and/with", id: "dan/dengan", particle: true },
    "mo": { jp: "も", en: "also", id: "juga", particle: true },
    "ka": { jp: "か", en: "?", id: "?", particle: true },
    "desu": { jp: "です", en: "[is]", id: "[adalah]", particle: true },
    "desuka": { jp: "ですか", en: "?", id: "?", particle: true },
    "masu": { jp: "ます", en: "[polite]", id: "[sopan]", particle: true },
    "kara": { jp: "から", en: "from", id: "dari", particle: true },
    "made": { jp: "まで", en: "until", id: "sampai", particle: true },
    "kudasai": { jp: "ください", en: "please", id: "tolong", particle: true }
  };

  function tokenOverlapScore(a, b) {
    const wa = norm(a).split(" ").filter(Boolean);
    const wb = norm(b).split(" ").filter(Boolean);
    if (!wa.length || !wb.length) return 0;
    const setB = new Set(wb);
    let hits = 0;
    for (const w of wa) if (setB.has(w)) hits++;
    return (2 * hits) / (wa.length + wb.length);
  }

  function glossTokens(text, lang) {
    const tokens = [];
    if (lang === "jp") {
      if (!hasJapaneseScript(text)) {
        norm(text).split(" ").filter(Boolean).forEach((w) => {
          if (ROMAJI_PARTICLES[w]) {
            const pt = ROMAJI_PARTICLES[w];
            tokens.push({ src: w, jp: pt.jp, kana: pt.jp, romaji: w, en: pt.en, id: pt.id, found: true, particle: true });
            return;
          }
          const hit = LEX_BY_ROMAJI.get(w) || (fuzzyMapLookup(LEX_BY_ROMAJI, w) || {}).item;
          if (hit) {
            const p = extractPrimary(hit);
            tokens.push({ src: w, ...p, found: true });
          } else {
            const k = romajiWordToKana(w, false);
            tokens.push({ src: w, jp: k, kana: k, romaji: w, en: w, id: w, found: false });
          }
        });
        return tokens;
      }

      const PARTICLES = {
        "は": { romaji: "wa", en: "[topik]", id: "[topik]" },
        "が": { romaji: "ga", en: "[subjek]", id: "[subjek]" },
        "を": { romaji: "wo", en: "[objek]", id: "[objek]" },
        "に": { romaji: "ni", en: "to / at", id: "ke / di" },
        "で": { romaji: "de", en: "at / by", id: "di / dengan" },
        "の": { romaji: "no", en: "of / 's", id: "dari / milik" },
        "へ": { romaji: "e", en: "toward", id: "menuju" },
        "と": { romaji: "to", en: "and / with", id: "dan / dengan" },
        "も": { romaji: "mo", en: "also", id: "juga" },
        "か": { romaji: "ka", en: "?", id: "?" },
        "から": { romaji: "kara", en: "from", id: "dari" },
        "まで": { romaji: "made", en: "until / to", id: "sampai" },
        "です": { romaji: "desu", en: "[adalah]", id: "[adalah]" },
        "どう": { romaji: "dou", en: "how", id: "bagaimana" },
        "ください": { romaji: "kudasai", en: "please", id: "tolong" },
        "あります": { romaji: "arimasu", en: "have / exist", id: "ada" },
        "ありません": { romaji: "arimasen", en: "no / none", id: "tidak ada" },
        "います": { romaji: "imasu", en: "is (living)", id: "ada" }
      };

      let s = text.replace(/[。？！?!.,、\s]+/g, "");
      let i = 0;
      while (i < s.length) {
        let matched = null, matchLen = 0;
        for (let len = Math.min(8, s.length - i); len >= 1; len--) {
          const sub = s.slice(i, i + len);
          if (LEX_BY_JP.has(sub)) {
            const p = extractPrimary(LEX_BY_JP.get(sub));
            matched = { src: sub, ...p, found: true };
            matchLen = len;
            break;
          }
          if (PARTICLES[sub]) {
            const pt = PARTICLES[sub];
            matched = { src: sub, jp: sub, kana: sub, romaji: pt.romaji, en: pt.en, id: pt.id, found: true, particle: true };
            matchLen = len;
            break;
          }
        }
        if (matched) {
          tokens.push(matched);
          i += matchLen;
        } else {
          const ch = s[i];
          tokens.push({ src: ch, jp: ch, kana: kataToHira(ch), romaji: kanaToRomaji(ch) || ch, en: ch, id: ch, found: false });
          i += 1;
        }
      }
      return tokens;
    }

    const map = lang === "id" ? LEX_BY_ID : LEX_BY_EN;
    const words = norm(text).split(" ").filter(Boolean);
    const STOP_SKIP = new Set(["the", "a", "an", "adalah", "yang"]);
    let i = 0;
    while (i < words.length) {
      let matched = null, step = 1;
      for (let span = Math.min(3, words.length - i); span >= 1; span--) {
        const phrase = words.slice(i, i + span).join(" ");
        let hit = map.get(phrase);
        if (!hit && span === 1 && lang === "id" && ID_STEM_MAP[phrase]) hit = map.get(ID_STEM_MAP[phrase]);
        if (!hit && span === 1 && lang === "en" && phrase.endsWith("s")) hit = map.get(phrase.slice(0, -1));
        if (!hit && span === 1) {
          const fz = fuzzyMapLookup(map, phrase);
          if (fz) hit = fz.item;
        }
        if (hit) {
          const p = extractPrimary(hit);
          matched = { src: phrase, ...p, isTime: hit.isTime, isFunc: hit.isFunc, found: true };
          step = span;
          break;
        }
      }
      if (matched) {
        tokens.push(matched);
      } else {
        const w = words[i];
        if (!STOP_SKIP.has(w)) {
          const kata = romajiWordToKana(w, true);
          tokens.push({ src: w, jp: kata, kana: kata, romaji: w, en: w, id: w, found: false });
        }
      }
      i += step;
    }
    return tokens;
  }

  function buildGrammarFallback(text, lang) {
    const tokens = glossTokens(text, lang);
    const matchedCount = tokens.filter((t) => t.found).length;
    const isQuestion = /[?？]$/.test(text) || /\bka\b$/i.test(norm(text)) || /^(apakah|bagaimana|gimana|di mana|dimana|berapa|jam berapa|siapa|kapan|apa|kenapa|mengapa|where|what|how|who|when|why|can|may|do|does|is|are)\b/i.test(text);

    if (lang === "jp") {
      const meaningful = tokens.filter((t) => !t.particle || (t.en && !t.en.startsWith("[") && t.en !== "?"));
      const rawId = meaningful.map((t) => t.id).join(" ").trim();
      const rawEn = meaningful.map((t) => t.en).join(" ").trim();
      return {
        outId: cap((isQuestion ? "Apakah " : "") + rawId) + (isQuestion ? "?" : "."),
        outEn: cap(rawEn) + (isQuestion ? "?" : "."),
        outJp: hasJapaneseScript(text) ? text : tokens.map((t) => t.jp).join("") + (isQuestion ? "？" : "。"),
        outKana: tokens.map((t) => t.kana).join("") + (isQuestion ? "？" : "。"),
        outRomaji: cap(tokens.map((t) => t.romaji).join(" ")) + (isQuestion ? "?" : "."),
        tokens,
        matchedCount
      };
    }

    const timeTokens = [];
    const jpChunks = [], kanaChunks = [], romChunks = [], enWords = [], idWords = [];

    for (let i = 0; i < tokens.length; i++) {
      const t = tokens[i];
      if (t.isTime) { timeTokens.push(t); continue; }
      if ((t.src === "di" || t.src === "in" || t.src === "at" || t.src === "ke" || t.src === "to" || t.src === "dari" || t.src === "from" || t.src === "dengan" || t.src === "with") && i + 1 < tokens.length) {
        const nxt = tokens[i + 1];
        const partJp = (t.src === "ke" || t.src === "to") ? "に" : (t.src === "dari" || t.src === "from") ? "から" : (t.src === "dengan" || t.src === "with") ? "と" : "で";
        const partRom = partJp === "に" ? "ni" : partJp === "から" ? "kara" : partJp === "と" ? "to" : "de";
        jpChunks.push(`${nxt.jp}${partJp}`);
        kanaChunks.push(`${nxt.kana}${partJp}`);
        romChunks.push(`${nxt.romaji} ${partRom}`);
        enWords.push(`${t.en} ${nxt.en}`);
        idWords.push(`${t.id} ${nxt.id}`);
        i += 1;
        continue;
      }
      if (t.src === "apakah") continue;
      jpChunks.push(t.jp);
      kanaChunks.push(t.kana);
      romChunks.push(t.romaji);
      enWords.push(t.en);
      idWords.push(t.id);
    }

    const jpPrefix = timeTokens.length ? timeTokens.map((t) => t.jp).join(" ") + "、" : "";
    const kanaPrefix = timeTokens.length ? timeTokens.map((t) => t.kana).join(" ") + "、" : "";
    const romPrefix = timeTokens.length ? timeTokens.map((t) => t.romaji).join(" ") + ", " : "";
    const enTimeSuffix = timeTokens.length ? " " + timeTokens.map((t) => t.en).join(" ") : "";
    const idTimeSuffix = timeTokens.length ? " " + timeTokens.map((t) => t.id).join(" ") : "";

    return {
      outEn: lang === "en" ? cap(text) : cap((enWords.join(" ") + enTimeSuffix).trim()) + (isQuestion && !/\?$/.test(text) ? "?" : ""),
      outId: lang === "id" ? cap(text) : cap((idWords.join(" ") + idTimeSuffix).trim()) + (isQuestion && !/\?$/.test(text) ? "?" : ""),
      outJp: (jpPrefix + jpChunks.join(" ")).trim() + (isQuestion ? "ですか？" : "。"),
      outKana: (kanaPrefix + kanaChunks.join(" ")).trim() + (isQuestion ? "ですか？" : "。"),
      outRomaji: cap((romPrefix + romChunks.join(" ")).trim()) + (isQuestion ? " desu ka?" : "."),
      tokens,
      matchedCount
    };
  }

  // --------------------------------------------------------------------------
  // 7. MAIN INSTANT TRANSLATE FUNCTION
  // --------------------------------------------------------------------------
  function translate(rawText, sourceLang) {
    if (!LEX_BY_ID.size) initIndices();
    const text = (rawText || "").trim();
    if (!text) return null;

    const lang = !sourceLang || sourceLang === "auto" ? detectLang(text) : sourceLang;
    const cleaned = norm(text);

    // LAYER 1A: Exact match
    let bestFuzzy = null, bestScore = 0;
    for (const item of ALL_SENTENCES) {
      const targetStr = lang === "id" ? item.id : lang === "en" ? item.en : item.jp;
      const nTarget = norm(targetStr);
      if (nTarget === cleaned || (lang === "jp" && (norm(item.kana) === cleaned || norm(item.romaji) === cleaned))) {
        return {
          detectedLang: lang, mode: item.source || "Kalimat Terverifikasi", confidence: 100,
          id: item.id, en: item.en, jp: item.jp, kana: item.kana, romaji: item.romaji,
          note: item.note || "", tokens: glossTokens(item.jp, "jp")
        };
      }
      const score = lang === "jp"
        ? Math.max(tokenOverlapScore(text, item.romaji), text === item.jp ? 1 : 0)
        : tokenOverlapScore(cleaned, nTarget);
      if (score > bestScore && score >= 0.88) { bestScore = score; bestFuzzy = item; }
    }

    // LAYER 2: Multi-Slot Templates (supports ID, EN, JP Kana/Kanji, AND JP Romaji + typos!)
    for (const tpl of TEMPLATES) {
      for (const rx of (tpl[lang] || [])) {
        const m = text.match(rx);
        if (m && m[1]) {
          const built = tpl.run(m, lang, text);
          if (built) {
            return {
              detectedLang: lang, mode: `Pola Kalimat: ${tpl.name}`, confidence: built.confidence || 95,
              id: built.id, en: built.en, jp: built.jp, kana: built.kana, romaji: built.romaji,
              note: built.note || "", tokens: glossTokens(built.jp, "jp")
            };
          }
        }
      }
    }

    // LAYER 2B: Fuzzy Sentence Match
    if (bestFuzzy) {
      return {
        detectedLang: lang, mode: bestFuzzy.source || "Kalimat Terdekat", confidence: Math.round(bestScore * 100),
        id: bestFuzzy.id, en: bestFuzzy.en, jp: bestFuzzy.jp, kana: bestFuzzy.kana, romaji: bestFuzzy.romaji,
        note: bestFuzzy.note || "", tokens: glossTokens(bestFuzzy.jp, "jp")
      };
    }

    // LAYER 3: Single Word / Expression Match (with typo tolerance)
    const singleHit = lookupSingle(text, lang);
    if (singleHit) {
      const note = singleHit.correctedFrom
        ? `Koreksi typo: "${singleHit.correctedFrom}" → "${singleHit.correctedTo}"`
        : (singleHit.item.ex ? `Contoh: ${singleHit.item.ex.jp} (${singleHit.item.ex.id})` : "");
      const p = extractPrimary(singleHit.item, note);
      return {
        detectedLang: lang, mode: "Kamus Kosakata", confidence: singleHit.correctedFrom ? 92 : 98,
        id: cap(p.id), en: cap(p.en), jp: p.jp, kana: p.kana, romaji: p.romaji,
        note, tokens: [{ src: text, ...p, found: true }]
      };
    }

    // LAYER 4: Clean Grammar Fallback (suggests Neural AI Offline for complex free-form sentences)
    const fb = buildGrammarFallback(text, lang);
    const conf = fb.tokens.length ? Math.max(40, Math.round((fb.matchedCount / fb.tokens.length) * 80)) : 40;

    return {
      detectedLang: lang,
      mode: "Mode Cepat (Kamus Offline)",
      confidence: conf,
      needsNeural: true,
      id: fb.outId, en: fb.outEn, jp: fb.outJp, kana: fb.outKana, romaji: fb.outRomaji,
      note: "Kalimat bebas ini tidak ada di pola bawaan. Aktifkan 'AI Neural Offline' di atas untuk terjemahan kalimat bebas yang natural 100% offline.",
      tokens: fb.tokens
    };
  }

  // --------------------------------------------------------------------------
  // 8. DICTIONARY & KANJI SEARCH
  // --------------------------------------------------------------------------
  function searchVocab(query, jlptFilter) {
    const data = (global.KOTOBA_DATA && global.KOTOBA_DATA.vocab) || [];
    const q = norm(query);
    const qHira = q && !hasJapaneseScript(q) ? romajiToKana(q, false) : kataToHira(query || "");

    return data.filter((v) => {
      if (jlptFilter && jlptFilter !== "ALL" && v.jlpt !== jlptFilter) return false;
      if (!q) return true;
      return (
        norm(v.id).includes(q) || norm(v.en).includes(q) || norm(v.romaji).includes(q) ||
        v.jp.includes(query.trim()) || v.kana.includes(query.trim()) || (qHira && v.kana.includes(qHira))
      );
    });
  }

  function searchKanji(query, jlptFilter) {
    const data = (global.KOTOBA_DATA && global.KOTOBA_DATA.kanji) || [];
    const q = norm(query);
    return data.filter((k) => {
      if (jlptFilter && jlptFilter !== "ALL" && k.jlpt !== jlptFilter) return false;
      if (!q) return true;
      return (
        k.char.includes(query.trim()) || norm(k.id).includes(q) || norm(k.en).includes(q) ||
        norm(k.on).includes(q) || norm(k.kun).includes(q) ||
        k.compounds.some((c) => c.toLowerCase().includes(q) || c.includes(query.trim()))
      );
    });
  }

  // --------------------------------------------------------------------------
  // 9. iOS-OPTIMIZED OFFLINE TEXT-TO-SPEECH
  // --------------------------------------------------------------------------
  const TTS = {
    voices: [],
    supported: typeof window !== "undefined" && "speechSynthesis" in window,
    init() {
      if (!this.supported) return;
      const load = () => { this.voices = window.speechSynthesis.getVoices() || []; };
      load();
      if (typeof window.speechSynthesis.onvoiceschanged !== "undefined") {
        window.speechSynthesis.onvoiceschanged = load;
      }
    },
    pickVoice(langCode) {
      if (!this.voices.length && this.supported) this.voices = window.speechSynthesis.getVoices() || [];
      const prefix = langCode.split("-")[0].toLowerCase();
      return (
        this.voices.find((v) => v.lang.toLowerCase().startsWith(langCode.toLowerCase()) && v.localService) ||
        this.voices.find((v) => v.lang.toLowerCase().startsWith(prefix) && v.localService) ||
        this.voices.find((v) => v.lang.toLowerCase().startsWith(prefix)) ||
        null
      );
    },
    speak(text, langCode, rate) {
      if (!this.supported || !text) return false;
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(text);
        utter.lang = langCode || "ja-JP";
        utter.rate = rate || 1.0;
        utter.pitch = 1.0;
        const v = this.pickVoice(utter.lang);
        if (v) utter.voice = v;
        window.speechSynthesis.speak(utter);
        return true;
      } catch (_) {
        return false;
      }
    },
    stop() {
      if (this.supported) window.speechSynthesis.cancel();
    }
  };

  TTS.init();

  global.KotobaEngine = {
    initIndices, detectLang, translate, searchVocab, searchKanji,
    kanaToRomaji, romajiToKana, kataToHira, hiraToKata, glossTokens, TTS
  };
})(window);
