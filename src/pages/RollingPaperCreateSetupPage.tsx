import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import CalendarColorIcon from '@/assets/images/icons/calendar-color.svg?react';
import CalendarMonoIcon from '@/assets/images/icons/calendar-mono.svg?react';
import { Button } from '@/components/ui/Button';
import { Loading } from '@/components/ui/Loading';
import { PageHeader } from '@/components/ui/PageHeader';
import { LoginPromptSheet } from '@/components/ui/LoginPromptSheet';
import { ANALYTICS_EVENTS, trackEvent } from '@/lib/analytics';
import { H1, L1 } from '@/components/ui/Typography';
import { DatePickerPopover } from '@/components/party-create/DatePickerPopover';
import { EditableNamePill } from '@/components/party-create/EditableNamePill';
import { HighlightPill } from '@/components/party-create/HighlightPill';
import { InvitationCard } from '@/components/party-create/InvitationCard';
import { RollingPaperOnboarding } from '@/components/party-create/RollingPaperOnboarding';
import { StackedInvitationBackdrop } from '@/components/party-create/StackedInvitationBackdrop';
import { ROLLING_PAPER_DURATION_DAYS } from '@/constants/partyCreate';
import { ROUTES } from '@/constants/routes';
import { useAnchoredOverlay } from '@/hooks/useAnchoredOverlay';
import { useCreateHostName } from '@/hooks/useCreateHostName';
import { useMe } from '@/services/auth';
import { useActivateInviteLink, useCreatePaperOnlyParty } from '@/services/party-create';
import { useAuthStore } from '@/stores/useAuthStore';
import {
  addDays,
  formatDotDate,
  formatIsoDate,
  formatKoreanDate,
  formatKoreanShortDate,
  getTodayMidnight,
} from '@/utils/date';

// 비회원이 롤링페이퍼 생성 시 로그인하러 다녀오는 동안 입력값을 보존한다
const ROLLING_PAPER_SETUP_DRAFT_KEY = 'rolling-paper-setup-draft';

interface RollingPaperSetupDraft {
  selectedDate: string | null;
  hostName: string;
}

function readRollingPaperSetupDraft(): RollingPaperSetupDraft | null {
  try {
    const raw = window.sessionStorage.getItem(ROLLING_PAPER_SETUP_DRAFT_KEY);
    return raw ? (JSON.parse(raw) as RollingPaperSetupDraft) : null;
  } catch {
    return null;
  }
}

function saveRollingPaperSetupDraft(draft: RollingPaperSetupDraft) {
  try {
    window.sessionStorage.setItem(ROLLING_PAPER_SETUP_DRAFT_KEY, JSON.stringify(draft));
  } catch {
    // 저장소 접근이 막힌 환경에서는 로그인 후 입력값이 초기화된다
  }
}

function clearRollingPaperSetupDraft() {
  try {
    window.sessionStorage.removeItem(ROLLING_PAPER_SETUP_DRAFT_KEY);
  } catch {
    /* empty */
  }
}

export default function RollingPaperCreateSetupPage() {
  const navigate = useNavigate();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const { data: meData, isLoading: isMeLoading } = useMe();

  const { defaultHostName, hostName, setHostName } = useCreateHostName(meData?.data?.name);
  const today = getTodayMidnight();
  const [createError, setCreateError] = useState<string | null>(null);
  const { mutate: createPaperOnlyParty, isPending: isCreatingParty } = useCreatePaperOnlyParty();
  const { mutate: activateInviteLink, isPending: isActivatingInviteLink } = useActivateInviteLink();
  const isPending = isCreatingParty || isActivatingInviteLink;

  const [draft] = useState(readRollingPaperSetupDraft);
  const [selectedDate, setSelectedDate] = useState<Date>(() =>
    draft?.selectedDate ? new Date(draft.selectedDate) : today,
  );
  // 기본 날짜를 노출하지 않고 사용자가 직접 고르게 한다
  const [hasSelectedDate, setHasSelectedDate] = useState(() => Boolean(draft?.selectedDate));
  const isReady = Boolean(hostName && hasSelectedDate);
  const titleStep = !hostName ? 'name' : !hasSelectedDate ? 'date' : 'done';
  // required: 생성하기 버튼에서 로그인 유도 / resume: 로그인 도중 돌아왔을 때 이어서 로그인 유도
  const [loginPromptMode, setLoginPromptMode] = useState<'required' | 'resume' | null>(null);
  const [isDatePickerOpen, setIsDatePickerOpen] = useState(false);
  const { anchorRef: datePillRef, position: datePickerPosition } =
    useAnchoredOverlay<HTMLSpanElement>(isDatePickerOpen);

  const endDate = addDays(selectedDate, ROLLING_PAPER_DURATION_DAYS);
  const footerDate = hasSelectedDate
    ? `${formatDotDate(selectedDate)}  ~  ${formatDotDate(endDate)}`
    : '';

  useEffect(() => {
    if (!draft) return;
    if (draft.hostName) setHostName(draft.hostName);

    if (isAuthenticated) {
      clearRollingPaperSetupDraft();
      return;
    }

    // 카카오 로그인 화면에서 완료하지 않고 돌아온 경우 — 입력값은 복원하고 이어서 로그인을 권한다
    useAuthStore.getState().setRedirectUrl(ROUTES.createRollingPaperSetup);
    setLoginPromptMode('resume');
    // 마운트 시 한 번만 복원한다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 시트를 닫으면 로그인하지 않기로 한 것이므로 저장해 둔 입력값과 로그인 후 이동 경로를 비우고 화면에 남는다
  const handleCloseLoginPrompt = () => {
    clearRollingPaperSetupDraft();
    useAuthStore.getState().clearRedirectUrl();
    setLoginPromptMode(null);
  };

  const handleClosePicker = () => {
    setIsDatePickerOpen(false);
  };

  const handleSelectDate = (date: Date | undefined) => {
    if (!date) return;
    setSelectedDate(date);
    setHasSelectedDate(true);
    setIsDatePickerOpen(false);
  };

  const handleCreateRollingPaper = () => {
    if (!hostName) return;

    trackEvent(ANALYTICS_EVENTS.rollingPaperCreateClick, { logged_in: isAuthenticated });

    if (!isAuthenticated) {
      saveRollingPaperSetupDraft({
        selectedDate: hasSelectedDate ? selectedDate.toISOString() : null,
        hostName,
      });
      useAuthStore.getState().setRedirectUrl(ROUTES.createRollingPaperSetup);
      setLoginPromptMode('required');
      return;
    }

    setCreateError(null);
    createPaperOnlyParty(
      {
        celebrantNickname: hostName,
        startedDate: formatIsoDate(selectedDate),
      },
      {
        onSuccess: (createRes) => {
          const partyId = createRes.data?.partyId;
          if (partyId == null) {
            setCreateError('롤링페이퍼 생성 응답을 확인할 수 없어요.');
            return;
          }

          activateInviteLink(partyId, {
            onSuccess: (inviteRes) => {
              const inviteToken = inviteRes.data?.token;
              if (!inviteToken) {
                setCreateError('초대장 링크 응답을 확인할 수 없어요.');
                return;
              }

              navigate(ROUTES.createRollingPaperComplete, {
                state: {
                  hostName,
                  startDate: selectedDate.toISOString(),
                  endDate: endDate.toISOString(),
                  partyId,
                  inviteToken,
                },
              });
            },
            onError: () => setCreateError('초대장 링크를 생성하지 못했어요.'),
          });
        },
        onError: () => setCreateError('롤링페이퍼를 생성하지 못했어요.'),
      },
    );
  };

  return (
    <div className="bg-gradient-bg relative flex min-h-dvh flex-col">
      {isMeLoading && <Loading />}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-0 bottom-0 left-0 z-0 h-[38vh] bg-gradient-to-b from-[#EEF5FF]/0 via-[#EEF5FF] to-[#F5F9FF]"
      />
      <div className="relative z-10">
        <PageHeader />
      </div>

      {createError && (
        <div className="fixed top-4 left-1/2 z-50 -translate-x-1/2 rounded-lg bg-black/70 px-4 py-3 text-sm text-white">
          {createError}
        </div>
      )}

      <H1
        key={titleStep}
        className="create-setup-title-swap relative z-10 mt-2 px-5 tracking-[-0.0002em]"
      >
        {titleStep === 'name' ? (
          <>
            나만의 롤링페이퍼를 <br />
            만들어볼까요?
          </>
        ) : titleStep === 'date' ? (
          <>
            받는 날짜를{' '}
            <span className="text-red-500">생일 {ROLLING_PAPER_DURATION_DAYS}일 전</span>으로 <br />
            설정해 주세요
          </>
        ) : (
          <>
            시작일인 <span className="text-red-500">{formatKoreanShortDate(selectedDate)}</span>{' '}
            오후 10시부터 <br />
            롤링페이퍼를 확인할 수 있어요
          </>
        )}
      </H1>

      <div className="relative mt-[clamp(36px,7svh,72px)]">
        {isDatePickerOpen && (
          <button
            type="button"
            aria-label="선택창 닫기"
            className="fixed inset-0 z-40 cursor-default"
            onClick={handleClosePicker}
          />
        )}
        <div className="relative z-10 flex justify-center">
          <InvitationCard title="롤링페이퍼 초대장" footerDate={footerDate}>
            <div className="text-head-1 text-grey-600 relative flex flex-col gap-3 font-normal tracking-[-0.0002em]">
              <div className="flex flex-wrap items-center gap-x-1.5 gap-y-2">
                <span className="inline-flex items-center gap-x-1.5 whitespace-nowrap">
                  <EditableNamePill
                    value={hostName}
                    fallbackValue={defaultHostName}
                    onChange={setHostName}
                  />
                  <span className="text-head-3">님의</span>
                </span>
              </div>
              <span className="text-head-3">롤링페이퍼를</span>
              <div className="relative flex flex-wrap items-center gap-x-1.5 gap-y-2">
                <span ref={datePillRef} className="inline-flex">
                  <HighlightPill
                    variant={isDatePickerOpen ? 'active' : hasSelectedDate ? 'filled' : 'outlined'}
                    icon={
                      isDatePickerOpen || !hasSelectedDate ? (
                        <CalendarColorIcon className="h-6 w-6 shrink-0" aria-hidden="true" />
                      ) : (
                        <CalendarMonoIcon className="h-6 w-6 shrink-0" aria-hidden="true" />
                      )
                    }
                    onClick={() => setIsDatePickerOpen((open) => !open)}
                  >
                    {hasSelectedDate ? formatKoreanDate(selectedDate) : '날짜선택'}
                  </HighlightPill>
                </span>
                <span className="text-head-3">부터</span>
              </div>
              <div className="flex flex-wrap items-center gap-x-1.5 gap-y-2">
                {/* 날짜를 고르기 전에는 마감일 대신 받는 기간을 연한 회색으로 안내한다 */}
                <strong
                  className={`font-semibold ${hasSelectedDate ? 'text-blue-500' : 'text-grey-200'}`}
                >
                  {hasSelectedDate
                    ? formatKoreanShortDate(endDate)
                    : `${ROLLING_PAPER_DURATION_DAYS}일 후`}
                </strong>
                <span className="text-head-3">까지 받아요</span>
              </div>
            </div>
          </InvitationCard>
        </div>
        <StackedInvitationBackdrop />
      </div>

      {isDatePickerOpen && datePickerPosition && (
        <DatePickerPopover
          selectedDate={hasSelectedDate ? selectedDate : undefined}
          minDate={today}
          position={datePickerPosition}
          onSelectDate={handleSelectDate}
        />
      )}

      <div className="pb-safe-bottom-4 relative z-30 mt-auto px-5 pt-12 [@media_(hover:none)_and_(pointer:coarse)_and_(min-width:768px)_and_(min-height:900px)]:mt-10 [@media_(hover:none)_and_(pointer:coarse)_and_(min-width:768px)_and_(min-height:900px)]:pb-10">
        <div className="relative">
          {!isAuthenticated && (
            <div className="absolute bottom-full left-1/2 z-30 -mb-2 -translate-x-1/2">
              <div className="rolling-paper-share-tooltip bg-blue-1000 relative flex w-max items-center justify-center rounded-xl px-3 py-2 whitespace-nowrap">
                <L1 className="font-bold! text-white">
                  내 롤링페이퍼를 만들려면 로그인이 필요해요
                </L1>
                <span
                  aria-hidden
                  className="border-t-blue-1000 absolute -bottom-1.75 left-4 h-0 w-0 border-x-[6px] border-t-[8px] border-x-transparent"
                />
              </div>
            </div>
          )}
          <Button
            variant="primary"
            size="full"
            disabled={!isReady || isPending}
            onClick={handleCreateRollingPaper}
          >
            롤링페이퍼 생성하기
          </Button>
        </div>
      </div>
      <RollingPaperOnboarding />
      <LoginPromptSheet
        titlePrefix="롤링페이퍼를 나만 보려면"
        loginEventName={ANALYTICS_EVENTS.rollingPaperKakaoLoginClick}
        isOpen={loginPromptMode !== null}
        onClose={handleCloseLoginPrompt}
        title={loginPromptMode === 'resume' ? '이어서 로그인할까요?' : undefined}
        description={
          loginPromptMode === 'resume'
            ? '로그인하면 1초만에 생성이 완료돼요'
            : '로그인하면 링크로 언제든 다시 볼 수 있어요'
        }
      />
    </div>
  );
}
