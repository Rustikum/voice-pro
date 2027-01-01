export type AiMode = "business" | "casual" | "grammar" | "translate_en";

export const AI_MODES: {
  mode: AiMode;
  shortLabel: string;
  fullLabel: string;
  hint: string;
}[] = [
  {
    mode: "business",
    shortLabel: "Деловой",
    fullLabel: "Деловой стиль",
    hint: "Переписать в официально-деловом стиле, сохранив смысл и факты",
  },
  {
    mode: "casual",
    shortLabel: "Разговорный",
    fullLabel: "Разговорный стиль",
    hint: "Переписать в разговорном стиле, сохранив смысл и факты",
  },
  {
    mode: "grammar",
    shortLabel: "Орфография",
    fullLabel: "Проверить орфографию",
    hint: "Исправить орфографию и пунктуацию без изменения смысла",
  },
  {
    mode: "translate_en",
    shortLabel: "Перевод",
    fullLabel: "Перевести на английский",
    hint: "Перевести текст на английский язык",
  },
];