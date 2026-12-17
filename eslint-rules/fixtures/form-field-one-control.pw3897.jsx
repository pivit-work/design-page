// PW-3897 표본 — 일정 칸이 공용 FormField 안에 날짜 칸 둘을 넣어 이름표가 첫 칸에만, 같은 id 가 두 번 붙던 모양.
// form-field-one-control 이 1건 잡아야 한다.
import FormField from '../../src/components/shared/FormField.jsx';
import DateInput from '../../src/components/shared/DateInput.jsx';

export default function Probe({ start, end }) {
  return (
    <FormField label="일정">
      <DateInput value={start} />
      <DateInput value={end} />
    </FormField>
  );
}
