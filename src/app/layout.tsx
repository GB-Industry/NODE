import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { Do_Hyeon, VT323 } from "next/font/google";
import Script from "next/script";
import "./globals.css";
import { GA_ID } from "@/lib/analytics";
import { TEXT } from "@/lib/i18n";
import { SITE_URL as siteUrl } from "@/lib/site-url";

const galmuri11 = localFont({
  src: [
    { path: "../fonts/Galmuri11.woff2", weight: "400" },
    { path: "../fonts/Galmuri11-Bold.woff2", weight: "700" },
  ],
  variable: "--font-chrome",
  display: "swap",
});

const galmuri14 = localFont({
  src: "../fonts/Galmuri14.woff2",
  variable: "--font-page",
  display: "swap",
});

// 굵은 한글 제목과 기관 관인 둘레 글씨
const seal = Do_Hyeon({
  weight: "400",
  subsets: ["latin"],
  preload: false,
  variable: "--font-seal",
  display: "swap",
});

// 영어 본문: 옛 단말기 화면 글꼴
const terminal = VT323({
  weight: "400",
  subsets: ["latin", "latin-ext"],
  preload: false,
  variable: "--font-terminal",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: TEXT.ko.siteTitle,
  description: TEXT.ko.siteDescription,
  keywords: ["NODE", "국가개발고용기구", "기관 이름 생성기", "미래 국가기관", "인사발령", "직업 뽑기", "연봉 뽑기"],
  openGraph: {
    title: TEXT.ko.siteName,
    description: TEXT.ko.ogDescription,
    locale: "ko_KR",
    type: "website",
    images: [{ url: "/og", width: 1200, height: 630 }],
  },
  twitter: { card: "summary_large_image", images: ["/og"] },
  alternates: { canonical: "/" },
  // 검색 등록 소유 확인 코드. 코드를 바꿔도 코드 수정 없이 Vercel 환경 변수만 고치면 된다.
  verification: {
    google: process.env.GOOGLE_SITE_VERIFICATION,
    other: process.env.NAVER_SITE_VERIFICATION
      ? { "naver-site-verification": process.env.NAVER_SITE_VERIFICATION }
      : undefined,
  },
};

// 검색 결과에 사이트 이름을 "NODE 국가개발고용기구"로 보이게 한다.
const jsonLd = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: "NODE 국가개발고용기구",
  alternateName: ["NODE", "National Organization for Development & Employment"],
  url: siteUrl,
};

export const viewport: Viewport = {
  themeColor: "#000080",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ko" className={`${galmuri11.variable} ${galmuri14.variable} ${seal.variable} ${terminal.variable}`}>
      <body>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
        {GA_ID && (
          <>
            {/* gtag를 화면보다 먼저 준비해, 첫 화면에서 보내는 이벤트도 빠지지 않게 한다. */}
            <script
              dangerouslySetInnerHTML={{
                __html: `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${GA_ID}');`,
              }}
            />
            <Script src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`} strategy="afterInteractive" />
          </>
        )}
        {children}
      </body>
    </html>
  );
}
