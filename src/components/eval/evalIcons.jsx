/**
 * eval 캔버스 공용 인라인 SVG 아이콘 세트.
 *
 * design-page 는 이모지 글리프가 아니라 인라인 SVG(currentColor·size prop) 로 아이콘을
 * 표현한다. 기존 EvalCycleWizard 의 로컬 아이콘(svgProps 패턴, Feather 계열 stroke 글리프)
 * 을 공용 모듈로 승격해 전 eval 캔버스가 이모지 대신 재사용한다.
 *
 * 규약: viewBox 0 0 24 24, fill none, stroke currentColor, strokeWidth 2, round cap/join,
 * aria-hidden. 크기·색은 size / color(currentColor 상속) 로 맞춘다.
 * 두 곳 이상 쓰는 그림은 design-page `shared/lineIcons.jsx` 한 벌을 부른다(PW-1011).
 */
import {
  AlertTriangleGlyph,
  ArrowRightGlyph,
  ChatGlyph,
  CheckCircleGlyph,
  ChevronDownGlyph,
  ChevronLeftGlyph,
  ChevronRightGlyph,
  ChevronUpGlyph,
  DownloadGlyph,
  TrashGlyph,
  EyeGlyph,
  FileTextGlyph,
  InfoGlyph,
  LockGlyph,
  MailGlyph,
  MoreGlyph,
  PaperclipGlyph,
  UsersGlyph,
} from '../shared/lineIcons.jsx';

/** `svgProps` 가 주던 style — 공용 아이콘에도 똑같이 넘긴다. */
const GLYPH_STYLE = { verticalAlign: 'middle', flexShrink: 0 };

export function svgProps(size) {
  return {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    'aria-hidden': true,
    style: { verticalAlign: 'middle', flexShrink: 0 },
  };
}

// 📈 등급 추이 — 우상향 라인.
export function TrendIcon({ size = 16 }) {
  return (
    <svg {...svgProps(size)}>
      <polyline points="23 6 13.5 15.5 8.5 10.5 1 18" />
      <polyline points="17 6 23 6 23 12" />
    </svg>
  );
}

// 🎯 목표/OKR — 과녁.
export function TargetIcon({ size = 16 }) {
  return (
    <svg {...svgProps(size)}>
      <circle cx="12" cy="12" r="10" />
      <circle cx="12" cy="12" r="6" />
      <circle cx="12" cy="12" r="2" />
    </svg>
  );
}

// 💬 피드백/코멘트 — 말풍선.
export function ChatIcon({ size = 16 }) {
  return <ChatGlyph size={size} style={GLYPH_STYLE} />;
}

// 📝 스니핏/기록 — 문서.
export function NoteIcon({ size = 16 }) {
  return <FileTextGlyph size={size} style={GLYPH_STYLE} />;
}

// 🤝/👥 1:1·인원 — 두 사람.
export function UsersIcon({ size = 16 }) {
  return <UsersGlyph size={size} style={GLYPH_STYLE} />;
}

// ✨/✦ AI — 스파클.
export function SparkleIcon({ size = 16 }) {
  return (
    <svg {...svgProps(size)}>
      <path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z" />
    </svg>
  );
}

// 📎 AI 초안 출처 배지 (PW-1844 · 시안 SourceBadge 의 클립).
export function PaperclipIcon({ size = 16 }) {
  return <PaperclipGlyph size={size} style={GLYPH_STYLE} />;
}

// ℹ️/ⓘ 정보 — info 원.
export function InfoIcon({ size = 16 }) {
  return <InfoGlyph size={size} style={GLYPH_STYLE} />;
}

// ✅/✓ 완료 — check 원.
export function CheckCircleIcon({ size = 16 }) {
  return <CheckCircleGlyph size={size} style={GLYPH_STYLE} />;
}

// → 다음 화면으로 — 화살표 (PW-1464 셀프 리뷰 완료 화면 「동료 리뷰 작성하기」).
export function ArrowRightIcon({ size = 16 }) {
  return <ArrowRightGlyph size={size} style={GLYPH_STYLE} />;
}

// ↑ ↓ 올라감·내려감 — 화살표 (PW-2691 캘리브레이션 결과 «상향 조정»·«하향 조정» 이름 앞). 색은 감싸는 요소의 color.
export function ArrowUpIcon({ size = 16 }) {
  return (
    <svg {...svgProps(size)}>
      <path d="M12 19V5M5 12l7-7 7 7" />
    </svg>
  );
}
export function ArrowDownIcon({ size = 16 }) {
  return (
    <svg {...svgProps(size)}>
      <path d="M12 5v14M5 12l7 7 7-7" />
    </svg>
  );
}

// ⋯ 더 보기 — 점 셋 (PW-1922 리포트 검수 줄 메뉴).
export function MoreIcon({ size = 16 }) {
  return <MoreGlyph size={size} style={GLYPH_STYLE} />;
}

// ⚠️/🚨 경고 — 삼각형.
export function AlertIcon({ size = 16 }) {
  return <AlertTriangleGlyph size={size} style={GLYPH_STYLE} />;
}

// 👁 공개 — 눈.
export function EyeIcon({ size = 16 }) {
  return <EyeGlyph size={size} style={GLYPH_STYLE} />;
}

// 🔒 비공개/기밀 — 자물쇠.
export function LockIcon({ size = 16 }) {
  return <LockGlyph size={size} style={GLYPH_STYLE} />;
}

// 🔄 재개/전환 — 순환 화살표.
export function RefreshIcon({ size = 16 }) {
  return (
    <svg {...svgProps(size)}>
      <polyline points="23 4 23 10 17 10" />
      <polyline points="1 20 1 14 7 14" />
      <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
    </svg>
  );
}

// 🏷️ 태그 — tag.
export function TagIcon({ size = 16 }) {
  return (
    <svg {...svgProps(size)}>
      <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
      <line x1="7" y1="7" x2="7.01" y2="7" />
    </svg>
  );
}

// 📅 날짜/기간 — 달력.
export function CalendarIcon({ size = 16 }) {
  return (
    <svg {...svgProps(size)}>
      <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
      <line x1="16" y1="2" x2="16" y2="6" />
      <line x1="8" y1="2" x2="8" y2="6" />
      <line x1="3" y1="10" x2="21" y2="10" />
    </svg>
  );
}

// ⏰ 시간/과거 — 시계.
export function ClockIcon({ size = 16 }) {
  return (
    <svg {...svgProps(size)}>
      <circle cx="12" cy="12" r="10" />
      <polyline points="12 6 12 12 16 14" />
    </svg>
  );
}

// 🌱/🌿 수습·휴직 — 새싹.
export function LeafIcon({ size = 16 }) {
  return (
    <svg {...svgProps(size)}>
      <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10z" />
      <path d="M2 21c0-3 1.85-5.36 5.08-6" />
    </svg>
  );
}

// 🛑 비상 정지 — 팔각형.
export function StopIcon({ size = 16 }) {
  return (
    <svg {...svgProps(size)}>
      <polygon points="7.86 2 16.14 2 22 7.86 22 16.14 16.14 22 7.86 22 2 16.14 2 7.86 7.86 2" />
      <line x1="15" y1="9" x2="9" y2="15" />
      <line x1="9" y1="9" x2="15" y2="15" />
    </svg>
  );
}

// ⏸ 일시 중단 — pause.
export function PauseIcon({ size = 16 }) {
  return (
    <svg {...svgProps(size)}>
      <rect x="6" y="4" width="4" height="16" rx="1" />
      <rect x="14" y="4" width="4" height="16" rx="1" />
    </svg>
  );
}

// ↩ 사이클 회수 — undo (PW-2063). lucide `undo-2` 와 같은 획.
export function UndoIcon({ size = 16 }) {
  return (
    <svg {...svgProps(size)}>
      <path d="M9 14 4 9l5-5" />
      <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
    </svg>
  );
}

// 🗑 사이클 삭제 — trash (PW-2085). 그림은 공용 `TrashGlyph` 한 벌이다(구성원 관리와 같다).
export function TrashIcon({ size = 16 }) {
  return <TrashGlyph size={size} style={GLYPH_STYLE} />;
}

// ⏵ 재개 — play.
export function PlayIcon({ size = 16 }) {
  return (
    <svg {...svgProps(size)}>
      <polygon points="6 4 20 12 6 20 6 4" />
    </svg>
  );
}

// ⚡ 프리즈/강조 — 번개.
export function ZapIcon({ size = 16 }) {
  return (
    <svg {...svgProps(size)}>
      <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
    </svg>
  );
}

// 📥 CSV 내보내기 — download.
export function DownloadIcon({ size = 16 }) {
  return <DownloadGlyph size={size} style={GLYPH_STYLE} />;
}

// 📩 요청/수신 — 봉투.
export function MailIcon({ size = 16 }) {
  return <MailGlyph size={size} style={GLYPH_STYLE} />;
}

// 📋 목록/리포트 — 클립보드.
export function ClipboardIcon({ size = 16 }) {
  return (
    <svg {...svgProps(size)}>
      <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
      <rect x="8" y="2" width="8" height="4" rx="1" ry="1" />
    </svg>
  );
}

// 🤖 AI 데이터 — cpu.
export function CpuIcon({ size = 16 }) {
  return (
    <svg {...svgProps(size)}>
      <rect x="4" y="4" width="16" height="16" rx="2" />
      <rect x="9" y="9" width="6" height="6" />
      <line x1="9" y1="1" x2="9" y2="4" />
      <line x1="15" y1="1" x2="15" y2="4" />
      <line x1="9" y1="20" x2="9" y2="23" />
      <line x1="15" y1="20" x2="15" y2="23" />
      <line x1="20" y1="9" x2="23" y2="9" />
      <line x1="20" y1="14" x2="23" y2="14" />
      <line x1="1" y1="9" x2="4" y2="9" />
      <line x1="1" y1="14" x2="4" y2="14" />
    </svg>
  );
}

// ◀ 되돌아가기 — 왼쪽 꺾쇠. 「단계 목록으로」 같은 되돌아가는 버튼 앞에 선다(PW-585).
export function ChevronLeftIcon({ size = 16 }) {
  return <ChevronLeftGlyph size={size} style={GLYPH_STYLE} />;
}

// ▶ 접힘/펼침 — 오른쪽 꺾쇠. 펼치면 부모가 90° 돌린다(리더 정책 §6.3.0 · PW-561).
export function ChevronRightIcon({ size = 16 }) {
  return <ChevronRightGlyph size={size} style={GLYPH_STYLE} />;
}

// ▲▼ 위원회가 등급을 올렸다·내렸다 — 위·아래 꺾쇠. 글자 앞 기호 대신 쓴다(PW-1047).
export function ChevronUpIcon({ size = 16 }) {
  return <ChevronUpGlyph size={size} style={GLYPH_STYLE} />;
}
export function ChevronDownIcon({ size = 16 }) {
  return <ChevronDownGlyph size={size} style={GLYPH_STYLE} />;
}

/** 확성기(안내 띠) — 디자이너 아이콘 `announcement-02` 의 채운 그림(Figma 17023:21902). 다른 그림과 달리 선이 아니라 면이다. */
export function AnnouncementIcon({ size = 24 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M9 15.4996H6.5C6.11474 15.4996 5.73887 15.4597 5.37597 15.3844L6.54492 20.0562C6.5936 20.251 6.60436 20.2917 6.61425 20.3209C6.74221 20.6986 7.08297 20.9642 7.48047 20.9967C7.51118 20.9992 7.55391 20.9996 7.7539 20.9996C8.00589 20.9996 8.06066 20.9992 8.09668 20.9957C8.57259 20.9495 8.94895 20.5722 8.99511 20.0963C8.99859 20.0603 9 20.0051 9 19.7535V15.4996ZM21 9.9996C20.9998 8.97483 20.3825 8.09542 19.5 7.70956V12.2896C20.3825 11.9037 21 11.0244 21 9.9996ZM3 9.9996C3 11.9326 4.567 13.4996 6.5 13.4996H9V6.4996H6.5C4.56713 6.4996 3.00021 8.06679 3 9.9996ZM17.5 5.12655C17.5 4.58686 17.4989 4.24219 17.4795 3.99765C17.4775 3.97323 17.4728 3.95168 17.4707 3.93222C17.4475 3.94179 17.4199 3.9508 17.3896 3.96444C17.1494 4.07282 16.8241 4.24905 16.3232 4.52206C14.8508 5.32474 12.8498 6.24448 11 6.45468V13.5445C12.8498 13.7547 14.8508 14.6754 16.3232 15.4781C16.824 15.7511 17.1495 15.9274 17.3896 16.0357C17.4197 16.0493 17.4476 16.0574 17.4707 16.067C17.4728 16.0476 17.4776 16.0258 17.4795 16.0016C17.4989 15.757 17.5 15.413 17.5 14.8736V5.12655ZM19.5 5.61191C21.5038 6.06664 22.9998 7.85822 23 9.9996C23 12.141 21.5038 13.9314 19.5 14.3863V14.8736C19.5 15.3782 19.5009 15.8179 19.4736 16.1607C19.4485 16.4764 19.3907 16.914 19.127 17.2828C18.7909 17.7525 18.3164 18.0339 17.7432 18.1041C17.2854 18.1602 16.8598 17.9909 16.5674 17.859C16.2418 17.7121 15.8367 17.491 15.3652 17.234C13.9714 16.4742 12.3628 15.7689 11 15.5621V19.7535C11 19.9587 11.0015 20.133 10.9863 20.2896C10.8478 21.7174 9.71771 22.8473 8.29004 22.9859C8.13347 23.0011 7.95907 22.9996 7.7539 22.9996C7.58978 22.9996 7.44929 23.0006 7.31738 22.9898C6.12488 22.8923 5.10357 22.0957 4.71972 20.9625C4.67728 20.8372 4.64428 20.7007 4.60449 20.5416L3.03711 14.2711C1.79488 13.2627 0.999998 11.7243 0.999997 9.9996C1.00021 6.96222 3.46256 4.4996 6.5 4.4996H10.25C11.741 4.4996 13.7054 3.67099 15.3652 2.7662C15.8367 2.50917 16.2418 2.28812 16.5674 2.1412C16.8232 2.02578 17.181 1.88107 17.5732 1.88437L17.7432 1.89511L17.9531 1.93222C18.4326 2.03955 18.8329 2.30633 19.127 2.71737C19.3907 3.08624 19.4485 3.52383 19.4736 3.83944C19.5009 4.18228 19.5 4.62196 19.5 5.12655V5.61191Z" fill="currentColor" />
    </svg>
  );
}
