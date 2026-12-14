"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toPng } from "html-to-image";
import { track } from "@/lib/analytics";
import { appointmentFromCode, newCode, type Appointment } from "@/lib/draw";
import { formatDate, formatMoney, isLang, localizeAppointment, TEXT, tr, type Lang } from "@/lib/i18n";
import { AGENCIES, DAILY_LIMIT, SPECIAL_POST_CHANCE, TIERS } from "@/lib/node-data";
import AgencySeal from "./AgencySeal";
import { Banner } from "./Banner";
import LangSwitch from "./LangSwitch";
import MakerBadge from "./MakerBadge";
import {
  IconBullet,
  IconFloppy,
  IconInfo,
  IconLink,
  IconNewDoc,
  IconOdds,
  MarkBand,
  MarkFacebook,
  MarkKakao,
  MarkShare,
  MarkX,
  Throbber,
} from "./PixelIcons";

type Phase = "idle" | "connecting" | "receiving" | "done";

type KakaoSdk = {
  isInitialized: () => boolean;
  init: (key: string) => void;
  Share: { sendDefault: (settings: Record<string, unknown>) => void };
};

declare global {
  interface Window {
    Kakao?: KakaoSdk;
  }
}

const KAKAO_KEY = process.env.NEXT_PUBLIC_KAKAO_JS_KEY;
const KAKAO_SDK = "https://t1.kakaocdn.net/kakao_js_sdk/2.7.4/kakao.min.js";

let kakaoLoading: Promise<KakaoSdk> | null = null;

/** 공유 창을 처음 열 때만 카카오 SDK를 받아 온다. */
function loadKakao(): Promise<KakaoSdk> {
  if (!KAKAO_KEY) return Promise.reject(new Error("no kakao key"));
  if (!kakaoLoading) {
    kakaoLoading = new Promise((resolve, reject) => {
      const ready = () => {
        const k = window.Kakao;
        if (!k) return reject(new Error("kakao missing"));
        if (!k.isInitialized()) k.init(KAKAO_KEY);
        resolve(k);
      };
      if (window.Kakao) return ready();
      const el = document.createElement("script");
      el.src = KAKAO_SDK;
      el.async = true;
      el.crossOrigin = "anonymous";
      el.onload = ready;
      el.onerror = () => {
        kakaoLoading = null;
        reject(new Error("kakao load failed"));
      };
      document.head.appendChild(el);
    });
  }
  return kakaoLoading;
}

const STORAGE_KEY = "node.minwon.v1";
const LANG_KEY = "node.lang";
const ROW_COUNT = 8; // 발령 통지 표에서 차례로 수신되는 줄 수

function todayKey(d = new Date()) {
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

/** 공유 링크의 발령일자(d=YYYYMMDD). 결과와 함께 날짜도 고정된다. */
function dateParam(d: Date) {
  return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
}

function parseDateParam(v: string | null | undefined): Date | null {
  if (!v || !/^\d{8}$/.test(v)) return null;
  const d = new Date(Number(v.slice(0, 4)), Number(v.slice(4, 6)) - 1, Number(v.slice(6, 8)));
  return Number.isNaN(d.getTime()) ? null : d;
}

type Stored = { date: string; used: number; lastCode: string | null; lastDate?: string };

function readStored(): Stored {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Stored;
      if (parsed.date === todayKey()) return parsed;
      return { date: todayKey(), used: 0, lastCode: parsed.lastCode ?? null, lastDate: parsed.lastDate };
    }
  } catch {
    // 저장소를 쓸 수 없으면 이번 방문 동안만 센다.
  }
  return { date: todayKey(), used: 0, lastCode: null };
}

function writeStored(s: Stored) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
  } catch {
    // 무시
  }
}

/** 이 등급과 그보다 높은 등급을 합친 확률(%). 등급표 순서가 낮은 것부터 높은 것이다. */
function topShare(tierId: string) {
  const i = TIERS.findIndex((t) => t.id === tierId);
  return TIERS.slice(i).reduce((sum, t) => sum + t.weight, 0);
}

const IMAGE_OPTIONS = { pixelRatio: 2, backgroundColor: "#ffffff" };

/** 발령 통지서 표를 PNG 데이터 주소로 그린다. 오래 걸리면 멈춘 채 두지 않고 실패로 돌린다. */
async function renderNotice(node: HTMLElement) {
  // 아이폰 사파리는 첫 그림에서 글꼴이 빠지는 일이 있어 한 번 미리 그려 둔다.
  if (/iPhone|iPad|iPod/.test(navigator.userAgent)) await toPng(node, IMAGE_OPTIONS).catch(() => {});
  return Promise.race([
    toPng(node, IMAGE_OPTIONS),
    new Promise<never>((_, reject) => window.setTimeout(() => reject(new Error("timeout")), 20000)),
  ]);
}

/** 길게 눌러 저장을 막아 두는 앱 속 브라우저(인스타그램, 페이스북, 에브리타임 등). */
function inAppBrowser() {
  const ua = navigator.userAgent;
  return {
    blocked: /Instagram|FBAN|FBAV|Line\/|everytime/i.test(ua),
    android: /Android/i.test(ua),
  };
}

function untilMidnight(now: Date) {
  const next = new Date(now);
  next.setHours(24, 0, 0, 0);
  const s = Math.max(0, Math.floor((next.getTime() - now.getTime()) / 1000));
  const hh = String(Math.floor(s / 3600)).padStart(2, "0");
  const mm = String(Math.floor((s % 3600) / 60)).padStart(2, "0");
  const ss = String(s % 60).padStart(2, "0");
  return `${hh}:${mm}:${ss}`;
}

export default function MinwonApp({
  sharedCode,
  sharedDate,
  initialLang,
}: {
  sharedCode: string | null;
  sharedDate: string | null;
  initialLang: Lang;
}) {
  const [lang, setLang] = useState<Lang>(initialLang);
  const t = TEXT[lang];
  const [phase, setPhase] = useState<Phase>(sharedCode ? "done" : "idle");
  const [drawn, setDrawn] = useState<Appointment | null>(() =>
    sharedCode ? appointmentFromCode(sharedCode) : null,
  );
  const appointment = useMemo(() => drawn && localizeAppointment(drawn, lang), [drawn, lang]);
  const [isShared, setIsShared] = useState(Boolean(sharedCode));
  const [rows, setRows] = useState(sharedCode ? ROW_COUNT : 0);
  const [progress, setProgress] = useState(0);
  const [stored, setStored] = useState<Stored>({ date: "", used: 0, lastCode: null });
  const [ready, setReady] = useState(false);
  const [status, setStatus] = useState(t.done);
  const [now, setNow] = useState<Date | null>(null);
  const [origin, setOrigin] = useState("");
  const [popupOpen, setPopupOpen] = useState(false);
  const [stamped, setStamped] = useState(Boolean(sharedCode));
  const [shareOpen, setShareOpen] = useState(false);
  const [canNativeShare, setCanNativeShare] = useState(false);
  const [savedImage, setSavedImage] = useState<string | null>(null); // 휴대폰: 길게 눌러 저장할 통지서 이미지
  const [savedFile, setSavedFile] = useState<File | null>(null); // 공유 메뉴의 '이미지 저장'으로 넘길 파일
  const [inApp, setInApp] = useState({ blocked: false, android: false });
  const [issuedOn, setIssuedOn] = useState<Date | null>(() => parseDateParam(sharedDate));
  const [live, setLive] = useState(false); // 이번 방문에서 직접 신청한 결과일 때만 수신·날인 동작을 재생한다

  const noticeRef = useRef<HTMLTableElement>(null);
  const rowRefs = useRef<(HTMLTableRowElement | null)[]>([]);
  const sealRef = useRef<HTMLSpanElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const popupButtonRef = useRef<HTMLButtonElement>(null);
  const applyButtonRef = useRef<HTMLButtonElement>(null);
  const shareFirstRef = useRef<HTMLButtonElement>(null);
  const shareReturnRef = useRef<HTMLElement | null>(null);
  const timers = useRef<number[]>([]);

  useEffect(() => {
    const s = readStored();
    setStored(s);
    setOrigin(window.location.origin);
    setNow(new Date());
    if (sharedCode) track("view_shared", { tier: appointmentFromCode(sharedCode).tier.id });
    if (!sharedCode && s.lastCode) {
      setDrawn(appointmentFromCode(s.lastCode));
      setIssuedOn(parseDateParam(s.lastDate));
      setRows(ROW_COUNT);
      setStamped(true);
      setPhase("done");
    }
    setReady(true);
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, [sharedCode]);

  // 영어 주소(/en)로 들어온 게 아니면 지난번에 고른 언어로, 고른 적이 없으면 기기 언어(initialLang)로 연다.
  useEffect(() => {
    if (window.location.pathname === "/en") return;
    let first = initialLang;
    try {
      const saved = localStorage.getItem(LANG_KEY);
      if (isLang(saved)) first = saved;
    } catch {
      // 저장소를 쓸 수 없으면 기기 언어로 둔다.
    }
    setLang(first);
    setStatus(TEXT[first].done);
  }, [initialLang]);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const changeLang = (next: Lang) => {
    if (next === lang) return;
    setLang(next);
    setStatus(TEXT[next].done);
    try {
      localStorage.setItem(LANG_KEY, next);
    } catch {
      // 무시
    }
    const url = new URL(window.location.href);
    window.history.replaceState(null, "", (next === "en" ? "/en" : "/") + url.search + url.hash);
    document.title = isShared && drawn ? TEXT[next].resultTitle(localizeAppointment(drawn, next)) : TEXT[next].siteTitle;
    track("change_language", { lang: next });
  };

  // 자정이 지나면 횟수를 되돌린다.
  useEffect(() => {
    if (now && stored.date && stored.date !== todayKey(now)) {
      const reset = { ...stored, date: todayKey(now), used: 0 };
      setStored(reset);
      writeStored(reset);
    }
  }, [now, stored]);

  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);

  useEffect(() => {
    if (popupOpen) popupButtonRef.current?.focus();
  }, [popupOpen]);

  const remaining = Math.max(0, DAILY_LIMIT - stored.used);
  const busy = phase === "connecting" || phase === "receiving";
  const exhausted = ready && remaining === 0;

  const homePath = lang === "en" ? "/en" : "/";
  const shareUrl = appointment
    ? `${origin}${homePath}?r=${appointment.code}${issuedOn ? `&d=${dateParam(issuedOn)}` : ""}`
    : `${origin}${homePath}`;

  const apply = useCallback(() => {
    if (busy || remaining === 0) return;
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];

    const code = newCode();
    const next = appointmentFromCode(code);
    const today = new Date();
    const used = { date: todayKey(), used: stored.used + 1, lastCode: code, lastDate: dateParam(today) };
    setStored(used);
    writeStored(used);
    window.history.replaceState(null, "", homePath);
    track("appoint", {
      tier: next.tier.id,
      agency: next.agency,
      rank: next.specialPost ?? next.rank,
      special_post: Boolean(next.specialPost),
      draw_count: used.used,
      from_shared: isShared,
      lang,
    });

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const connectMs = reduced ? 0 : 520;
    const rowMs = reduced ? 0 : 230;
    // 창 안의 페이지 영역이 수신 중인 줄(마지막엔 직인)을 따라 내려간다.
    const follow = (el: Element | null | undefined) =>
      window.setTimeout(() => {
        const vp = viewportRef.current;
        if (!el || !vp) return;
        const gap = el.getBoundingClientRect().bottom - vp.getBoundingClientRect().bottom + 16;
        if (gap > 0) vp.scrollBy({ top: gap });
      }, 0);

    setIsShared(false);
    setLive(true);
    setDrawn(next);
    setIssuedOn(today);
    setRows(0);
    setStamped(false);
    setProgress(0);
    setPhase("connecting");
    setStatus(t.connecting);

    const at = (ms: number, fn: () => void) => timers.current.push(window.setTimeout(fn, ms));

    at(connectMs, () => {
      setPhase("receiving");
    });
    for (let i = 1; i <= ROW_COUNT; i++) {
      at(connectMs + rowMs * i, () => {
        setRows(i);
        follow(rowRefs.current[i - 1]);
        const pct = Math.round((i / ROW_COUNT) * 100);
        setProgress(pct);
        setStatus(t.receiving(pct));
      });
    }
    const end = connectMs + rowMs * ROW_COUNT + (reduced ? 0 : 260);
    at(end, () => {
      setStamped(true);
      setPhase("done");
      follow(sealRef.current?.closest("td"));
      setStatus(
        topShare(next.tier.id) <= 10
          ? t.rareResult(tr(next.tier.label, lang), topShare(next.tier.id))
          : t.done,
      );
      if (next.specialPost) setPopupOpen(true);
    });
  }, [busy, remaining, stored.used, isShared, homePath, lang, t]);

  const saveImage = useCallback(async () => {
    if (!noticeRef.current || !appointment) return;
    setStatus(t.saving);
    try {
      const dataUrl = await renderNotice(noticeRef.current);
      track("share", { method: "save_image", content_type: "appointment", item_id: appointment.code });
      // 휴대폰(특히 카카오톡·인스타 속 브라우저)은 내려받기를 무시하므로, 이미지를 띄워 길게 눌러 저장하게 한다.
      if (window.matchMedia("(pointer: coarse)").matches) {
        setShareOpen(false);
        setSavedImage(dataUrl);
        setInApp(inAppBrowser());
        const blob = await (await fetch(dataUrl)).blob();
        const file = new File([blob], t.fileName(appointment.code), { type: "image/png" });
        setSavedFile(navigator.canShare?.({ files: [file] }) ? file : null);
        setStatus(t.holdToSave);
        return;
      }
      const a = document.createElement("a");
      a.href = dataUrl;
      a.download = t.fileName(appointment.code);
      a.click();
      setStatus(t.saved);
    } catch {
      setStatus(t.saveFailed);
    }
  }, [appointment, t]);

  const shareText = appointment ? t.shareText(appointment) : "";
  const ogImageUrl = appointment && origin ? `${shareUrl.replace(`${origin}${homePath}`, `${origin}/og`)}${lang === "en" ? "&lang=en" : ""}` : "";

  const openShare = useCallback(() => {
    if (!appointment) return;
    shareReturnRef.current = document.activeElement as HTMLElement | null;
    setShareOpen(true);
    track("open_share", { tier: appointment.tier.id });
    loadKakao().catch(() => {});
  }, [appointment]);

  const closeShare = useCallback(() => {
    setShareOpen(false);
    shareReturnRef.current?.focus();
  }, []);

  useEffect(() => {
    setCanNativeShare(typeof navigator !== "undefined" && typeof navigator.share === "function");
  }, []);

  useEffect(() => {
    if (!shareOpen) return;
    shareFirstRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeShare();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [shareOpen, closeShare]);

  const openWindow = (method: string, url: string) => {
    track("share", { method, content_type: "appointment", item_id: appointment?.code ?? "" });
    window.open(url, "_blank", "noopener,noreferrer,width=620,height=560");
  };
  const enc = encodeURIComponent;

  const shareKakao = useCallback(async () => {
    if (!appointment) return;
    try {
      const kakao = await loadKakao();
      kakao.Share.sendDefault({
        objectType: "feed",
        content: {
          title: t.kakaoTitle(appointment),
          description: `${appointment.department} · ${appointment.specialPost ?? appointment.rank} · ${t.salary} ${formatMoney(appointment.salary, lang)}`,
          imageUrl: ogImageUrl,
          imageWidth: 1200,
          imageHeight: 630,
          link: { mobileWebUrl: shareUrl, webUrl: shareUrl },
        },
        buttons: [
          { title: t.kakaoView, link: { mobileWebUrl: shareUrl, webUrl: shareUrl } },
          { title: t.kakaoTry, link: { mobileWebUrl: origin + homePath, webUrl: origin + homePath } },
        ],
      });
      track("share", { method: "kakao", content_type: "appointment", item_id: appointment.code });
      setStatus(t.kakaoOpened);
    } catch {
      setStatus(t.kakaoFailed);
    }
  }, [appointment, homePath, lang, ogImageUrl, origin, shareUrl, t]);

  const copyLink = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(`${shareText} ${shareUrl}`);
      track("share", { method: "copy_link", content_type: "appointment" });
      setStatus(t.copied);
    } catch {
      setStatus(t.copyFailed);
    }
  }, [shareText, shareUrl, t]);

  /** 휴대폰 기본 공유 창: 통지서 이미지까지 함께 넘긴다(지원하지 않으면 링크만). */
  const shareNative = useCallback(async () => {
    if (!appointment) return;
    try {
      let files: File[] | undefined;
      if (noticeRef.current) {
        const dataUrl = await renderNotice(noticeRef.current);
        const blob = await (await fetch(dataUrl)).blob();
        const file = new File([blob], t.fileName(appointment.code), { type: "image/png" });
        if (navigator.canShare?.({ files: [file] })) files = [file];
      }
      await navigator.share({ title: t.shareSubject, text: shareText, url: shareUrl, ...(files ? { files } : {}) });
      track("share", { method: "native", content_type: "appointment", item_id: appointment.code });
      setStatus(t.shared);
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      setStatus(t.shareFailed);
    }
  }, [appointment, shareText, shareUrl, t]);

  const tierStyle = useMemo(() => {
    if (!appointment || rows === 0) return undefined;
    return { background: appointment.tier.color, color: appointment.tier.ink };
  }, [appointment, rows]);

  const agencyCount = useMemo(
    () => Object.fromEntries(TIERS.map((t) => [t.id, AGENCIES.filter((a) => a.tier === t.id).length])),
    [],
  );

  const show = (i: number) => appointment !== null && rows >= i;
  const blank = <span className="blank">{t.blank}</span>;

  return (
    <div className={`desktop${busy ? " is-busy" : ""}`} lang={lang}>
      <div className="window" aria-label={t.browser}>
        <div className="titlebar">
          <span className="titlebar-text">{t.windowTitle} - {t.browser}</span>
          <span className="titlebar-buttons" aria-hidden>
            <span className="tb-btn">
              <svg width="8" height="7" viewBox="0 0 8 7" shapeRendering="crispEdges">
                <path fill="#000" d="M1 5h6v2H1z" />
              </svg>
            </span>
            <span className="tb-btn">
              <svg width="9" height="9" viewBox="0 0 9 9" shapeRendering="crispEdges">
                <path fill="#000" d="M0 0h9v2H0zM0 2h1v7H0zM8 2h1v7H8zM1 8h7v1H1z" />
              </svg>
            </span>
            <span className="tb-btn">
              <svg width="8" height="7" viewBox="0 0 8 7" shapeRendering="crispEdges">
                <path fill="#000" d="M0 0h2v1h1v1h2V1h1V0h2v1H7v1H6v1H5v1h1v1h1v1h1v1H6V6H5V5H3v1H2v1H0V6h1V5h1V4h1V3H2V2H1V1H0z" />
              </svg>
            </span>
          </span>
        </div>

        <div className="menubar" aria-hidden>
          {t.menus.map(([key, rest]) => (
            <span key={key + rest}>
              <u>{key}</u>
              {rest}
            </span>
          ))}
        </div>

        <div className="toolbar">
          <div className="toolbar-buttons">
            <button type="button" className="tool" onClick={apply} disabled={busy || exhausted}>
              <IconNewDoc />
              <span>{t.apply}</span>
            </button>
            <button type="button" className="tool" onClick={saveImage} disabled={!appointment || busy}>
              <IconFloppy />
              <span>{t.saveImage}</span>
            </button>
            <button type="button" className="tool" onClick={openShare} disabled={!appointment || busy}>
              <IconLink />
              <span>{t.shareLink}</span>
            </button>
            <a className="tool" href="#odds">
              <IconOdds />
              <span>{t.showOdds}</span>
            </a>
          </div>
          <Throbber busy={busy} />
        </div>

        <div className="addressbar">
          <label htmlFor="address">
            {t.address}(<u>D</u>)
          </label>
          <input
            id="address"
            className="field"
            readOnly
            value={origin ? shareUrl : "http://"}
            onFocus={(e) => e.currentTarget.select()}
          />
          <LangSwitch lang={lang} onChange={changeLang} disabled={busy} />
        </div>

        <div ref={viewportRef} className="viewport" aria-busy={busy}>
          <div className="page">
            <Banner sub={t.bannerSub} />

            <div className="marquee" aria-hidden>
              <div className="marquee-track">
                <span>{t.marquee(DAILY_LIMIT)}&nbsp;</span>
                <span>{t.marquee(DAILY_LIMIT)}&nbsp;</span>
              </div>
            </div>

            <div className="layout">
              <nav className="sidenav" aria-label={t.navLabel}>
                <p className="sidenav-head">{t.navHead}</p>
                <ul>
                  <li>
                    <IconBullet />
                    <a href="#apply">{t.apply}</a>
                  </li>
                  <li>
                    <IconBullet />
                    <a href="#odds">{t.navOdds}</a>
                  </li>
                  <li>
                    <IconBullet />
                    <a href="#guide">{t.guideTitle}</a>
                  </li>
                </ul>
              </nav>

              <main className="content">
                <section id="apply" aria-labelledby="apply-title">
                  <h2 id="apply-title" className="section-title">
                    {t.applyTitle}
                  </h2>

                  {isShared && appointment && (
                    <p className="shared-note">{t.sharedNote}</p>
                  )}

                  <div className="apply-row">
                    <button ref={applyButtonRef} type="button" className="big-button" onClick={apply} disabled={busy || exhausted}>
                      <IconNewDoc className="big-button-icon" />
                      {busy ? t.reviewing : exhausted ? t.closed : appointment && !isShared ? t.again : t.apply}
                    </button>
                    <div className="stamps" aria-label={t.leftLabel(remaining, DAILY_LIMIT)}>
                      {Array.from({ length: DAILY_LIMIT }, (_, i) => (
                        <span key={i} className={`stamp${ready && i < remaining ? " is-left" : ""}`} aria-hidden />
                      ))}
                      <span className="stamps-label">
                        {t.left} {ready ? remaining : "-"}/{DAILY_LIMIT}
                      </span>
                    </div>
                  </div>
                  {exhausted && now && (
                    <p className="closed-note" role="status">
                      {t.closedNote} ({t.timeLeft} <span className="num">{untilMidnight(now)}</span>)
                    </p>
                  )}
                  <table ref={noticeRef} className="notice">
                    <thead>
                      <tr>
                        <th colSpan={2} className={`notice-head${tierStyle ? "" : " is-idle"}`} style={tierStyle}>
                          <span>{t.notice}</span>
                          <span className="notice-tier">
                            {appointment && rows > 0 ? appointment.tier.label : busy ? t.tierBusy : t.tierIdle}
                          </span>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr ref={(el) => { rowRefs.current[0] = el; }} className={live && show(1) ? "row-in" : undefined}>
                        <th scope="row">{t.docNumber}</th>
                        <td>{show(1) ? appointment!.docNumber : blank}</td>
                      </tr>
                      <tr ref={(el) => { rowRefs.current[1] = el; }} className={live && show(2) ? "row-in" : undefined}>
                        <th scope="row">{t.issuedOn}</th>
                        <td>{show(2) ? (issuedOn ? formatDate(issuedOn, lang) : t.noDate) : blank}</td>
                      </tr>
                      <tr ref={(el) => { rowRefs.current[2] = el; }} className={live && show(3) ? "row-in" : undefined}>
                        <th scope="row">{t.agency}</th>
                        <td className="cell-agency">{show(3) ? appointment!.agency : blank}</td>
                      </tr>
                      <tr ref={(el) => { rowRefs.current[3] = el; }} className={live && show(4) ? "row-in" : undefined}>
                        <th scope="row">{t.department}</th>
                        <td>{show(4) ? appointment!.department : blank}</td>
                      </tr>
                      <tr ref={(el) => { rowRefs.current[4] = el; }} className={live && show(5) ? "row-in" : undefined}>
                        <th scope="row">{t.rank}</th>
                        <td className="cell-strong">
                          {show(5) ? (
                            appointment!.specialPost ? (
                              <>
                                <strong className="special">{appointment!.specialPost}</strong>{" "}
                                <span className="struck">{appointment!.rank}</span>
                              </>
                            ) : (
                              appointment!.rank
                            )
                          ) : (
                            blank
                          )}
                        </td>
                      </tr>
                      <tr ref={(el) => { rowRefs.current[5] = el; }} className={live && show(6) ? "row-in" : undefined}>
                        <th scope="row">{t.salary}</th>
                        <td className="cell-money">{show(6) ? formatMoney(appointment!.salary, lang) : blank}</td>
                      </tr>
                      <tr ref={(el) => { rowRefs.current[6] = el; }} className={live && show(7) ? "row-in" : undefined}>
                        <th scope="row">{t.allowance}</th>
                        <td>
                          {show(7) ? (
                            <ul className="allowances">
                              {appointment!.allowances.map((a) => (
                                <li key={a.name}>
                                  {a.name} <span className="num">{t.monthly(formatMoney(a.monthly, lang))}</span>
                                </li>
                              ))}
                            </ul>
                          ) : (
                            blank
                          )}
                        </td>
                      </tr>
                      <tr ref={(el) => { rowRefs.current[7] = el; }} className={live && show(8) ? "row-in" : undefined}>
                        <th scope="row">{t.special}</th>
                        <td>
                          {show(8) ? (
                            appointment!.specialPost ? t.specialYes(SPECIAL_POST_CHANCE) : t.specialNo
                          ) : (
                            blank
                          )}
                        </td>
                      </tr>
                    </tbody>
                    <tfoot>
                      <tr>
                        <td colSpan={2} className="notice-foot">
                          <p>{t.order}</p>
                          <div className="seals">
                            {appointment && (
                              <AgencySeal
                                name={appointment.agency}
                                en={appointment.agencyEn}
                                icon={appointment.agencyIcon}
                                ink={appointment.tier.stamp}
                                className={`agency-seal${stamped ? " is-stamped" : ""}${live ? " is-live" : ""}`}
                              />
                            )}
                            <p className="signatory">
                              {t.signatory}
                              <span ref={sealRef} className={`seal${stamped && appointment ? " is-stamped" : ""}${live ? " is-live" : ""}`} aria-hidden>
                                {t.stamp[0]}
                                <br />
                                {t.stamp[1]}
                              </span>
                            </p>
                          </div>
                        </td>
                      </tr>
                    </tfoot>
                  </table>

                  {appointment && phase === "done" && (
                    <p className="share-row">
                      <button type="button" className="link-button" onClick={saveImage}>
                        {t.saveRow}
                      </button>
                      <button type="button" className="link-button" onClick={openShare}>
                        {t.shareRow}
                      </button>
                    </p>
                  )}
                </section>

                <hr />

                <section id="odds" aria-labelledby="odds-title">
                  <h2 id="odds-title" className="section-title">
                    {t.oddsTitle}
                  </h2>
                  <table className="odds">
                    <caption>{t.oddsCaption}</caption>
                    <thead>
                      <tr>
                        <th scope="col">{t.oddsTier}</th>
                        <th scope="col">{t.oddsChance}</th>
                        <th scope="col">{t.oddsCount}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {TIERS.map((tier) => (
                        <tr key={tier.id}>
                          <th scope="row">
                            <span className="swatch" style={{ background: tier.color }} aria-hidden />
                            {tr(tier.label, lang)}
                          </th>
                          <td className="num">{tier.weight}%</td>
                          <td className="num">{t.count(agencyCount[tier.id])}</td>
                        </tr>
                      ))}
                      <tr>
                        <th scope="row">
                          <span className="swatch swatch-special" aria-hidden />
                          {t.special}
                        </th>
                        <td className="num">{SPECIAL_POST_CHANCE}%</td>
                        <td>{t.oddsSpecial}</td>
                      </tr>
                    </tbody>
                  </table>
                </section>

                <hr />

                <section id="guide" aria-labelledby="guide-title">
                  <h2 id="guide-title" className="section-title">
                    {t.guideTitle}
                  </h2>
                  <ol className="guide">
                    {t.guide(DAILY_LIMIT, SPECIAL_POST_CHANCE).map((line) => (
                      <li key={line}>{line}</li>
                    ))}
                  </ol>
                </section>

                <footer className="footer">
                  <p>{t.copyright}</p>
                  <p>{t.bestViewed}</p>
                  <MakerBadge label={t.madeBy} />
                </footer>
              </main>
            </div>
          </div>
        </div>

        <div className="statusbar">
          <span className="status-cell status-main" role="status" aria-live="polite">
            {status}
          </span>
          <span className="status-cell status-progress" aria-hidden>
            <span className="progress">
              {Array.from({ length: 10 }, (_, i) => (
                <span key={i} className={`progress-block${busy && progress >= (i + 1) * 10 ? " is-on" : ""}`} />
              ))}
            </span>
          </span>
          <span className="status-cell">
            {t.quota} {ready ? remaining : "-"}/{DAILY_LIMIT}
          </span>
          <span className="status-cell status-zone">{t.internet}</span>
        </div>
      </div>

      {popupOpen && appointment?.specialPost && (
        <div className="popup" role="alertdialog" aria-modal="false" aria-labelledby="popup-title" aria-describedby="popup-body">
          <div className="titlebar">
            <span id="popup-title" className="titlebar-text">
              {t.alertTitle}
            </span>
          </div>
          <div className="popup-body">
            <IconInfo />
            <p id="popup-body">
              {lang === "en" ? (
                <>
                  Congratulations!
                  <br />
                  The <strong>{appointment.agency}</strong> has given you a special post:{" "}
                  <strong className="special">{appointment.specialPost}</strong>
                </>
              ) : (
                <>
                  축하합니다!
                  <br />
                  귀하는 <strong>{appointment.agency}</strong>의
                  <br />
                  특수보직 <strong className="special">{appointment.specialPost}</strong>에 임용되었습니다.
                </>
              )}
            </p>
          </div>
          <div className="popup-actions">
            <button
              ref={popupButtonRef}
              type="button"
              className="big-button small"
              onClick={() => {
                setPopupOpen(false);
                applyButtonRef.current?.focus();
              }}
            >
              {t.ok}
            </button>
          </div>
        </div>
      )}

      {savedImage && appointment && (
        <div className="popup save-popup" role="dialog" aria-modal="false" aria-labelledby="save-title">
          <div className="titlebar">
            <span id="save-title" className="titlebar-text">
              {t.saveTitle}
            </span>
            <button type="button" className="tb-btn tb-close" onClick={() => setSavedImage(null)} aria-label={t.close}>
              <svg width="8" height="7" viewBox="0 0 8 7" shapeRendering="crispEdges" aria-hidden>
                <path fill="#000" d="M0 0h2v1h1v1h2V1h1V0h2v1H7v1H6v1H5v1h1v1h1v1h1v1H6V6H5V5H3v1H2v1H0V6h1V5h1V4h1V3H2V2H1V1H0z" />
              </svg>
            </button>
          </div>
          <div className="share-body">
            <p className="share-lead">
              {lang === "en" ? (
                <>
                  <strong>Press and hold</strong> the image below, then choose to save it to your photos.
                </>
              ) : (
                <>
                  아래 이미지를 <strong>길게 눌러</strong> &lsquo;사진에 저장&rsquo; 또는 &lsquo;이미지 저장&rsquo;을 고르세요.
                </>
              )}
            </p>
            {/* eslint-disable-next-line @next/next/no-img-element -- 방금 그린 데이터 주소라 next/image가 필요 없다 */}
            <img className="save-image" src={savedImage} alt={t.noticeAlt(appointment.agency)} />
            {savedFile && (
              <button
                type="button"
                className="big-button small share-btn save-share"
                onClick={() => navigator.share({ files: [savedFile] }).catch(() => {})}
              >
                <span>{t.saveFromMenu}</span>
                <MarkShare className="share-mark" />
              </button>
            )}
            {inApp.blocked && (
              <div className="save-help">
                <p>{inApp.android ? t.blockedAndroid : t.blockedIos}</p>
                {inApp.android && (
                  <a
                    className="big-button small save-share"
                    href={`intent://${shareUrl.replace(/^https?:\/\//, "")}#Intent;scheme=https;package=com.android.chrome;end`}
                  >
                    {t.openChrome}
                  </a>
                )}
              </div>
            )}
            <div className="popup-actions">
              <button type="button" className="big-button small" onClick={() => setSavedImage(null)}>
                {t.close}
              </button>
            </div>
          </div>
        </div>
      )}

      {shareOpen && appointment && (
        <div className="popup share-popup" role="dialog" aria-modal="false" aria-labelledby="share-title">
          <div className="titlebar">
            <span id="share-title" className="titlebar-text">
              {t.shareTitle}
            </span>
            <button type="button" className="tb-btn tb-close" onClick={closeShare} aria-label={t.close}>
              <svg width="8" height="7" viewBox="0 0 8 7" shapeRendering="crispEdges" aria-hidden>
                <path fill="#000" d="M0 0h2v1h1v1h2V1h1V0h2v1H7v1H6v1H5v1h1v1h1v1h1v1H6V6H5V5H3v1H2v1H0V6h1V5h1V4h1V3H2V2H1V1H0z" />
              </svg>
            </button>
          </div>
          <div className="share-body">
            <p className="share-lead">
              {lang === "en" ? (
                <>
                  Where should we send your <strong>{appointment.agency}</strong> notice?
                </>
              ) : (
                <>
                  <strong>{appointment.agency}</strong> 발령 통지서를 어디로 보낼까요?
                </>
              )}
            </p>
            <div className="share-grid">
              {KAKAO_KEY && (
                <button ref={shareFirstRef} type="button" className="big-button small share-btn" onClick={shareKakao}>
                  <span>{t.kakao}</span>
                  <MarkKakao className="share-mark" />
                </button>
              )}
              <button
                ref={KAKAO_KEY ? undefined : shareFirstRef}
                type="button"
                className="big-button small share-btn"
                onClick={() => openWindow("x", `https://twitter.com/intent/tweet?text=${enc(shareText)}&url=${enc(shareUrl)}`)}
              >
                <span>{t.x}</span>
                <MarkX className="share-mark" />
              </button>
              <button
                type="button"
                className="big-button small share-btn"
                onClick={() => openWindow("facebook", `https://www.facebook.com/sharer/sharer.php?u=${enc(shareUrl)}`)}
              >
                <span>{t.facebook}</span>
                <MarkFacebook className="share-mark" />
              </button>
              <button
                type="button"
                className="big-button small share-btn"
                onClick={() => openWindow("band", `https://band.us/plugin/share?body=${enc(`${shareText}\n${shareUrl}`)}&route=${enc(origin)}`)}
              >
                <span>{t.band}</span>
                <MarkBand className="share-mark" />
              </button>
              <button type="button" className="big-button small share-btn" onClick={copyLink}>
                <span>{t.copyLink}</span>
                <IconLink className="share-mark" />
              </button>
              <button type="button" className="big-button small share-btn" onClick={saveImage}>
                <span>{t.saveImage}</span>
                <IconFloppy className="share-mark" />
              </button>
              {canNativeShare && (
                <button type="button" className="big-button small share-btn share-wide" onClick={shareNative}>
                  <span>{t.otherApps}</span>
                  <MarkShare className="share-mark" />
                </button>
              )}
            </div>
            <p className="share-note">{t.shareNote}</p>
          </div>
        </div>
      )}
    </div>
  );
}
