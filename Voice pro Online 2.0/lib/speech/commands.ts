import { convertRussianNumberWordsToDigits } from "./numbers";

export function formatSpeechCommands(value: string) {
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