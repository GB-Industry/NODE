// 제작사 GB INDUSTRIES 배지. 옛 홈페이지 맨 아래에 붙던 작은 단추 모양 배너.
// 로고는 손그림 원본의 한붓 선을 그대로 따라 그린 것이라 모양을 바꾸지 않는다.

export default function MakerBadge({ label }: { label: string }) {
  return (
    <p className="maker">
      <span className="maker-label">{label}</span>
      <span className="maker-badge">
        <svg className="maker-mark" width="20" height="32" viewBox="205 105 305 490" aria-hidden>
          <path
            fill="none"
            stroke="#000"
            strokeWidth="30"
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M456 154C436 137 412 129 389 131C350 140 305 164 275 190C246 220 237 258 236 300C236 345 250 372 278 393C300 411 328 421 358 422C410 420 478 394 482 350C478 315 420 296 374 296C362 296 360 303 360 316L344 568C390 570 474 566 484 521C476 488 440 485 400 480C380 477 362 474 344 474C300 476 258 496 229 524"
          />
        </svg>
        <span className="maker-name" lang="en">
          GB INDUSTRIES
        </span>
      </span>
    </p>
  );
}
