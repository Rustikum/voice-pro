export const HIGHLIGHT_COLORS = [
  { key: "red", label: "Красный", color: "#fca5a5" },
  { key: "yellow", label: "Жёлтый", color: "#fde047" },
  { key: "green", label: "Зелёный", color: "#86efac" },
] as const;

export const SYMBOLS: { label: string; value: string; command?: string }[] = [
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

export const SPEECH_COMMAND_HINTS: {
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