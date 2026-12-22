"use client";

import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import FeedbackModal from "@/components/FeedbackModal";
import Link from "next/link";
import {
  Document,
  Packer,
  Paragraph,
  ShadingType,
  TextRun,
  UnderlineType,
} from "docx";

/* ------------------------------- Типы ------------------------------- */

type DocumentItem = {
  id: string;
  title: string;
  content: string;
  text: string;
  updatedAt: number;
};

type StoredDocument = {
  id?: unknown;
  title?: unknown;
  content?: unknown;
  text?: unknown;
  updatedAt?: unknown;
};

type SpeechResult = {
  isFinal: boolean;
  0: { transcript: string };
};

type SpeechEvent = {
  results: ArrayLike<SpeechResult>;
  resultIndex: number;
};

type SpeechErrorEvent = {
  error: string;
};

type SpeechRecognitionLike = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives?: number;
  onresult: ((event: SpeechEvent) => void) | null;
  onerror: ((event: SpeechErrorEvent) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};

type SpeechWindow = Window & {
  SpeechRecognition?: new () => SpeechRecognitionLike;
  webkitSpeechRecognition?: new () => SpeechRecognitionLike;
};

type RecordingMode = "idle" | "listening" | "paused";

type Rgb = { r: number; g: number; b: number };

/* ------------------------------ Константы ---------------------------- */

const STORAGE_KEY = "voice-pro:documents";
const ACTIVE_DOCUMENT_KEY = "voice-pro:active-document";
const THEME_STORAGE_KEY = "voice-pro:theme";
const MAX_RESTART_ATTEMPTS = 15;
const RESTART_DELAY_MS = 500;
const SILENCE_RESET_MS = 30_000;
const SAVE_DELAY_MS = 350;
const YM_ID = 115252706;

function trackGoal(goal: string) {
  if (typeof window === "undefined") return;
  const w = window as unknown as { ym?: (...args: unknown[]) => void };
  if (typeof w.ym === "function") {
    w.ym(YM_ID, "reachGoal", goal);
  }
}

const HIGHLIGHT_COLORS = [
  { key: "red", label: "Красный", color: "#fca5a5" },
  { key: "yellow", label: "Жёлтый", color: "#fde047" },
  { key: "green", label: "Зелёный", color: "#86efac" },
] as const;

const SYMBOLS: { label: string; value: string; command?: string }[] = [
  { label: ",", value: ",", command: "запятая" },
  { label: ".", value: ".", command: "точка" },
  { label: "?", value: "?", command: "вопросительный знак" },
  { label: "!", value: "!", command: "восклицательный знак" },
  { label: ":", value: ":", command: "двоеточие" },
  { label: ";", value: ";", command: "точка с запятой" },
  { label: "—", value: " — ", command: "тире" },
  { label: "…", value: "…", command: "многоточие" },
  { label: "«", value: "«", command: "открыть кавычки" },
  { label: "»", value: "»", command: "закрыть кавычки" },
  { label: "(", value: "(", command: "открыть скобку" },
  { label: ")", value: ")", command: "закрыть скобку" },
];

const SPEECH_COMMAND_HINTS: {
  symbol: string;
  name: string;
  commands: string[];
}[] = [
  { symbol: ",", name: "Запятая", commands: ["запятая"] },
  { symbol: ".", name: "Точка", commands: ["точка"] },
  { symbol: "?", name: "Вопросительный знак", commands: ["вопросительный знак"] },
  { symbol: "!", name: "Восклицательный знак", commands: ["восклицательный знак"] },
  { symbol: ":", name: "Двоеточие", commands: ["двоеточие"] },
  { symbol: ";", name: "Точка с запятой", commands: ["точка с запятой"] },
  { symbol: "—", name: "Тире", commands: ["тире"] },
  { symbol: "…", name: "Многоточие", commands: ["многоточие"] },
  { symbol: "«", name: "Открыть кавычки", commands: ["открыть кавычки"] },
  { symbol: "»", name: "Закрыть кавычки", commands: ["закрыть кавычки"] },
  {
    symbol: "(",
    name: "Скобка открывающая",
    commands: ["открыть скобку", "открывающая скобка", "открыть скобки"],
  },
  {
    symbol: ")",
    name: "Скобка закрывающая",
    commands: ["закрыть скобку", "закрывающая скобка", "закрыть скобки"],
  },
  { symbol: "↵", name: "Новая строка", commands: ["с новой строки", "новая строка"] },
  { symbol: "¶", name: "Новый абзац", commands: ["новый абзац"] },
];

/* ---------------- Словарь имён собственных (города, имена) ---------- */

const CITY_STEMS_RU: string[] = [
  "москв", "петербург", "санкт", "новосибирск", "екатеринбург",
  "казан", "новгород", "челябинск", "самар", "омск", "ростов",
  "уф", "красноярск", "воронеж", "перм", "волгоград", "краснодар",
  "саратов", "тюмен", "тольятт", "ижевск", "барнаул", "ульяновск",
  "иркутск", "хабаровск", "ярославл", "владивосток", "махачкал",
  "томск", "оренбург", "кемеров", "новокузнецк", "рязан",
  "астрахан", "пенз", "липецк", "киров", "чебоксар", "калининград",
  "балаших", "курск", "севастопол", "сочи", "ставропол", "твер",
  "магнитогорск", "брянск", "белгород", "сургут", "владимир",
  "тагил", "архангельск", "калуг", "смоленск", "череповец", "вологд",
  "саранск", "тамбов", "стерлитамак", "якутск", "костром",
  "петрозаводск", "таганрог", "братск", "новороссийск", "дзержинск",
  "орск", "ангарск", "псков", "мурманск", "сыктывкар", "нальчик",
  "чит", "тул", "сахалинск", "бийск", "прокопьевск", "рыбинск",
  "березник", "благовещенск", "комсомольск", "находк", "уссурийск",
  "шахт", "бельц", "волжск", "новочеркасск", "майкоп", "абакан",
  "орел", "елец", "новомосковск", "нефтекамск", "нефтеюганск",
  "нижневартовск", "нижнекамск", "зеленодольск", "альметьевск",
  "салават", "сибай", "копейск", "златоуст", "миасс", "кисловодск",
  "пятигорск", "ессентук", "керч", "ялт", "симферопол", "феодоси",
  "евпатори", "уренгой", "салехард", "мансийск", "норильск",
  "мирн", "ухт", "воркут", "котлас", "северодвинск", "обнинск",
  "подольск", "химк", "люберц", "мытищ", "королев", "одинцов",
  "красногорск", "щелков", "домодедов", "серпухов", "ногинск",
  "коломн", "раменск", "жуковск", "пушкин", "электростал",
  "воскресенск", "клин", "дубн", "фрязин", "реутов", "лобн",
  "дмитров", "истр", "ступин", "павловск", "пушкино", "балашов",
  "саров", "железнодорожн", "апрелевк", "видн", "долгопрудн",
  "котельник", "лыткар", "электроугл", "березинск",
  "гатчин", "зеленоград", "кировск", "краснознаменск",
  "монино", "наро-фоминск", "протвин", "пущин", "серебряные",
  "солнечногорск", "троицк", "фрязино", "хотьков", "чехов",
  "кубинк", "верхние", "горк", "дедовск", "краснозаводск",
  "купавн", "ликино", "луховиц", "московск", "озер",
  "покров", "росшаль", "руз", "свердловск", "серебрян",
  "тальдом", "тучков", "шатур",
];

const CITY_STEMS_WORLD: string[] = [
  "лондон", "париж", "берлин", "токи", "пекин", "рим", "мадрид",
  "барселон", "вен", "праг", "стамбул", "дубай", "амстердам",
  "брюссел", "венеци", "милан", "мюнхен", "гамбург", "варшав",
  "будапешт", "афин", "каир", "вашингтон", "йорк", "бостон",
  "чикаг", "торонт", "сидней", "мельбурн", "сеул", "шанхай",
  "бангкок", "сингапур", "лиссабон", "стокгольм", "осл",
  "хельсинк", "копенгаген", "дублин", "эдинбург", "манчестер",
  "ливерпул", "анджелес", "франциск", "майам", "мехик", "жанейр",
  "айрес", "паулу", "лим", "сантьяг", "богот", "каракас", "гаван",
  "тегеран", "багдад", "дамаск", "бейрут", "иерусалим", "авив",
  "кабул", "исламабад", "дел", "мумба", "калькутт", "дакк",
  "коломб", "джакарт", "манил", "ханой", "лумпур", "окленд",
  "веллингтон", "канберр", "алжир", "тунис", "трипол", "касабланк",
  "рабат", "аккр", "найроб", "абб", "йоханнесбург", "кейптаун",
  "гималай", "нью", "монреал", "ванкувер", "оттав", "перт",
  "квебек", "эдмонтон", "филадельфи", "хьюстон", "финикс",
  "даллас", "дэнвер", "сиэтл", "атлант", "детройт", "питсбург",
  "кливлед", "орланд", "миннеапол", "портленд", "сакраменто",
  "сан", "диего", "хосе", "антони", "балтимор", "шаттл",
  "сент-луис", "нов", "орлеан", "луисвилл", "индианапол",
  "колумб", "милуоки", "канзас", "омак", "тулс", "олклахома",
  "осака", "кобе", "киото", "саппоро", "фукуок", "хиросим",
  "нагасак", "иокогам", "пусан", "инчхон", "тайбэй", "гаосюн",
  "гонконг", "макао", "далян", "тяньцзин", "гуанчжоу",
  "шэньчжэн", "чунцин", "ухан", "хэфэй", "сиань", "харбин",
  "цзинань", "чжэнчжоу", "чанша", "фучжоу", "куньмин",
  "ланчжоу", "урyмчи", "лхас", "чэнду", "нинбо", "цзиньхуа",
  "вэнчжоу", "фошань", "дongгуан", "чжуншан", "чжухай",
  "хуэйчжоу", "шаньтоу", "чжаньцзян", "баоань", "баодин",
  "таншань", "ланфан", "кангдин", "яань", "дэян", "мяньян",
  "наньчун", "цзыгун", "лучжоу", "ибинь", "лэшань",
];

const COUNTRY_STEMS: string[] = [
  "росси", "германи", "франци", "итали", "испани", "португали",
  "англи", "британи", "китай", "япони", "коре", "инди", "турци",
  "египет", "израил", "польш", "чехи", "словаки", "венгри",
  "румыни", "болгари", "греци", "швеци", "норвеги", "финлянди",
  "дани", "нидерланд", "голланди", "бельги", "швейцари", "австри",
  "серби", "хорвати", "грузи", "армени", "азербайджан",
  "узбекистан", "таджикистан", "киргизи", "молдов", "латви",
  "литв", "эстони", "америк", "канад", "мексик", "бразили",
  "аргентин", "австрали", "зеланди", "индонези", "малайзи",
  "тайланд", "вьетнам", "филиппин", "пакистан", "бангладеш",
  "шри-ланк", "непал", "бутан", "монголи", "катaр", "кувейт",
  "оаэ", "саудовск", "арави", "иран", "ирак", "сирия", "ливан",
  "иордани", "йемен", "оман", "бахрейн", "марокко", "алжир",
  "тунис", "ливи", "судан", "эфиопи", "кени", "танзани", "уганд",
  "нигери", "гана", "сенегал", "мали", "нигер", "чад", "камерун",
  "ангол", "замби", "зимбабве", "мозамбик", "мадагаскар",
  "найроби", "руанд", "бурунди", "сомали", "джибути", "эритре",
  "конго", "габон", "экватор", "гвине", "либери", "сьерра-леоне",
  "кот-д’ивуар", "тоголез", "бенин", "буркин", "мавритан",
  "сахара", "кабо-верде", "сан-томе",
];

const NAME_STEMS: string[] = [
  "александр", "алексей", "андрей", "антон", "артем", "арсени",
  "артур", "богдан", "борис", "вадим", "валентин", "валери",
  "васили", "виктор", "витали", "владимир", "владислав",
  "всеволод", "вячеслав", "геннади", "георги", "герман", "глеб",
  "григори", "даниил", "данил", "денис", "дмитри", "евгени",
  "егор", "иван", "игор", "ил", "иннокенти", "кирилл",
  "константин", "леонид", "максим", "матвей", "михаил", "назар",
  "никит", "никола", "олег", "павел", "петр", "платон", "родион",
  "руслан", "савелий", "семен", "серге", "станислав", "степан",
  "тарас", "тимофе", "тимур", "трофим", "федор", "филипп",
  "эдуард", "юри", "яков", "ярослав",
  "алин", "алис", "алл", "анастаси", "ангелин",
  "анн", "антонин", "арин", "варвар",
  "вероник", "галин", "дарь", "диан", "дин",
  "екатерин", "елен", "елизавет", "жанн", "зинаид", "зо",
  "инн", "ирин", "карин", "клавди", "кристин", "ксени",
  "ларис", "лиди", "людмил", "марин", "мари", "милан", "наталь",
  "нин", "оксан", "ольг", "полин", "раис", "светлан", "софь",
  "софи", "таиси", "татьян", "ульян", "эвелин", "элин",
  "эльвир", "юли", "ян",
  "иванов", "петров", "сидоров", "смирнов", "кузнецов", "попов",
  "васильев", "новиков", "федоров", "морозов", "волков",
  "алексеев", "лебедев", "семенов", "егоров", "павлов", "козлов",
  "степанов", "николаев", "орлов", "андреев", "макаров",
  "никитин", "захаров", "зайцев", "соловьев", "борисов",
  "яковлев", "григорьев", "романов", "воробьев", "сергеев",
  "кузьмин", "фролов", "александров", "дмитриев", "королев",
  "гусев", "киселев", "ильин", "максимов", "поляков", "сорокин",
  "виноградов", "ковалев", "белов", "медведев", "антонов",
  "тарасов", "жуков", "баранов", "филиппов", "комаров",
  "давыдов", "беляев", "герасимов", "богданов", "осипов",
];

const DIMINUTIVE_STEMS: string[] = [
  "вов", "вовк", "вовочк", "вовеньк", "вовул",
  "волод", "володьк", "володечк", "володеньк",
  "игорек", "игорьк", "игоречк",
  "саш", "сашк", "сашеньк", "сашул", "сашун",
  "шурик", "шурочк",
  "паш", "пашк", "пашеньк", "пашутк",
  "миш", "мишк", "мишеньк", "мишутк",
  "ван", "ваньк", "ванечк", "ванюш", "ванятк",
  "пет", "петьк", "петеньк", "петруш", "петрушк",
  "дим", "димк", "димочк", "димул",
  "кост", "костьк", "костюш",
  "леш", "лешк", "лешеньк", "алеш", "алешк", "алешеньк",
  "сереж", "сережк", "сереженьк",
  "андрюш", "андрюшк", "андрейк",
  "тол", "тольк", "толик",
  "кол", "кольк", "коленьк", "колечк",
  "бор", "борьк", "бореньк",
  "вит", "витьк", "витеньк", "витюш",
  "гош", "гошеньк", "гриш", "гришеньк",
  "жор", "жорк",
  "илюш", "илюшк", "илюшеньк",
  "кирилк", "кирюш", "кирюшк",
  "лен", "леньк", "ленечк",
  "ромк", "ромочк", "ромушк",
  "слав", "славк", "славушк", "славун",
  "стасик", "стасичк",
  "степ", "степк", "степушк",
  "тимох", "тимошк",
  "фед", "федьк", "федюш", "феденьк",
  "эдик", "эдичк",
  "юр", "юрк", "юрочк", "юраш",
  "ярик",
  "маш", "машк", "машеньк", "машун", "машул",
  "даш", "дашк", "дашеньк", "дашул",
  "кат", "катьк", "катеньк", "катюш", "катюшк",
  "ленк", "леночк",
  "тан", "таньк", "танечк", "танюш", "танюшк",
  "наташ", "наташк", "наташеньк",
  "ол", "ольк", "оленьк", "олюш",
  "ир", "ирк", "ирочк", "ирун",
  "наст", "настьк", "настеньк", "настюш", "настюшк",
  "юл", "юльк", "юлечк", "юленьк",
  "вик", "викул", "вичк",
  "полинк", "полиночк",
  "вар", "варьк", "вареньк",
  "алиск",
  "дианочк",
  "соф", "софочк", "софьк", "софьюшк",
  "люб", "любоньк", "любушк",
  "гал", "галк", "галочк", "галюс",
  "инночк", "иннул",
  "оксанк", "оксаночк",
  "кирочк",
  "евочк",
  "злат", "златк", "златочк",
  "миланк", "миланочк",
  "ариш", "аришк",
];

const PROPER_NOUN_STEMS: string[] = [
  ...CITY_STEMS_RU,
  ...CITY_STEMS_WORLD,
  ...COUNTRY_STEMS,
  ...NAME_STEMS,
  ...DIMINUTIVE_STEMS,
];

const PROPER_EXPLICIT_WORDS = new Set<string>([
  "я", "ян", "яна", "яны", "яну", "яном", "яне", "янчик", "янка",
  "янкой", "янке", "янку",
  "лев", "льва", "льву", "львом", "льве", "львович", "львовна",
  "левушка",
  "петр", "петра", "петру", "петром", "петре",
  "петрович", "петровича", "петровичу", "петровичем",
  "петровиче", "петровна", "петровны", "петровне",
  "петровну", "петровной",
  "дон", "дона", "дону", "доном", "доне",
  "даша", "даши", "даше", "дашу", "дашей",
  "дашенька", "дашеньке", "дашеньку",
  "миша", "миши", "мише", "мишу", "мишей",
]);

const PROPER_NOUN_ENDINGS = new Set<string>([
  "", "а", "я", "ы", "и", "е", "у", "ю", "о", "ь", "й",
  "ой", "ей", "ою", "ею",
  "ом", "ем", "ам", "ям", "ах", "ях", "ами", "ями",
  "ов", "ев",
  "ого", "его", "ому", "ему",
  "ую", "юю", "ая", "яя", "ое", "ее",
  "ий", "ый",
  "ия", "ии", "ию", "ией", "ие",
  "ья", "ье", "ьи", "ью", "ьей", "ьем",
  "ич", "ича", "ичу", "ичем", "иче",
  "ович", "овича", "овичу", "овичем", "овиче",
  "евич", "евича", "евичу", "евичем", "евиче",
  "овна", "овны", "овне", "овну", "овной", "овною",
  "евна", "евны", "евне", "евну", "евной", "евною",
  "ична", "ичны", "ичне", "ичну", "ичной", "ичною",
  "инична", "иничны", "иничне", "иничну", "иничной",
  "ка", "ки", "ке", "ку", "кой", "кою",
  "ька", "ьки", "ьке", "ьку", "ькой", "ькою",
  "очка", "очки", "очке", "очку", "очкой",
  "ечка", "ечки", "ечке", "ечку", "ечкой",
  "енька", "еньки", "еньке", "еньку", "енькой",
  "онька", "оньки", "оньке", "оньку", "онькой",
  "ушка", "ушки", "ушке", "ушку", "ушкой",
  "юшка", "юшки", "юшке", "юшку", "юшкой",
  "ишка", "ишки", "ишке", "ишку", "ишкой",
  "ек", "ека", "еку", "еком", "еке",
  "ёк", "ёка", "ёку", "ёком", "ёке",
  "чек", "чека", "чеку", "чеком", "чеке",
]);

function isProperNoun(word: string): boolean {
  const norm = word.toLowerCase().replace(/ё/g, "е");
  if (!norm) return false;

  if (PROPER_EXPLICIT_WORDS.has(norm)) return true;

  for (const stem of PROPER_NOUN_STEMS) {
    if (!norm.startsWith(stem)) continue;

    const rest = norm.slice(stem.length);
    if (stem.length <= 1 && rest.length === 0) continue;
    if (rest.length <= 6 && PROPER_NOUN_ENDINGS.has(rest)) return true;
  }

  return false;
}

/* --------------------------- Базовые утилиты ------------------------- */

function createId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function createDocument(): DocumentItem {
  return {
    id: createId(),
    title: "Новый документ",
    content: "",
    text: "",
    updatedAt: Date.now(),
  };
}

function safeFileName(value: string) {
  return value.trim().replace(/[\\/:*?"<>|]/g, "_") || "Документ";
}

function formatDate(timestamp: number) {
  return new Date(timestamp).toLocaleString("ru-RU", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function looksLikeHtml(value: string) {
  return /<\/?[a-z][\w-]*(\s[^>]*)?\/?>/i.test(value);
}

function plainTextToHtml(value: string) {
  const normalized = value.replace(/\r\n?/g, "\n");
  if (!normalized.trim()) return "";

  return normalized
    .split(/\n{2,}/)
    .map((block) => `<p>${escapeHtml(block).replace(/\n/g, "<br>")}</p>`)
    .join("");
}

/* ------------------------- HTML <-> плоский текст -------------------- */

const BLOCK_TAGS = /^(P|DIV|LI|H1|H2|H3|H4|H5|H6|BLOCKQUOTE)$/;

function htmlToPlainText(html: string): string {
  if (typeof document === "undefined") return "";

  const container = document.createElement("div");
  container.innerHTML = html;

  const out: string[] = [];

  const walk = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      out.push(node.textContent || "");
      return;
    }

    if (node.nodeType !== Node.ELEMENT_NODE) return;

    const el = node as HTMLElement;
    const tag = el.tagName;

    if (tag === "BR") {
      out.push("\n");
      return;
    }

    const isBlock = BLOCK_TAGS.test(tag);

    if (isBlock && out.length > 0 && !out[out.length - 1].endsWith("\n")) {
      out.push("\n");
    }

    el.childNodes.forEach(walk);

    if (isBlock) {
      out.push("\n");
    }
  };

  container.childNodes.forEach(walk);

  return out.join("").replace(/\n{3,}/g, "\n\n").trim();
}

function formatHtmlTextPreservingMarkup(html: string): string {
  if (typeof document === "undefined") return html;

  const container = document.createElement("div");
  container.innerHTML = html;

  const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
  const textNodes: Text[] = [];

  let current = walker.nextNode();
  while (current) {
    textNodes.push(current as Text);
    current = walker.nextNode();
  }

  for (const node of textNodes) {
    let value = node.nodeValue || "";

    value = value.replace(/\r\n/g, "\n");
    value = value.replace(/[ \t]+/g, " ");
    value = value.replace(/[ \t]+([,.;:!?])/g, "$1");
    value = value.replace(/([,;:!?])(?=[^\s\d])/g, "$1 ");
    value = value.replace(/([.!?])(?=[А-Яа-яЁёA-Za-z])/g, "$1 ");

    node.nodeValue = value;
  }

  const state = { capitalizeNext: true };
  const neutralChars = new Set([
    " ", "\t", "\n", "«", "»", '"', "'", "(", ")", "[", "]", "—", "-", "…",
  ]);

  const processTextNode = (text: string) => {
    let result = "";
    let i = 0;

    while (i < text.length) {
      const ch = text[i];

      if (/[а-яёa-z]/i.test(ch)) {
        let j = i;
        while (j < text.length && /[а-яёa-z]/i.test(text[j])) j++;

        const rawWord = text.slice(i, j);
        const lower = rawWord.toLowerCase();
        const firstLetterUpper = /[А-ЯЁA-Z]/.test(rawWord[0]);
        const isAllCaps =
          rawWord.length >= 2 &&
          rawWord.length <= 5 &&
          rawWord === rawWord.toUpperCase() &&
          /[А-ЯЁA-Z]/.test(rawWord);

        let outWord: string;

        if (lower === "я") {
          outWord = "Я";
        } else if (isAllCaps) {
          outWord = rawWord;
        } else if (state.capitalizeNext) {
          outWord = lower.charAt(0).toUpperCase() + lower.slice(1);
        } else if (firstLetterUpper || isProperNoun(lower)) {
          outWord = lower.charAt(0).toUpperCase() + lower.slice(1);
        } else {
          outWord = lower;
        }

        state.capitalizeNext = false;
        result += outWord;
        i = j;
        continue;
      }

      result += ch;

      if (/[.!?…]/.test(ch)) {
        state.capitalizeNext = true;
      } else if (!neutralChars.has(ch)) {
        state.capitalizeNext = false;
      }

      i++;
    }

    return result;
  };

  const visit = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      node.nodeValue = processTextNode(node.nodeValue || "");
      return;
    }

    if (node.nodeType !== Node.ELEMENT_NODE) return;

    const el = node as HTMLElement;
    const tag = el.tagName;

    if (tag === "BR") {
      state.capitalizeNext = true;
      return;
    }

    const isBlock = BLOCK_TAGS.test(tag);

    if (isBlock) {
      state.capitalizeNext = true;
    }

    el.childNodes.forEach(visit);

    if (isBlock) {
      state.capitalizeNext = true;
    }
  };

  container.childNodes.forEach(visit);

  return container.innerHTML;
}

/* ------------------------------ Цвета -------------------------------- */

function hexToRgb(hex: string): Rgb {
  const clean = hex.replace("#", "");
  const value = parseInt(clean, 16);
  return {
    r: (value >> 16) & 255,
    g: (value >> 8) & 255,
    b: value & 255,
  };
}

function parseRgb(color: string): Rgb | null {
  if (!color) return null;

  if (color.startsWith("#")) {
    const clean = color.slice(1);
    if (clean.length === 3) {
      return {
        r: parseInt(clean[0] + clean[0], 16),
        g: parseInt(clean[1] + clean[1], 16),
        b: parseInt(clean[2] + clean[2], 16),
      };
    }
    if (clean.length === 6) return hexToRgb(clean);
    return null;
  }

  const match = color.match(/rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/i);
  if (!match) return null;

  return {
    r: Number(match[1]),
    g: Number(match[2]),
    b: Number(match[3]),
  };
}

function cssColorToHex(color: string): string | undefined {
  const parsed = parseRgb(color);
  if (!parsed) return undefined;

  const toHex = (value: number) =>
    Math.max(0, Math.min(255, value)).toString(16).padStart(2, "0");

  return `${toHex(parsed.r)}${toHex(parsed.g)}${toHex(parsed.b)}`.toUpperCase();
}

function hasBackground(element: Element, target: Rgb) {
  if (!(element instanceof HTMLElement)) return false;
  const parsed = parseRgb(element.style.backgroundColor || "");
  return (
    !!parsed &&
    parsed.r === target.r &&
    parsed.g === target.g &&
    parsed.b === target.b
  );
}

function findColoredAncestor(
  node: Node,
  editor: HTMLElement,
  target: Rgb
): HTMLElement | null {
  let current: Node | null =
    node.nodeType === Node.TEXT_NODE ? node.parentNode : node;

  while (current && current !== editor) {
    if (
      current.nodeType === Node.ELEMENT_NODE &&
      hasBackground(current as Element, target)
    ) {
      return current as HTMLElement;
    }
    current = current.parentNode;
  }

  return null;
}

function stripBackground(root: Node, target: Rgb) {
  const elements: HTMLElement[] = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT);

  let node = walker.nextNode();
  while (node) {
    elements.push(node as HTMLElement);
    node = walker.nextNode();
  }

  for (const element of elements) {
    if (!hasBackground(element, target)) continue;

    element.style.backgroundColor = "";

    if (
      element.tagName === "SPAN" &&
      !element.getAttribute("style")?.trim() &&
      !element.getAttribute("class")
    ) {
      const parent = element.parentNode;
      if (!parent) continue;

      while (element.firstChild) {
        parent.insertBefore(element.firstChild, element);
      }
      parent.removeChild(element);
    }
  }
}

function dropEmptySpans(root: Node) {
  if (!(root instanceof HTMLElement)) return;

  root.querySelectorAll("span").forEach((span) => {
    if (!span.textContent && !span.querySelector("br")) {
      span.remove();
    }
  });
}

function removeHighlightFromRange(
  range: Range,
  editor: HTMLElement,
  target: Rgb
) {
  const element = findColoredAncestor(range.startContainer, editor, target);
  if (!element) return false;
  if (
    !element.contains(range.startContainer) ||
    !element.contains(range.endContainer)
  ) {
    return false;
  }

  const afterRange = document.createRange();
  afterRange.setStart(range.endContainer, range.endOffset);
  afterRange.setEnd(element, element.childNodes.length);
  const afterFragment = afterRange.extractContents();

  const right = element.cloneNode(false) as HTMLElement;
  right.appendChild(afterFragment);

  const middleFragment = range.extractContents();
  stripBackground(middleFragment, target);

  const first = middleFragment.firstChild;
  const last = middleFragment.lastChild;

  const parent = element.parentNode;
  if (!parent) return false;

  const reference = element.nextSibling;

  parent.insertBefore(middleFragment, reference);
  if (right.childNodes.length > 0) {
    parent.insertBefore(right, reference);
  }

  if (element.childNodes.length === 0) {
    parent.removeChild(element);
  }

  if (first && last) {
    const nextRange = document.createRange();
    nextRange.setStartBefore(first);
    nextRange.setEndAfter(last);

    const selection = window.getSelection();
    if (selection) {
      selection.removeAllRanges();
      selection.addRange(nextRange);
    }
  }

  dropEmptySpans(parent);

  return true;
}

function wrapRangeWithBackground(range: Range, hex: string) {
  const span = document.createElement("span");
  span.style.backgroundColor = hex;

  try {
    range.surroundContents(span);
  } catch {
    const fragment = range.extractContents();
    span.appendChild(fragment);
    range.insertNode(span);
  }

  const selection = window.getSelection();
  if (selection) {
    const nextRange = document.createRange();
    nextRange.selectNodeContents(span);
    selection.removeAllRanges();
    selection.addRange(nextRange);
  }
}

/* ------------------------- Экспорт в Word из HTML -------------------- */

type DocxRun = {
  text: string;
  bold?: boolean;
  underline?: boolean;
  highlight?: string;
  break?: boolean;
};

const DOCX_BLOCK_TAGS = new Set([
  "P",
  "DIV",
  "LI",
  "H1",
  "H2",
  "H3",
  "H4",
  "H5",
  "H6",
  "BLOCKQUOTE",
]);

function collectDocxRuns(
  node: Node,
  style: { bold?: boolean; underline?: boolean; highlight?: string },
  runs: DocxRun[]
) {
  if (node.nodeType === Node.TEXT_NODE) {
    const text = node.textContent || "";
    if (text) runs.push({ text, ...style });
    return;
  }

  if (node.nodeType !== Node.ELEMENT_NODE) return;

  const el = node as HTMLElement;
  const tag = el.tagName;

  if (tag === "BR") {
    runs.push({ text: "", break: true, ...style });
    return;
  }

  const nextStyle = { ...style };

  if (
    tag === "STRONG" ||
    tag === "B" ||
    el.style.fontWeight === "bold" ||
    Number(el.style.fontWeight) >= 600
  ) {
    nextStyle.bold = true;
  }

  if (
    tag === "U" ||
    (el.style.textDecoration || "").includes("underline") ||
    (el.style.textDecorationLine || "").includes("underline")
  ) {
    nextStyle.underline = true;
  }

  const bg = el.style.backgroundColor || el.style.background;
  if (bg) {
    const hex = cssColorToHex(bg);
    if (hex && hex !== "FFFFFF" && hex !== "FFF") {
      nextStyle.highlight = hex;
    }
  }

  el.childNodes.forEach((child) => collectDocxRuns(child, nextStyle, runs));
}

function htmlToDocxParagraphs(html: string): Paragraph[] {
  if (typeof document === "undefined") {
    return [new Paragraph({ children: [new TextRun(" ")] })];
  }

  const container = document.createElement("div");
  container.innerHTML = html;

  const blocks: HTMLElement[] = [];
  let inlineBuffer: Node[] = [];

  const flushInline = () => {
    if (inlineBuffer.length === 0) return;

    const div = document.createElement("div");
    inlineBuffer.forEach((node) => div.appendChild(node.cloneNode(true)));
    blocks.push(div);
    inlineBuffer = [];
  };

  container.childNodes.forEach((child) => {
    if (
      child.nodeType === Node.ELEMENT_NODE &&
      DOCX_BLOCK_TAGS.has((child as HTMLElement).tagName)
    ) {
      flushInline();
      blocks.push(child as HTMLElement);
    } else {
      inlineBuffer.push(child);
    }
  });

  flushInline();

  if (blocks.length === 0) {
    blocks.push(document.createElement("div"));
  }

  const paragraphs: Paragraph[] = [];

  for (const block of blocks) {
    const runs: DocxRun[] = [];
    block.childNodes.forEach((child) => collectDocxRuns(child, {}, runs));

    if (runs.length === 0) {
      paragraphs.push(new Paragraph({ children: [new TextRun({ text: " " })] }));
      continue;
    }

    const textRuns: TextRun[] = [];

    for (const run of runs) {
      if (run.break) {
        textRuns.push(new TextRun({ break: 1 }));
        continue;
      }

      const lines = run.text.split("\n");

      lines.forEach((line, index) => {
        if (index > 0) textRuns.push(new TextRun({ break: 1 }));
        if (!line) return;

        textRuns.push(
          new TextRun({
            text: line,
            bold: run.bold ? true : undefined,
            underline: run.underline
              ? { type: UnderlineType.SINGLE }
              : undefined,
            shading: run.highlight
              ? { type: ShadingType.CLEAR, color: "auto", fill: run.highlight }
              : undefined,
          })
        );
      });
    }

    if (textRuns.length === 0) {
      textRuns.push(new TextRun({ text: " " }));
    }

    paragraphs.push(new Paragraph({ children: textRuns }));
  }

  return paragraphs;
}

function execCommand(command: string, value?: string) {
  try {
    if (typeof document.execCommand !== "function") return false;
    return document.execCommand(command, false, value);
  } catch {
    return false;
  }
}

function triggerDownload(url: string, filename: string) {
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

/* ------------------- Числа: «двадцать один» -> 21 -------------------- */

const NUMBER_WORD_BASE: Record<string, number> = {
  ноль: 0, нуль: 0, один: 1, одна: 1, одно: 1, одну: 1, одного: 1, одной: 1,
  одному: 1, одним: 1, два: 2, две: 2, двух: 2, двум: 2, двумя: 2,
  три: 3, трех: 3, трем: 3, тремя: 3, четыре: 4, четырех: 4, четырем: 4,
  четырьмя: 4, пять: 5, пяти: 5, пятью: 5, шесть: 6, шести: 6, шестью: 6,
  семь: 7, семи: 7, семью: 7, восемь: 8, восьми: 8, восемью: 8, восьмью: 8,
  девять: 9, девяти: 9, девятью: 9, десять: 10, десяти: 10, десятью: 10,
  одиннадцать: 11, одиннадцати: 11, двенадцать: 12, двенадцати: 12,
  тринадцать: 13, тринадцати: 13, четырнадцать: 14, четырнадцати: 14,
  пятнадцать: 15, пятнадцати: 15, шестнадцать: 16, шестнадцати: 16,
  семнадцать: 17, семнадцати: 17, восемнадцать: 18, восемнадцати: 18,
  девятнадцать: 19, девятнадцати: 19, двадцать: 20, двадцати: 20,
  тридцать: 30, тридцати: 30, сорок: 40, сорока: 40, пятьдесят: 50,
  пятидесяти: 50, шестьдесят: 60, шестидесяти: 60, семьдесят: 70,
  семидесяти: 70, восемьдесят: 80, восьмидесяти: 80, девяносто: 90,
  девяноста: 90, сто: 100, ста: 100, двести: 200, двухсот: 200,
  триста: 300, трехсот: 300, четыреста: 400, четырехсот: 400,
  пятьсот: 500, пятисот: 500, шестьсот: 600, шестисот: 600,
  семьсот: 700, семисот: 700, восемьсот: 800, восьмисот: 800,
  девятьсот: 900, девятисот: 900, тысяча: 1000, тысячи: 1000, тысяч: 1000,
  тысяче: 1000, тысячу: 1000, тысячей: 1000, тысячам: 1000, тысячами: 1000,
  тысячах: 1000, миллион: 1000000, миллиона: 1000000, миллионов: 1000000,
  миллиону: 1000000, миллионом: 1000000, миллионе: 1000000,
  миллионы: 1000000, миллиард: 1000000000, миллиарда: 1000000000,
  миллиардов: 1000000000, миллиарду: 1000000000, миллиардом: 1000000000,
  миллиарде: 1000000000,
};

const ORDINAL_STEMS: Record<string, number> = {
  перв: 1, втор: 2, трет: 3, четверт: 4, пят: 5, шест: 6, седьм: 7,
  восьм: 8, девят: 9, десят: 10, одиннадцат: 11, двенадцат: 12,
  тринадцат: 13, четырнадцат: 14, пятнадцат: 15, шестнадцат: 16,
  семнадцат: 17, восемнадцат: 18, девятнадцат: 19, двадцат: 20,
  тридцат: 30, сороков: 40, пятидесят: 50, шестидесят: 60, семидесят: 70,
  восьмидесят: 80, девяност: 90, сот: 100, двухсот: 200, трехсот: 300,
  четырехсот: 400, пятисот: 500, шестисот: 600, семисот: 700,
  восьмисот: 800, девятисот: 900, тысячн: 1000, миллионн: 1000000,
};

const ORDINAL_ENDINGS = [
  "ый", "ий", "ой", "ая", "яя", "ое", "ее", "ого", "его", "ому", "ему",
  "ом", "ем", "ую", "юю", "ей", "ью", "ья", "ье", "ьем", "ьего", "ьему", "ьей",
];

const NUMBER_WORDS: Record<string, number> = (() => {
  const map: Record<string, number> = { ...NUMBER_WORD_BASE };
  for (const [stem, value] of Object.entries(ORDINAL_STEMS)) {
    for (const ending of ORDINAL_ENDINGS) {
      const word = stem + ending;
      if (!(word in map)) map[word] = value;
    }
  }
  return map;
})();

const NUMBER_SCALES: Record<string, number> = {
  тысяча: 1000, тысячи: 1000, тысяч: 1000, тысяче: 1000, тысячу: 1000,
  тысячей: 1000, тысячам: 1000, тысячами: 1000, тысячах: 1000,
  миллион: 1000000, миллиона: 1000000, миллионов: 1000000,
  миллиону: 1000000, миллионом: 1000000, миллионе: 1000000,
  миллионы: 1000000, миллиард: 1000000000, миллиарда: 1000000000,
  миллиардов: 1000000000, миллиарду: 1000000000, миллиардом: 1000000000,
  миллиарде: 1000000000,
};

function normalizeRuWord(word: string) {
  return word.toLowerCase().replace(/ё/g, "е");
}

function convertRussianNumberWordsToDigits(value: string) {
  const tokens = [...value.matchAll(/[а-яё]+/gi)];
  if (!tokens.length) return value;

  const isNumberWord = (word: string) => word in NUMBER_WORDS;
  const isScale = (word: string) => word in NUMBER_SCALES;

  let result = "";
  let lastIndex = 0;
  let i = 0;

  while (i < tokens.length) {
    const current = tokens[i];
    const word = normalizeRuWord(current[0]);

    if (!isNumberWord(word) && !isScale(word)) {
      i++;
      continue;
    }

    let j = i;
    let group = 0;
    let total = 0;
    let end = current.index! + current[0].length;

    while (j < tokens.length) {
      const token = tokens[j];
      const tokenWord = normalizeRuWord(token[0]);

      if (
        j > i &&
        !/^[\s-]+$/.test(
          value.slice(
            tokens[j - 1].index! + tokens[j - 1][0].length,
            token.index!
          )
        )
      ) {
        break;
      }

      if (isScale(tokenWord)) {
        total += (group || 1) * NUMBER_SCALES[tokenWord];
        group = 0;
      } else if (isNumberWord(tokenWord)) {
        group += NUMBER_WORDS[tokenWord];
      } else {
        break;
      }

      end = token.index! + token[0].length;
      j++;
    }

    if (j === i) {
      i++;
      continue;
    }

    result += value.slice(lastIndex, current.index!);
    result += String(total + group);
    lastIndex = end;
    i = j;
  }

  return result + value.slice(lastIndex);
}

function formatSpeechCommands(value: string) {
  let result = convertRussianNumberWordsToDigits(value);

  const commands: [RegExp, string][] = [
    [/(?<![а-яё])точка с запятой(?![а-яё])/gi, ";"],
    [/(?<![а-яё])вопросительный знак(?![а-яё])/gi, "?"],
    [/(?<![а-яё])восклицательный знак(?![а-яё])/gi, "!"],
    [/(?<![а-яё])открыть кавычки(?![а-яё])/gi, "«"],
    [/(?<![а-яё])закрыть кавычки(?![а-яё])/gi, "»"],
    [/(?<![а-яё])открыть скобки(?![а-яё])/gi, "("],
    [/(?<![а-яё])открыть скобку(?![а-яё])/gi, "("],
    [/(?<![а-яё])открывающая скобка(?![а-яё])/gi, "("],
    [/(?<![а-яё])закрыть скобки(?![а-яё])/gi, ")"],
    [/(?<![а-яё])закрыть скобку(?![а-яё])/gi, ")"],
    [/(?<![а-яё])закрывающая скобка(?![а-яё])/gi, ")"],
    [/(?<![а-яё])новый абзац(?![а-яё])/gi, "\n\n"],
    [/(?<![а-яё])с новой строки(?![а-яё])/gi, "\n"],
    [/(?<![а-яё])новая строка(?![а-яё])/gi, "\n"],
    [/(?<![а-яё])многоточие(?![а-яё])/gi, "…"],
    [/(?<![а-яё])двоеточие(?![а-яё])/gi, ":"],
    [/(?<![а-яё])запятая(?![а-яё])/gi, ","],
    [/(?<![а-яё])тире(?![а-яё])/gi, "—"],
    [/(?<![а-яё])точка(?![а-яё])/gi, "."],
  ];

  for (const [command, symbol] of commands) {
    result = result.replace(command, symbol);
  }

  result = result.replace(/[ \t]+([,.;:!?])/g, "$1");
  result = result.replace(/([,;:!?])(?=[А-Яа-яЁёA-Za-z0-9])/g, "$1 ");
  result = result.replace(/[ \t]{2,}/g, " ");
  result = result.replace(/[ \t]*\n[ \t]*/g, "\n");
  result = result.replace(/^[ \t]+/gm, "");

  result = result.replace(
    /([.!?]\s+|\n+)([а-яёa-z])/g,
    (_, prefix, letter) => prefix + letter.toUpperCase()
  );

  return result.replace(/^[ \t]+|[ \t]+$/g, "");
}

/* ---------------------------- UI-элементы ---------------------------- */

function Divider() {
  return (
    <span
      aria-hidden
      className="mx-0.5 hidden h-4 w-px bg-slate-200 sm:block dark:bg-slate-700"
    />
  );
}

function ToolButton({
  label,
  hint,
  active = false,
  disabled = false,
  onClick,
  children,
}: {
  label: string;
  hint?: string;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={active}
      title={hint ?? label}
      disabled={disabled}
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
      className={`inline-flex h-7 min-w-7 items-center justify-center gap-1 rounded-lg px-1.5 text-[11.5px] font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40 sm:h-8 sm:min-w-8 sm:rounded-xl sm:px-2 sm:text-[12px] ${
        active
          ? "bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200 dark:bg-indigo-500/20 dark:text-indigo-300 dark:ring-indigo-500/30"
          : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100"
      }`}
    >
      {children}
    </button>
  );
}

/* ------------------------ Модалка инструкции ------------------------- */

function HelpModal({
  isOpen,
  onClose,
}: {
  isOpen: boolean;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!isOpen) return;

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const steps = [
    {
      title: "1. Начните диктовку",
      text: "Нажмите «Начать диктовку» и разрешите браузеру доступ к микрофону. Нужен браузер Chrome или Edge и HTTPS.",
    },
    {
      title: "2. Говорите",
      text: "Текст появляется в редакторе. Скажите «запятая», «точка», «новый абзац», «открыть кавычки» — знаки подставятся автоматически. Числа можно диктовать словами: «двадцать один» → 21.",
    },
    {
      title: "3. Редактируйте и оформляйте",
      text: "Выделите фрагмент и нажмите «Ж» (жирный), «Ч» (подчёркивание) или цвет маркера. Кнопка «Форматировать» расставляет пробелы, заглавные буквы и сохраняет имена и города.",
    },
    {
      title: "4. Автосохранение",
      text: "Документы автоматически сохраняются локально в вашем браузере. Можно вести несколько документов в разделе «Мои документы».",
    },
    {
      title: "5. Экспорт",
      text: "Скачивайте текст в TXT, Word и PDF. В Word и PDF сохраняются жирный, подчёркивание и цветной маркер.",
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 p-3 backdrop-blur-sm sm:items-center sm:p-6"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Как пользоваться Voice Pro Online"
    >
      <div
        className="max-h-[85vh] w-full max-w-lg overflow-hidden rounded-3xl bg-white shadow-2xl dark:bg-slate-900"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 px-5 py-4">
          <div>
            <h3 className="text-[14px] font-semibold text-slate-900 dark:text-slate-100">
              Как пользоваться
            </h3>
            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              Короткая инструкция и возможности сервиса.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:text-slate-500 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            aria-label="Закрыть"
          >
            ×
          </button>
        </div>

        <div className="max-h-[70vh] overflow-y-auto px-5 pb-5">
          <ol className="space-y-2">
            {steps.map((step) => (
              <li
                key={step.title}
                className="rounded-2xl bg-slate-50 px-3.5 py-2.5 dark:bg-slate-800"
              >
                <p className="text-[12px] font-semibold text-slate-800 dark:text-slate-200">
                  {step.title}
                </p>
                <p className="mt-0.5 text-[11.5px] leading-5 text-slate-500 dark:text-slate-400">
                  {step.text}
                </p>
              </li>
            ))}
          </ol>

          <div className="mt-3 rounded-2xl bg-indigo-50 px-4 py-3 text-[11px] leading-4 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300">
            <p className="font-semibold">Преимущества</p>
            <p className="mt-1">
              Бесплатно и без регистрации · автосохранение в браузере ·
              несколько документов · экспорт в TXT, Word и PDF · русский и
              английский языки · тёмная тема · работает как приложение (PWA).
            </p>
          </div>

          <p className="mt-3 text-[11px] leading-4 text-slate-400 dark:text-slate-500">
            Ограничения: голосовой ввод работает в Chrome и Edge; на iOS Safari
            распознавание нестабильно. Тексты не отправляются на сервер и
            хранятся локально.
          </p>
        </div>
      </div>
    </div>
  );
}

const GHOST_BUTTON =
  "inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-medium text-slate-600 transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-40 sm:rounded-xl sm:px-3 sm:py-1.5 sm:text-[11.5px] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:border-slate-600 dark:hover:bg-slate-700 dark:hover:text-slate-100";

export default function Home() {
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [activeDocumentId, setActiveDocumentId] = useState("");
  const [loaded, setLoaded] = useState(false);

  const [interim, setInterim] = useState("");
  const [mode, setMode] = useState<RecordingMode>("idle");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  const [editingDocumentId, setEditingDocumentId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");

  const [formatBackup, setFormatBackup] = useState<string | null>(null);
  const [formatMessage, setFormatMessage] = useState("");

  const [showCommandHints, setShowCommandHints] = useState(false);
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const [isFeedbackOpen, setIsFeedbackOpen] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isToolbarOpen, setIsToolbarOpen] = useState(true);

  const [plainText, setPlainText] = useState("");
  const [isBoldActive, setIsBoldActive] = useState(false);
  const [isUnderlineActive, setIsUnderlineActive] = useState(false);

  const [recognitionLang, setRecognitionLang] = useState<"ru-RU" | "en-US">(
    "ru-RU"
  );
  const [editorFontSize, setEditorFontSize] = useState(16);
  const [isDarkTheme, setIsDarkTheme] = useState(false);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const recognitionLangRef = useRef<"ru-RU" | "en-US">("ru-RU");
    const lastSpeechAtRef = useRef<number>(0);
  const lastEndAtRef = useRef<number>(0);
  const noSpeechErrorRef = useRef(false);
  const launchRecognitionRef = useRef<() => void>(() => {});
  const documentsRef = useRef<DocumentItem[]>([]);
  const activeDocumentIdRef = useRef("");
  const shouldListenRef = useRef(false);
  const restartAttemptsRef = useRef(0);
  const processedIndexesRef = useRef<Set<number>>(new Set());
  const restartTimerRef = useRef<number | null>(null);
  const copyTimerRef = useRef<number | null>(null);
  const editorRef = useRef<HTMLDivElement | null>(null);
  const lastRangeRef = useRef<Range | null>(null);

  const activeDocument = documents.find(
    (document) => document.id === activeDocumentId
  );

  const updateDocuments = (next: DocumentItem[]) => {
    documentsRef.current = next;
    setDocuments(next);
  };

  const syncEditorToState = () => {
    const editor = editorRef.current;
    if (!editor) return;

    const html = editor.innerHTML;
    const plain = htmlToPlainText(html);
    const id = activeDocumentIdRef.current;

    setPlainText(plain);
    setCopied(false);

    updateDocuments(
      documentsRef.current.map((document) =>
        document.id === id
          ? { ...document, content: html, text: plain, updatedAt: Date.now() }
          : document
      )
    );
  };

  const placeCaretAtEnd = () => {
    const editor = editorRef.current;
    if (!editor) return;

    editor.focus({ preventScroll: true });

    const range = document.createRange();
    range.selectNodeContents(editor);
    range.collapse(false);

    const selection = window.getSelection();
    if (selection) {
      selection.removeAllRanges();
      selection.addRange(range);
    }

    lastRangeRef.current = range.cloneRange();
  };

  const focusEditorPreserveSelection = () => {
    const editor = editorRef.current;
    if (!editor) return null;

    if (document.activeElement !== editor) {
      editor.focus({ preventScroll: true });

      const selection = window.getSelection();
      if (
        selection &&
        lastRangeRef.current &&
        editor.contains(lastRangeRef.current.commonAncestorContainer)
      ) {
        selection.removeAllRanges();
        selection.addRange(lastRangeRef.current.cloneRange());
      }
    }

    return editor;
  };

  const insertTextAtSelection = (
    docId: string,
    value: string,
    addSpacing: boolean
  ) => {
    if (!value) return;

    const editor = editorRef.current;
    if (!editor) return;
    if (activeDocumentIdRef.current !== docId) return;

    if (document.activeElement !== editor) {
      editor.focus({ preventScroll: true });
    }

    const selection = window.getSelection();

    let range: Range | null = null;

    if (selection && selection.rangeCount > 0) {
      const candidate = selection.getRangeAt(0);
      if (editor.contains(candidate.commonAncestorContainer)) {
        range = candidate.cloneRange();
      }
    }

    if (
      !range &&
      lastRangeRef.current &&
      editor.contains(lastRangeRef.current.commonAncestorContainer)
    ) {
      range = lastRangeRef.current.cloneRange();
    }

    if (!range) {
      range = document.createRange();
      range.selectNodeContents(editor);
      range.collapse(false);
    }

    let insertion = value;

    if (addSpacing) {
      const beforeRange = document.createRange();
      beforeRange.selectNodeContents(editor);
      beforeRange.setEnd(range.startContainer, range.startOffset);
      const beforeText = beforeRange.toString();

      const afterRange = document.createRange();
      afterRange.selectNodeContents(editor);
      afterRange.setStart(range.endContainer, range.endOffset);
      const afterText = afterRange.toString();

      const needsSpaceBefore =
        beforeText.length > 0 && !/\s$/.test(beforeText) && !/^\n/.test(value);

      const needsSpaceAfter =
        afterText.length > 0 &&
        !/^[\s.,!?;:…»)\]}]/.test(afterText) &&
        !/\n$/.test(value);

      let adjustedValue = value;

      const trimmedBefore = beforeText.replace(/[\s\u00A0]+$/u, "");
      const atSentenceStart =
        trimmedBefore.length === 0 || /[.!?…]$/.test(trimmedBefore);
      const atLineStart = /\n$/.test(beforeText);

      if (atSentenceStart || atLineStart) {
        adjustedValue = adjustedValue.replace(/^([а-яёa-z])/, (m) =>
          m.toUpperCase()
        );
      } else {
        const firstWordMatch = adjustedValue.match(/^[А-Яа-яЁёA-Za-z]+/);
        const firstWordLower = firstWordMatch
          ? firstWordMatch[0].toLowerCase()
          : "";

        const standaloneYa = /^[Яя](?![А-Яа-яЁёA-Za-z])/.test(adjustedValue);
        const keepCapital =
          standaloneYa || (firstWordLower && isProperNoun(firstWordLower));

        if (!keepCapital) {
          adjustedValue = adjustedValue.replace(/^([А-ЯЁA-Z])/, (m) =>
            m.toLowerCase()
          );
        }
      }

      insertion =
        (needsSpaceBefore ? " " : "") +
        adjustedValue +
        (needsSpaceAfter ? " " : "");
    }

    if (selection) {
      selection.removeAllRanges();
      selection.addRange(range);
    }

    const inserted = execCommand("insertText", insertion);

    if (!inserted) {
      range.deleteContents();

      const textNode = document.createTextNode(insertion);
      range.insertNode(textNode);

      const caretRange = document.createRange();
      caretRange.setStartAfter(textNode);
      caretRange.collapse(true);

      if (selection) {
        selection.removeAllRanges();
        selection.addRange(caretRange);
      }

      lastRangeRef.current = caretRange.cloneRange();
    } else if (selection && selection.rangeCount > 0) {
      lastRangeRef.current = selection.getRangeAt(0).cloneRange();
    }

    syncEditorToState();
    setFormatBackup(null);
    setFormatMessage("");

    requestAnimationFrame(() => {
      const currentSelection = window.getSelection();
      if (!currentSelection || currentSelection.rangeCount === 0) return;

      const currentRange = currentSelection.getRangeAt(0);
      let rect = currentRange.getBoundingClientRect();

      if (rect.height === 0) {
        const parentEl = currentRange.startContainer.parentElement;
        if (parentEl) {
          rect = parentEl.getBoundingClientRect();
        }
      }

      const editorRect = editor.getBoundingClientRect();

      if (rect.bottom > editorRect.bottom - 24) {
        editor.scrollTop = editor.scrollHeight;
      } else if (rect.top < editorRect.top + 24 && rect.top > 0) {
        editor.scrollTop = Math.max(0, editor.scrollTop - 40);
      }
    });
  };

  const handleEditorInput = () => {
    syncEditorToState();
    setFormatBackup(null);
    setFormatMessage("");
  };

  useEffect(() => {
    const handleSelectionChange = () => {
      const editor = editorRef.current;
      if (!editor) return;

      const selection = window.getSelection();
      if (!selection || selection.rangeCount === 0) return;

      const range = selection.getRangeAt(0);
      if (editor.contains(range.commonAncestorContainer)) {
        lastRangeRef.current = range.cloneRange();

        try {
          setIsBoldActive(document.queryCommandState("bold"));
          setIsUnderlineActive(document.queryCommandState("underline"));
        } catch {
          // ignore
        }
      }
    };

    document.addEventListener("selectionchange", handleSelectionChange);
    return () =>
      document.removeEventListener("selectionchange", handleSelectionChange);
  }, []);

  useEffect(() => {
    let timer: number | undefined;

    try {
      const savedDocuments = localStorage.getItem(STORAGE_KEY);
      const savedActiveId = localStorage.getItem(ACTIVE_DOCUMENT_KEY);

      const savedTheme = localStorage.getItem(THEME_STORAGE_KEY);
      if (savedTheme === "dark") {
        window.setTimeout(() => setIsDarkTheme(true), 0);
      }

      let parsedDocuments: DocumentItem[] = [];

      if (savedDocuments) {
        const parsed = JSON.parse(savedDocuments);

        if (Array.isArray(parsed)) {
          parsedDocuments = (parsed as StoredDocument[])
            .filter(
              (item) =>
                item &&
                typeof item.id === "string" &&
                typeof item.title === "string"
            )
            .map((item) => {
              const rawContent =
                typeof item.content === "string" ? item.content : "";
              const content = looksLikeHtml(rawContent)
                ? rawContent
                : plainTextToHtml(rawContent);

              return {
                id: item.id as string,
                title: item.title as string,
                content,
                text: htmlToPlainText(content),
                updatedAt:
                  typeof item.updatedAt === "number" && item.updatedAt > 0
                    ? item.updatedAt
                    : Date.now(),
              };
            });
        }
      }

      if (parsedDocuments.length === 0) {
        parsedDocuments = [createDocument()];
      }

      const selectedDocument = parsedDocuments.find(
        (document) => document.id === savedActiveId
      );

      const selectedId = selectedDocument
        ? selectedDocument.id
        : parsedDocuments[0].id;

      documentsRef.current = parsedDocuments;
      activeDocumentIdRef.current = selectedId;

      timer = window.setTimeout(() => {
        setDocuments(parsedDocuments);
        setActiveDocumentId(selectedId);
        setLoaded(true);
      }, 0);
    } catch {
      const firstDocument = createDocument();

      documentsRef.current = [firstDocument];
      activeDocumentIdRef.current = firstDocument.id;

      timer = window.setTimeout(() => {
        setDocuments([firstDocument]);
        setActiveDocumentId(firstDocument.id);
        setLoaded(true);
      }, 0);
    }

    return () => {
      if (timer !== undefined) {
        window.clearTimeout(timer);
      }
    };
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", isDarkTheme);
    try {
      localStorage.setItem(
        THEME_STORAGE_KEY,
        isDarkTheme ? "dark" : "light"
      );
    } catch {
      // ignore
    }
  }, [isDarkTheme]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // ignore
      });
    }
  }, []);

  useEffect(() => {
    if (!loaded) return;

    const editor = editorRef.current;
    if (!editor) return;

    const doc = documentsRef.current.find(
      (document) => document.id === activeDocumentIdRef.current
    );

    const html = doc?.content ?? "";

    editor.innerHTML = html;
    setPlainText(doc?.text ?? "");
    setInterim("");
    lastRangeRef.current = null;
    setFormatBackup(null);
    setFormatMessage("");
  }, [activeDocumentId, loaded]);

  useEffect(() => {
    if (!loaded) return;

    const timer = window.setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(documents));
        localStorage.setItem(ACTIVE_DOCUMENT_KEY, activeDocumentId);
      } catch {
        setError("Не удалось сохранить документы в браузере.");
      }
    }, SAVE_DELAY_MS);

    return () => window.clearTimeout(timer);
  }, [documents, activeDocumentId, loaded]);

  useEffect(() => {
    const flush = () => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(documentsRef.current));
        localStorage.setItem(ACTIVE_DOCUMENT_KEY, activeDocumentIdRef.current);
      } catch {
        // ignore
      }
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") flush();
    };

    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, []);

  useEffect(() => {
    return () => {
      shouldListenRef.current = false;

      recognitionRef.current?.abort();
      recognitionRef.current = null;

      if (restartTimerRef.current !== null) {
        window.clearTimeout(restartTimerRef.current);
      }

      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;

      if (showCommandHints) {
        setShowCommandHints(false);
      } else if (isSidebarOpen) {
        setIsSidebarOpen(false);
      }
    };

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [showCommandHints, isSidebarOpen]);

  const launchRecognition = () => {
    if (!shouldListenRef.current || recognitionRef.current) return;

    const speechWindow = window as SpeechWindow;

    const SpeechRecognition =
      speechWindow.SpeechRecognition || speechWindow.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      shouldListenRef.current = false;
      setMode("idle");
      setError(
        "Ваш браузер не поддерживает голосовой ввод. Попробуйте Google Chrome."
      );
      return;
    }

    try {
      const recognition = new SpeechRecognition();

      recognition.lang = recognitionLangRef.current;
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;

      processedIndexesRef.current = new Set();

      const recordingDocumentId = activeDocumentIdRef.current;

           recognition.onresult = (event) => {
        if (recognitionRef.current !== recognition) return;
        if (activeDocumentIdRef.current !== recordingDocumentId) return;

        restartAttemptsRef.current = 0;
        lastSpeechAtRef.current = Date.now();
        noSpeechErrorRef.current = false;

        let interimText = "";

        for (let i = event.resultIndex; i < event.results.length; i++) {
          const result = event.results[i];
          const transcript = result[0].transcript;

          if (result.isFinal) {
            if (!processedIndexesRef.current.has(i)) {
              processedIndexesRef.current.add(i);

              const formatted = formatSpeechCommands(transcript);

              if (formatted) {
                insertTextAtSelection(recordingDocumentId, formatted, true);
              }
            }
          } else {
            interimText += transcript;
          }
        }

        setInterim(interimText);
      };
      recognition.onerror = (event) => {
        if (recognitionRef.current !== recognition) return;

        if (event.error === "no-speech") {
          noSpeechErrorRef.current = true;
          return;
        }

        if (event.error === "aborted") {
          return;
        }

        if (event.error === "not-allowed") {
          shouldListenRef.current = false;
          setMode("idle");
          setError("Разрешите доступ к микрофону в настройках браузера.");
        } else if (event.error === "audio-capture") {
          shouldListenRef.current = false;
          setMode("idle");
          setError("Микрофон не найден или занят другой программой.");
        } else if (event.error === "service-not-allowed") {
          shouldListenRef.current = false;
          setMode("idle");
          setError("Служба распознавания недоступна.");
        } else if (event.error === "network") {
          setError("Проблема с сетью. Проверьте подключение.");
        } else if (event.error !== "no-speech" && event.error !== "aborted") {
          setError(`Ошибка распознавания: ${event.error}`);
        }
      };

          recognition.onend = () => {
        if (recognitionRef.current !== recognition) return;

        recognitionRef.current = null;
        lastEndAtRef.current = Date.now();
        setInterim("");

        if (!shouldListenRef.current) return;

        const sinceSpeech = Date.now() - lastSpeechAtRef.current;

        // Если сессия завершилась из-за тишины — это не сбой,
        // счётчик перезапусков не увеличиваем.
        if (noSpeechErrorRef.current || sinceSpeech > SILENCE_RESET_MS) {
          restartAttemptsRef.current = 0;
        } else {
          restartAttemptsRef.current += 1;
        }
        noSpeechErrorRef.current = false;

        if (restartAttemptsRef.current > MAX_RESTART_ATTEMPTS) {
          shouldListenRef.current = false;
          setMode("idle");
          setError(
            "Распознавание прервалось. Нажмите «Начать диктовку» ещё раз."
          );
          return;
        }

        restartTimerRef.current = window.setTimeout(() => {
          restartTimerRef.current = null;
          launchRecognition();
        }, RESTART_DELAY_MS);
      };

      recognitionRef.current = recognition;
      recognition.start();

      setMode("listening");
      setError("");
       } catch {
      recognitionRef.current = null;

      if (shouldListenRef.current) {
        restartAttemptsRef.current += 1;

        if (restartAttemptsRef.current > MAX_RESTART_ATTEMPTS) {
          shouldListenRef.current = false;
          setMode("idle");
          setError("Не удалось запустить микрофон. Попробуйте ещё раз.");
          return;
        }

        restartTimerRef.current = window.setTimeout(() => {
          restartTimerRef.current = null;
          launchRecognition();
        }, 600);
      } else {
        setMode("idle");
        setError("Не удалось запустить микрофон. Попробуйте ещё раз.");
      }
    }
  };
  launchRecognitionRef.current = launchRecognition;

  const startRecording = () => {
    if (!activeDocument) return;
    trackGoal("start_dictation");

    setError("");
    setCopied(false);
    setInterim("");

    shouldListenRef.current = true;
    restartAttemptsRef.current = 0;

    launchRecognition();
  };

  const pauseRecording = () => {
    shouldListenRef.current = false;

    if (restartTimerRef.current !== null) {
      window.clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
    }

    setMode("paused");
    setInterim("");

    const rec = recognitionRef.current;
    recognitionRef.current = null;
    try {
      rec?.stop();
    } catch {
      // ignore
    }
  };

  const resumeRecording = () => {
    startRecording();
  };

   const finishRecording = () => {
    shouldListenRef.current = false;

    if (restartTimerRef.current !== null) {
      window.clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
    }

    setMode("idle");
    setInterim("");

    const rec = recognitionRef.current;
    recognitionRef.current = null;
    try {
      rec?.stop();
    } catch {
      // ignore
    }
  };

  const handleLanguageChange = (newLang: "ru-RU" | "en-US") => {
    recognitionLangRef.current = newLang;
    setRecognitionLang(newLang);

    if (recognitionRef.current) {
      const wasListening = shouldListenRef.current;
      shouldListenRef.current = false;

      const rec = recognitionRef.current;
      recognitionRef.current = null;
      try {
        rec.abort();
      } catch {
        // ignore
      }

      if (restartTimerRef.current !== null) {
        window.clearTimeout(restartTimerRef.current);
        restartTimerRef.current = null;
      }

      if (wasListening) {
        restartTimerRef.current = window.setTimeout(() => {
          restartTimerRef.current = null;
          shouldListenRef.current = true;
          restartAttemptsRef.current = 0;
          launchRecognition();
        }, 150);
      }
    }
  };
  // Watchdog: если идёт «прослушивание», но активного recognition нет
  // и таймер перезапуска не запланирован — запускаем заново.
  useEffect(() => {
    if (mode !== "listening") return;

    const id = window.setInterval(() => {
      if (!shouldListenRef.current) return;
      if (recognitionRef.current) return;
      if (restartTimerRef.current !== null) return;
      if (Date.now() - lastEndAtRef.current < 2500) return;

      restartAttemptsRef.current = 0;
      launchRecognitionRef.current();
    }, 3000);

    return () => window.clearInterval(id);
  }, [mode]);
  const addDocument = () => {
    trackGoal("create_document");
    finishRecording();

    const newDocument = createDocument();
    const next = [newDocument, ...documentsRef.current];

    updateDocuments(next);
    activeDocumentIdRef.current = newDocument.id;
    setActiveDocumentId(newDocument.id);

    setEditingDocumentId(null);
    setError("");
    setCopied(false);
    setFormatBackup(null);
    setFormatMessage("");
    setIsSidebarOpen(false);
  };

  const selectDocument = (id: string) => {
    if (id === activeDocumentIdRef.current) {
      setIsSidebarOpen(false);
      return;
    }

    finishRecording();

    activeDocumentIdRef.current = id;
    setActiveDocumentId(id);

    setEditingDocumentId(null);
    setError("");
    setCopied(false);
    setFormatBackup(null);
    setFormatMessage("");
    setIsSidebarOpen(false);
  };

  const startRename = (document: DocumentItem) => {
    setEditingDocumentId(document.id);
    setRenameValue(document.title);
  };

  const saveRename = (id: string) => {
    const newTitle = renameValue.trim();

    if (!newTitle) {
      setError("Название документа не может быть пустым.");
      return;
    }

    updateDocuments(
      documentsRef.current.map((document) =>
        document.id === id
          ? { ...document, title: newTitle, updatedAt: Date.now() }
          : document
      )
    );

    setEditingDocumentId(null);
    setRenameValue("");
    setError("");
  };

  const cancelRename = () => {
    setEditingDocumentId(null);
    setRenameValue("");
  };

  const deleteDocument = (document: DocumentItem) => {
    const confirmed = window.confirm(
      `Удалить документ «${document.title}»? Это действие нельзя отменить.`
    );

    if (!confirmed) return;

    if (document.id === activeDocumentIdRef.current) {
      finishRecording();
    }

    const remaining = documentsRef.current.filter(
      (item) => item.id !== document.id
    );

    if (remaining.length === 0) {
      remaining.push(createDocument());
    }

    const nextActive =
      remaining.find((item) => item.id === activeDocumentIdRef.current) ??
      remaining[0];

    updateDocuments(remaining);
    activeDocumentIdRef.current = nextActive.id;
    setActiveDocumentId(nextActive.id);

    setEditingDocumentId(null);
    setError("");
    setCopied(false);
    setFormatBackup(null);
    setFormatMessage("");
  };

  const insertAtCursor = (value: string) => {
    insertTextAtSelection(activeDocumentIdRef.current, value, false);
  };

  const ensureSelectionRange = (): Range | null => {
    const editor = focusEditorPreserveSelection();
    if (!editor) return null;

    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0) {
      setFormatMessage("Сначала выделите текст.");
      return null;
    }

    const range = selection.getRangeAt(0);

    if (!editor.contains(range.commonAncestorContainer)) {
      setFormatMessage("Сначала выделите текст в редакторе.");
      return null;
    }

    if (range.collapsed) {
      setFormatMessage("Сначала выделите нужный фрагмент текста.");
      return null;
    }

    return range;
  };

  const runFormatCommand = (command: "bold" | "underline") => {
    const range = ensureSelectionRange();
    if (!range) return;

    execCommand("styleWithCSS", "true");
    execCommand(command);

    syncEditorToState();
    setFormatBackup(null);
    setFormatMessage("");
  };

  const applyHighlight = (hex: string) => {
    const range = ensureSelectionRange();
    if (!range) return;

    const editor = editorRef.current;
    if (!editor) return;

    const target = hexToRgb(hex);

    if (removeHighlightFromRange(range, editor, target)) {
      syncEditorToState();
      setFormatBackup(null);
      setFormatMessage("");
      return;
    }

    execCommand("styleWithCSS", "true");

    const applied = execCommand("hiliteColor", hex);

    if (!applied) {
      wrapRangeWithBackground(range, hex);
    }

    syncEditorToState();
    setFormatBackup(null);
    setFormatMessage("");
  };

  const formatCurrentText = () => {
    trackGoal("format_text");
    const editor = editorRef.current;
    if (!editor) return;

    const html = editor.innerHTML;
    if (!htmlToPlainText(html).trim()) return;

    const formatted = formatHtmlTextPreservingMarkup(html);

    if (formatted === html) {
      setFormatMessage("Текст уже выглядит аккуратно.");
      return;
    }

    setFormatBackup(html);
    editor.innerHTML = formatted;
    syncEditorToState();
    placeCaretAtEnd();
    setFormatMessage("Текст отформатирован.");
  };

  const undoFormatting = () => {
    if (formatBackup === null) return;

    const editor = editorRef.current;
    if (!editor) return;

    editor.innerHTML = formatBackup;
    syncEditorToState();
    setFormatBackup(null);
    setFormatMessage("Предыдущее форматирование отменено.");
    placeCaretAtEnd();
  };

  const copyText = async () => {
    if (!plainText.trim()) return;
    trackGoal("copy_text");

    try {
      await navigator.clipboard.writeText(plainText);
      setCopied(true);

      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }

      copyTimerRef.current = window.setTimeout(() => {
        setCopied(false);
      }, 1800);
    } catch {
      setError("Не удалось скопировать текст.");
    }
  };

  const clearText = () => {
    const editor = editorRef.current;
    if (!editor) return;
    if (!htmlToPlainText(editor.innerHTML).trim()) return;

    const confirmed = window.confirm("Очистить текст этого документа?");
    if (!confirmed) return;

    editor.innerHTML = "";
    syncEditorToState();
    setInterim("");
    setError("");
    setCopied(false);
    setFormatBackup(null);
    setFormatMessage("");
    placeCaretAtEnd();
  };

  const downloadText = () => {
    if (!activeDocument || !plainText.trim()) return;
    trackGoal("download_txt");

    const blob = new Blob([plainText], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);

    triggerDownload(url, `${safeFileName(activeDocument.title)}.txt`);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const downloadWord = async () => {
    if (!activeDocument) return;
    trackGoal("download_word");

    const editor = editorRef.current;
    const html = editor ? editor.innerHTML : activeDocument.content;

    if (!htmlToPlainText(html).trim()) return;

    try {
      setError("");

      const paragraphs = htmlToDocxParagraphs(html);

      const wordDocument = new Document({
        sections: [{ properties: {}, children: paragraphs }],
      });

      const blob = await Packer.toBlob(wordDocument);
      const url = URL.createObjectURL(blob);

      triggerDownload(url, `${safeFileName(activeDocument.title)}.docx`);
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      console.error("Word export error:", error);
      setError("Не удалось создать файл Word.");
    }
  };

  const downloadPdf = async () => {
    if (!activeDocument) return;
    trackGoal("download_pdf");

    const editor = editorRef.current;
    const htmlContent = editor ? editor.innerHTML : activeDocument.content;

    if (!htmlToPlainText(htmlContent).trim()) return;

    let overlay: HTMLDivElement | null = null;
    let container: HTMLDivElement | null = null;

    try {
      setError("");

      if (document.fonts && document.fonts.ready) {
        await document.fonts.ready;
      }

      const html2canvasModule = await import("html2canvas");
      const html2canvas =
        (html2canvasModule as unknown as { default?: unknown }).default ||
        html2canvasModule;

      const jsPDFModule = await import("jspdf");
      const jsPDF =
        (jsPDFModule as unknown as { jsPDF?: unknown }).jsPDF ||
        (jsPDFModule as unknown as { default?: unknown }).default ||
        jsPDFModule;

      overlay = document.createElement("div");
      overlay.style.position = "fixed";
      overlay.style.inset = "0";
      overlay.style.zIndex = "99999";
      overlay.style.backgroundColor = "rgba(15, 23, 42, 0.45)";
      overlay.style.display = "flex";
      overlay.style.flexDirection = "column";
      overlay.style.alignItems = "center";
      overlay.style.justifyContent = "flex-start";
      overlay.style.gap = "12px";
      overlay.style.padding = "24px 16px";
      overlay.style.overflow = "auto";

      const caption = document.createElement("div");
      caption.textContent = "Формируем PDF…";
      caption.style.position = "sticky";
      caption.style.top = "0";
      caption.style.color = "#ffffff";
      caption.style.fontSize = "13px";
      caption.style.fontFamily = "Arial, sans-serif";
      caption.style.padding = "6px 12px";
      caption.style.borderRadius = "999px";
      caption.style.backgroundColor = "rgba(15, 23, 42, 0.65)";
      overlay.appendChild(caption);

      container = document.createElement("div");
      container.style.width = "794px";
      container.style.maxWidth = "100%";
      container.style.padding = "48px";
      container.style.backgroundColor = "#ffffff";
      container.style.color = "#222222";
      container.style.fontFamily = "Arial, sans-serif";
      container.style.fontSize = "16px";
      container.style.lineHeight = "1.6";
      container.style.boxSizing = "border-box";
      container.style.flex = "0 0 auto";
      container.style.boxShadow = "0 24px 60px -24px rgba(15,23,42,0.45)";

      container.innerHTML = `
        <style>
          .voice-pdf-body div,
          .voice-pdf-body p {
            margin: 0 0 8px 0;
            white-space: pre-wrap;
            overflow-wrap: break-word;
          }
          .voice-pdf-body span {
            white-space: pre-wrap;
          }
        </style>
        <h1 style="
          font-size: 26px;
          margin: 0 0 28px;
          font-weight: 700;
          color: #111827;
        ">
          ${escapeHtml(activeDocument.title)}
        </h1>
        <div class="voice-pdf-body">${htmlContent}</div>
      `;

      overlay.appendChild(container);
      document.body.appendChild(overlay);

      await new Promise<void>((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
      });

      const canvas = await (html2canvas as (
        el: HTMLElement,
        opts: Record<string, unknown>
      ) => Promise<HTMLCanvasElement>)(container, {
        scale: 2,
        backgroundColor: "#ffffff",
        useCORS: true,
        logging: false,
      });

      const pdf = new (jsPDF as new (opts: Record<string, unknown>) => {
        internal: {
          pageSize: { getWidth: () => number; getHeight: () => number };
        };
        addImage: (
          data: string,
          format: string,
          x: number,
          y: number,
          w: number,
          h: number
        ) => void;
        addPage: () => void;
        save: (name: string) => void;
      })({
        unit: "mm",
        format: "a4",
        orientation: "portrait",
      });

      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();

      const margin = 15;
      const contentWidth = pageWidth - margin * 2;
      const contentHeight = pageHeight - margin * 2;

      const pxPerMm = canvas.width / contentWidth;
      const pageHeightPx = contentHeight * pxPerMm;

      const totalPages = Math.max(1, Math.ceil(canvas.height / pageHeightPx));

      for (let pageIndex = 0; pageIndex < totalPages; pageIndex++) {
        if (pageIndex > 0) pdf.addPage();

        const sourceY = pageIndex * pageHeightPx;
        const sourceHeight = Math.min(pageHeightPx, canvas.height - sourceY);

        const sliceCanvas = document.createElement("canvas");
        sliceCanvas.width = canvas.width;
        sliceCanvas.height = sourceHeight;

        const ctx = sliceCanvas.getContext("2d");
        if (ctx) {
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, sliceCanvas.width, sliceCanvas.height);
          ctx.drawImage(
            canvas,
            0,
            sourceY,
            canvas.width,
            sourceHeight,
            0,
            0,
            canvas.width,
            sourceHeight
          );
        }

        const sliceData = sliceCanvas.toDataURL("image/jpeg", 0.95);
        const sliceHeightMm = sourceHeight / pxPerMm;

        pdf.addImage(
          sliceData,
          "JPEG",
          margin,
          margin,
          contentWidth,
          sliceHeightMm
        );
      }

      pdf.save(`${safeFileName(activeDocument.title)}.pdf`);
    } catch (error) {
      console.error("PDF export error:", error);
      setError("Не удалось создать PDF. Попробуйте ещё раз.");
    } finally {
      if (overlay && overlay.parentNode) {
        overlay.parentNode.removeChild(overlay);
      }
    }
  };

  const wordCount = plainText.trim() ? plainText.trim().split(/\s+/).length : 0;

  if (!loaded) {
    return (
      <main className="flex min-h-[100dvh] items-center justify-center bg-[#f5f6fb] text-sm text-slate-500 dark:bg-slate-950 dark:text-slate-400">
        <div className="flex items-center gap-3">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-200 border-t-indigo-500 dark:border-slate-700" />
          Загружаем документы...
        </div>
      </main>
    );
  }

  return (
    <main className="relative flex min-h-[100dvh] flex-col bg-[#f5f6fb] text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-[360px] bg-[radial-gradient(70%_100%_at_50%_0%,rgba(99,102,241,0.10),transparent_70%)] dark:bg-[radial-gradient(70%_100%_at_50%_0%,rgba(99,102,241,0.15),transparent_70%)]"
      />

      {/* Шапка */}
      <header className="sticky top-0 z-20 shrink-0 border-b border-slate-900/[0.06] bg-white/80 backdrop-blur-xl dark:border-slate-800 dark:bg-slate-950/80">
        <div className="mx-auto flex h-12 max-w-6xl items-center justify-between gap-2 px-3 sm:h-14 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-md shadow-indigo-500/25 sm:h-9 sm:w-9">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-4 w-4 sm:h-4.5 sm:w-4.5"
              >
                <rect x="9" y="2" width="6" height="13" rx="3" />
                <path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3m-4 0h8" />
              </svg>
            </div>

            <div className="min-w-0">
              <h1 className="truncate text-[13.5px] font-semibold tracking-tight text-slate-900 sm:text-[14.5px] dark:text-slate-100">
                Voice <span className="text-indigo-600 dark:text-indigo-400">Pro</span> Online
              </h1>
              <p className="hidden truncate text-[10px] text-slate-500 sm:block dark:text-slate-400">
                Голосовой ввод и редактор
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <span className="hidden items-center gap-2 rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-medium text-emerald-700 ring-1 ring-emerald-100 md:inline-flex dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/30">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              Автосохранение включено
            </span>

            <button
              type="button"
              onClick={() => {
                trackGoal("feedback_open");
                setIsFeedbackOpen(true);
              }}
              title="Обратная связь"
              aria-label="Обратная связь"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-sm text-slate-600 shadow-sm transition hover:border-indigo-200 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:border-indigo-500/50 dark:hover:text-indigo-300"
            >
              ✉
            </button>

            <button
              type="button"
              onClick={() => setIsDarkTheme((prev) => !prev)}
              title={isDarkTheme ? "Светлая тема" : "Тёмная тема"}
              aria-label={isDarkTheme ? "Светлая тема" : "Тёмная тема"}
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-sm text-slate-600 shadow-sm transition hover:border-indigo-200 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:border-indigo-500/50 dark:hover:text-indigo-300"
            >
              {isDarkTheme ? "☀" : "☾"}
            </button>

            <button
              type="button"
              onClick={() => setIsSidebarOpen(true)}
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 shadow-sm transition hover:border-indigo-200 hover:text-indigo-700 sm:gap-2 sm:rounded-2xl sm:px-3 sm:py-1.5 sm:text-[12px] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:border-indigo-500/50 dark:hover:text-indigo-300"
            >
              <span className="text-sm leading-none">▤</span>
              <span>Мои документы</span>
              <span className="rounded-full bg-indigo-50 px-1.5 py-0.5 text-[10px] font-bold text-indigo-700 sm:px-2 sm:text-[11px] dark:bg-indigo-500/20 dark:text-indigo-300">
                {documents.length}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Рабочая область */}
      <section className="relative mx-auto flex w-full max-w-6xl flex-1 flex-col px-3 pb-4 pt-2 sm:px-6 sm:pb-6 sm:pt-3 lg:px-8">
        <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-x-2 sm:mb-2.5">
          <h2 className="text-[14px] font-semibold tracking-tight text-slate-900 sm:text-[16px] dark:text-slate-100">
            Рабочее пространство
          </h2>
          <p className="text-[10.5px] text-slate-500 sm:text-[11.5px] dark:text-slate-400">
            Диктуйте, оформляйте и сохраняйте тексты — всё остаётся в браузере.
          </p>
        </div>

        {/* Редактор */}
        <div className="flex flex-col overflow-hidden rounded-2xl bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04),0_24px_60px_-32px_rgba(15,23,42,0.35)] ring-1 ring-slate-900/[0.06] sm:rounded-[22px] dark:bg-slate-900 dark:ring-slate-800">
          {/* Заголовок редактора и запись */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 sm:gap-3 sm:px-5 sm:py-3">
            <div className="min-w-0">
              <h3 className="truncate text-[13.5px] font-semibold text-slate-900 sm:text-[14.5px] dark:text-slate-100">
                {activeDocument?.title}
              </h3>
              <p className="mt-0.5 text-[10px] text-slate-400 sm:text-[10.5px] dark:text-slate-500">
                {activeDocument
                  ? `Изменено: ${formatDate(activeDocument.updatedAt)}`
                  : "Выберите документ"}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              {mode === "idle" && (
                <button
                  type="button"
                  onClick={startRecording}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-gradient-to-b from-indigo-500 to-indigo-600 px-3 py-1.5 text-[11.5px] font-semibold text-white shadow-md shadow-indigo-500/20 transition hover:from-indigo-500 hover:to-indigo-700 active:scale-[0.99] sm:gap-2 sm:rounded-2xl sm:px-4 sm:py-2 sm:text-[12.5px] sm:shadow-lg sm:shadow-indigo-500/25"
                >
                  <span aria-hidden>🎙</span>
                  Начать диктовку
                </button>
              )}

              {mode === "listening" && (
                <button
                  type="button"
                  onClick={pauseRecording}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-amber-500 px-3 py-1.5 text-[11.5px] font-semibold text-white shadow-sm transition hover:bg-amber-600 sm:gap-2 sm:rounded-2xl sm:px-4 sm:py-2 sm:text-[12.5px]"
                >
                  <span aria-hidden>Ⅱ</span>
                  Пауза
                </button>
              )}

              {mode === "paused" && (
                <button
                  type="button"
                  onClick={resumeRecording}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-gradient-to-b from-indigo-500 to-indigo-600 px-3 py-1.5 text-[11.5px] font-semibold text-white shadow-md shadow-indigo-500/20 transition hover:to-indigo-700 sm:gap-2 sm:rounded-2xl sm:px-4 sm:py-2 sm:text-[12.5px] sm:shadow-lg sm:shadow-indigo-500/25"
                >
                  <span aria-hidden>▶</span>
                  Продолжить
                </button>
              )}

              {mode !== "idle" && (
                <button
                  type="button"
                  onClick={finishRecording}
                  className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-medium text-slate-600 transition hover:border-rose-200 hover:text-rose-600 sm:rounded-2xl sm:px-3 sm:py-2 sm:text-[11.5px] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:border-rose-500/40 dark:hover:text-rose-400"
                >
                  Завершить
                </button>
              )}
            </div>
          </div>

          {/* Статус записи + переключатель панели */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-y border-slate-900/[0.05] bg-slate-50/70 px-3 py-1.5 text-[10.5px] sm:px-5 sm:text-[11px] dark:border-slate-800 dark:bg-slate-800/50">
            <span
              className={`inline-flex items-center gap-1.5 ${
                mode === "listening"
                  ? "font-medium text-emerald-700 dark:text-emerald-400"
                  : mode === "paused"
                  ? "font-medium text-amber-700 dark:text-amber-400"
                  : "text-slate-400 dark:text-slate-500"
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  mode === "listening"
                    ? "animate-pulse bg-emerald-500"
                    : mode === "paused"
                    ? "bg-amber-400"
                    : "bg-slate-300 dark:bg-slate-600"
                }`}
              />
              {mode === "listening"
                ? "Идёт запись. Говорите в микрофон..."
                : mode === "paused"
                ? "Запись приостановлена. Текст сохранён."
                : "Готов к работе. Можно печатать или диктовать."}
            </span>

            <div className="flex items-center gap-2 sm:gap-3">
              <span className="text-slate-400 dark:text-slate-500">
                {wordCount} слов · {plainText.length} символов
              </span>

              <button
                type="button"
                onClick={() => setIsToolbarOpen((prev) => !prev)}
                aria-expanded={isToolbarOpen}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-medium text-slate-600 transition hover:border-indigo-200 hover:text-indigo-700 sm:px-2.5 sm:py-1 sm:text-[11px] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:border-indigo-500/50 dark:hover:text-indigo-300"
              >
                {isToolbarOpen ? "Скрыть панель ▴" : "Знаки и формат ▾"}
              </button>
            </div>
          </div>

          {/* Сворачиваемая панель оформления и знаков */}
          {isToolbarOpen && (
            <div
              role="toolbar"
              aria-label="Оформление текста и знаки препинания"
              className="flex flex-wrap items-center gap-1 border-b border-slate-900/[0.05] px-2.5 py-1.5 sm:px-5 dark:border-slate-800"
            >
              <select
                value={recognitionLang}
                onChange={(event) =>
                  handleLanguageChange(event.target.value as "ru-RU" | "en-US")
                }
                title="Язык распознавания речи"
                aria-label="Язык распознавания речи"
                className="h-6 rounded-lg border border-slate-200 bg-white px-1.5 text-[10.5px] font-medium text-slate-700 outline-none transition hover:border-indigo-200 sm:h-7 sm:px-2 sm:text-[11px] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <option value="ru-RU">RU</option>
                <option value="en-US">EN</option>
              </select>

              <Divider />

              <span className="mr-0.5 hidden text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400 lg:inline dark:text-slate-500">
                Формат
              </span>

              <ToolButton
                label="Жирный"
                hint="Жирный текст (Ctrl+B)"
                active={isBoldActive}
                onClick={() => runFormatCommand("bold")}
              >
                <span className="text-[12px] font-bold sm:text-[13px]">Ж</span>
                <span className="hidden xl:inline">Жирный</span>
              </ToolButton>

              <ToolButton
                label="Подчеркнуть"
                hint="Подчеркнуть выделенный фрагмент (Ctrl+U)"
                active={isUnderlineActive}
                onClick={() => runFormatCommand("underline")}
              >
                <span className="text-[12px] font-semibold underline decoration-2 underline-offset-2 sm:text-[13px]">
                  Ч
                </span>
                <span className="hidden xl:inline">Подчеркнуть</span>
              </ToolButton>

              <Divider />

              <div className="inline-flex h-6 items-center overflow-hidden rounded-lg border border-slate-200 bg-white sm:h-7 dark:border-slate-700 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() =>
                    setEditorFontSize((prev) => Math.max(12, prev - 1))
                  }
                  title="Уменьшить шрифт"
                  className="h-full px-1.5 text-[10.5px] font-semibold text-slate-600 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-700"
                >
                  A−
                </button>
                <span className="h-3.5 w-px bg-slate-200 dark:bg-slate-700" />
                <button
                  type="button"
                  onClick={() =>
                    setEditorFontSize((prev) => Math.min(24, prev + 1))
                  }
                  title="Увеличить шрифт"
                  className="h-full px-1.5 text-[10.5px] font-semibold text-slate-600 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-700"
                >
                  A+
                </button>
              </div>

              <Divider />

              <span className="hidden text-[10.5px] text-slate-400 sm:inline dark:text-slate-500">
                Маркер
              </span>

              {HIGHLIGHT_COLORS.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  title={`Выделить цветом: ${item.label}`}
                  aria-label={`Выделить цветом: ${item.label}`}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => applyHighlight(item.color)}
                  className="inline-flex h-6 w-6 items-center justify-center rounded-lg transition-colors hover:bg-slate-100 sm:h-7 sm:w-7 sm:rounded-xl dark:hover:bg-slate-800"
                >
                  <span
                    className="h-3 w-3 rounded ring-1 ring-slate-900/10 sm:h-3.5 sm:w-3.5 dark:ring-slate-100/20"
                    style={{ backgroundColor: item.color }}
                  />
                </button>
              ))}

              <Divider />

              <span className="mr-0.5 hidden text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400 lg:inline dark:text-slate-500">
                Знаки
              </span>

              {SYMBOLS.map((symbol) => (
                <button
                  key={symbol.label}
                  type="button"
                  title={
                    symbol.command
                      ? `Вставить ${symbol.label} (голосом: «${symbol.command}»)`
                      : `Вставить ${symbol.label}`
                  }
                  onClick={() => insertAtCursor(symbol.value)}
                  className="h-6 min-w-6 rounded-lg border border-slate-200 bg-white px-1.5 text-[11px] font-medium text-slate-700 transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700 sm:h-7 sm:min-w-7 sm:px-2 sm:text-[11.5px] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:border-indigo-500/50 dark:hover:bg-indigo-500/20 dark:hover:text-indigo-300"
                >
                  {symbol.label}
                </button>
              ))}

              <button
                type="button"
                onClick={() => insertAtCursor("\n")}
                className="h-6 rounded-lg border border-slate-200 bg-white px-1.5 text-[10px] text-slate-600 transition hover:border-indigo-200 hover:bg-indigo-50 sm:h-7 sm:px-2 sm:text-[10.5px] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:border-indigo-500/50 dark:hover:bg-indigo-500/20"
              >
                ↵ Строка
              </button>

              <button
                type="button"
                onClick={() => insertAtCursor("\n\n")}
                className="h-6 rounded-lg border border-slate-200 bg-white px-1.5 text-[10px] text-slate-600 transition hover:border-indigo-200 hover:bg-indigo-50 sm:h-7 sm:px-2 sm:text-[10.5px] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:border-indigo-500/50 dark:hover:bg-indigo-500/20"
              >
                Абзац
              </button>

              <div className="ml-auto flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setShowCommandHints(true)}
                  title="Какие команды произносить для знаков"
                  className="inline-flex h-6 items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2 text-[10px] font-semibold text-indigo-700 transition hover:bg-indigo-100 sm:h-7 sm:gap-1.5 sm:px-2.5 sm:text-[10.5px] dark:border-indigo-500/40 dark:bg-indigo-500/20 dark:text-indigo-300 dark:hover:bg-indigo-500/30"
                >
                  <span className="flex h-3.5 w-3.5 items-center justify-center rounded-full bg-indigo-600 text-[9px] font-bold text-white">
                    ?
                  </span>
                  Команды
                </button>

                <button
                  type="button"
                  onClick={() => setIsHelpOpen(true)}
                  title="Как пользоваться"
                  aria-label="Как пользоваться"
                  className="inline-flex h-6 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 text-[10px] font-semibold text-slate-600 transition hover:border-indigo-200 hover:text-indigo-700 sm:h-7 sm:gap-1.5 sm:px-2.5 sm:text-[10.5px] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:border-indigo-500/50 dark:hover:text-indigo-300"
                >
                  <span className="flex h-3.5 w-3.5 items-center justify-center rounded-full bg-slate-500 text-[9px] font-bold text-white dark:bg-slate-400 dark:text-slate-900">
                    ?
                  </span>
                  <span className="hidden sm:inline">Инструкция</span>
                </button>
              </div>
            </div>
          )}

          {/* Редактор (WYSIWYG) — фиксированная высота с внутренней прокруткой */}
          <div className="flex flex-1 flex-col px-3 pb-1.5 pt-2 sm:px-5 sm:pt-2.5">
            <div
              ref={editorRef}
              contentEditable
              suppressContentEditableWarning
              spellCheck
              data-placeholder="Начните печатать или нажмите «Начать диктовку»..."
              onInput={handleEditorInput}
              style={{ fontSize: `${editorFontSize}px` }}
              className="voice-editor h-[38dvh] min-h-[200px] max-h-[46dvh] w-full overflow-y-auto whitespace-pre-wrap break-words leading-[1.65] text-slate-800 outline-none sm:h-[42dvh] sm:min-h-[220px] sm:max-h-[50dvh] sm:leading-[1.75] dark:text-slate-100"
            />

            {interim && (
              <p
                className="mt-1.5 flex items-center gap-2 text-[12px] text-indigo-500 dark:text-indigo-400"
                aria-live="polite"
              >
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-indigo-500 dark:bg-indigo-400" />
                {interim}
              </p>
            )}
          </div>

          {/* Текстовое форматирование + Очистить */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-900/[0.05] px-3 py-1.5 sm:px-5 sm:py-2 dark:border-slate-800">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={formatCurrentText}
                disabled={!plainText.trim()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-50 px-2.5 py-1.5 text-[11.5px] font-semibold text-indigo-700 transition hover:bg-indigo-100 disabled:cursor-not-allowed disabled:opacity-40 sm:rounded-xl sm:px-3 sm:py-1.5 sm:text-[12px] dark:bg-indigo-500/20 dark:text-indigo-300 dark:hover:bg-indigo-500/30"
              >
                ✨ Форматировать
              </button>

              <button
                type="button"
                onClick={undoFormatting}
                disabled={formatBackup === null}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-medium text-slate-600 transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-40 sm:rounded-xl sm:px-3 sm:py-1.5 sm:text-[11.5px] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:border-slate-600 dark:hover:bg-slate-700 dark:hover:text-slate-100"
              >
                ↶ Отменить
              </button>

              {formatMessage && (
                <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10.5px] text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                  {formatMessage}
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={clearText}
              disabled={!plainText}
              className="ml-auto inline-flex items-center rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-medium text-slate-500 transition hover:border-rose-200 hover:text-rose-500 disabled:cursor-not-allowed disabled:opacity-40 sm:rounded-xl sm:px-3 sm:py-1.5 sm:text-[11.5px] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400 dark:hover:border-rose-500/40 dark:hover:text-rose-400"
            >
              Очистить
            </button>
          </div>

          {/* Ошибки */}
          {error && (
            <div
              className="mx-3 mb-2 rounded-2xl bg-rose-50 px-3.5 py-2 text-[11.5px] text-rose-600 ring-1 ring-rose-100 sm:mx-5 dark:bg-rose-500/15 dark:text-rose-300 dark:ring-rose-500/30"
              role="alert"
            >
              {error}
            </div>
          )}

          {/* Экспорт и действия */}
          <div className="border-t border-slate-900/[0.05] bg-slate-50/70 px-3 py-2 sm:px-5 sm:py-2.5 dark:border-slate-800 dark:bg-slate-800/50">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={copyText}
                disabled={!plainText.trim()}
                className={GHOST_BUTTON}
              >
                {copied ? "✓ Скопировано" : "Копировать"}
              </button>

              <button
                type="button"
                onClick={downloadText}
                disabled={!plainText.trim()}
                className={GHOST_BUTTON}
              >
                ↓ TXT
              </button>

              <button
                type="button"
                onClick={downloadWord}
                disabled={!plainText.trim()}
                className={GHOST_BUTTON}
              >
                ↓ Word
              </button>

              <button
                type="button"
                onClick={downloadPdf}
                disabled={!plainText.trim()}
                className={GHOST_BUTTON}
              >
                ↓ PDF
              </button>
            </div>
          </div>
        </div>
        {/* SEO-блок: возможности и частые вопросы */}
        <section
          className="mt-3 space-y-2 sm:mt-4"
          aria-label="Возможности и частые вопросы"
        >
          <div className="grid gap-2 sm:grid-cols-3">
            <article className="rounded-xl bg-white p-3 shadow-sm ring-1 ring-slate-900/[0.06] dark:bg-slate-900 dark:ring-slate-800">
              <h3 className="text-[12px] font-semibold text-slate-900 dark:text-slate-100">
                Голосовой ввод в браузере
              </h3>
              <p className="mt-0.5 text-[11px] leading-4 text-slate-500 dark:text-slate-400">
                Распознавание русской и английской речи работает прямо в
                браузере — устанавливать ничего не нужно.
              </p>
            </article>

            <article className="rounded-xl bg-white p-3 shadow-sm ring-1 ring-slate-900/[0.06] dark:bg-slate-900 dark:ring-slate-800">
              <h3 className="text-[12px] font-semibold text-slate-900 dark:text-slate-100">
                Автосохранение
              </h3>
              <p className="mt-0.5 text-[11px] leading-4 text-slate-500 dark:text-slate-400">
                Документы сохраняются локально в браузере. Можно вести
                несколько документов и переключаться между ними.
              </p>
            </article>

            <article className="rounded-xl bg-white p-3 shadow-sm ring-1 ring-slate-900/[0.06] dark:bg-slate-900 dark:ring-slate-800">
              <h3 className="text-[12px] font-semibold text-slate-900 dark:text-slate-100">
                Экспорт TXT, Word и PDF
              </h3>
              <p className="mt-0.5 text-[11px] leading-4 text-slate-500 dark:text-slate-400">
                Скачивайте текст в нужном формате. Жирный, подчёркивание и
                цветной маркер сохраняются в Word и PDF.
              </p>
            </article>
          </div>

          <div className="rounded-xl bg-white p-3 shadow-sm ring-1 ring-slate-900/[0.06] dark:bg-slate-900 dark:ring-slate-800">
            <h2 className="text-[13px] font-semibold text-slate-900 dark:text-slate-100">
              Частые вопросы
            </h2>

            <div className="mt-1.5 space-y-1.5">
              <details className="rounded-lg bg-slate-50 px-3 py-2 dark:bg-slate-800">
                <summary className="cursor-pointer text-[11.5px] font-medium text-slate-800 dark:text-slate-200">
                  Нужна ли регистрация?
                </summary>
                <p className="mt-1 text-[11px] leading-4 text-slate-500 dark:text-slate-400">
                  Нет. Сервис бесплатный и работает без регистрации. Все
                  документы хранятся только в вашем браузере.
                </p>
              </details>

              <details className="rounded-lg bg-slate-50 px-3 py-2 dark:bg-slate-800">
                <summary className="cursor-pointer text-[11.5px] font-medium text-slate-800 dark:text-slate-200">
                  Куда попадают мои тексты?
                </summary>
                <p className="mt-1 text-[11px] leading-4 text-slate-500 dark:text-slate-400">
                  Тексты не отправляются на сервер и хранятся в localStorage
                  вашего браузера. При очистке данных сайта они удаляются.
                </p>
              </details>

              <details className="rounded-lg bg-slate-50 px-3 py-2 dark:bg-slate-800">
                <summary className="cursor-pointer text-[11.5px] font-medium text-slate-800 dark:text-slate-200">
                  В каких браузерах работает диктовка?
                </summary>
                <p className="mt-1 text-[11px] leading-4 text-slate-500 dark:text-slate-400">
                  Лучше всего в Chrome и Edge на компьютере и Android. В Safari
                  на iOS распознавание работает нестабильно.
                </p>
              </details>
            </div>
          </div>
        </section>
                <footer className="mt-auto space-y-1 pt-3 text-center text-[10px] text-slate-400 sm:pt-4 dark:text-slate-500">
          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
            <button
              type="button"
              onClick={() => setIsHelpOpen(true)}
              className="underline-offset-2 transition hover:text-indigo-600 hover:underline dark:hover:text-indigo-400"
            >
              Как пользоваться
            </button>
            <Link
              href="/privacy/"
              className="underline-offset-2 transition hover:text-indigo-600 hover:underline dark:hover:text-indigo-400"
            >
              Политика конфиденциальности
            </Link>
            <Link
              href="/terms/"
              className="underline-offset-2 transition hover:text-indigo-600 hover:underline dark:hover:text-indigo-400"
            >
              Пользовательское соглашение
            </Link>
            <button
              type="button"
              onClick={() => {
                trackGoal("feedback_open");
                setIsFeedbackOpen(true);
              }}
              className="underline-offset-2 transition hover:text-indigo-600 hover:underline dark:hover:text-indigo-400"
            >
              Обратная связь
            </button>
          </div>

          <p>
            Voice Pro Online © 2026 · Тексты хранятся локально в вашем
            браузере · Сервис предоставляется «как есть»
          </p>
        </footer>
      </section>

      {/* Фон под выдвижной панелью документов */}
      {isSidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/30 backdrop-blur-[2px]"
          onClick={() => setIsSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Выдвижная панель документов */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-[300px] max-w-[86vw] flex-col border-r border-slate-200/70 bg-white shadow-[0_24px_80px_-24px_rgba(15,23,42,0.45)] transition-transform duration-300 ease-out sm:w-[340px] sm:max-w-[88vw] dark:border-slate-800 dark:bg-slate-900 ${
          isSidebarOpen
            ? "translate-x-0"
            : "-translate-x-full pointer-events-none"
        }`}
        aria-label="Мои документы"
        aria-hidden={!isSidebarOpen}
        inert={!isSidebarOpen}
      >
        <div className="flex items-center justify-between px-4 py-3.5 sm:px-5 sm:py-4">
          <div className="flex items-center gap-2">
            <h3 className="text-[13.5px] font-semibold text-slate-900 sm:text-[14px] dark:text-slate-100">
              Мои документы
            </h3>
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-500 dark:bg-slate-800 dark:text-slate-400">
              {documents.length}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setIsSidebarOpen(false)}
            className="rounded-xl p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 sm:p-2 dark:text-slate-500 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            aria-label="Закрыть список документов"
          >
            ×
          </button>
        </div>

        <div className="px-4 pb-3 sm:px-5 sm:pb-4">
          <button
            type="button"
            onClick={addDocument}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-b from-indigo-500 to-indigo-600 px-3 py-2 text-[12.5px] font-semibold text-white shadow-md shadow-indigo-500/20 transition hover:to-indigo-700 sm:gap-2 sm:rounded-2xl sm:py-2.5 sm:text-[13px] sm:shadow-lg"
          >
            <span className="text-base leading-none sm:text-lg">+</span>
            Создать документ
          </button>
        </div>

        <div className="flex-1 space-y-1.5 overflow-y-auto px-3 pb-4">
          {documents
            .slice()
            .sort((a, b) => b.updatedAt - a.updatedAt)
            .map((document) => {
              const isActive = document.id === activeDocumentId;
              const isEditing = editingDocumentId === document.id;
              const preview = document.text.slice(0, 45);

              return (
                <div
                  key={document.id}
                  className={`rounded-2xl p-2.5 transition sm:p-3 ${
                    isActive
                      ? "bg-indigo-50 ring-1 ring-indigo-100 dark:bg-indigo-500/15 dark:ring-indigo-500/30"
                      : "hover:bg-slate-50 dark:hover:bg-slate-800"
                  }`}
                >
                  <div className="flex items-start gap-2">
                    <button
                      type="button"
                      onClick={() => selectDocument(document.id)}
                      className="flex min-w-0 flex-1 items-start gap-2 text-left sm:gap-2.5"
                    >
                      <span
                        className={`mt-0.5 text-base ${
                          isActive
                            ? "text-indigo-600 dark:text-indigo-400"
                            : "text-slate-400 dark:text-slate-500"
                        }`}
                      >
                        ▤
                      </span>

                      <span className="min-w-0 flex-1">
                        <span
                          className={`block truncate text-[12px] font-semibold sm:text-[12.5px] ${
                            isActive
                              ? "text-indigo-700 dark:text-indigo-300"
                              : "text-slate-700 dark:text-slate-200"
                          }`}
                        >
                          {document.title}
                        </span>

                        <span className="mt-0.5 block text-[10px] text-slate-400 sm:mt-1 dark:text-slate-500">
                          {formatDate(document.updatedAt)}
                        </span>

                        <span className="mt-0.5 block truncate text-[10.5px] text-slate-400 sm:mt-1 sm:text-[11px] dark:text-slate-500">
                          {preview || "Пустой документ"}
                        </span>
                      </span>
                    </button>

                    <div className="flex shrink-0 items-center gap-0.5">
                      <button
                        type="button"
                        title="Переименовать"
                        aria-label={`Переименовать ${document.title}`}
                        onClick={() => startRename(document)}
                        className="rounded-lg p-1.5 text-slate-400 transition hover:bg-white hover:text-indigo-600 dark:text-slate-500 dark:hover:bg-slate-700 dark:hover:text-indigo-400"
                      >
                        ✎
                      </button>

                      <button
                        type="button"
                        title="Удалить"
                        aria-label={`Удалить ${document.title}`}
                        onClick={() => deleteDocument(document)}
                        className="rounded-lg p-1.5 text-slate-400 transition hover:bg-white hover:text-rose-500 dark:text-slate-500 dark:hover:bg-slate-700 dark:hover:text-rose-400"
                      >
                        ×
                      </button>
                    </div>
                  </div>

                  {isEditing && (
                    <div className="mt-2.5 space-y-2 sm:mt-3">
                      <input
                        autoFocus
                        value={renameValue}
                        onChange={(event) => setRenameValue(event.target.value)}
                        onKeyDown={(event) => {
                          if (event.key === "Enter") saveRename(document.id);
                          if (event.key === "Escape") cancelRename();
                        }}
                        placeholder="Название документа"
                        className="w-full rounded-xl border border-indigo-200 bg-white px-3 py-1.5 text-[12px] outline-none focus:border-indigo-400 sm:py-2 dark:border-indigo-500/40 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500"
                      />

                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => saveRename(document.id)}
                          className="flex-1 rounded-xl bg-indigo-600 px-2 py-1.5 text-[12px] font-semibold text-white transition hover:bg-indigo-700 sm:py-2"
                        >
                          Сохранить
                        </button>

                        <button
                          type="button"
                          onClick={cancelRename}
                          className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-[12px] text-slate-600 transition hover:bg-slate-50 sm:py-2 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                        >
                          Отмена
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
        </div>

        <div className="border-t border-slate-100 px-4 py-2.5 text-[10px] leading-4 text-slate-400 sm:px-5 sm:py-3 dark:border-slate-800 dark:text-slate-500">
          Документы хранятся в браузере на этом устройстве.
        </div>
      </aside>

      {/* Модалка голосовых команд */}
      {showCommandHints && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 p-3 backdrop-blur-sm sm:items-center sm:p-6"
          onClick={() => setShowCommandHints(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Голосовые команды для знаков препинания"
        >
          <div
            className="max-h-[85vh] w-full max-w-lg overflow-hidden rounded-3xl bg-white shadow-2xl dark:bg-slate-900"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 px-5 py-4">
              <div>
                <h3 className="text-[14px] font-semibold text-slate-900 dark:text-slate-100">
                  Голосовые команды
                </h3>
                <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                  Произнесите фразу во время диктовки — знак появится в тексте.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setShowCommandHints(false)}
                className="rounded-xl p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:text-slate-500 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                aria-label="Закрыть"
              >
                ×
              </button>
            </div>

            <div className="max-h-[65vh] overflow-y-auto px-5 pb-5">
              <div className="grid gap-2 sm:grid-cols-2">
                {SPEECH_COMMAND_HINTS.map((item) => (
                  <div
                    key={item.name}
                    className="flex items-start gap-3 rounded-2xl bg-slate-50 px-3 py-2.5 dark:bg-slate-800"
                  >
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white text-base font-semibold text-slate-700 shadow-sm ring-1 ring-slate-900/5 dark:bg-slate-900 dark:text-slate-200 dark:ring-slate-700">
                      {item.symbol}
                    </span>

                    <div className="min-w-0">
                      <p className="text-[12px] font-semibold text-slate-800 dark:text-slate-200">
                        {item.name}
                      </p>

                      <p className="mt-0.5 text-[11px] leading-4 text-slate-500 dark:text-slate-400">
                        {item.commands.map((c) => `«${c}»`).join(" или ")}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              <p className="mt-4 rounded-2xl bg-indigo-50 px-4 py-3 text-[11px] leading-4 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300">
                Команды работают в режиме диктовки. После произнесения фразы она
                заменяется на соответствующий знак, а пробелы вокруг него
                расставляются автоматически. Числа можно диктовать словами —
                «двадцать один» превратится в 21.
              </p>
            </div>
          </div>
        </div>
      )}

      <HelpModal isOpen={isHelpOpen} onClose={() => setIsHelpOpen(false)} />

      <FeedbackModal
        isOpen={isFeedbackOpen}
        onClose={() => setIsFeedbackOpen(false)}
      />
    </main>
  );
}