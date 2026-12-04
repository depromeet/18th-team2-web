import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Swiper, SwiperSlide } from 'swiper/react';
import type { Swiper as SwiperInstance } from 'swiper';

import { CloseIcon } from '@/components/ui/icons/CloseIcon';
import { H4, L2 } from '@/components/ui/Typography';
import { trackEvent, type OnboardingAction, type OnboardingEventPrefix } from '@/lib/analytics';

export interface GuideCarouselItem {
  imageSrc: string;
  text: string;
}

interface GuideCarouselDialogProps {
  isOpen: boolean;
  items: GuideCarouselItem[];
  onClose: () => void;
  ariaLabel?: string;
  /** 지정하면 열림·다음·닫기 등 행동을 분석 이벤트로 보낸다 */
  eventPrefix?: OnboardingEventPrefix;
}

export function GuideCarouselDialog({ isOpen, ...props }: GuideCarouselDialogProps) {
  if (!isOpen) return null;
  return <GuideCarouselDialogContent {...props} />;
}

function GuideCarouselDialogContent({
  items,
  onClose,
  ariaLabel = '이용 가이드',
  eventPrefix,
}: Omit<GuideCarouselDialogProps, 'isOpen'>) {
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const [swiper, setSwiper] = useState<SwiperInstance | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const isLast = activeIndex === items.length - 1;

  // 몇 번째 장에서 어떤 행동을 했는지 보낸다. step은 1부터 센다
  const track = (action: OnboardingAction, step = activeIndex + 1) => {
    if (!eventPrefix) return;
    trackEvent(`${eventPrefix}_${action}`, { [`${eventPrefix}_step`]: step });
  };

  const closeWith = (action: OnboardingAction) => {
    track(action);
    onClose();
  };

  useEffect(() => {
    track('view', 1);
    // 열릴 때 한 번만 보낸다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 열릴 때 닫기 버튼으로 포커스를 옮기고, 닫힐 때 직전 포커스 요소로 복원
  useEffect(() => {
    const previouslyFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeButtonRef.current?.focus();

    return () => previouslyFocused?.focus();
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeWith('outside');
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  });

  const handleNext = () => {
    if (isLast) {
      closeWith('complete');
      return;
    }
    track('next');
    swiper?.slideNext();
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel}
      className="guide-carousel-fade-in fixed inset-0 z-120 flex items-center justify-center"
    >
      <div
        role="presentation"
        className="absolute inset-0 bg-black/75"
        onClick={() => closeWith('outside')}
      />
      <div className="relative flex flex-col items-end gap-2">
        <button
          ref={closeButtonRef}
          type="button"
          aria-label="닫기"
          className="cursor-pointer p-1 text-white"
          onClick={() => closeWith('close')}
        >
          <CloseIcon />
        </button>
        <div className="flex h-108 w-72.5 flex-col overflow-hidden rounded-2xl bg-[#172454]">
          <Swiper
            slidesPerView={1}
            className="min-h-0 w-full flex-1"
            onSwiper={setSwiper}
            onSlideChange={(instance) => setActiveIndex(instance.activeIndex)}
          >
            {items.map((item, index) => (
              <SwiperSlide key={`guide-slide-${index}`} className="flex! flex-col">
                <img
                  src={item.imageSrc}
                  alt=""
                  draggable={false}
                  className="h-70 w-72.5 object-cover"
                />
                <div className="flex flex-1 items-center justify-center px-5">
                  <H4 className="text-center whitespace-pre-line text-white">{item.text}</H4>
                </div>
              </SwiperSlide>
            ))}
          </Swiper>
          <div className="mt-auto flex items-center justify-between px-5 pb-5">
            <button
              type="button"
              className="w-12 max-w-12 cursor-pointer"
              onClick={() => closeWith('skip')}
            >
              <L2 className="text-blue-100">건너뛰기</L2>
            </button>
            <div className="flex items-center gap-1.5">
              {items.map((_, index) => (
                <span
                  key={`guide-dot-${index}`}
                  className={`size-1.5 rounded-full ${
                    index === activeIndex ? 'bg-white' : 'bg-white/30'
                  }`}
                />
              ))}
            </div>
            {/* 건너뛰기와 같은 너비로 맞춰 가운데 점 위치가 흔들리지 않게 한다 */}
            <button
              type="button"
              className="w-12 max-w-12 cursor-pointer text-right whitespace-nowrap"
              onClick={handleNext}
            >
              <L2 className="text-blue-100">{isLast ? '시작하기' : '다음'}</L2>
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
