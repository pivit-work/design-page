import Icon from '../shared/Icon.jsx';
import SegmentedControl from '../shared/SegmentedControl.jsx';

/**
 * 내 설정 › 화면 탭 — 화면 모드(시스템 · 라이트 · 다크) 하나를 고른다.
 *
 * 한 줄: 왼쪽 이름표, 오른쪽 아이콘 세 칸 묶음(모니터 · 해 · 달). 칸 묶음은 공용 SegmentedControl 이고
 * 아이콘만 있는 칸이라 칸마다 읽어 줄 이름(ariaLabel)과 0.3초 말풍선(title)을 단다.
 * 저장 버튼 없이 고르는 즉시 바뀐다 — 화면 색은 눌러 보고 바로 알아야 하는 설정이다.
 *
 * - `mode` — 'system' | 'light' | 'dark'. 기본값(처음 들어온 사람)은 호스트가 정한다(design-page 는 라이트).
 * - `onChange(mode)` — 고르면 부른다. 저장하고 화면에 거는 일은 호스트가 한다(shared/themeMode.js).
 * - `labels` — `labels.display`: { title, options: { system, light, dark } }
 * - `baseUrl` — 아이콘 주소 앞에 붙는다.
 */
const MODES = [
  { id: 'system', icon: '/icons/monitor-01.svg' },
  { id: 'light', icon: '/icons/sun.svg' },
  { id: 'dark', icon: '/icons/moon-01.svg' },
];

export default function DisplayTab({ mode, onChange, labels, baseUrl }) {
  const L = labels.display;
  return (
    <div className="admin-card msc-card" data-testid="display-theme-card">
      <div className="msc-display-row">
        <span className="msc-display-label">{L.title}</span>
        <SegmentedControl
          className="msc-display-modes"
          ariaLabel={L.title}
          value={mode}
          onChange={onChange}
          items={MODES.map(({ id, icon }) => ({
            value: id,
            label: <Icon src={icon} size={20} baseUrl={baseUrl} />,
            ariaLabel: L.options[id],
            title: L.options[id],
            testId: `theme-mode-${id}`,
          }))}
        />
      </div>
    </div>
  );
}
