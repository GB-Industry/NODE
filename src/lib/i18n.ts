import { formatManwon, type Appointment } from "./draw";
import { DATA_EN } from "./node-data-en";

// 한국어·영어 화면 문구. 뽑기와 기록은 늘 한국어 데이터로 하고, 보여 줄 때만 옮긴다.

export type Lang = "ko" | "en";

export function isLang(v: unknown): v is Lang {
  return v === "ko" || v === "en";
}

/**
 * 기기가 보낸 Accept-Language로 첫 화면 언어를 고른다. 목록 어디든 한국어가 있으면 한국어,
 * 없으면 영어. 값을 보내지 않는 검색 로봇에게는 기본인 한국어를 보여 준다.
 */
export function langFromHeader(header: string | null): Lang {
  const tags = (header ?? "").split(",").map((x) => x.split(";")[0].trim().toLowerCase()).filter((x) => x && x !== "*");
  return tags.length === 0 || tags.some((x) => x === "ko" || x.startsWith("ko-")) ? "ko" : "en";
}

/** node-data.ts의 문구를 고른 언어로. 번역이 없으면 한국어 그대로. */
export function tr(text: string, lang: Lang) {
  return lang === "en" ? (DATA_EN[text] ?? text) : text;
}

export function localizeAppointment(a: Appointment, lang: Lang): Appointment {
  if (lang === "ko") return a;
  return {
    ...a,
    docNumber: a.docNumber.replace(/인사 제(\d+)호/, "HR No. $1"),
    tier: { ...a.tier, label: tr(a.tier.label, lang) },
    agency: tr(a.agency, lang),
    department: tr(a.department, lang),
    rank: tr(a.rank, lang),
    specialPost: a.specialPost && tr(a.specialPost, lang),
    allowances: a.allowances.map((x) => ({ ...x, name: tr(x.name, lang) })),
  };
}

/** 만원 단위 금액. 영어는 달러로, 실제 환율 대신 1달러 = 1,000원(1만원 = 10달러)으로 고정한다. */
export function formatMoney(manwon: number, lang: Lang) {
  return lang === "en" ? `$${(manwon * 10).toLocaleString("en-US")}` : formatManwon(manwon);
}

export function formatDate(d: Date, lang: Lang) {
  if (lang === "en") return d.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
  return `${d.getFullYear()}. ${d.getMonth() + 1}. ${d.getDate()}.`;
}

const ko = {
  // 페이지 정보
  siteTitle: "NODE 국가개발고용기구 · National Organization for Development & Employment",
  siteName: "NODE 국가개발고용기구",
  siteDescription:
    "은하간 실종천체 수색본부부터 인공지능 정서상담재단까지. 미래에 생길지도 모를 국가기관의 부서·직급·연봉을 무작위로 발령받아 보세요. 하루 5회 신청 가능.",
  ogDescription: "국가 고용 발전과 인재 개발을 총괄하는 NODE 국가개발고용기구. 오늘 당신은 어느 기관으로 발령될까요?",
  resultTitle: (a: Appointment) => `${a.agency} ${a.department} ${a.specialPost ?? a.rank} 발령 · NODE`,
  resultDescription: (a: Appointment) =>
    `${a.tier.label} 기관, 연봉 ${a.salary.toLocaleString("ko-KR")}만원. 나도 NODE 국가개발고용기구에서 발령받아 보기.`,

  // 탐색기 창
  browser: "NODE 웹탐색기",
  windowTitle: "NODE 국가개발고용기구 - 발령 민원실",
  menus: [
    ["파", "일(F)"],
    ["편", "집(E)"],
    ["보", "기(V)"],
    ["즐", "겨찾기(A)"],
    ["도", "구(T)"],
    ["도", "움말(H)"],
  ],
  address: "주소",
  internet: "인터넷",
  quota: "민원",
  close: "닫기",
  ok: "확인",

  // 배너와 메뉴
  bannerSub: "국가개발고용기구 · 국가 고용 발전과 인재 개발을 총괄하는 기구",
  marquee: (limit: number) =>
    `금일 민원실 정상 운영 중 | 발령은 무작위로 결정되며 이의신청은 받지 않습니다 | 1인 1일 ${limit}회 신청 가능 | 특수보직 임용 시 별도 통보 | 본 기구 및 모든 소속 기관은 가상의 기관입니다 |`,
  navLabel: "민원실 안내",
  navHead: "민원 메뉴",
  apply: "발령 신청",
  saveImage: "이미지 저장",
  shareLink: "링크 공유",
  showOdds: "확률 공개",
  navOdds: "등급별 발령 확률",
  guideTitle: "민원 안내",

  // 신청
  applyTitle: "인사발령 통지",
  sharedNote: "공유받은 발령 통지서를 열람하고 있습니다. 아래 단추로 본인의 발령을 신청할 수 있습니다.",
  reviewing: "심사중...",
  closed: "금일 업무 종료",
  again: "다시 신청",
  left: "잔여",
  leftLabel: (left: number, limit: number) => `금일 잔여 민원 ${left}회 / ${limit}회`,
  closedNote: "금일 민원 접수가 마감되었습니다. 민원실은 자정에 다시 열립니다.",
  timeLeft: "남은 시간",

  // 통지서
  notice: "인사발령 통지서",
  tierBusy: "심사중",
  tierIdle: "접수대기",
  blank: "접수 대기",
  docNumber: "문서번호",
  issuedOn: "발령일자",
  noDate: "일자 미기재",
  agency: "소속기관",
  department: "부서",
  rank: "직급",
  salary: "연봉",
  allowance: "수당",
  monthly: (money: string) => `월 ${money}`,
  special: "특수보직",
  specialYes: (chance: number) => `임용 (확률 ${chance}%)`,
  specialNo: "해당 없음",
  order: "위 사람을 상기와 같이 발령함.",
  signatory: "NODE 국가개발고용기구장",
  stamp: ["기구", "장인"],
  saveRow: "[발령 통지서 이미지로 저장]",
  shareRow: "[친구에게 발령 소식 알리기]",

  // 확률표와 안내
  oddsTitle: "등급별 발령 확률 공개",
  oddsCaption: "등급 명칭과 확률은 잠정치이며, 바뀌면 이 표에 바로 반영됩니다.",
  oddsTier: "등급",
  oddsChance: "발령 확률",
  oddsCount: "소속 기관 수",
  count: (n: number) => `${n}곳`,
  oddsSpecial: "등급과 별도 추첨",
  guide: (limit: number, chance: number) => [
    `발령 신청은 1인 1일 ${limit}회까지 가능하며, 매일 자정에 초기화됩니다.`,
    "소속 기관, 부서, 직급, 연봉은 전부 무작위로 결정되며 이의신청은 접수하지 않습니다.",
    `특수보직은 등급과 관계없이 ${chance}% 확률로 임용되며, 임용 시 별도 통보됩니다.`,
    "NODE 및 모든 소속 기관은 실존하지 않는 가상의 기관이며, 실제 정부기관과 관계가 없습니다.",
  ],
  copyright: "Copyright ⓒ 2026 NODE 국가개발고용기구. All rights reserved.",
  bestViewed: "본 홈페이지는 800×600 해상도, NODE 웹탐색기 4.0 이상에 최적화되어 있습니다.",
  madeBy: "제작",

  // 상태 표시줄
  done: "완료",
  connecting: "node.local 민원 서버에 연결하는 중...",
  receiving: (pct: number) => `발령 통지 문서 수신 중... (${pct}%)`,
  rareResult: (tier: string, top: number) => `${tier} 기관 발령! 상위 ${top}%에 해당하는 발령입니다.`,
  saving: "이미지로 저장하는 중...",
  holdToSave: "이미지를 길게 눌러 저장해 주세요.",
  saved: "발령 통지서를 이미지로 저장했습니다.",
  saveFailed: "이미지를 만들지 못했습니다. 화면을 캡처해 공유해 주세요.",
  kakaoOpened: "카카오톡 공유 창을 열었습니다.",
  kakaoFailed: "카카오톡 공유를 불러오지 못했습니다. 링크 복사로 공유해 주세요.",
  copied: "발령 통지 주소를 클립보드에 복사했습니다.",
  copyFailed: "복사하지 못했습니다. 주소창의 주소를 직접 복사해 주세요.",
  shared: "공유를 마쳤습니다.",
  shareFailed: "공유하지 못했습니다. 링크 복사로 공유해 주세요.",

  // 공유와 저장 창
  fileName: (code: string) => `NODE_발령통지_${code}.png`,
  shareText: (a: Appointment) =>
    `나는 ${a.agency} ${a.department} ${a.specialPost ?? a.rank}(으)로 발령받았습니다. 당신은 어느 기관으로?`,
  shareSubject: "NODE 인사발령 통지",
  kakaoTitle: (a: Appointment) => `${a.agency} 발령 통지`,
  kakaoView: "통지서 보기",
  kakaoTry: "나도 발령받기",
  alertTitle: "NODE 알림",
  saveTitle: "발령 통지서 저장",
  noticeAlt: (agency: string) => `${agency} 발령 통지서`,
  saveFromMenu: "공유 메뉴에서 ‘이미지 저장’",
  blockedAndroid:
    "길게 눌러도 아무것도 안 뜨면 이 앱이 저장을 막아 둔 것입니다. 아래 단추로 크롬에서 열어 저장하거나, 이 화면을 캡처해 주세요.",
  blockedIos:
    "길게 눌러도 아무것도 안 뜨면 이 앱이 저장을 막아 둔 것입니다. 오른쪽 위 ⋯ 메뉴에서 '외부 브라우저로 열기'를 누르거나, 이 화면을 캡처해 주세요.",
  openChrome: "크롬으로 열기",
  shareTitle: "발령 소식 알리기",
  kakao: "카카오톡",
  x: "X (트위터)",
  facebook: "페이스북",
  band: "네이버 밴드",
  copyLink: "링크 복사 (인스타)",
  otherApps: "다른 앱으로 보내기 (이미지 포함)",
  shareNote: "인스타그램은 ‘이미지 저장’ 후 스토리·게시물로 올려 주세요.",

  // 링크 미리보기 이미지
  ogTitle: "오늘 당신은 어느 기관으로 발령될까요?",
  ogDept: "미래 국가기관 무작위 인사발령",
  ogSpecial: "특수보직 임용",
};

const en: typeof ko = {
  siteTitle: "NODE · National Organization for Development & Employment",
  siteName: "NODE",
  siteDescription:
    "From the Missing Planets Search HQ to the AI Emotional Support Foundation: get randomly appointed to a government agency that might exist someday. Department, rank and salary included. 5 tries a day.",
  ogDescription: "Which government agency of the future will you be assigned to today?",
  resultTitle: (a) => `${a.specialPost ?? a.rank}, ${a.agency} · NODE`,
  resultDescription: (a) =>
    `${a.department}. ${a.tier.label}, ${formatMoney(a.salary, "en")} a year. Get your own appointment at NODE.`,

  browser: "NODE Web Explorer",
  windowTitle: "NODE - Appointments Office",
  menus: [
    ["F", "ile"],
    ["E", "dit"],
    ["V", "iew"],
    ["F", "avorites"],
    ["T", "ools"],
    ["H", "elp"],
  ],
  address: "Address",
  internet: "Internet",
  quota: "Tries",
  close: "Close",
  ok: "OK",

  bannerSub: "The agency in charge of national employment and talent development",
  marquee: (limit) =>
    `The office is open today | Appointments are random and appeals are not accepted | ${limit} applications per person per day | Special posts are announced separately | NODE and all of its agencies are fictional |`,
  navLabel: "Office guide",
  navHead: "Services",
  apply: "Apply",
  saveImage: "Save Image",
  shareLink: "Share",
  showOdds: "Odds",
  navOdds: "Odds by tier",
  guideTitle: "Office Rules",

  applyTitle: "Notice of Appointment",
  sharedNote: "You are viewing an appointment someone shared with you. Press the button below to apply for your own.",
  reviewing: "Reviewing...",
  closed: "Closed today",
  again: "Apply Again",
  left: "Left",
  leftLabel: (left, limit) => `${left} of ${limit} applications left today`,
  closedNote: "Applications are closed for today. The office reopens at midnight.",
  timeLeft: "Time left",

  notice: "Notice of Appointment",
  tierBusy: "In review",
  tierIdle: "Waiting",
  blank: "Waiting",
  docNumber: "Doc. No.",
  issuedOn: "Date",
  noDate: "Not dated",
  agency: "Agency",
  department: "Dept.",
  rank: "Rank",
  salary: "Salary",
  allowance: "Extras",
  monthly: (money) => `${money}/mo`,
  special: "Special post",
  specialYes: (chance) => `Appointed (${chance}% chance)`,
  specialNo: "None",
  order: "You are hereby appointed as stated above.",
  signatory: "Head of NODE",
  stamp: ["NO", "DE"],
  saveRow: "[Save this notice as an image]",
  shareRow: "[Tell your friends]",

  oddsTitle: "Odds by Tier",
  oddsCaption: "Tier names and odds are provisional. Any change shows up in this table right away.",
  oddsTier: "Tier",
  oddsChance: "Odds",
  oddsCount: "Agencies",
  count: (n) => `${n}`,
  oddsSpecial: "Drawn separately",
  guide: (limit, chance) => [
    `Each person may apply up to ${limit} times a day. The count resets at midnight.`,
    "Agency, department, rank and salary are all decided at random. Appeals are not accepted.",
    `Special posts are given at a ${chance}% chance regardless of tier and are announced separately.`,
    "NODE and all of its agencies are fictional and have no connection to any real government body.",
  ],
  copyright: "Copyright ⓒ 2026 NODE. All rights reserved.",
  bestViewed: "Best viewed at 800×600 with NODE Web Explorer 4.0 or later.",
  madeBy: "Made by",

  done: "Done",
  connecting: "Connecting to node.local...",
  receiving: (pct) => `Receiving your notice... (${pct}%)`,
  rareResult: (tier, top) => `${tier} agency! That's a top ${top}% appointment.`,
  saving: "Saving as an image...",
  holdToSave: "Press and hold the image to save it.",
  saved: "Your notice was saved as an image.",
  saveFailed: "Couldn't create the image. Please take a screenshot instead.",
  kakaoOpened: "Opened KakaoTalk sharing.",
  kakaoFailed: "Couldn't load KakaoTalk sharing. Please copy the link instead.",
  copied: "Link copied to the clipboard.",
  copyFailed: "Couldn't copy. Please copy the link from the address bar.",
  shared: "Shared.",
  shareFailed: "Couldn't share. Please copy the link instead.",

  fileName: (code) => `NODE_appointment_${code}.png`,
  shareText: (a) =>
    `I've been appointed ${a.specialPost ?? a.rank} at the ${a.agency} (${a.department}). Which agency will you get?`,
  shareSubject: "NODE Notice of Appointment",
  kakaoTitle: (a) => a.agency,
  kakaoView: "View notice",
  kakaoTry: "Get appointed",
  alertTitle: "NODE Alert",
  saveTitle: "Save Notice",
  noticeAlt: (agency) => `Notice of appointment, ${agency}`,
  saveFromMenu: "Save from the share menu",
  blockedAndroid:
    "If nothing happens when you press and hold, this app blocks saving. Open the page in Chrome with the button below, or take a screenshot.",
  blockedIos:
    "If nothing happens when you press and hold, this app blocks saving. Open the ⋯ menu at the top right and choose to open in your browser, or take a screenshot.",
  openChrome: "Open in Chrome",
  shareTitle: "Share Your Appointment",
  kakao: "KakaoTalk",
  x: "X (Twitter)",
  facebook: "Facebook",
  band: "Naver Band",
  copyLink: "Copy Link",
  otherApps: "Send to another app (with image)",
  shareNote: "For Instagram, use ‘Save Image’ and post it to your story or feed.",

  ogTitle: "Which agency will you be assigned to today?",
  ogDept: "Random appointments to the government of the future",
  ogSpecial: "Special post",
};

export const TEXT: Record<Lang, typeof ko> = { ko, en };
