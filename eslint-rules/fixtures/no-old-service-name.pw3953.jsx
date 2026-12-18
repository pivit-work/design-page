// 일부러 틀린 표본 — 앞 셋은 걸리고, 회사 이름·주소·파일 이름은 통과해야 한다 (scripts/check-lint.mjs).
export function Sample({ day }) {
  return (
    <div title="피빗으로 돌아가기">
      Pivit 기본 프롬프트
      {`${day}까지 PIVIT에 저장됩니다`}
      <i title="주식회사 피빗" />
      <i title="예) (주)피빗" />
      <i title="예: Pivit" />
      <i title={`${day} PIVIT 책임이거나 법령에 따른 해지는 예외`} />
      <i title="name@pivit.work" />
      <i title="pivit_invite_template.csv" />
    </div>
  )
}
