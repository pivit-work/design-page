import { useState } from 'react';
import { BrandNoticeModal, Button } from './components';
import assetUrl from './components/shared/assetUrl.js';

/**
 * BrandNoticePage — 서비스 이름 변경 «특별 안내» 창 데모 wrapper (Figma 18043:57514 · 2026-12-17).
 *
 * 사이드바 메뉴에는 없다 — 주소 `/brand-notice` 로 연다. 들어오면 창이 바로 뜨고, 맨 위 그림이 옛 로고로 먼저 보인다.
 * 잠시 뒤 WebGL 파장이 창 위에서 아래로 훑으며 그림이 새 로고로 바뀌고 그 아래 글이 띠를 따라 드러난다.
 * 닫은 뒤에는 [안내 창 다시 열기] 로 처음부터 다시 본다.
 *
 * 실제 앱(pivit-work)에서는:
 *  - 아직 이 안내를 안 본 사용자에게 로그인 뒤 한 번 `<BrandNoticeModal>` 을 띄운다
 *  - [확인] · 닫기 X 를 누르면 «봤음»을 저장하고 닫는다 — 여기서는 화면에서만 뺀다
 *  - 그림 두 장(`public/brand/`)과 문구는 소비처가 넘긴다
 */

const NOTICE = {
  eyebrow: '서비스명이',
  title: 'PALBIT 팰빗 으로 변경되었습니다.',
  lead: '오늘은 저희 서비스의 브랜드가 바뀌어 안내드립니다.\n그 동안 《PIVIT》으로 불러 주신 서비스가 앞으로는 《팰빗(PALBIT) 이라는 새 이름으로 찾아뵙게 되었습니다',
  sections: [
    {
      key: 'changed',
      title: '바뀌는 것',
      items: [
        '서비스 이름: PIVIT > PALBIT(팰빗)',
        '서비스 화면의 로고와 이름 표기도 차례로 새 브랜드로 바뀔 예정입니다',
      ],
    },
    {
      key: 'same',
      title: '그대로인 것',
      items: [
        '구성원분들의 계정, 그동안 세팅하고 입력하신 데이터는 모두 그대로 유지됩니다.',
        '쓰시는 방법도 같아서 따로 준비하시거나 바꾸실 일은 없습니다.',
        '서비스 운영사는 전과 같이 주식회사 피빗입니다',
      ],
    },
  ],
  closing:
    '접속 주소처럼 이용에 영향을 주는 변경이 생기면 미리 따로 안내드리겠습니다.\n이름은 새로워졌지만, 고객사와 함께 좋은 조직 운영을 만들어 가겠다는 마음은 그대로입니다.\n직접 써 보시며 주시는 피드백 하나하나 잘 새겨 더 나은 서비스로 보답하겠습니다.',
};

// 그림이 바뀌기 전에 보이는 옛 브랜드 글 — 🔴 확정 문구가 아니다. 이 저장소의 메뉴 · 화면(스니핏 · 타임라인 · 리포트 · OKR ·
// 원온원 · 피드백 · 평가 · 조직도 · 회의록 · 리소스)과 새 안내문의 말투에서 가져와 임시로 채웠다(2026-12-17 사용자 «일단 채워 봐»).
const NOTICE_BEFORE = {
  eyebrow: '지금까지 함께한 이름',
  title: 'PIVIT 피빗 과 함께해 주셨습니다.',
  lead: '그 동안 저희 서비스는 《PIVIT》이라는 이름으로 구성원과 조직의 하루를 함께해 왔습니다.\n기록하고, 맞추고, 돌아보는 일을 한곳에서 할 수 있도록 만들어 왔습니다.',
  sections: [
    {
      key: 'work',
      title: 'PIVIT 으로 해 온 일',
      items: [
        '스니핏 · 타임라인 · 리포트로 매일의 일을 기록하고 나눴습니다.',
        'OKR 과 리소스 투입 현황으로 팀의 목표와 일의 흐름을 맞췄습니다.',
      ],
    },
    {
      key: 'care',
      title: 'PIVIT 이 지켜 온 것',
      items: [
        '원온원 · 피드백 · 평가로 구성원의 성장을 함께 살폈습니다.',
        '조직도와 회의록까지, 조직 운영에 필요한 정보를 한곳에 모았습니다.',
        '고객사와 함께 좋은 조직 운영을 만들어 가겠다는 마음으로 만들어 왔습니다.',
      ],
    },
  ],
  closing:
    '이제 이 이름이 새롭게 바뀝니다.\n그동안 《PIVIT》을 아껴 주신 모든 분께 감사드립니다.\n잠시 뒤 새 이름을 소개해 드리겠습니다.',
};

export default function BrandNoticePage({ baseUrl }) {
  // round 가 바뀌면 창을 새로 세운다 — 그림 효과가 처음부터 다시 돈다
  const [view, setView] = useState({ open: true, round: 0 });
  const close = () => setView((v) => ({ ...v, open: false }));
  const reopen = () => setView((v) => ({ open: true, round: v.round + 1 }));

  return (
    <div className="content-area">
      <div className="broadcast-page" data-testid="brand-notice-page">
        <div className="broadcast-page-head">
          <h1 className="broadcast-page-title">특별 안내 창</h1>
          <p className="broadcast-page-desc">
            서비스 이름이 바뀌었음을 알리는 창이다. 창이 뜨면 옛 로고 그림과 옛 브랜드의 글이 먼저 보이고, 잠시 뒤 위에서 잡아당겼다 놓는 것처럼 창이 늘어났다가 무지갯빛 파장이 창 전체를 위에서 아래로 훑는다. 띠가 지나가며 그림이 새 로고로 바뀌고 그 아래 글도 새 이름의 안내로 바뀐다.
          </p>
          <div>
            <Button variant="secondary" size="sm" onClick={reopen} data-testid="brand-notice-reopen">
              안내 창 다시 열기
            </Button>
          </div>
        </div>
      </div>

      {view.open && (
        <BrandNoticeModal
          key={view.round}
          hero={{
            from: assetUrl(baseUrl, 'brand/pivit-hero.jpg'),
            to: assetUrl(baseUrl, 'brand/palbit-hero.jpg'),
            alt: 'palbit 로고',
          }}
          eyebrow={NOTICE.eyebrow}
          title={NOTICE.title}
          lead={NOTICE.lead}
          sections={NOTICE.sections}
          closing={NOTICE.closing}
          before={NOTICE_BEFORE}
          confirmLabel="확인"
          closeLabel="닫기"
          onClose={close}
        />
      )}
    </div>
  );
}
