import type { Metadata } from "next";
import MinwonApp from "@/components/MinwonApp";
import { appointmentFromCode, isValidCode } from "@/lib/draw";
import { isLang, localizeAppointment, TEXT, type Lang } from "@/lib/i18n";

type Props = { searchParams: Promise<{ r?: string; d?: string; lang?: string }> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const { r, d, lang: rawLang } = await searchParams;
  const lang: Lang = isLang(rawLang) ? rawLang : "ko";
  const t = TEXT[lang];
  const canonical = lang === "en" ? "/en" : "/";
  const locale = lang === "en" ? "en_US" : "ko_KR";
  if (!isValidCode(r)) {
    const alternates = { canonical, languages: { ko: "/", en: "/en", "x-default": "/" } };
    if (lang === "ko") return { alternates };
    const images = [{ url: "/og?lang=en", width: 1200, height: 630 }];
    return {
      title: t.siteTitle,
      description: t.siteDescription,
      openGraph: { title: t.siteTitle, description: t.ogDescription, locale, type: "website", images },
      twitter: { card: "summary_large_image", images },
      alternates,
    };
  }
  const ogImage = `/og?r=${r}${d && /^\d{8}$/.test(d) ? `&d=${d}` : ""}${lang === "en" ? "&lang=en" : ""}`;
  const a = localizeAppointment(appointmentFromCode(r), lang);
  const title = t.resultTitle(a);
  const description = t.resultDescription(a);
  return {
    title,
    description,
    openGraph: { title, description, locale, type: "website", images: [{ url: ogImage, width: 1200, height: 630 }] },
    twitter: { card: "summary_large_image", title, description, images: [ogImage] },
    robots: { index: false, follow: true },
    alternates: { canonical },
  };
}

export default async function Page({ searchParams }: Props) {
  const { r, d, lang } = await searchParams;
  const valid = isValidCode(r);
  return (
    <MinwonApp
      sharedCode={valid ? r : null}
      sharedDate={valid && d && /^\d{8}$/.test(d) ? d : null}
      initialLang={isLang(lang) ? lang : "ko"}
    />
  );
}
