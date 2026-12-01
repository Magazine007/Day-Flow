import { useMemo, useState } from 'react';
import { ChevronDown, CloudSun, Compass, HandHeart, Lightbulb, MoonStar, RefreshCw, Sparkles, Sun } from 'lucide-react';
import { FollowUpAnalysis, FollowUpPrompt } from '../utils/companionPlanner';
import { FutureImpactStats } from '../utils/dayFlowLogic';
import {
  buildSmartPeriodBundle,
  SmartTabKind,
} from '../utils/smartRecommendations';
import { playNavSound, playPopSound } from '../utils/soundEngine';
import { MosquePalmSilhouette } from './DayFlowBrandArt';

interface SmartRecommendationCardProps {
  egyptHours: number;
  impactStats: FutureImpactStats;
  followUp?: FollowUpAnalysis;
  planApproved?: boolean;
  onOpenCompanion?: () => void;
  onHandlePromptAction?: (prompt: FollowUpPrompt) => void;
  onSnoozePrompts?: () => void;
}

const MODE_TABS: Array<{ id: SmartTabKind; label: string; Icon: typeof Sparkles }> = [
  { id: 'recommendation', label: 'توصية الوقت الحالي', Icon: Sparkles },
  { id: 'zikr', label: 'ذكر', Icon: MoonStar },
  { id: 'dua', label: 'دعاء', Icon: HandHeart },
  { id: 'fact', label: 'معلومة', Icon: Lightbulb },
];

export function SmartRecommendationCard({
  egyptHours,
  impactStats,
  followUp,
  planApproved,
  onOpenCompanion,
  onHandlePromptAction,
  onSnoozePrompts,
}: SmartRecommendationCardProps) {
  const [isExpanded, setIsExpanded] = useState(true);
  const [activeTab, setActiveTab] = useState<SmartTabKind>('recommendation');
  const [itemIndexOffset, setItemIndexOffset] = useState(0);

  const bundle = useMemo(
    () => buildSmartPeriodBundle(egyptHours, impactStats),
    [egyptHours, impactStats]
  );

  const PeriodIcon =
    bundle.period === 'morning'
      ? Sun
      : bundle.period === 'afternoon'
        ? CloudSun
        : MoonStar;

  const currentItem = useMemo(() => {
    if (activeTab === 'recommendation') return bundle.recommendation;
    const list =
      activeTab === 'zikr'
        ? bundle.zikrList
        : activeTab === 'dua'
          ? bundle.duaList
          : bundle.factList;
    return list[itemIndexOffset % list.length] ?? list[0];
  }, [activeTab, bundle, itemIndexOffset]);

  const canCycleWithinTab = activeTab !== 'recommendation';

  return (
    <section
      aria-label="المساعد والتوصيات الذكية حسب الوقت"
      data-testid="smart-recommendation-card"
      className="dayflow-card-warm relative mb-6 overflow-hidden rounded-3xl"
    >
      {/* Very subtle dawn sky & mosque-palm backdrop in light mode */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[linear-gradient(135deg,rgba(224,242,254,0.65)_0%,rgba(255,255,255,0.92)_55%,rgba(254,243,199,0.5)_100%)]"
      />
      <MosquePalmSilhouette
        className="pointer-events-none absolute inset-x-0 bottom-0 h-24 w-full opacity-[0.06]"
        fillColor="#0F2C59"
        windowColor="#FDB813"
      />

      <div className="relative z-10">
        {/* Accordion Header Bar */}
        <button
          type="button"
          data-testid="smart-companion-toggle"
          aria-expanded={isExpanded}
          onClick={() => {
            playNavSound();
            setIsExpanded((prev) => !prev);
          }}
          className="flex min-h-[60px] w-full items-center justify-between gap-3 px-5 py-3.5 text-right transition-colors hover:bg-sky-50/45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#0F2C59]"
        >
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#FDB813] to-[#F59E0B] text-[#0F2C59] shadow-xs">
              <PeriodIcon className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-bold text-[#0F2C59] sm:text-base">
                  الشريك الذكي · {bundle.periodLabelAr}
                </h2>
              </div>
              <p className="truncate text-xs text-slate-600">{bundle.summaryHintAr}</p>
            </div>
          </div>

          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-sky-200/80 bg-white/85 px-3 py-1.5 text-xs font-bold text-[#0F2C59]">
            <span className="hidden sm:inline">{isExpanded ? 'إخفاء' : 'توسيع'}</span>
            <ChevronDown
              className={`h-4 w-4 transition-transform duration-300 ${
                isExpanded ? 'rotate-180' : 'rotate-0'
              }`}
              aria-hidden="true"
            />
          </span>
        </button>

        {/* Smooth CSS Grid Accordion Collapse / Expand Body */}
        <div
          className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out ${
            isExpanded ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
          }`}
        >
          <div className="overflow-hidden">
            <div
              data-testid="smart-companion-body"
              className="space-y-3.5 border-t border-sky-100/90 px-5 pb-5 pt-4"
            >
              {/* Quick Mode Switcher Buttons */}
              <div
                role="tablist"
                aria-label="التبديل بين التوصية والذكر والدعاء والمعلومة"
                className="flex flex-wrap items-center justify-between gap-2"
              >
                <div className="flex flex-wrap gap-1.5">
                  {MODE_TABS.map(({ id, label, Icon }) => {
                    const active = activeTab === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        data-testid={`smart-tab-${id}`}
                        onClick={() => {
                          playNavSound();
                          setActiveTab(id);
                          setItemIndexOffset(0);
                        }}
                        className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F2C59] ${
                          active
                            ? 'border-[#0F2C59] bg-[#0F2C59] text-white shadow-xs'
                            : 'border-sky-200/90 bg-white/90 text-[#0F2C59] hover:border-[#0F2C59]/40 hover:bg-sky-50'
                        }`}
                      >
                        <Icon
                          className={`h-3.5 w-3.5 ${active ? 'text-[#FDB813]' : 'text-[#B45309]'}`}
                          aria-hidden="true"
                        />
                        <span>{label}</span>
                      </button>
                    );
                  })}
                </div>

                {canCycleWithinTab && (
                  <button
                    type="button"
                    data-testid="smart-cycle-item"
                    onClick={() => {
                      playNavSound();
                      setItemIndexOffset((i) => i + 1);
                    }}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-amber-200/90 bg-amber-50/75 px-3 text-xs font-bold text-[#0F2C59] transition-colors hover:bg-amber-100/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F2C59]"
                  >
                    <RefreshCw className="h-3.5 w-3.5 text-[#B45309]" aria-hidden="true" />
                    <span>تحديث</span>
                  </button>
                )}
              </div>

              {/* Active Smart Content Box */}
              <div
                data-testid="smart-active-content"
                className="rounded-2xl border border-sky-200/75 bg-white/90 p-4 shadow-2xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-[#0F2C59] sm:text-base">
                    {currentItem.titleAr}
                  </h3>
                  <span className="text-[11px] font-bold text-[#B45309]">
                    {currentItem.sourceAr}
                  </span>
                </div>
                <p
                  className={`mt-2 leading-relaxed text-slate-700 ${
                    activeTab === 'zikr' || activeTab === 'dua'
                      ? 'font-amiri text-xl leading-loose text-[#0F2C59]'
                      : 'text-sm'
                  }`}
                >
                  {currentItem.bodyAr}
                </p>
              </div>

              {followUp && (
                <div
                  data-testid="home-companion-bridge"
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sky-200/80 bg-white/95 px-4 py-3"
                >
                  <div className="min-w-0 flex-1">
                    {followUp.activePrompt ? (
                      <>
                        <p className="text-xs font-bold text-[#B45309]">
                          {followUp.activePrompt.titleAr}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-600">
                          {followUp.activePrompt.messageAr}
                        </p>
                      </>
                    ) : (
                      <>
                        <p className="text-xs font-bold text-[#0F2C59]">
                          المساعد الشخصي · {planApproved ? 'خطة اليوم معتمدة' : 'خطة مقترحة جاهزة للمراجعة'}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-600 tabular-nums">
                          توازن اليوم {followUp.summary.completionRate}% · {followUp.summary.overdueCount} متأخرة · {followUp.summary.conflictCount} تعارض
                        </p>
                      </>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {followUp.activePrompt && onHandlePromptAction && (
                      <button
                        type="button"
                        data-testid="home-prompt-action"
                        onClick={() => {
                          playPopSound();
                          onHandlePromptAction(followUp.activePrompt!);
                        }}
                        className="min-h-[38px] rounded-xl bg-[#10B981] px-3 text-xs font-bold text-white hover:bg-[#059669]"
                      >
                        {followUp.activePrompt.actionLabelAr}
                      </button>
                    )}
                    {followUp.activePrompt && onSnoozePrompts && (
                      <button
                        type="button"
                        onClick={() => {
                          playNavSound();
                          onSnoozePrompts();
                        }}
                        className="min-h-[38px] rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-600 hover:text-[#0F2C59]"
                      >
                        غفوة ساعة
                      </button>
                    )}
                    {onOpenCompanion && (
                      <button
                        type="button"
                        data-testid="open-smart-companion-btn"
                        onClick={() => {
                          playNavSound();
                          onOpenCompanion();
                        }}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#0F2C59] px-3.5 text-xs font-bold text-white hover:bg-[#173E7A]"
                      >
                        <Compass className="h-3.5 w-3.5 text-[#FDB813]" aria-hidden="true" />
                        <span>خطة اليوم والمساعد</span>
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
