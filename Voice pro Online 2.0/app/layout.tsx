import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Geist, Geist_Mono } from "next/font/google";
import Script from "next/script";
import CookieBanner from "@/components/CookieBanner";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://voiceproonline.ru"),
  applicationName: "Voice Pro Online",
  title: {
    default: "Voice Pro Online — голосовой ввод текста и диктовка онлайн",
    template: "%s — Voice Pro Online",
  },
  description:
    "Бесплатный голосовой ввод текста в браузере: надиктуйте текст, отредактируйте, отформатируйте и сохраните в TXT, Word или PDF. Работает на русском и английском, без регистрации, тексты хранятся локально.",
  keywords: [
    "голосовой ввод текста",
    "диктовка онлайн",
    "распознавание речи в текст",
    "преобразование голоса в текст",
    "voice to text",
    "редактор текста онлайн",
    "скачать текст в PDF",
    "скачать текст в Word",
    "голосовые команды пунктуации",
    "диктовка на русском",
    "speech to text онлайн",
  ],
  authors: [{ name: "Voice Pro Online" }],
  creator: "Voice Pro Online",
  publisher: "Voice Pro Online",
  category: "productivity",
  alternates: {
    canonical: "/",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  formatDetection: {
    telephone: false,
    email: false,
    address: false,
  },
  openGraph: {
    type: "website",
    locale: "ru_RU",
    url: "/",
    siteName: "Voice Pro Online",
    title: "Voice Pro Online — голосовой ввод текста и диктовка онлайн",
    description:
      "Надиктуйте текст голосом в браузере, отредактируйте, отформатируйте и сохраните в TXT, Word или PDF.",
    images: [
      {
        url: "/icon-512.png",
        width: 512,
        height: 512,
        alt: "Voice Pro Online",
      },
    ],
  },
  twitter: {
    card: "summary",
    title: "Voice Pro Online — голосовой ввод текста",
    description:
      "Бесплатная диктовка и редактор текста в браузере. Экспорт в TXT, Word, PDF.",
    images: ["/icon-512.png"],
  },
  verification: {
    google: "3CXiW5Vzxur-2JT4NxvgP72n5KZSwqPLnPlDK8lVrzQ",
    yandex: "b7614b6f997fe6b6",
  },
};

export const viewport: Viewport = {
  themeColor: "#4f46e5",
  width: "device-width",
  initialScale: 1,
};

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": "https://voiceproonline.ru/#website",
      url: "https://voiceproonline.ru/",
      name: "Voice Pro Online",
      inLanguage: "ru-RU",
    },
    {
      "@type": "WebApplication",
      name: "Voice Pro Online",
      url: "https://voiceproonline.ru/",
      description:
        "Бесплатный голосовой ввод текста в браузере с редактором, форматированием и экспортом в TXT, Word и PDF.",
      applicationCategory: "ProductivityApplication",
      operatingSystem: "Web",
      inLanguage: "ru-RU",
      offers: { "@type": "Offer", price: "0", priceCurrency: "RUB" },
      featureList: [
        "Голосовой ввод текста на русском и английском",
        "Голосовые команды для знаков препинания",
        "Автосохранение документов в браузере",
        "Форматирование текста: жирный, подчёркивание, маркер",
        "Экспорт в TXT, Word и PDF",
        "Тёмная тема и настройка размера шрифта",
      ],
    },
    {
      "@type": "FAQPage",
      mainEntity: [
        {
          "@type": "Question",
          name: "Нужна ли регистрация?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "Нет. Сервис бесплатный и работает без регистрации. Все документы хранятся только в вашем браузере.",
          },
        },
        {
          "@type": "Question",
          name: "Куда попадают мои тексты?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "Тексты не отправляются на сервер и хранятся в localStorage вашего браузера. При очистке данных сайта они удаляются.",
          },
        },
        {
          "@type": "Question",
          name: "В каких браузерах работает диктовка?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "Лучше всего в Chrome и Edge на компьютере и Android. В Safari на iOS распознавание работает нестабильно.",
          },
        },
        {
          "@type": "Question",
          name: "Сохраняется ли форматирование при экспорте?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "В TXT — только чистый текст. В Word и PDF сохраняются жирный, подчёркивание и цветной маркер.",
          },
        },
        {
          "@type": "Question",
          name: "Можно ли отменить случайное действие?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "Да. Кнопка «Отменить» рядом с «Форматировать» или Ctrl+Z возвращает последнее действие: удаление, вставку или форматирование.",
          },
        },
      ],
    },
  ],
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="ru"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var t=localStorage.getItem("voice-pro:theme");if(t==="dark"){document.documentElement.classList.add("dark");document.documentElement.style.colorScheme="dark"}}catch(e){}`,
          }}
        />
      </head>

      <body className="min-h-full flex flex-col bg-[var(--background)] text-[var(--foreground)]">
        {children}
        <CookieBanner />

        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />

        <Script
          id="yandex-metrika"
          strategy="afterInteractive"
          dangerouslySetInnerHTML={{
            __html: `
              (function(m,e,t,r,i,k,a){
                m[i]=m[i]||function(){
                  (m[i].a=m[i].a||[]).push(arguments)
                };
                m[i].l=1*new Date();
                for (var j=0; j<document.scripts.length; j++) {
                  if (document.scripts[j].src === r) return;
                }
                k=e.createElement(t);
                a=e.getElementsByTagName(t)[0];
                k.async=1;
                k.src=r;
                a.parentNode.insertBefore(k,a);
              })(window, document, "script",
                "https://mc.yandex.ru/metrika/tag.js", "ym");

              ym(115252706, "init", {
                webvisor: false,
                clickmap: true,
                trackLinks: true,
                accurateTrackBounce: true
              });
            `,
          }}
        />
      </body>
    </html>
  );
}