/**
 * createWaveTransition — 창(카드) 전체를 훑는 WebGL 파장 (디자이너 예시 `wave-transition-block.html` 에서 옮김 · 2026-12-17).
 *
 * `host`(창) 전체를 덮는 canvas 하나가 브랜드 민트 빛의 띠를 그린다. 띠는 창 윗변에서 «폭 가득한 가로 띠»로 들어와
 * «아래가 둥근 사각형(아치)»으로 길어지며 맨 아래까지 내려간다(참고 영상 왼쪽 카드의 퍼짐 · 겹 · 어둑한 속. 색만 브랜드 색 계열).
 * 띠의 단면은 퍼지는 순으로 바깥 브랜드 민트 → 옅은 호 → 안쪽 아주 밝은 브랜드 민트 → 창 바탕색으로 가려진 속이다.
 * 지나가는 자리에서 세 가지가 같은 파면을 따라 함께 바뀐다:
 *   - `image` 블록의 그림이 `from` → `to` 로 (흐려졌다 또렷해지며),
 *   - `conceal` 요소(옛 글)가 같은 곡선으로 가려지고 `reveal` 요소(새 글)가 드러나고(CSS mask · .wave-conceal · .wave-reveal),
 *   - `push` 요소(글 한 줄 한 줄)가 띠에 밀려난다 — 띠가 다가오면 띠가 가는 쪽으로 밀리며 색이 갈라지고(색 잔상 · .wave-push),
 *     띠가 지나간 뒤 새 글은 밀린 자리에서 제자리로 돌아온다. DOM 글자는 셰이더로 굴절시킬 수 없어 줄마다 계산해 입힌다,
 *   - 아치 안쪽의 창 내용이 흐려진다 — 띠 앞쪽은 띠에 가까울수록 진하게(progressive blur · .wave-blur 여러 겹), 머리가 맨 아래에 닿을 즈음 걷힌다.
 * 빛은 물감처럼 덮지 않는다 — 어두운 창에서는 빛을 더하고(lighter), 밝은 창에서는 같은 색을 얇게 덮는다.
 * 아치의 옆에 있던 빛은 가장자리에 잠깐 걸렸다가 가늘어지며 사라진다(커지지 않는다).
 * 시작할 때는 위에서 잡아당겼다 놓는 것처럼 창이 위로 살짝 늘어났다 튕겨 돌아온다.
 *
 * 흐름이 끝나면 canvas 는 사라지고 `image` 의 바탕 그림만 `to` 로 남는다 — 그 뒤로는 평범한 DOM 이다.
 * WebGL 을 못 쓰거나 «동작 줄이기» 설정이면 그림과 글을 서서히 바꾼다(.wave-block > img · .wave-reveal-fade).
 *
 * @param {HTMLElement} host 파장이 덮을 창. `position` 이 잡혀 있어야 한다(canvas 가 그 안을 가득 채운다)
 * @param {object} options
 * @param {string} options.from 첫 그림 주소
 * @param {string} options.to 다음 그림 주소
 * @param {HTMLElement} [options.image=host] 그림이 놓인 블록(host 안). 첫 그림을 바탕으로 깐다
 * @param {HTMLElement[]} [options.reveal] 파장을 따라 드러날 요소들(host 안). 시작 전에는 숨는다
 * @param {HTMLElement[]} [options.conceal] 파장을 따라 사라질 요소들(host 안). 시작 전에는 보이고, 끝나면 자리째 빠진다(.wave-gone)
 * @param {HTMLElement[]} [options.push] 띠에 밀려날 요소들(host 안 · 글 한 줄씩). 띠와의 거리로 밀림 · 색 잔상을 입힌다
 * @param {number} [options.delay=900] 첫 그림을 보여 주는 시간(ms)
 * @param {number} [options.duration=4400] 효과 길이(ms)
 * @param {[number, number]} [options.origin=[0.5, 0]] 파면이 시작되는 자리(host 왼쪽 위 기준 0~1) — 기본은 윗변 가운데
 * @param {number} [options.span=0.56] 아치 머리의 반지름(host 너비 대비). 0.5 보다 조금 커서 아치의 옆이 창 가장자리를 타고 내려온다
 * @param {[number, number]} [options.band=[0.12, 0.2]] 띠의 두께(host 높이 대비) — 처음 · 끝
 * @param {number} [options.stretch=0.014] host 가 위로 늘어나는 정도(0 이면 끔)
 * @param {boolean} [options.blur=true] 띠를 따라 창 내용을 흐리게 한다(backdrop-filter). false 면 끔
 * @param {boolean} [options.autoplay=true]
 * @param {() => void} [options.onDone] 효과가 끝났을 때
 * @returns {{ play(): void, reset(): void, seek(t: number): void, destroy(): void }}
 */

const VERT = `
  attribute vec2 aPos;
  void main() { gl_Position = vec4(aPos, 0.0, 1.0); }`;

// 좌표는 host 왼쪽 위가 (0,0) 인 화면 픽셀(p)이고, 파장의 거리는 host 높이를 1 로 본 값이다.
const FRAG = `
  precision highp float;
  uniform sampler2D uA, uB;
  uniform vec2 uRes, uImgA, uImgB, uOrigin, uClip, uBand;
  uniform vec4 uHero;    // 그림 블록 x, y, w, h
  uniform float uHeroR, uHostR, uPx;
  uniform float uSpan;   // 아치 머리의 반지름(host 높이 = 1) — host 너비의 절반보다 조금 커서 아치의 옆이 창 가장자리를 타고 내려온다
  uniform float uLight;  // 창 바탕이 밝은가 1 · 어두운가 0
  uniform vec3 uBg;      // 창 바탕색 — 아치 속을 가리는 막의 색
  uniform float uTail;   // 띠가 창을 다 지나간 뒤의 시간 0 → 1 (가장자리로 빠진 빛이 마저 걷힌다)
  uniform float uHeroMix; // 그림을 canvas 가 그리는 정도 1 → 0 (띠가 다 지나가면 DOM 그림에 넘긴다)
  uniform float uP;      // 파장 진행 0..1
  uniform float uPull;   // 당김 0 → 1 → 0 (놓을 때 살짝 음수로 튕긴다)
  uniform float uTime;

  const int N = 20;

  vec2 cover(vec2 uv, vec2 img) {
    float rs = uHero.z / uHero.w, ri = img.x / img.y;
    vec2 s = rs > ri ? vec2(1.0, ri / rs) : vec2(rs / ri, 1.0);
    return (uv - 0.5) * s + 0.5;
  }
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float sdBox(vec2 p, vec2 c, vec2 ext, float r) {
    vec2 q = abs(p - c) - ext + r;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  }

  // 부드러운 노이즈 — 띠의 모양과 띠 안의 색을 시간에 따라 흐르게 한다
  float vnoise(vec2 x) {
    vec2 i = floor(x), f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
  }
  float fbm(vec2 x) { return 0.62 * vnoise(x) + 0.38 * vnoise(x * 2.1 + vec2(5.2, 1.3)); }

  // 빛의 색 — 브랜드 색 계열 한 가지다(디자인 토큰 --colors-brand-200~500 의 값. 셰이더는 CSS 변수를 못 읽어 숫자로 옮겼다).
  // 처음에는 참고 영상 왼쪽 카드에서 잰 여러 색(분홍 · 라벤더 · 살구 / 남보라 · 청록)이었고, 사용자 지시로 차례로 브랜드 색이 됐다
  // («블루를 브랜드 컬러로» → «시작 핑크톤을 브랜드 컬러로 · 뒤 컬러는 아주 밝은 브랜드 컬러» → 남은 라벤더 · 살구 · 가장자리 빛도 2026-12-17).
  //   띠를 가로지르는 순서(퍼지는 순): 바깥 브랜드 민트 → 옅은 호 → 안쪽 아주 밝은 민트 → 어둑한 속.
  //   띠를 따라가는 순서(k 0→1): 같은 계열 안에서 밝기만 다르다 — 한 색으로 밋밋해지지 않게.
  vec3 tri(vec3 a, vec3 b, vec3 c, float k) {
    k = clamp(k, 0.0, 1.0);
    return k < 0.5 ? mix(a, b, smoothstep(0.0, 1.0, k * 2.0)) : mix(b, c, smoothstep(0.0, 1.0, k * 2.0 - 1.0));
  }
  vec3 outerAt(float k) { return tri(vec3(0.353, 0.953, 0.706), vec3(0.588, 0.976, 0.824), vec3(0.176, 0.741, 0.510), k); }   // brand 400 → 300 → 500
  vec3 innerAt(float k) { return tri(vec3(0.806, 0.986, 0.912), vec3(0.709, 0.979, 0.868), vec3(0.644, 0.974, 0.838), k); }   // brand 400 에 흰색 70 · 55 · 45%
  // 끝에 가장자리에 걸리는 빛 — 같은 계열(brand 300 → 400 → 500 → 200)이 자리마다 다르다
  vec3 rimAt(float k) {
    k = clamp(k, 0.0, 1.0) * 3.0;
    vec3 c = mix(vec3(0.588, 0.976, 0.824), vec3(0.353, 0.953, 0.706), smoothstep(0.0, 1.0, k));
    c = mix(c, vec3(0.176, 0.741, 0.510), smoothstep(1.0, 2.0, k));
    return mix(c, vec3(0.702, 0.980, 0.871), smoothstep(2.0, 3.0, k));
  }

  void main() {
    vec2 p = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
    float H = uRes.y;
    float asp = uRes.x / H;
    // 파면의 모양 — 창 위쪽에서 «폭 가득한 가로 띠»로 들어와 «아래가 둥근 사각형(아치)»으로 길어진다(참고 영상 왼쪽 카드 6.50~6.75초).
    // 아치 = 머리(반지름 rho 인 원)와 그 위로 끝없이 이어진 몸통. 머리 끝(가장 아래 점)이 시작 자리에서 R 만큼 내려와 있다.
    // rho 는 처음에 아주 커서 파면이 거의 곧고(막대), 내려오면서 줄어 둥근 머리가 된다. (JS 의 frontAt 과 같은 식)
    vec2 hp = p / H;
    vec2 o = uOrigin / H;
    float w = mix(uBand.x, uBand.y, uP);
    float sagEnd = uSpan - sqrt(max(uSpan * uSpan - 0.25 * asp * asp, 0.0));   // 다 내려왔을 때 옆 가장자리가 가운데보다 늦는 거리
    float R = mix(-1.6 * uBand.x, (1.0 - o.y) + sagEnd + 2.0 * uBand.y, uP);
    float rho = uSpan * mix(3.0, 1.0, smoothstep(0.0, 0.45, R / (1.0 - o.y)));
    vec2 qc = hp - vec2(o.x, o.y + R - rho);            // 머리(원)의 가운데에서 본 자리
    float dC = length(qc);
    vec2 dir = qc.y > 0.0 ? qc / max(dC, 1e-5) : vec2(qc.x < 0.0 ? -1.0 : 1.0, 0.0);   // 파면이 가는 쪽
    float rowAge = max(o.y + R - hp.y, 0.0) / w;        // 머리 끝이 이 줄을 지나간 지 얼마나 됐는가(두께의 배수)
    // 띠는 굳은 원이 아니다 — 노이즈가 시간에 따라 흘러 띠의 앞뒤가 출렁이고(flowA), 띠 안의 색도 따로 흐른다(flowB)
    float flowA = fbm(hp * vec2(2.6, 1.8) + vec2(uTime * 0.10, -uTime * 0.34)) - 0.5;
    float flowB = fbm(hp * vec2(4.2, 3.0) + vec2(-uTime * 0.22, uTime * 0.16) + flowA * 1.4) - 0.5;
    float wob = w * (0.26 * flowA + 0.04 * sin(hp.x / asp * 9.0 + uTime * 1.1));    // 파면은 출렁인다(영상 6.55초의 물결)
    float front = (qc.y > 0.0 ? dC : abs(qc.x)) - rho + wob;
    float env = smoothstep(0.0, 0.08, uP) * (1.0 - smoothstep(0.88, 1.0, uP));

    // 그림 블록을 휘고 흐리는 양 — «머리 끝이 지나간 거리»로 잰다(fh). 아치의 옆벽까지의 거리(front)로만 재면
    // 머리가 지나간 뒤에도 옆벽이 그림 양옆에 서 있어 값이 변하지 않고, 띠가 창을 다 빠져나갈 때까지 그림이 흐린 채로 남는다.
    float fh = front + min(qc.y, 0.0);
    float ring = exp(-(fh * fh) / (w * w)) * env;                             // 띠 한가운데
    float halo = exp(-(fh * fh) / ((fh > 0.0 ? 4.5 : 1.5) * w * w)) * env;    // 띠 둘레 — 앞쪽은 넓게, 지나간 뒤쪽은 짧게
    float back = min(fh, 0.0);
    float trail = exp(-(back * back) / (2.5 * w * w)) * step(fh, 0.0) * env;  // 띠가 지나간 바로 뒤 — 다음 그림이 잠깐 흐리다
    float soft = w * 0.50;

    // 파면의 단면 s(앞 + · 뒤 -) — 영상 왼쪽 카드의 겹 그대로(색은 브랜드 색 계열):
    //   앞(바깥) 넓게 번지는 진한 빛 → 옅은 호 → 뒤(안쪽) 아주 밝은 빛 → 어둑한 속. 세 겹이 종 모양으로 넓게 겹쳐 경계가 없다 —
    //   번지는 정도는 디자이너 예시(wave-transition-block.html)의 넓고 부드러운 띠에 맞췄다.
    // 아치의 옆(창 가장자리를 타고 선 부분)은 머리가 지나간 뒤 곧 옅어진다(arm) — 말굽 모양으로 머리만 또렷하다.
    float s = front / w;
    float kHue = 0.5 + 1.0 * (hp.x / asp - 0.5);                             // 띠를 따라가는 자리 — 노이즈가 섞여 가로로 줄 선 색이 되지 않는다
    vec3 outCol = outerAt(kHue + 1.2 * flowB);
    vec3 inCol = innerAt(kHue + 1.3 * flowA - 0.5 * flowB);
    float arm = 1.0 - smoothstep(1.0, 3.8, rowAge);
    float so = s - 0.30;                                                      // 바깥 빛 — 호 바로 앞에서 가장 진하고 앞쪽으로 넓게 번진다
    float aOut = exp(-so * so / (so > 0.0 ? 0.95 : 0.15)) * (0.62 + 0.20 * flowB) * env * arm;
    float si = s + 0.42;                                                      // 안쪽 빛 — 호 뒤로 넓게, 속으로 갈수록 어두워진다
    float aIn = exp(-si * si / (si < 0.0 ? 1.50 : 0.16)) * (0.38 - 0.10 * flowB) * env * arm;
    float aArc = exp(-s * s / 0.050) * 0.19 * env * arm;                      // 호 — 흰 선이 아니라 양옆 색이 옅어진 결
    float bh = rowAge * smoothstep(0.0, 0.4, -s);                             // 파면 안쪽에서, 머리가 지나간 지 얼마나 됐는가

    // 파면이 지나간 가장자리 — 아치의 옆에 있던 빛이 테두리에 걸려 있다가 가늘어지며 사라진다(참고 영상 7.0~8.2초 · 오른쪽 카드 2.35~2.9초).
    // 새로 켜지는 빛이 아니다: 아치 옆의 넓은 빛이 줄어든 끝자락이고, 그 뒤로는 줄어들기만 한다.
    vec2 hc = uRes * 0.5;
    float dEdge = max(-sdBox(p, hc, hc, uHostR), 0.0) / uPx;                  // 창 가장자리에서 안쪽으로 몇 px 인가
    float age = 0.35 * bh + uTail * 8.0;                                      // 고리가 지나간 지 얼마나 됐는가
    float rn = fbm(hp * vec2(3.2, 2.6) + vec2(uTime * 0.09, -uTime * 0.07) + 3.7);
    float low = smoothstep(0.45, 1.0, hp.y);                                  // 아래 가장자리가 가장 두껍다(영상과 같다)
    float reach = mix(1.0, 0.16, smoothstep(0.3, 7.0, age)) * mix(22.0, 38.0, low) * (0.15 + 1.00 * smoothstep(0.25, 0.80, rn));
    float pool = pow(1.0 - smoothstep(0.0, reach, dEdge), 1.8);
    float rimA = pool * smoothstep(0.6, 2.6, bh) * (1.0 - smoothstep(3.0, 8.5, age)) * mix(0.38, 0.48, low)
      * (0.35 + 0.65 * smoothstep(0.25, 0.80, rn));                           // 자리마다 고르지 않다 — 테두리 선처럼 보이지 않게
    vec3 rimCol = rimAt(fbm(hp * vec2(1.7, 1.2) + vec2(uTime * 0.05, 4.1)) * 1.5 - 0.25);
    rimCol = mix(rimCol, vec3(1.0), 0.18 * pow(1.0 - smoothstep(0.0, 5.0, dEdge), 2.0));

    // 미세한 반짝임 — 고리 안쪽에 드문드문
    float top = 1.0 - clamp(p.y / H, 0.0, 1.0);
    top *= top;
    float pull = abs(uPull);
    float h = hash(floor(gl_FragCoord.xy / 2.0));
    float tw = 0.5 + 0.5 * sin(uTime * 9.0 + h * 40.0);
    float spark = step(0.9975, h) * tw * (aIn * 2.2 + aOut * 0.5 + rimA * 0.3 + pull * 0.25 * top);

    // 얹는 방식 — 창이 어두우면 «빛을 더한다»(lighter): 물감처럼 덮지 않아 색이 탁하지 않고 밝게 뜬다.
    //   미리 곱한 알파에서 알파를 거의 0 으로 두고 색만 내면 더하기 혼합이 된다.
    // 창이 밝으면 더할 빛이 보이지 않으므로(흰 바탕) 같은 색을 얇게 덮고, 호는 그 물이 빠진 흰 결로 둔다.
    vec3 arcCol = mix(mix(outCol, inCol, 0.5), vec3(1.0), 0.50);
    vec3 addRgb = inCol * aIn + outCol * aOut + arcCol * aArc + rimCol * rimA;
    addRgb /= 1.0 + 0.35 * max(addRgb.r, max(addRgb.g, addRgb.b));           // 겹친 자리가 하얗게 타지 않게 — 색은 그대로 두고 세기만 누른다
    addRgb += vec3(spark);
    float addA = 0.12 * clamp(aIn + aOut + aArc + rimA, 0.0, 1.0);
    float kL = 0.85;
    float gap = 1.0 - min(aArc * 1.6, 1.0);
    vec3 ovRgb = inCol * (aIn * kL);
    float ovA = aIn * kL;
    ovRgb = ovRgb * (1.0 - aOut * kL) + outCol * (aOut * kL); ovA = ovA + aOut * kL - ovA * aOut * kL;
    ovRgb *= gap;                                              ovA *= gap;
    ovRgb = ovRgb * (1.0 - rimA * kL) + rimCol * (rimA * kL); ovA = ovA + rimA * kL - ovA * rimA * kL;
    float dot_ = spark * 0.5;
    ovRgb = ovRgb * (1.0 - dot_) + inCol * 0.8 * dot_;        ovA = ovA + dot_ - ovA * dot_;
    vec3 orgb = clamp(mix(addRgb, ovRgb, uLight), 0.0, 1.0);
    float oa = clamp(mix(addA, ovA, uLight), 0.0, 1.0);

    // 아치의 속 — 창 바탕색 막이 내용을 어둑하게 덮는다(영상 6.65~6.75초의 돔 안). 다 가리지 않는다(60%) — 안쪽의 것이 커지는 모습이 비쳐 보여야 한다.
    // 머리가 맨 아래에 닿을 즈음 걷혀, 새 내용이 흐린 채 드러난다(6.80~6.95초). 아래 버튼 줄은 가리지 않는다(영상에서도 버튼은 빛 위에 있다).
    float vEnv = smoothstep(0.0, 0.08, uP) * (1.0 - smoothstep(0.50, 0.72, uP)) * (1.0 - smoothstep(0.9, 2.4, rowAge));   // 머리가 지나간 줄은 곧 걷힌다 — 새 글이 띠 뒤를 따라 바로 드러난다
    float vA = 0.60 * smoothstep(0.15, 1.25, -s) * vEnv * (1.0 - smoothstep(uClip.y - 28.0 * uPx, uClip.y, p.y));
    vec3 vCol = mix(uBg + vec3(0.10, 0.05, 0.09) * smoothstep(0.2, 2.6, -s), uBg * vec3(0.975, 0.965, 0.99), uLight);   // 속은 자주빛이 아주 옅게 돈다
    vec4 outc = vec4(orgb + vCol * vA * (1.0 - oa), oa + vA * (1.0 - oa));

    // 그림 블록 안 — 두 그림을 파면에 맞춰 섞는다
    float inHero = (1.0 - smoothstep(-0.5, 0.5, sdBox(p, uHero.xy + uHero.zw * 0.5, uHero.zw * 0.5, uHeroR)))
      * step(uClip.x, p.y) * step(p.y, uClip.y) * uHeroMix;
    if (inHero > 0.0) {
      vec2 disp = dir * ring * 0.018 * H;                                    // 파면에서 바깥으로 밀려나는 굴절
      // 띠 안쪽은 볼록 유리처럼 커져 보인다(글의 zoom 과 같은 식) — 그림 가운데를 기준으로 가로 · 세로가 같이 커지고,
      // 머리가 지나간 뒤 멀어질수록 제 크기로 돌아온다. 깊이는 «머리 끝이 지나간 거리»로 잰다:
      // 아치의 옆벽까지의 거리(s)로만 재면 머리가 지나간 뒤에도 값이 변하지 않아, 가로로만 커진 채 늦게까지 남는다.
      float zs = (s + min(qc.y, 0.0) / w + 1.2) / 1.6;
      float zoom = 0.10 * exp(-zs * zs) * env;
      vec2 lens = (p - (uHero.xy + uHero.zw * 0.5)) * (zoom / (1.0 + zoom));
      float blurR = (max(halo, trail * 0.65) * 0.015 + pull * 0.002 * top) * H;
      float amt = (halo * 0.017 + pull * 0.008 * top) * H;                   // 색수차
      vec2 smear = vec2(0.0, -1.0) * uPull * 0.008 * top * H;
      vec2 base = p + vec2(0.0, uPull * 0.006 * top * H);                    // 당김 — 위쪽일수록 더 끌려 올라간다
      float rot = hash(gl_FragCoord.xy) * 6.28318;
      vec3 acc = vec3(0.0), wsum = vec3(0.0);
      for (int i = 0; i < N; i++) {
        float t = float(i) / float(N - 1);
        vec3 wgt = vec3(max(0.0, 1.0 - 2.0 * t), 1.0 - abs(2.0 * t - 1.0), max(0.0, 2.0 * t - 1.0)) + 0.04;
        float k = t - 0.5;
        float a = float(i) * 2.39996 + rot;
        vec2 off = vec2(cos(a), sin(a)) * sqrt(t) * blurR;
        vec2 sp = base - (disp + lens + dir * k * amt + smear * k + off);
        vec2 uv = (sp - uHero.xy) / uHero.zw;
        float m = 1.0 - smoothstep(-soft, soft, front + (k * amt * 2.0 + dot(off, dir)) / H);
        vec3 c = mix(texture2D(uA, cover(uv, uImgA)).rgb, texture2D(uB, cover(uv, uImgB)).rgb, m);
        acc += c * wgt; wsum += wgt;
      }
      vec3 col = acc / wsum;
      // 그림은 밝아서 빛을 그대로 더하면 하얗게 탄다 — 어두운 창에서는 스크린으로 얹는다(밝은 자리일수록 덜 더해진다)
      col = mix(1.0 - (1.0 - col) * (1.0 - addRgb * 0.8), col * (1.0 - oa) + orgb, uLight);
      outc = mix(outc, vec4(clamp(col, 0.0, 1.0), 1.0), inHero);
    }
    gl_FragColor = outc;
  }`;

// 흐림 겹 [흐림 px, 파면 앞으로 닿는 거리(×w), 걷히기 시작 · 끝(파장 진행 p 0~1 — 머리가 맨 아래에 닿는 때가 약 0.68)].
// 파면 앞쪽 — 겹마다 닿는 거리가 달라 파면에 가까울수록 진하게 흐려진다(progressive blur).
// 파면 뒤쪽 — 아치 안쪽이 흐리다. 머리가 맨 아래에 닿기 전부터 센 겹부터 차례로 걷혀, 닿고 약 0.2초 뒤에는 새 글이 또렷하다
// («글이 좀 더 빨리 보이게 · progressive blur 양을 줄여» 2026-12-17 — 겹쳐서 약 20px 이던 흐림을 약 12px 로, 걷히는 때를 약 0.45초 앞당겼다).
const BLUR_LAYERS = [[2, 2.4, 0.56, 0.80], [4, 1.8, 0.52, 0.74], [6, 1.25, 0.48, 0.68], [9, 0.8, 0.44, 0.62]];

// 글이 휘는 정도 — 띠는 볼록한 유리처럼 군다(«밖의 것은 밀려나고 · 안의 것은 확대되어 가는 왜곡» 2026-12-17).
//   밖(띠 앞): 띠가 가는 쪽으로 밀리고(shift px · 띠 한가운데에서 가장 크다) 살짝 눌린다(squeeze).
//   안(띠 뒤): 커져 보이다가(zoom) 띠가 멀어지면 제 크기로 돌아온다. 거리는 띠 두께 w 의 배수.
const PUSH = { shift: 40, ghost: 9, ahead: 2.3, behind: 1.3, zoom: 0.10, squeeze: 0.05 };
const PUSH_VARS = ['--wave-dx', '--wave-dy', '--wave-s', '--wave-c', '--wave-ga'];

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const smooth = (x) => { const v = clamp01(x); return v * v * (3 - 2 * v); };

/** 당김 — 천천히 끌려 올라갔다가(0→1) 놓이며 살짝 튕기고 제자리(→0). */
export function pullAt(t) {
  if (t <= 0 || t >= 1) return 0;
  const a = 0.2;
  if (t < a) { const x = t / a; return x * x * (3 - 2 * x); }
  const x = (t - a) / (0.52 - a);
  if (x >= 1) return 0;
  return Math.exp(-5.2 * x) * Math.cos(x * Math.PI * 2.4) * (1 - smooth((x - 0.8) / 0.2));
}

/** 파장 진행 — 놓이는 순간 터져 나오고 갈수록 느려진다(윗변에서 맨 아래까지 약 0.7초, 다 빠져나가기까지 약 1.6초). */
export function waveAt(t) {
  const x = clamp01((t - 0.17) / 0.36);
  return 1 - Math.pow(1 - x, 1.5);
}

/** 고리가 맨 아래에 닿은 뒤의 시간 0 → 1 — 가장자리에 걸린 빛이 이 사이에 가늘어지다 사라진다(약 1.4초). */
export function tailAt(t) {
  return clamp01((t - 0.362) / 0.33);   // 0.362 = 머리가 맨 아래에 닿는 때(waveAt 과 함께 움직인다)
}

/**
 * 파면(아치)의 자리 — host 높이 = 1. 셰이더와 같은 식이고, 글을 바꾸는 mask · 흐림 겹 · 글 밀림이 이 값으로 파면을 따라간다.
 *   R   아치 머리 끝(가장 앞선 점)이 시작 자리에서 나아간 거리,  w  띠 두께,
 *   rho 머리(원)의 반지름,  cx · cy  머리(원)의 가운데.  아치 = 그 원 + 그 위쪽 전부.
 * `span` 은 다 내려왔을 때의 머리 반지름(host 너비 대비 · 0.5 보다 커야 옆이 창 가장자리를 타고 내려온다).
 */
export function frontAt(p, width, height, origin, band, span = 0.56) {
  const asp = width / height;
  const oy = origin[1];
  const end = span * asp;
  const sagEnd = end - Math.sqrt(Math.max(end * end - 0.25 * asp * asp, 0));
  const from = -1.6 * band[0];
  const to = 1 - oy + sagEnd + 2.0 * band[1];
  const R = from + (to - from) * p;
  const rho = end * (3 - 2 * smooth(R / (1 - oy) / 0.45));
  return { R, w: band[0] + (band[1] - band[0]) * p, rho, cx: origin[0] * asp, cy: oy + R - rho };
}

/** 파면까지의 거리(host 높이 = 1) — 앞 + · 뒤 -. 밀리는 쪽(nx · ny)도 같이 준다. */
export function frontDistance(x, y, front) {
  const qx = x - front.cx;
  const qy = y - front.cy;
  if (qy <= 0) return { d: Math.abs(qx) - front.rho, nx: qx < 0 ? -1 : 1, ny: 0 };
  const len = Math.hypot(qx, qy) || 1e-6;
  return { d: len - front.rho, nx: qx / len, ny: qy / len };
}

export function createWaveTransition(host, options) {
  const o = {
    from: '',
    to: '',
    image: null,
    reveal: [],
    conceal: [],
    push: [],
    delay: 900,
    duration: 4400,
    origin: [0.5, 0],
    span: 0.56,
    band: [0.12, 0.2],
    stretch: 0.014,
    blur: true,
    autoplay: true,
    onDone: null,
    ...options,
  };
  const image = o.image || host;
  const origin = o.origin;
  const list = (v) => (Array.isArray(v) ? v : [v]).filter(Boolean);
  const reveals = list(o.reveal);
  const conceals = list(o.conceal);
  const pushes = list(o.push);
  let backdrop = null;
  const setBackdrop = (url) => {
    if (url === backdrop) return;
    backdrop = url;
    image.style.backgroundImage = url ? `url("${url}")` : '';
  };

  setBackdrop(o.from);
  const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const canvas = document.createElement('canvas');
  canvas.className = 'wave-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  const gl = reduced ? null : canvas.getContext('webgl', { antialias: false, alpha: true, premultipliedAlpha: true });
  const blurs = o.blur === false ? [] : BLUR_LAYERS.map(([px]) => {
    const el = document.createElement('div');
    el.className = 'wave-blur';
    el.setAttribute('aria-hidden', 'true');
    el.style.backdropFilter = `blur(${px}px)`;
    el.style.webkitBackdropFilter = `blur(${px}px)`;
    return el;
  });
  const removeBlurs = () => blurs.forEach((el) => el.remove());
  let raf = 0;
  let timer = 0;
  let fadeTimer = 0;
  let current = 0;
  let destroyed = false;
  let ready = false;

  // ── WebGL 을 못 쓰거나 동작 줄이기 → 그림과 글을 서서히 바꾼다 ──
  const fallback = () => {
    const img = new Image();
    img.src = o.to;
    img.alt = '';
    image.appendChild(img);
    reveals.forEach((el) => el.classList.add('wave-reveal-fade'));
    conceals.forEach((el) => el.classList.add('wave-conceal-fade'));
    const turn = (on) => {
      img.classList.toggle('is-on', on);
      reveals.forEach((el) => el.classList.toggle('is-on', on));
      conceals.forEach((el) => el.classList.toggle('is-on', on));
    };
    const api = {
      play() {
        clearTimeout(timer);
        timer = setTimeout(() => { turn(true); o.onDone?.(); }, o.delay);
      },
      reset() { clearTimeout(timer); turn(false); },
      seek(t) { clearTimeout(timer); turn(t > 0.5); },
      destroy() {
        clearTimeout(timer);
        img.remove();
        reveals.forEach((el) => el.classList.remove('wave-reveal-fade', 'is-on'));
        conceals.forEach((el) => el.classList.remove('wave-conceal-fade', 'is-on'));
        setBackdrop('');
      },
    };
    if (o.autoplay) api.play();
    return api;
  };
  if (!gl) return fallback();

  const compile = (type, src) => {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh));
    return sh;
  };
  let prog;
  try {
    prog = gl.createProgram();
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  } catch (err) {
    console.error('[wave-transition] 셰이더를 만들지 못했다', err);
    return fallback();
  }
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const aPos = gl.getAttribLocation(prog, 'aPos');
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
  gl.clearColor(0, 0, 0, 0);
  const uniforms = {};
  const U = (name) => (uniforms[name] ??= gl.getUniformLocation(prog, name));

  const loadTexture = (url, unit) => new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous'; // 다른 도메인의 그림은 CORS 헤더가 있어야 한다
    img.onload = () => {
      if (destroyed) { resolve([1, 1]); return; }
      // 블록보다 훨씬 큰 그림은 줄여서 올린다 — 기기의 텍스처 한계를 넘지 않게
      const limit = Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE) || 2048, 2048);
      const scale = Math.min(1, limit / Math.max(img.naturalWidth, img.naturalHeight));
      let source = img;
      if (scale < 1) {
        source = document.createElement('canvas');
        source.width = Math.round(img.naturalWidth * scale);
        source.height = Math.round(img.naturalHeight * scale);
        source.getContext('2d').drawImage(img, 0, 0, source.width, source.height);
      }
      const tex = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, source); // 뒤집지 않는다 — v=0 이 그림 윗줄
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      resolve([img.naturalWidth, img.naturalHeight]);
    };
    img.onerror = reject;
    img.src = url;
  });

  // 그림 블록을 가리는 조상(굴림 칸) — 그림이 굴러 가려진 자리에는 그리지 않는다
  const clips = [];
  for (let n = image.parentElement; n && n !== host && host.contains(n); n = n.parentElement) {
    if (getComputedStyle(n).overflowY !== 'visible') clips.push(n);
  }
  const radiusOf = (el) => parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0;
  const heroRadius = radiusOf(image);
  const hostRadius = radiusOf(host);
  // 창 바탕색 — 밝기로 빛을 얹는 방식을 고르고(어두운 창은 빛을 더하고, 밝은 창은 얇게 덮는다), 아치 속을 가리는 막의 색으로 쓴다
  const bgOf = (el) => {
    for (let n = el; n; n = n.parentElement) {
      const bg = getComputedStyle(n).backgroundColor;
      const v = (bg.match(/[\d.]+/g) || []).map(Number);
      if (v.length >= 3 && (v.length < 4 || v[3] > 0.5)) {
        const k = bg.startsWith('rgb') ? 255 : 1;
        return [v[0] / k, v[1] / k, v[2] / k];
      }
    }
    return [1, 1, 1];
  };
  const bg = bgOf(host);
  const light = 0.2126 * bg[0] + 0.7152 * bg[1] + 0.0722 * bg[2] > 0.5 ? 1 : 0;

  // host 안 자리(늘어나기 전 CSS px). host 가 transform 으로 늘어나 있어도 같은 값이 나온다.
  const measure = () => {
    const hr = host.getBoundingClientRect();
    const sx = hr.width / host.offsetWidth || 1;
    const sy = hr.height / host.offsetHeight || 1;
    return (el) => {
      const r = el.getBoundingClientRect();
      return { x: (r.left - hr.left) / sx, y: (r.top - hr.top) / sy, w: r.width / sx, h: r.height / sy };
    };
  };

  // 글을 바꾸는 mask — 옛 글은 띠 앞쪽에서 먼저 가려지고, 새 글은 띠 한가운데보다 조금 뒤에서 드러난다
  // (그 사이는 띠가 덮고 있다). 둘 다 띠와 같은 원이다.
  // 아치 모양의 mask — 머리(원: 가운데 --wave-x/y · 반지름 --wave-r)와 그 위쪽 전부(--wave-y 위).
  const VARS = ['--wave-x', '--wave-y', '--wave-r', '--wave-soft'];
  const setMask = (el, box, W, H, front, grow, soft) => {
    el.style.setProperty('--wave-x', `${front.cx * H - box.x}px`);
    el.style.setProperty('--wave-y', `${front.cy * H - box.y}px`);
    el.style.setProperty('--wave-r', `${Math.max(0, (front.rho + grow) * H)}px`);
    el.style.setProperty('--wave-soft', `${Math.max(1, soft)}px`);
  };
  const applyReveal = (p, W, H, local, pull) => {
    const front = frontAt(p, W, H, origin, o.band, o.span);
    const { w } = front;
    reveals.forEach((el) => setMask(el, local(el), W, H, front, -0.3 * w, 0.5 * w * H));
    conceals.forEach((el) => setMask(el, local(el), W, H, front, 0.25 * w, 0.4 * w * H));
    // 띠 · 밀림은 파장이 막 시작할 때 · 끝날 때 셰이더의 env 와 같이 옅어진다
    const env = smooth(p / 0.08) * (1 - smooth((p - 0.88) / 0.12));
    applyPush(front, env, W, H, local, pull);
    // 흐림 겹 — 아치 안쪽 전부 + 파면 앞쪽은 겹마다 다른 거리까지. 머리가 맨 아래에 닿을 즈음 센 겹부터 걷힌다
    const rise = smooth(p / 0.08);
    blurs.forEach((el, i) => {
      const [, ahead, from, to] = BLUR_LAYERS[i];
      el.style.setProperty('--wave-x', `${front.cx * H}px`);
      el.style.setProperty('--wave-y', `${front.cy * H}px`);
      el.style.setProperty('--wave-r', `${Math.max(0, (front.rho + ahead * w) * H)}px`);
      el.style.setProperty('--wave-soft', `${0.6 * ahead * w * H}px`);
      el.style.opacity = String(rise * (1 - smooth((p - from) / (to - from))));
    });
  };
  // 밀림 · 확대 — 줄마다 파면까지의 거리로 정한다. 밖은 파면이 가는 쪽으로 밀리며 색 잔상이 벌어지고, 안은 커져 보인다.
  // 줄은 창 너비를 가득 채운 블록이라 제 가운데를 기준으로 키우면 아치의 축을 기준으로 키운 것과 같다.
  const pushed = new Map(); // el → 지금 입힌 밀림 { dx, dy } (자리를 잴 때 빼 준다)
  const clearPush = (el) => {
    el.classList.remove('wave-push');
    PUSH_VARS.forEach((name) => el.style.removeProperty(name));
    pushed.delete(el);
  };
  const applyPush = (front, env, W, H, local, pull) => {
    const { w } = front;
    pushes.forEach((el) => {
      const last = pushed.get(el);
      const box = local(el);
      if (!box.w && !box.h) return; // 자리째 빠진 글
      const x = (box.x + box.w / 2 - (last ? last.dx : 0)) / H;
      const y = (box.y + box.h / 2 - (last ? last.dy : 0)) / H;
      let { d, nx, ny } = frontDistance(x, y, front);
      // 줄은 창 너비를 가득 채운다 — 머리(원)의 가운데보다 위에 있는 줄은 아치의 옆벽이 아니라 «머리 끝이 지나간 지 얼마나 됐는가»로 잰다.
      // (옆벽까지의 거리로 재면 줄 가운데가 늘 아치의 축이라 값이 변하지 않아, 옆으로 밀리고 커진 채로 남는다)
      if (y <= front.cy) { d = y - front.cy - front.rho; nx = 0; ny = 1; }
      const f = d / w; // 파면에서 얼마나 앞(+) · 뒤(-)인가
      const reach = f > 0 ? PUSH.ahead : PUSH.behind;
      const g = env * Math.exp(-((f / reach) ** 2));
      // 당기는 동안에는 밀리지 않고 색만 먼저 번진다 — 띠가 시작하는 쪽(위)에 가까운 줄일수록 더
      const near = 1 - clamp01(y - origin[1]);
      const tint = Math.max(g, 0.5 * Math.abs(pull) * near * near);
      // 안쪽은 커지고(띠 뒤 1.2w 에서 가장 크다) 바깥쪽은 눌린다 — 한 식으로 이어져 띠를 넘을 때 튀지 않는다
      const zoom = env * (PUSH.zoom * Math.exp(-(((f + 1.2) / 1.6) ** 2)) - PUSH.squeeze * Math.exp(-((f - 0.9) ** 2)));
      if (tint < 0.004 && Math.abs(zoom) < 0.002) {
        if (last) clearPush(el);
        return;
      }
      const dx = nx * PUSH.shift * g;
      const dy = ny * PUSH.shift * g;
      el.classList.add('wave-push');
      el.style.setProperty('--wave-dx', `${dx.toFixed(2)}px`);
      el.style.setProperty('--wave-dy', `${dy.toFixed(2)}px`);
      el.style.setProperty('--wave-s', (1 + zoom).toFixed(4));
      el.style.setProperty('--wave-c', `${(PUSH.ghost * tint).toFixed(2)}px`);
      el.style.setProperty('--wave-ga', `${(Math.min(1, tint * 1.6) * 78).toFixed(1)}%`);
      pushed.set(el, { dx, dy });
    });
  };
  const clearMask = (el) => {
    el.classList.remove('wave-reveal', 'wave-conceal');
    VARS.forEach((name) => el.style.removeProperty(name));
  };
  // 처음 — 새 글은 숨고 옛 글은 보인다
  const hideReveal = () => {
    pushes.forEach(clearPush);
    reveals.forEach((el) => {
      el.classList.add('wave-reveal');
      el.style.setProperty('--wave-y', SHUT);
      el.style.setProperty('--wave-r', '0px');
      el.style.setProperty('--wave-soft', '1px');
    });
    conceals.forEach((el) => {
      el.classList.remove('wave-gone');
      el.classList.add('wave-conceal');
      el.style.setProperty('--wave-y', SHUT);
      el.style.setProperty('--wave-r', '0px');
      el.style.setProperty('--wave-soft', '1px');
    });
  };
  // 끝 — 새 글은 다 보이고 옛 글은 자리째 빠진다
  const showReveal = () => {
    pushes.forEach(clearPush);
    reveals.forEach(clearMask);
    conceals.forEach((el) => { clearMask(el); el.classList.add('wave-gone'); });
  };
  const SHUT = '-99999px'; // 아치가 아직 창 밖 멀리 있다
  const relax = () => { host.style.transform = ''; host.style.transformOrigin = ''; };
  const showCanvas = () => {
    clearTimeout(fadeTimer);
    canvas.style.transition = '';
    canvas.style.opacity = '';
    if (canvas.parentNode !== host) host.append(...blurs, canvas);
  };

  // t: 전체 흐름 0(첫 그림) → 1(다음 그림)
  const draw = (t) => {
    current = t;
    if (!ready || destroyed) return;
    const W = host.clientWidth;
    const H = host.clientHeight;
    if (!W || !H) return;
    // 띠 · 흐림은 본래 뿌연 그림이라 1.5배면 충분하다 — 2배로 그리면 레티나에서 프레임이 떨어진다(실측).
    // 또렷해야 하는 그림은 띠가 지나간 뒤 DOM 에 넘긴다(아래 heroMix).
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const cw = Math.max(1, Math.round(W * dpr));
    const ch = Math.max(1, Math.round(H * dpr));
    if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
    gl.viewport(0, 0, cw, ch);

    const local = measure();
    const hero = local(image);
    let clipTop = 0;
    let clipBottom = H;
    clips.forEach((n) => {
      const box = local(n);
      clipTop = Math.max(clipTop, box.y);
      clipBottom = Math.min(clipBottom, box.y + box.h);
    });
    const p = waveAt(t);
    const pull = pullAt(t);
    // 아치의 머리가 그림 블록 아래를 충분히 지나가면(옆 가장자리가 늦는 거리 + 띠 두께의 4.5배) canvas 는 그림에서 손을 떼고 DOM 의 새 그림이 보인다
    const front = frontAt(p, W, H, origin, o.band, o.span);
    const lag = front.rho - Math.sqrt(Math.max(front.rho ** 2 - (0.5 * W / H) ** 2, 0));
    const heroMix = 1 - smooth((origin[1] + front.R - lag - (hero.y + hero.h) / H) / front.w - 4.5);
    setBackdrop(heroMix < 1 ? o.to : o.from);

    gl.uniform2f(U('uRes'), cw, ch);
    gl.uniform2f(U('uOrigin'), origin[0] * cw, origin[1] * ch);
    gl.uniform2f(U('uBand'), o.band[0], o.band[1]);
    gl.uniform4f(U('uHero'), hero.x * dpr, hero.y * dpr, Math.max(1, hero.w * dpr), Math.max(1, hero.h * dpr));
    gl.uniform2f(U('uClip'), clipTop * dpr, clipBottom * dpr);
    gl.uniform1f(U('uHeroR'), heroRadius * dpr);
    gl.uniform1f(U('uHeroMix'), heroMix);
    gl.uniform1f(U('uHostR'), hostRadius * dpr);
    gl.uniform1f(U('uPx'), dpr);
    gl.uniform1f(U('uSpan'), (o.span * W) / H);
    gl.uniform1f(U('uLight'), light);
    gl.uniform3f(U('uBg'), bg[0], bg[1], bg[2]);
    gl.uniform1f(U('uTail'), tailAt(t));
    gl.uniform1f(U('uP'), p);
    gl.uniform1f(U('uPull'), pull);
    gl.uniform1f(U('uTime'), (t * o.duration) / 1000);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    applyReveal(p, W, H, local, pull);
    // 창도 위로 늘어난다 — 아래쪽을 붙잡아 둔 채 윗변만 끌려 올라간다
    if (pull && o.stretch) {
      host.style.transformOrigin = '50% 100%';
      host.style.transform = `scale(${1 - o.stretch * 0.28 * pull}, ${1 + o.stretch * pull})`;
    } else {
      relax();
    }
  };

  // 끝 — 바탕 그림을 다음 그림으로 바꾸고 글을 다 드러낸 뒤 canvas 를 걷는다
  const finish = () => {
    setBackdrop(o.to);
    showReveal();
    relax();
    removeBlurs();
    canvas.style.transition = 'opacity 0.24s ease';
    canvas.style.opacity = '0';
    clearTimeout(fadeTimer);
    fadeTimer = setTimeout(() => canvas.remove(), 280);
  };

  const ro = typeof ResizeObserver === 'function'
    ? new ResizeObserver(() => { if (canvas.parentNode === host && !raf) draw(current); })
    : null;
  ro?.observe(host);
  const onLost = (e) => {
    e.preventDefault();
    cancelAnimationFrame(raf);
    clearTimeout(timer);
    ready = false;
    setBackdrop(o.to);
    showReveal();
    relax();
    removeBlurs();
    canvas.remove();
  };
  canvas.addEventListener('webglcontextlost', onLost);

  const api = {
    play() {
      api.reset();
      timer = setTimeout(() => {
        if (!ready || destroyed) return;
        showCanvas();
        const t0 = performance.now();
        const tick = (now) => {
          const t = clamp01((now - t0) / o.duration);
          draw(t);
          if (t < 1) { raf = requestAnimationFrame(tick); return; }
          raf = 0;
          finish();
          o.onDone?.();
        };
        raf = requestAnimationFrame(tick);
      }, o.delay);
    },
    reset() {
      clearTimeout(timer);
      clearTimeout(fadeTimer);
      cancelAnimationFrame(raf);
      raf = 0;
      current = 0;
      removeBlurs();
      canvas.remove();
      setBackdrop(o.from);
      hideReveal();
      relax();
    },
    seek(t) {
      clearTimeout(timer);
      cancelAnimationFrame(raf);
      raf = 0;
      hideReveal();
      showCanvas();
      draw(clamp01(t));
    },
    destroy() {
      destroyed = true;
      clearTimeout(timer);
      clearTimeout(fadeTimer);
      cancelAnimationFrame(raf);
      ro?.disconnect();
      canvas.removeEventListener('webglcontextlost', onLost);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      removeBlurs();
      canvas.remove();
      pushes.forEach(clearPush);
      [...reveals, ...conceals].forEach(clearMask); // 걸기 전 모습으로 — 옛 글 · 새 글 둘 다 그대로 둔다
      conceals.forEach((el) => el.classList.remove('wave-gone'));
      relax();
      setBackdrop('');
    },
  };

  hideReveal(); // 그림을 불러오는 동안에도 글은 숨겨 둔다 — 파장이 지나가며 드러난다
  Promise.all([loadTexture(o.from, 0), loadTexture(o.to, 1)]).then(([a, b]) => {
    if (destroyed) return;
    gl.uniform1i(U('uA'), 0);
    gl.uniform1i(U('uB'), 1);
    gl.uniform2f(U('uImgA'), a[0], a[1]);
    gl.uniform2f(U('uImgB'), b[0], b[1]);
    ready = true;
    draw(0); // 붙이기 전에 한 번 그려 둔다 — 첫 프레임에 셰이더 준비로 끊기지 않게
    relax();
    if (o.autoplay) api.play();
  }).catch((err) => {
    // 그림을 못 불러오면 숨긴 글이 그대로 남지 않게 다 드러낸다
    console.error('[wave-transition] 그림을 불러오지 못했다', err);
    if (destroyed) return;
    setBackdrop(o.to);
    showReveal();
  });

  return api;
}

export default createWaveTransition;
