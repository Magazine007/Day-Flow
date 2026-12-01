import { useMemo, useState } from 'react';
import { Calendar, Check, Info, RotateCcw, Star, Undo2 } from 'lucide-react';
import { DayFlowStoreV2 } from '../../utils/dayFlowStoreTypes';
import { playNavSound, playPopSound } from '../../utils/soundEngine';
import {
  calculateAzkarCategoryStats,
  getDailyLogSafe,
  getPersistentAzkarFavorites,
} from '../../utils/worshipCenterLogic';
import {
  ALL_AZKAR_ITEMS,
  AZKAR_CATEGORIES,
  AzkarCategoryId,
  getAzkarItemsByCategory,
} from '../../utils/worshipData';
import { formatArabicDateKey } from './worshipUiHelpers';

type AzkarFilterTab = AzkarCategoryId | 'favorites';

interface AzkarDuaSectionProps {
  storeState: DayFlowStoreV2;
  todayDateKey: string;
  timeZone: string;
  isEveningDefault: boolean;
  onAdjustAzkarCount: (dateKey: string, zikrId: string, delta: number) => void;
  onResetAzkarCount: (dateKey: string, zikrId: string) => void;
  onToggleAzkarFavorite: (zikrId: string) => void;
}

export function AzkarDuaSection({
  storeState,
  todayDateKey,
  timeZone,
  isEveningDefault,
  onAdjustAzkarCount,
  onResetAzkarCount,
  onToggleAzkarFavorite,
}: AzkarDuaSectionProps) {
  const [selectedDateKey, setSelectedDateKey] = useState(todayDateKey);
  const [activeTab, setActiveTab] = useState<AzkarFilterTab>(
    isEveningDefault ? 'evening' : 'morning'
  );

  const day = getDailyLogSafe(storeState, selectedDateKey);
  const favoriteIds = getPersistentAzkarFavorites(storeState);
  const favoriteSet = useMemo(() => new Set(favoriteIds), [favoriteIds]);

  const items = useMemo(() => {
    if (activeTab === 'favorites') {
      return ALL_AZKAR_ITEMS.filter((item) => favoriteSet.has(item.id));
    }
    return getAzkarItemsByCategory(activeTab);
  }, [activeTab, favoriteSet]);

  const activeCategoryMeta = AZKAR_CATEGORIES.find((c) => c.id === activeTab);

  return (
    <div className="space-y-6">
      <section className="dayflow-card-warm rounded-3xl p-5 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-bold text-[#B45309]">الأذكار اليومية والمفضلة الدائمة</p>
            <h1 className="mt-1 text-xl font-extrabold text-[#0F2C59]">مركز الأذكار والأدعية</h1>
            <p className="mt-1 text-xs text-slate-600">
              {formatArabicDateKey(selectedDateKey, timeZone)} · عدادات الأذكار محفوظة لكل تاريخ، بينما المفضلة تبقى محفوظة عبر الأيام.
            </p>
          </div>
          <label className="flex min-h-[44px] items-center gap-2 self-start rounded-xl border border-amber-200 bg-white px-3 text-xs font-bold text-[#0F2C59]">
            <Calendar className="h-4 w-4 text-[#B45309]" aria-hidden="true" />
            <input
              type="date"
              data-testid="azkar-date-input"
              aria-label="تاريخ الأذكار"
              value={selectedDateKey}
              onChange={(e) => {
                if (e.target.value) setSelectedDateKey(e.target.value);
              }}
              className="bg-transparent text-xs font-bold text-[#0F2C59] focus:outline-none"
            />
          </label>
        </div>

        {/* 6 Categories + Favorites Tab */}
        <div
          role="tablist"
          aria-label="فئات الأذكار والأدعية"
          className="mt-4 flex flex-wrap gap-2"
        >
          {AZKAR_CATEGORIES.map((cat) => {
            const catStats = calculateAzkarCategoryStats(day.azkarProgress, cat.id);
            const active = activeTab === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                data-testid={`azkar-tab-${cat.id}`}
                aria-selected={active}
                onClick={() => {
                  playNavSound();
                  setActiveTab(cat.id);
                }}
                className={`inline-flex min-h-[42px] items-center gap-2 rounded-xl border px-3.5 text-xs font-bold transition-colors ${
                  active
                    ? 'border-[#0F2C59] bg-[#0F2C59] text-white'
                    : 'border-amber-200/80 bg-white text-[#0F2C59] hover:bg-amber-50'
                }`}
              >
                <span>{cat.shortLabelAr}</span>
                <span
                  dir="ltr"
                  className={`tabular-nums text-[11px] ${
                    active ? 'text-[#FDB813]' : 'text-slate-500'
                  }`}
                >
                  {catStats.completedCount}/{catStats.totalCount}
                </span>
              </button>
            );
          })}

          <button
            type="button"
            role="tab"
            data-testid="azkar-tab-favorites"
            aria-selected={activeTab === 'favorites'}
            onClick={() => {
              playNavSound();
              setActiveTab('favorites');
            }}
            className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border px-3.5 text-xs font-bold transition-colors ${
              activeTab === 'favorites'
                ? 'border-[#B45309] bg-[#FDB813] text-[#0F2C59]'
                : 'border-amber-200/80 bg-white text-[#B45309] hover:bg-amber-50'
            }`}
          >
            <Star className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
            <span>المفضلة ({favoriteIds.length})</span>
          </button>
        </div>
      </section>

      {/* Active Category List */}
      <section aria-label="قائمة الأذكار المختارة" className="dayflow-card rounded-3xl p-5 sm:p-6">
        <div className="border-b border-slate-100 pb-3">
          <h2 className="text-lg font-extrabold text-[#0F2C59]">
            {activeTab === 'favorites' ? 'الأذكار والأدعية المفضلة' : activeCategoryMeta?.labelAr}
          </h2>
          <p className="mt-0.5 text-xs text-slate-600">
            {activeTab === 'favorites'
              ? 'تبقى هذه القائمة محفوظة في جميع التواريخ دون تصفير عداداتك اليومية.'
              : activeCategoryMeta?.descriptionAr}
          </p>
        </div>

        {items.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-slate-100 bg-[#F4F7FA] p-6 text-center">
            <p className="text-sm font-bold text-[#0F2C59]">لا توجد أذكار في المفضلة بعد</p>
            <p className="mt-1 text-xs text-slate-500">
              اضغط على أيقونة النجمة بجانب أي ذكر أو دعاء لإضافته هنا.
            </p>
          </div>
        ) : (
          <div className="mt-4 divide-y divide-slate-100">
            {items.map((zikr) => {
              const count = day.azkarProgress[zikr.id] ?? 0;
              const done = count >= zikr.targetCount;
              const isFav = favoriteSet.has(zikr.id);

              return (
                <article
                  key={zikr.id}
                  data-testid={`zikr-item-${zikr.id}`}
                  className={`py-4 first:pt-2 last:pb-1 ${done ? 'opacity-80' : ''}`}
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <button
                      type="button"
                      onClick={() => {
                        playPopSound();
                        onAdjustAzkarCount(selectedDateKey, zikr.id, 1);
                      }}
                      className="flex-1 rounded-2xl p-1 text-right transition-colors hover:bg-sky-50/45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F2C59]"
                    >
                      <p className="font-amiri text-xl leading-loose text-[#0F2C59]">{zikr.text}</p>
                      <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-bold text-[#B45309]">{zikr.reference}</span>
                        {!zikr.metadataVerified && (
                          <span className="inline-flex items-center gap-1 rounded-lg bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                            <Info className="h-3 w-3" aria-hidden="true" />
                            <span>تخريج عام غير مسند</span>
                          </span>
                        )}
                      </div>
                      {zikr.virtueAr && (
                        <p className="mt-1 text-xs leading-relaxed text-slate-600">
                          {zikr.virtueAr}
                        </p>
                      )}
                    </button>

                    {/* Controls: +1 Counter, Undo -1, Reset 0, Favorite Star */}
                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      <button
                        type="button"
                        data-testid={`zikr-inc-${zikr.id}`}
                        onClick={() => {
                          playPopSound();
                          onAdjustAzkarCount(selectedDateKey, zikr.id, 1);
                        }}
                        aria-label={`زيادة عداد الذكر (${count} من ${zikr.targetCount})`}
                        className={`inline-flex min-h-[44px] min-w-[78px] items-center justify-center gap-1.5 rounded-xl border px-3 tabular-nums text-xs font-extrabold transition-colors ${
                          done
                            ? 'border-[#10B981] bg-[#10B981] text-white'
                            : 'border-sky-200 bg-sky-50 text-[#0F2C59] hover:border-[#0F2C59]'
                        }`}
                      >
                        {done && <Check className="h-3.5 w-3.5 stroke-[2.5]" aria-hidden="true" />}
                        <span dir="ltr">
                          {count} / {zikr.targetCount}
                        </span>
                      </button>

                      <button
                        type="button"
                        data-testid={`zikr-undo-${zikr.id}`}
                        disabled={count === 0}
                        onClick={() => {
                          playNavSound();
                          onAdjustAzkarCount(selectedDateKey, zikr.id, -1);
                        }}
                        aria-label="تراجع خطوة واحدة"
                        className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                      >
                        <Undo2 className="h-4 w-4" aria-hidden="true" />
                      </button>

                      <button
                        type="button"
                        data-testid={`zikr-reset-${zikr.id}`}
                        disabled={count === 0}
                        onClick={() => {
                          playNavSound();
                          onResetAzkarCount(selectedDateKey, zikr.id);
                        }}
                        aria-label="تصفير عداد هذا الذكر"
                        className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                      >
                        <RotateCcw className="h-4 w-4" aria-hidden="true" />
                      </button>

                      <button
                        type="button"
                        data-testid={`zikr-fav-${zikr.id}`}
                        onClick={() => {
                          playNavSound();
                          onToggleAzkarFavorite(zikr.id);
                        }}
                        aria-pressed={isFav}
                        aria-label={isFav ? 'إزالة من المفضلة' : 'إضافة إلى المفضلة'}
                        className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border transition-colors ${
                          isFav
                            ? 'border-[#FDB813] bg-amber-50 text-[#B45309]'
                            : 'border-slate-200 bg-white text-slate-400 hover:text-[#B45309]'
                        }`}
                      >
                        <Star
                          className={`h-4 w-4 ${isFav ? 'fill-current' : ''}`}
                          aria-hidden="true"
                        />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
