import Avatar from './Avatar.jsx';

/**
 * PersonPickRow — 사람 고르는 목록의 «사람 한 줄» (PW-3375). 디자이너 모양을 꺼낸 부품이다.
 *
 * 사람을 고르는 목록이 화면마다 따로 그려져 사람 원 크기(22·24·없음)·줄 높이·고른 표시가 제각각이었다
 * (결재선·참조 더하기·부재 창·메시지 받는 사람·양식 편집·연차 촉진·자산 지급·휴가 대상·민감정보 열람자·
 * 변경 이력 거르기·외부 평가 맞추기·일정 참석자). 디자이너가 1on1 «매니저 지정» 창(`ManagerAssignModal`)에
 * 그린 후보 줄 하나로 맞춘다. 새 모양이 아니라 그 클래스(`one_on_one.css` `.ons-candidate*`,
 * stesslee 247aa088)를 그대로 쓴다 — 값을 옮겨 적지 않으니 원본과 갈라질 일이 없다.
 * 소비자는 `@pivit-work/design-page/styles/one-on-one.css` 를 끌어온다.
 *
 * 개발이 더한 것은 «여럿 고르기» 네모 하나다 — 원본은 하나 고르기(동그라미)만 그렸다. 같은 자리·같은 16px 에
 * 공용 체크박스 네모(form-field.css `.dp-check-input`) 모양을 둔다(`person-pick-row.css`).
 *
 * 고르기·검색·빈 결과 같은 동작은 화면 몫이다. 이 부품은 줄 한 개의 생김새만 정한다.
 *
 *   <PersonPickRows role="listbox" aria-multiselectable>
 *     {people.map((p) => (
 *       <PersonPickRow key={p.id} name={p.name} sub={p.team} photo={p.avatar}
 *         indicator="check" selected={picked.has(p.id)} onClick={() => toggle(p.id)}
 *         role="option" aria-selected={picked.has(p.id)} />
 *     ))}
 *   </PersonPickRows>
 *
 * @param {string} name 이름 — 사람 원 글자와 굵은 줄
 * @param {import('react').ReactNode} [label] 굵은 줄에 이름 대신 쓸 글(«김팀장 (조직장)»처럼 덧붙일 때). 사람 원 글자는 그대로 name
 * @param {import('react').ReactNode} [sub] 이름 아래 한 줄 — 부서·직책·이메일
 * @param {string|null} [photo] 사진 주소. 없으면 이름 글자 원
 * @param {string} [color] 사람 색(공용 `Avatar` 와 같음)
 * @param {string} [initials] 원 안 글자를 서버가 정해 줄 때(공용 `Avatar` 의 `text`)
 * @param {import('react').ReactNode} [avatar] 사람 원 자리를 통째로 바꿀 때(외부 사람 아이콘 등)
 * @param {'radio'|'check'|'none'} [indicator='none'] 고른 표시 — 하나 고르기 동그라미 · 여럿 고르기 네모 · 없음
 * @param {boolean} [selected] 고른 줄(브랜드 테두리 + 바탕)
 * @param {boolean} [active] 키보드로 짚은 줄(목록 상자 안 화살표 이동)
 * @param {import('react').ReactNode} [trailing] 줄 오른쪽 — 화면 고유 버튼·딱지
 * @param {'button'|'div'|'li'} [as='button'] 줄 태그. 줄 안에 버튼이 있으면(`trailing`) `div`
 */
export default function PersonPickRow({
  name,
  label,
  sub,
  photo,
  color,
  initials,
  avatar,
  indicator = 'none',
  selected = false,
  active = false,
  trailing,
  as: Tag = 'button',
  className,
  ref,
  ...rest
}) {
  return (
    <Tag
      ref={ref}
      {...(Tag === 'button' ? { type: 'button' } : null)}
      className={[
        'ons-candidate',
        'dp-person-row',
        selected ? 'is-selected' : '',
        active ? 'is-active' : '',
        className,
      ].filter(Boolean).join(' ')}
      {...rest}
    >
      {indicator === 'radio' && <span className={`ons-radio${selected ? ' is-on' : ''}`} aria-hidden />}
      {indicator === 'check' && <span className={`dp-person-row-check${selected ? ' is-on' : ''}`} aria-hidden />}
      {avatar ?? (
        <span className="ons-candidate-avatar" aria-hidden>
          <Avatar name={name} photo={photo} color={color} text={initials} size={40} style={{ width: '100%', height: '100%' }} />
        </span>
      )}
      <span className="ons-candidate-info">
        <b className="ons-candidate-name dp-person-row-name" title={typeof (label ?? name) === 'string' ? (label ?? name) : name}>{label ?? name}</b>
        {sub != null && sub !== '' && <span className="ons-candidate-role dp-person-row-sub">{sub}</span>}
      </span>
      {trailing}
    </Tag>
  );
}

/** 사람 줄을 담는 칸 — 줄 사이 12px(원본 `.ons-candidates`). `role`·`aria-*`·`style` 은 그대로 붙는다. */
export function PersonPickRows({ className, children, ref, ...rest }) {
  return (
    <div ref={ref} className={['ons-candidates', className].filter(Boolean).join(' ')} {...rest}>
      {children}
    </div>
  );
}
