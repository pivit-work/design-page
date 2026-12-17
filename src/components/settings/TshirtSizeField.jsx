import { useId, useState } from 'react';
import Select from '../shared/Select.jsx';
import TextInput from '../shared/TextInput.jsx';
import Stack from '../shared/Stack.jsx';

/**
 * 내 설정 › 기본 정보 «티셔츠 사이즈» 칸 (PW-3728 · my-settings-spec §4.2 · 정책서 §2·§7).
 *
 * XS ~ 4XL 은 드롭다운으로 고르고, 그 밖(XXS · 5XL · 95 등)은 «직접 입력»을 골라 아래 칸에 적는다.
 * 저장 값은 예전처럼 글자 하나다 — `onChange` 로 넘기는 것은 늘 «서버에 실을 값»이다:
 * 선택 안 함 = '' · 보기 = 그 보기 · 직접 입력 = 칸 글자(앞뒤 공백을 지우고, 목록 값과 같으면 목록 값으로).
 *
 * 이미 저장된 옛 값은 바꿔 넘기지 않는다 — 대소문자만 다르면(`xl`) 그 보기가 선택돼 보이고, 목록 밖이면
 * (`XXL`) «직접 입력» 칸에 그대로 보인다. 칸을 건드리기 전에는 `onChange` 를 부르지 않는다.
 */
const TSHIRT_SIZES = ['XS', 'S', 'M', 'L', 'XL', '2XL', '3XL', '4XL'];
const CUSTOM = '__custom__';

const listHit = (text) => TSHIRT_SIZES.find((z) => z.toLowerCase() === text.toLowerCase());

/** 직접 적은 글자를 저장 값으로 — 앞뒤 공백을 지우고, 목록 값과 같으면(대소문자 무시) 목록 값. */
function normalizeTshirtSize(text) {
  const t = String(text ?? '').trim();
  return listHit(t) || t;
}

/** 저장된 값 → 드롭다운에서 고른 것 + 직접 입력 칸 글자. */
function choiceOf(value) {
  const t = String(value ?? '').trim();
  if (!t) return { mode: '', custom: '' };
  const hit = listHit(t);
  return hit ? { mode: hit, custom: '' } : { mode: CUSTOM, custom: t };
}

/**
 * `resetKey` — 저장된 프로필이 새로 들어올 때마다 바뀌는 값(캔버스의 프로필 객체). 바뀌면 칸을 저장된 값에
 * 다시 맞춘다 — « l » 을 저장하면 새로고침 없이도 `L` 보기로, 빈 «직접 입력»을 저장하면 «선택 안 함»으로 보인다.
 */
export default function TshirtSizeField({ value, onChange, labels, resetKey }) {
  const [mode, setMode] = useState(() => choiceOf(value).mode);
  const [custom, setCustom] = useState(() => choiceOf(value).custom);
  /* 바깥에서 값이 바뀌면(다른 프로필이 들어옴) 다시 맞춘다. 이 칸이 넘긴 값은 다시 맞추지 않는다 —
     « m » 를 적는 중에 «M» 보기로 튀지 않게. */
  const [seen, setSeen] = useState(value ?? '');
  const [seenKey, setSeenKey] = useState(resetKey);
  if ((value ?? '') !== seen || resetKey !== seenKey) {
    const next = choiceOf(value);
    setSeen(value ?? '');
    setSeenKey(resetKey);
    setMode(next.mode);
    setCustom(next.custom);
  }
  const emit = (v) => {
    setSeen(v);
    onChange(v);
  };

  const options = [
    { value: '', label: labels.tshirtSizeNone },
    ...TSHIRT_SIZES.map((z) => ({ value: z, label: z })),
    { value: CUSTOM, label: labels.tshirtSizeCustom },
  ];

  const customId = useId();
  return (
    <Stack gap="md">
      <Select
        className="admin-emp-input"
        value={mode}
        options={options}
        onChange={(e) => {
          const next = e.target.value;
          setMode(next);
          emit(next === CUSTOM ? normalizeTshirtSize(custom) : next);
        }}
        aria-label={labels.tshirtSize}
        data-testid="tshirt-size-select"
      />
      {mode === CUSTOM && (
        <TextInput
          // 이름표(«티셔츠 사이즈»)는 위 고르기 칸을 가리킨다. 이 칸은 자기 id 와 aria-label 로 따로 이름을 갖는다 —
          // 안 주면 둘이 같은 id 를 받는다 (PW-3897)
          id={customId}
          className="admin-emp-input"
          value={custom}
          maxLength={10}
          onChange={(e) => {
            setCustom(e.target.value);
            emit(normalizeTshirtSize(e.target.value));
          }}
          placeholder={labels.tshirtSizePlaceholder}
          aria-label={labels.tshirtSizeCustomLabel}
          data-testid="tshirt-size-custom"
        />
      )}
    </Stack>
  );
}
