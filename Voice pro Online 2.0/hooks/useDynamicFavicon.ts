"use client";

import { useEffect, useRef } from "react";

const RECORDING_ICON = "/icon-recording.svg";

export function useDynamicFavicon(isRecording: boolean) {
  const baseHrefRef = useRef<string | null>(null);

  useEffect(() => {
    const link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (link && !baseHrefRef.current) {
      baseHrefRef.current = link.href;
    }
  }, []);

  useEffect(() => {
    const link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (!link) return;

    const base = baseHrefRef.current || link.href;
    link.href = isRecording ? RECORDING_ICON : base;
  }, [isRecording]);

  useEffect(() => {
    return () => {
      const link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
      if (link && baseHrefRef.current) {
        link.href = baseHrefRef.current;
      }
    };
  }, []);
}