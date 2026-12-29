export type SpeechResult = {
  isFinal: boolean;
  0: { transcript: string };
};

export type SpeechEvent = {
  results: ArrayLike<SpeechResult>;
  resultIndex: number;
};

export type SpeechErrorEvent = {
  error: string;
};

export type SpeechRecognitionLike = {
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

export type SpeechWindow = Window & {
  SpeechRecognition?: new () => SpeechRecognitionLike;
  webkitSpeechRecognition?: new () => SpeechRecognitionLike;
};

export type RecordingMode = "idle" | "listening" | "paused";