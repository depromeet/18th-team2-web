import { useEffect, useState, type ReactNode } from 'react';
import kakaoIcon from '@/assets/icons/icon-kakao.svg';
import { CloseIcon } from '@/components/ui/icons/CloseIcon';
import { B1, H3 } from '@/components/ui/Typography';
import { trackEvent, type AnalyticsEventName } from '@/lib/analytics';
import { redirectToKakaoLogin } from '@/services/auth';

interface LoginPromptSheetProps {
  isOpen: boolean;
  onClose: () => void;
  titlePrefix?: string;
  /** 지정하면 "{titlePrefix} 로그인이 필요해요" 대신 이 제목만 보여준다 */
  title?: ReactNode;
  description?: string;
  /** 카카오 로그인 버튼을 누를 때 보낼 분석 이벤트 이름 */
  loginEventName?: AnalyticsEventName;
}

export function LoginPromptSheet({
  isOpen,
  onClose,
  titlePrefix = '파티를 만들기 위해서는',
  title,
  description,
  loginEventName,
}: LoginPromptSheetProps) {
  const [isAnimatedOpen, setIsAnimatedOpen] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setIsAnimatedOpen(false);
      return;
    }

    const frame = window.requestAnimationFrame(() => {
      setIsAnimatedOpen(true);
    });

    return () => window.cancelAnimationFrame(frame);
  }, [isOpen]);

  return (
    <div
      className={`fixed inset-0 z-50 flex items-end justify-center transition-all duration-300 ${isOpen ? 'visible' : 'invisible'}`}
    >
      <div
        className={`absolute inset-0 bg-black/50 transition-opacity duration-300 ${isAnimatedOpen ? 'opacity-100' : 'opacity-0'}`}
        onClick={onClose}
      />
      <div
        className={`relative w-full max-w-93.75 px-2.5 pb-[calc(24px+env(safe-area-inset-bottom))] transition-transform duration-300 ease-out ${isAnimatedOpen ? 'translate-y-0' : 'translate-y-full'}`}
      >
        <div className="relative rounded-2xl bg-white px-5 py-5">
          <button type="button" className="text-grey-400 absolute top-4 right-5" onClick={onClose}>
            <CloseIcon width={20} height={20} />
          </button>
          <div className="mb-5">
            <H3 className="text-grey-900">
              {title ?? (
                <>
                  {titlePrefix}
                  <br />
                  로그인이 필요해요
                </>
              )}
            </H3>
            {description && <B1 className="text-grey-400 mt-1 font-medium">{description}</B1>}
          </div>
          <button
            type="button"
            className="rounded-btn-lg text-body-1 flex h-14 w-full items-center justify-center gap-1 bg-[#FEE500] font-semibold text-[#191919]"
            onClick={() => {
              if (loginEventName) trackEvent(loginEventName);
              redirectToKakaoLogin();
            }}
          >
            <img src={kakaoIcon} alt="" className="h-5 w-5" />
            카카오로 3초만에 시작하기
          </button>
        </div>
      </div>
    </div>
  );
}
