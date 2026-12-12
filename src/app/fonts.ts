import { Geist, Geist_Mono } from "next/font/google";
import localFont from "next/font/local";

export const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin", "latin-ext"] });
export const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

/*
 * Script fonts are never preloaded. Their class is only attached for the
 * matching locale, so other locales never reference (or download) them.
 *
 * Noto Sans Arabic is self-hosted: through next/font/google, Turbopack failed
 * to resolve one of its font files ("next/font/google queries have exactly one
 * entry") and every page returned 500. The file is Google's variable font,
 * Arabic subset, weights 400–600.
 */
const notoArabic = localFont({
  src: "../assets/fonts/noto-sans-arabic-arabic-400-600.woff2",
  variable: "--font-noto-arabic",
  weight: "400 600",
  display: "swap",
  preload: false,
});

/*
 * Chinese and Japanese use the platform's CJK fonts. Noto Sans SC/JP through
 * next/font means hundreds of font files fetched at build time, and one failed
 * download breaks every page. System CJK fonts are high quality on every OS.
 */
const CJK_SC = '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans CJK SC", "Noto Sans SC"';
const CJK_JP =
  '"Hiragino Sans", "Hiragino Kaku Gothic ProN", "Yu Gothic UI", "Meiryo", "Noto Sans CJK JP", "Noto Sans JP"';

export function localeFont(locale: string): { className: string; family: string } | null {
  switch (locale) {
    case "ar":
      return { className: notoArabic.variable, family: "var(--font-noto-arabic)" };
    case "zh":
      return { className: "", family: CJK_SC };
    case "ja":
      return { className: "", family: CJK_JP };
    default:
      return null;
  }
}
