// PW-3897 표본 — 청구 정보 칸 묶음이 이름표와 칸을 나란히 그리기만 하던 모양. label-has-control 이 1건 잡아야 한다.
export default function Probe({ value, onChange }) {
  return (
    <div>
      <label className="probe-label">사업자명</label>
      <input className="tl-emp-input" value={value} onChange={onChange} />
    </div>
  );
}
