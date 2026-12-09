import Button from '../shared/Button.jsx';

/**
 * 작은 이동 버튼 (직원 관리, 평가 관리, 연동 설정).
 * 모양은 공용 Button(secondary·sm). 버튼에는 화살표를 붙이지 않는다(라벨에도 넣지 말 것).
 * `disabled`·`data-testid` 같은 나머지 속성은 공용 Button 에 그대로 넘긴다.
 */
export default function LinkButton({ children, onClick, ...rest }) {
  return (
    <Button variant="secondary" size="sm" onClick={onClick} {...rest}>
      {children}
    </Button>
  );
}
