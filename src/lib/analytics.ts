import { config } from '@/config/env';

type ClarityFunction = ((...args: unknown[]) => void) & {
  q?: unknown[][];
};

declare global {
  interface Window {
    clarity?: ClarityFunction;
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

const isProductionAnalyticsEnabled = () => import.meta.env.PROD && config.appEnv === 'production';
const canUseClarity = () => isProductionAnalyticsEnabled() && Boolean(config.clarityProjectId);
const canUseGA = () => isProductionAnalyticsEnabled() && Boolean(config.gaMeasurementId);

export const initClarity = () => {
  if (!canUseClarity() || window.clarity) return;

  const clarity: ClarityFunction = (...args: unknown[]) => {
    clarity.q = clarity.q ?? [];
    clarity.q.push(args);
  };
  window.clarity = clarity;

  const script = document.createElement('script');
  script.async = true;
  script.src = `https://www.clarity.ms/tag/${config.clarityProjectId}`;
  document.head.appendChild(script);
};

export const initGA = () => {
  if (!canUseGA() || window.gtag) return;

  window.dataLayer = window.dataLayer ?? [];
  // gtag.js는 dataLayer에 arguments 객체로 들어온 명령만 처리하고 일반 배열은 무시한다.
  // 배열로 넣으면 config·event가 전부 무시돼 GA에 데이터가 하나도 안 들어간다
  window.gtag = function gtag() {
    // eslint-disable-next-line prefer-rest-params
    window.dataLayer?.push(arguments);
  };

  const script = document.createElement('script');
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${config.gaMeasurementId}`;
  document.head.appendChild(script);

  window.gtag('js', new Date());
  window.gtag('config', config.gaMeasurementId, { send_page_view: false });
};

export const trackPageView = (pagePath: string, pageLocation: string) => {
  if (!canUseGA() || !window.gtag) return;

  window.gtag('event', 'page_view', {
    page_path: pagePath,
    page_location: pageLocation,
    page_title: document.title,
  });
};

// Clarity 퍼널 단계로 쓰는 이벤트 이름. Clarity 대시보드 퍼널 설정에 이 값을 그대로 입력한다
export const ANALYTICS_EVENTS = {
  partyCreateClick: 'party_create_click',
  partyKakaoLoginClick: 'party_kakao_login_click',
  rollingPaperCreateClick: 'rolling_paper_create_click',
  rollingPaperKakaoLoginClick: 'rolling_paper_kakao_login_click',
} as const;

// 온보딩(가이드 캐러셀) 이벤트 접두어. `${prefix}_view` 처럼 행동 이름을 붙여 보낸다
export const ONBOARDING_EVENT_PREFIX = {
  party: 'party_onboarding',
  rollingPaper: 'rolling_paper_onboarding',
} as const;

export type OnboardingEventPrefix =
  (typeof ONBOARDING_EVENT_PREFIX)[keyof typeof ONBOARDING_EVENT_PREFIX];

/**
 * view: 온보딩이 뜸 / next: 다음 클릭 / complete: 마지막 장 시작하기 클릭
 * close: X 클릭 / skip: 건너뛰기 클릭 / outside: 배경 클릭·ESC
 */
export type OnboardingAction = 'view' | 'next' | 'complete' | 'close' | 'skip' | 'outside';

export type AnalyticsEventName = (typeof ANALYTICS_EVENTS)[keyof typeof ANALYTICS_EVENTS];

// GA에는 이벤트와 파라미터를, Clarity에는 이벤트 이름과 문자열 파라미터(커스텀 태그)를 보낸다
export const trackEvent = (eventName: string, params?: Record<string, unknown>) => {
  if (canUseClarity() && window.clarity) {
    Object.entries(params ?? {}).forEach(([key, value]) => {
      if (value !== undefined && value !== null) window.clarity?.('set', key, String(value));
    });
    window.clarity('event', eventName);
  }

  if (canUseGA() && window.gtag) {
    window.gtag('event', eventName, params);
  }
};
