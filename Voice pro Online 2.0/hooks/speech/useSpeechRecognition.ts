"use client";

import { useEffect, useRef, useState } from "react";
import type {
  RecordingMode,
  SpeechRecognitionLike,
  SpeechWindow,
} from "@/lib/speech/types";
import { formatSpeechCommands } from "@/lib/speech/commands";

const MAX_RESTART_ATTEMPTS = 15;
const RESTART_DELAY_MS = 500;
const SILENCE_RESET_MS = 30_000;

type Lang = "ru-RU" | "en-US";

type Options = {
  lang: Lang;
  activeDocumentIdRef: { current: string };
  onFinal: (text: string, recordingDocumentId: string) => void;
};

export function useSpeechRecognition({
  lang,
  activeDocumentIdRef,
  onFinal,
}: Options) {
  const [interim, setInterim] = useState("");
  const [mode, setMode] = useState<RecordingMode>("idle");
  const [error, setError] = useState("");

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const shouldListenRef = useRef(false);
  const restartAttemptsRef = useRef(0);
  const restartTimerRef = useRef<number | null>(null);
  const lastSpeechAtRef = useRef(0);
  const lastEndAtRef = useRef(0);
  const noSpeechErrorRef = useRef(false);
  const processedIndexesRef = useRef<Set<number>>(new Set());
  const recordingDocumentIdRef = useRef<string>("");

  const langRef = useRef<Lang>(lang);
  const prevLangRef = useRef<Lang>(lang);
  const onFinalRef = useRef(onFinal);
  const launchRecognitionRef = useRef<() => void>(() => {});

  useEffect(() => {
    langRef.current = lang;
  }, [lang]);

  useEffect(() => {
    onFinalRef.current = onFinal;
  }, [onFinal]);

  const launchRecognition = () => {
    if (!shouldListenRef.current || recognitionRef.current) return;

    const speechWindow = window as SpeechWindow;
    const SpeechRecognition =
      speechWindow.SpeechRecognition ||
      speechWindow.webkitSpeechRecognition;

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

      recognition.lang = langRef.current;
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;

      processedIndexesRef.current = new Set();
      recordingDocumentIdRef.current = activeDocumentIdRef.current || "";

      recognition.onresult = (event) => {
        if (recognitionRef.current !== recognition) return;

        const recordingDocumentId = recordingDocumentIdRef.current;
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
                onFinalRef.current(formatted, recordingDocumentId);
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

        if (event.error === "aborted") return;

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

  // Перезапуск только при реальной смене языка во время диктовки
  useEffect(() => {
    if (prevLangRef.current === lang) return;
    prevLangRef.current = lang;

    if (!shouldListenRef.current) return;

    const rec = recognitionRef.current;
    recognitionRef.current = null;
    shouldListenRef.current = false;

    try {
      rec?.abort();
    } catch {
      // ignore
    }

    if (restartTimerRef.current !== null) {
      window.clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
    }

    restartTimerRef.current = window.setTimeout(() => {
      restartTimerRef.current = null;
      shouldListenRef.current = true;
      restartAttemptsRef.current = 0;
      launchRecognitionRef.current();
    }, 150);
  }, [lang]);

  const start = () => {
    setError("");
    setInterim("");

    shouldListenRef.current = true;
    restartAttemptsRef.current = 0;

    launchRecognition();
  };

  const pause = () => {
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

  const finish = () => {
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

  useEffect(() => {
    return () => {
      shouldListenRef.current = false;

      recognitionRef.current?.abort();
      recognitionRef.current = null;

      if (restartTimerRef.current !== null) {
        window.clearTimeout(restartTimerRef.current);
      }
    };
  }, []);

  return {
    interim,
    mode,
    error,
    start,
    pause,
    finish,
  };
}