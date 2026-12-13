import type { Lang } from "@/lib/i18n";

const LANGS: { id: Lang; label: string; short: string }[] = [
  { id: "ko", label: "한국어", short: "한" },
  { id: "en", label: "English", short: "EN" },
];

/** 언어 단추. 옛 윈도우의 한/영 표시처럼 주소창 옆에 두고, 고른 쪽이 눌려 있다. */
export default function LangSwitch({
  lang,
  onChange,
  disabled,
}: {
  lang: Lang;
  onChange: (lang: Lang) => void;
  disabled?: boolean;
}) {
  return (
    <div className="lang" role="group" aria-label="언어 / Language">
      {LANGS.map((l) => (
        <button
          key={l.id}
          type="button"
          lang={l.id}
          className={`lang-btn${lang === l.id ? " is-on" : ""}`}
          aria-pressed={lang === l.id}
          aria-label={l.label}
          disabled={disabled}
          onClick={() => onChange(l.id)}
        >
          <span className="lang-full">{l.label}</span>
          <span className="lang-short">{l.short}</span>
        </button>
      ))}
    </div>
  );
}
