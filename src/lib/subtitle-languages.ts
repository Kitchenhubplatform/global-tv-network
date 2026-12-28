export type LanguageRegion =
  | "Avrupa"
  | "Orta Doğu"
  | "Asya"
  | "Afrika"
  | "Amerika"
  | "Okyanusya"
  | "Küresel";

export interface SubtitleLanguage {
  code: string;
  /** Turkish name */
  label: string;
  nativeLabel: string;
  englishLabel: string;
  flag: string;
  bcp47: string;
  region: LanguageRegion;
  popular?: boolean;
}

type Row = [string, string, string, string, string, LanguageRegion, boolean?];

// [code, Turkish label, native label, English label, flag, region, popular]
const ROWS: Row[] = [
  ["tr", "Türkçe", "Türkçe", "Turkish", "🇹🇷", "Avrupa", true],
  ["en", "İngilizce", "English", "English", "🇬🇧", "Küresel", true],
  ["de", "Almanca", "Deutsch", "German", "🇩🇪", "Avrupa", true],
  ["fr", "Fransızca", "Français", "French", "🇫🇷", "Avrupa", true],
  ["es", "İspanyolca", "Español", "Spanish", "🇪🇸", "Avrupa", true],
  ["ar", "Arapça", "العربية", "Arabic", "🇸🇦", "Orta Doğu", true],
  ["ru", "Rusça", "Русский", "Russian", "🇷🇺", "Avrupa", true],
  ["it", "İtalyanca", "Italiano", "Italian", "🇮🇹", "Avrupa", true],
  ["pt", "Portekizce", "Português", "Portuguese", "🇵🇹", "Avrupa", true],
  ["ja", "Japonca", "日本語", "Japanese", "🇯🇵", "Asya", true],
  ["ko", "Korece", "한국어", "Korean", "🇰🇷", "Asya", true],
  ["zh-CN", "Çince (Basitleştirilmiş)", "中文 (简体)", "Chinese (Simplified)", "🇨🇳", "Asya", true],
  ["zh-TW", "Çince (Geleneksel)", "中文 (繁體)", "Chinese (Traditional)", "🇹🇼", "Asya"],
  ["hi", "Hintçe", "हिन्दी", "Hindi", "🇮🇳", "Asya", true],
  ["az", "Azerbaycanca", "Azərbaycanca", "Azerbaijani", "🇦🇿", "Asya", true],
  ["uk", "Ukraynaca", "Українська", "Ukrainian", "🇺🇦", "Avrupa"],
  ["pl", "Lehçe", "Polski", "Polish", "🇵🇱", "Avrupa"],
  ["nl", "Felemenkçe", "Nederlands", "Dutch", "🇳🇱", "Avrupa"],
  ["sv", "İsveççe", "Svenska", "Swedish", "🇸🇪", "Avrupa"],
  ["no", "Norveççe", "Norsk", "Norwegian", "🇳🇴", "Avrupa"],
  ["da", "Danca", "Dansk", "Danish", "🇩🇰", "Avrupa"],
  ["fi", "Fince", "Suomi", "Finnish", "🇫🇮", "Avrupa"],
  ["cs", "Çekçe", "Čeština", "Czech", "🇨🇿", "Avrupa"],
  ["sk", "Slovakça", "Slovenčina", "Slovak", "🇸🇰", "Avrupa"],
  ["hu", "Macarca", "Magyar", "Hungarian", "🇭🇺", "Avrupa"],
  ["ro", "Rumence", "Română", "Romanian", "🇷🇴", "Avrupa"],
  ["bg", "Bulgarca", "Български", "Bulgarian", "🇧🇬", "Avrupa"],
  ["el", "Yunanca", "Ελληνικά", "Greek", "🇬🇷", "Avrupa"],
  ["he", "İbranice", "עברית", "Hebrew", "🇮🇱", "Orta Doğu"],
  ["fa", "Farsça", "فارسی", "Persian", "🇮🇷", "Orta Doğu"],
  ["ur", "Urduca", "اردو", "Urdu", "🇵🇰", "Asya"],
  ["bn", "Bengalce", "বাংলা", "Bengali", "🇧🇩", "Asya"],
  ["ta", "Tamilce", "தமிழ்", "Tamil", "🇮🇳", "Asya"],
  ["te", "Teluguca", "తెలుగు", "Telugu", "🇮🇳", "Asya"],
  ["th", "Tayca", "ไทย", "Thai", "🇹🇭", "Asya"],
  ["vi", "Vietnamca", "Tiếng Việt", "Vietnamese", "🇻🇳", "Asya"],
  ["id", "Endonezce", "Bahasa Indonesia", "Indonesian", "🇮🇩", "Asya"],
  ["ms", "Malayca", "Bahasa Melayu", "Malay", "🇲🇾", "Asya"],
  ["fil", "Filipince", "Filipino", "Filipino", "🇵🇭", "Asya"],
  ["sw", "Svahili", "Kiswahili", "Swahili", "🇰🇪", "Afrika"],
  ["af", "Afrikaanca", "Afrikaans", "Afrikaans", "🇿🇦", "Afrika"],
  ["sq", "Arnavutça", "Shqip", "Albanian", "🇦🇱", "Avrupa"],
  ["bs", "Boşnakça", "Bosanski", "Bosnian", "🇧🇦", "Avrupa"],
  ["hr", "Hırvatça", "Hrvatski", "Croatian", "🇭🇷", "Avrupa"],
  ["sr", "Sırpça", "Српски", "Serbian", "🇷🇸", "Avrupa"],
  ["sl", "Slovence", "Slovenščina", "Slovenian", "🇸🇮", "Avrupa"],
  ["lt", "Litvanca", "Lietuvių", "Lithuanian", "🇱🇹", "Avrupa"],
  ["lv", "Letonca", "Latviešu", "Latvian", "🇱🇻", "Avrupa"],
  ["et", "Estonca", "Eesti", "Estonian", "🇪🇪", "Avrupa"],
  ["is", "İzlandaca", "Íslenska", "Icelandic", "🇮🇸", "Avrupa"],
  ["ga", "İrlandaca", "Gaeilge", "Irish", "🇮🇪", "Avrupa"],
  ["cy", "Galce", "Cymraeg", "Welsh", "🏴", "Avrupa"],
  ["ca", "Katalanca", "Català", "Catalan", "🇪🇸", "Avrupa"],
  ["eu", "Baskça", "Euskara", "Basque", "🇪🇸", "Avrupa"],
  ["gl", "Galiçyaca", "Galego", "Galician", "🇪🇸", "Avrupa"],
  ["ka", "Gürcüce", "ქართული", "Georgian", "🇬🇪", "Asya"],
  ["hy", "Ermenice", "Հայերեն", "Armenian", "🇦🇲", "Asya"],
  ["kk", "Kazakça", "Қазақша", "Kazakh", "🇰🇿", "Asya"],
  ["uz", "Özbekçe", "Oʻzbekcha", "Uzbek", "🇺🇿", "Asya"],
  ["tk", "Türkmence", "Türkmençe", "Turkmen", "🇹🇲", "Asya"],
  ["ky", "Kırgızca", "Кыргызча", "Kyrgyz", "🇰🇬", "Asya"],
  ["tg", "Tacikçe", "Тоҷикӣ", "Tajik", "🇹🇯", "Asya"],
  ["mn", "Moğolca", "Монгол", "Mongolian", "🇲🇳", "Asya"],
  ["ne", "Nepalce", "नेपाली", "Nepali", "🇳🇵", "Asya"],
  ["si", "Sinhala", "සිංහල", "Sinhala", "🇱🇰", "Asya"],
  ["my", "Burmaca", "မြန်မာ", "Burmese", "🇲🇲", "Asya"],
  ["km", "Kmerce", "ភាសាខ្មែរ", "Khmer", "🇰🇭", "Asya"],
  ["lo", "Laoca", "ລາວ", "Lao", "🇱🇦", "Asya"],
  ["am", "Amharca", "አማርኛ", "Amharic", "🇪🇹", "Afrika"],
  ["so", "Somalice", "Soomaali", "Somali", "🇸🇴", "Afrika"],
  ["yo", "Yorubaca", "Yorùbá", "Yoruba", "🇳🇬", "Afrika"],
  ["ha", "Hausaca", "Hausa", "Hausa", "🇳🇬", "Afrika"],
  ["ig", "İgboca", "Igbo", "Igbo", "🇳🇬", "Afrika"],
  ["zu", "Zuluca", "isiZulu", "Zulu", "🇿🇦", "Afrika"],
  ["ku", "Kürtçe (Kurmanci)", "Kurdî", "Kurdish (Kurmanji)", "☀️", "Orta Doğu"],
  ["ckb", "Kürtçe (Sorani)", "کوردی", "Kurdish (Sorani)", "☀️", "Orta Doğu"],
  ["ps", "Peştuca", "پښتو", "Pashto", "🇦🇫", "Asya"],
  ["be", "Belarusça", "Беларуская", "Belarusian", "🇧🇾", "Avrupa"],
  ["mk", "Makedonca", "Македонски", "Macedonian", "🇲🇰", "Avrupa"],
  ["mt", "Maltaca", "Malti", "Maltese", "🇲🇹", "Avrupa"],
  ["lb", "Lüksemburgca", "Lëtzebuergesch", "Luxembourgish", "🇱🇺", "Avrupa"],
  ["fy", "Frizce", "Frysk", "Frisian", "🇳🇱", "Avrupa"],
  ["gd", "İskoç Galcesi", "Gàidhlig", "Scottish Gaelic", "🏴", "Avrupa"],
  ["fo", "Faroece", "Føroyskt", "Faroese", "🇫🇴", "Avrupa"],
  ["yi", "Yidiş", "ייִדיש", "Yiddish", "✡️", "Avrupa"],
  ["eo", "Esperanto", "Esperanto", "Esperanto", "🌐", "Küresel"],
  ["la", "Latince", "Latina", "Latin", "🏛️", "Avrupa"],
  ["mr", "Marathice", "मराठी", "Marathi", "🇮🇳", "Asya"],
  ["gu", "Güceratça", "ગુજરાતી", "Gujarati", "🇮🇳", "Asya"],
  ["kn", "Kannada", "ಕನ್ನಡ", "Kannada", "🇮🇳", "Asya"],
  ["ml", "Malayalam", "മലയാളം", "Malayalam", "🇮🇳", "Asya"],
  ["pa", "Pencapça", "ਪੰਜਾਬੀ", "Punjabi", "🇮🇳", "Asya"],
  ["or", "Oriya", "ଓଡ଼ିଆ", "Odia", "🇮🇳", "Asya"],
  ["as", "Assamca", "অসমীয়া", "Assamese", "🇮🇳", "Asya"],
  ["sd", "Sindhice", "سنڌي", "Sindhi", "🇵🇰", "Asya"],
  ["sa", "Sanskritçe", "संस्कृतम्", "Sanskrit", "🇮🇳", "Asya"],
  ["bo", "Tibetçe", "བོད་སྐད་", "Tibetan", "🏔️", "Asya"],
  ["ug", "Uygurca", "ئۇيغۇرچە", "Uyghur", "🌐", "Asya"],
  ["jv", "Cava dili", "Basa Jawa", "Javanese", "🇮🇩", "Asya"],
  ["su", "Sunda dili", "Basa Sunda", "Sundanese", "🇮🇩", "Asya"],
  ["ceb", "Sebuano", "Cebuano", "Cebuano", "🇵🇭", "Asya"],
  ["dv", "Divehi", "ދިވެހި", "Dhivehi", "🇲🇻", "Asya"],
  ["dz", "Dzongkha", "རྫོང་ཁ", "Dzongkha", "🇧🇹", "Asya"],
  ["tt", "Tatarca", "Татарча", "Tatar", "🌐", "Avrupa"],
  ["ba", "Başkurtça", "Башҡортса", "Bashkir", "🌐", "Avrupa"],
  ["haw", "Hawaii dili", "ʻŌlelo Hawaiʻi", "Hawaiian", "🇺🇸", "Okyanusya"],
  ["mi", "Maorice", "Te Reo Māori", "Maori", "🇳🇿", "Okyanusya"],
  ["sm", "Samoaca", "Gagana Samoa", "Samoan", "🇼🇸", "Okyanusya"],
  ["to", "Tongaca", "Lea faka-Tonga", "Tongan", "🇹🇴", "Okyanusya"],
  ["fj", "Fijice", "Na Vosa Vakaviti", "Fijian", "🇫🇯", "Okyanusya"],
  ["mg", "Malgaşça", "Malagasy", "Malagasy", "🇲🇬", "Afrika"],
  ["ny", "Çevaca", "Chichewa", "Chichewa", "🇲🇼", "Afrika"],
  ["sn", "Şonaca", "chiShona", "Shona", "🇿🇼", "Afrika"],
  ["st", "Sotho", "Sesotho", "Sesotho", "🇱🇸", "Afrika"],
  ["tn", "Tsvana", "Setswana", "Tswana", "🇧🇼", "Afrika"],
  ["xh", "Kosa", "isiXhosa", "Xhosa", "🇿🇦", "Afrika"],
  ["rw", "Kinyarwanda", "Ikinyarwanda", "Kinyarwanda", "🇷🇼", "Afrika"],
  ["lg", "Luganda", "Luganda", "Luganda", "🇺🇬", "Afrika"],
  ["ln", "Lingala", "Lingála", "Lingala", "🇨🇩", "Afrika"],
  ["wo", "Volofça", "Wolof", "Wolof", "🇸🇳", "Afrika"],
  ["ti", "Tigrinya", "ትግርኛ", "Tigrinya", "🇪🇷", "Afrika"],
  ["om", "Oromo", "Afaan Oromoo", "Oromo", "🇪🇹", "Afrika"],
  ["ht", "Haiti Kreolü", "Kreyòl ayisyen", "Haitian Creole", "🇭🇹", "Amerika"],
  ["qu", "Keçuva", "Runa Simi", "Quechua", "🇵🇪", "Amerika"],
  ["gn", "Guarani", "Avañe'ẽ", "Guarani", "🇵🇾", "Amerika"],
  ["ay", "Aymara", "Aymar aru", "Aymara", "🇧🇴", "Amerika"],
];

export const SUBTITLE_LANGUAGES: SubtitleLanguage[] = ROWS.map(
  ([code, label, nativeLabel, englishLabel, flag, region, popular]) => ({
    code,
    label,
    nativeLabel,
    englishLabel,
    flag,
    bcp47: code,
    region,
    popular: Boolean(popular),
  })
);

export const POPULAR_SUBTITLE_CODES = SUBTITLE_LANGUAGES.filter((l) => l.popular).map((l) => l.code);
