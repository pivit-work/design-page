import { Fragment, useContext } from 'react';
import Button from '../shared/Button.jsx';
import Icon from '../shared/Icon.jsx';
import { LoginLanguageContext } from './loginLanguage.js';

/**
 * 카드 밖 맨 아래 가운데 «한국어 · English» 줄 (pivit-work PW-3932 · screen-i18n-login-language.policy §3).
 * 글씨는 디자이너가 그린 아래 안내 줄(.login-foot-row · .login-link)과 같다. 지금 언어는 굵은 글자라 눌리지 않는다.
 */
export default function LoginLanguageRow({ baseUrl = '' }) {
  const lang = useContext(LoginLanguageContext);
  if (!lang) return null;
  return (
    <div className="login-lang login-foot-row" role="group" aria-label={lang.label} data-testid="login-language">
      <span className="login-foot-text login-lang-icon" aria-hidden="true">
        <Icon src="icons-solid/globe-01.svg" size={14} baseUrl={baseUrl} />
      </span>
      {lang.options.map((o, i) => (
        <Fragment key={o.value}>
          {i > 0 && <span className="login-foot-text" aria-hidden="true">·</span>}
          {o.value === lang.value ? (
            <span className="login-lang-current" aria-current="true" lang={o.value}>{o.label}</span>
          ) : (
            <Button className="login-link" lang={o.value} onClick={() => { lang.onChange(o.value); }} data-testid={`login-language-${o.value}`}>
              {o.label}
            </Button>
          )}
        </Fragment>
      ))}
    </div>
  );
}
