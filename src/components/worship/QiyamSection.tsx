import { useState } from 'react';
import { BookOpen, Clock, Edit3, Info, MoonStar, Plus, Trash2 } from 'lucide-react';
import {
  DayFlowStoreV2,
  QiyamSessionRecord,
  QiyamWorshipType,
} from '../../utils/dayFlowStoreTypes';
import { QURAN_SURAHS, getSurahByNumber } from '../../utils/egyptianRecitersDb';
import {
  AsrJuristicMethod,
  CalculationMethodId,
  PrayerLocationConfig,
  resolveLocationMeta,
} from '../../utils/prayerTimes';
import {
  computeSessionDurationMinutes,
  getNightBoundariesForDateKey,
  getQiyamSessionsForNight,
  getWorshipCenterState,
  parseLocalDateTimeInTimeZoneMs,
  resolveReferenceNightKey,
  validateAyahRange,
} from '../../utils/worshipCenterLogic';
import {
  QIYAM_TYPE_LABELS,
  formatArabicDateKey,
  formatDateKeyInZone,
  formatTime24InZone,
  formatTimeMsInZone,
  shiftDateKey,
} from './worshipUiHelpers';

interface QiyamSectionProps {
  storeState: DayFlowStoreV2;
  location: PrayerLocationConfig;
  calcMethod: CalculationMethodId;
  asrMethod: AsrJuristicMethod;
  onUpsertQiyamSession: (session: QiyamSessionRecord) => void;
  onDeleteQiyamSession: (sessionId: string) => void;
}

export function QiyamSection({
  storeState,
  location,
  calcMethod,
  asrMethod,
  onUpsertQiyamSession,
  onDeleteQiyamSession,
}: QiyamSectionProps) {
  const meta = resolveLocationMeta(location);
  const autoNight = resolveReferenceNightKey({
    timestampMs: Date.now(),
    location,
    calcMethod,
    asrMethod,
  });

  const [selectedNightKey, setSelectedNightKey] = useState<string>(autoNight.referenceNightKey);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [type, setType] = useState<QiyamWorshipType>('qiyam');
  const [startDateKey, setStartDateKey] = useState<string>(autoNight.referenceNightKey);
  const [startTime24, setStartTime24] = useState<string>('23:30');
  const [endDateKey, setEndDateKey] = useState<string>(shiftDateKey(autoNight.referenceNightKey, 1));
  const [endTime24, setEndTime24] = useState<string>('00:15');
  const [rakaat, setRakaat] = useState<string>('4');
  const [notes, setNotes] = useState<string>('');
  const [linkQuran, setLinkQuran] = useState<boolean>(false);
  const [linkedSurahNumber, setLinkedSurahNumber] = useState<number>(18);
  const [linkedStartAyah, setLinkedStartAyah] = useState<string>('1');
  const [linkedEndAyah, setLinkedEndAyah] = useState<string>('10');
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const wc = getWorshipCenterState(storeState);
  const nightBoundaries = getNightBoundariesForDateKey({
    dateKey: selectedNightKey,
    location,
    calcMethod,
    asrMethod,
  });
  const nightSessions = getQiyamSessionsForNight(wc.qiyamSessions, selectedNightKey);
  const totalNightRakaat = nightSessions.reduce((sum, s) => sum + s.rakaat, 0);
  const totalNightMinutes = nightSessions.reduce((sum, s) => sum + s.durationMinutes, 0);

  const loadSessionForEdit = (session: QiyamSessionRecord) => {
    setEditingId(session.id);
    setSelectedNightKey(session.referenceNightKey);
    setType(session.type);
    setStartDateKey(formatDateKeyInZone(session.startedAtMs, meta.timeZone));
    setStartTime24(formatTime24InZone(session.startedAtMs, meta.timeZone));
    setEndDateKey(formatDateKeyInZone(session.endedAtMs, meta.timeZone));
    setEndTime24(formatTime24InZone(session.endedAtMs, meta.timeZone));
    setRakaat(String(session.rakaat));
    setNotes(session.notes ?? '');
    if (session.linkedQuranRef) {
      setLinkQuran(true);
      setLinkedSurahNumber(session.linkedQuranRef.surahNumber);
      setLinkedStartAyah(String(session.linkedQuranRef.startAyah ?? 1));
      setLinkedEndAyah(String(session.linkedQuranRef.endAyah ?? session.linkedQuranRef.startAyah ?? 1));
    } else {
      setLinkQuran(false);
    }
    setFormError(null);
  };

  const resetFormToNight = (nightKey: string) => {
    setEditingId(null);
    setType('qiyam');
    setStartDateKey(nightKey);
    setStartTime24('23:30');
    setEndDateKey(shiftDateKey(nightKey, 1));
    setEndTime24('00:15');
    setRakaat('4');
    setNotes('');
    setLinkQuran(false);
    setFormError(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const startMs = parseLocalDateTimeInTimeZoneMs(startDateKey, startTime24, meta.timeZone);
    const endMs = parseLocalDateTimeInTimeZoneMs(endDateKey, endTime24, meta.timeZone);
    if (startMs === null || endMs === null) {
      setFormError('صيغة التاريخ أو الوقت غير صالحة.');
      return;
    }
    if (endMs <= startMs) {
      setFormError('وقت الانتهاء يجب أن يكون بعد وقت البدء (تحقق من تاريخ ما بعد منتصف الليل).');
      return;
    }

    const parsedRakaat = Math.round(Number(rakaat));
    if (!Number.isFinite(parsedRakaat) || parsedRakaat < 0) {
      setFormError('عدد الركعات يجب أن يكون رقماً صحيحاً غير سالب.');
      return;
    }

    let linkedRef: QiyamSessionRecord['linkedQuranRef'] | undefined;
    if (linkQuran) {
      const sAyah = Number(linkedStartAyah);
      const eAyah = Number(linkedEndAyah);
      const check = validateAyahRange(linkedSurahNumber, sAyah, eAyah);
      if (!check.valid) {
        setFormError(check.errorAr ?? 'نطاق الآيات غير صالح.');
        return;
      }
      linkedRef = {
        surahNumber: linkedSurahNumber,
        startAyah: sAyah,
        endAyah: eAyah,
      };
    }

    const resolved = resolveReferenceNightKey({
      timestampMs: startMs,
      location,
      calcMethod,
      asrMethod,
    });
    const refNight =
      resolved.phaseOfNight === 'daytime_manual' ? selectedNightKey : resolved.referenceNightKey;

    const nowMs = Date.now();
    const existing = editingId ? wc.qiyamSessions.find((s) => s.id === editingId) : undefined;
    const durationMinutes = computeSessionDurationMinutes(startMs, endMs);

    onUpsertQiyamSession({
      id: editingId ?? `qiyam-${nowMs}-${Math.random().toString(36).slice(2, 6)}`,
      referenceNightKey: refNight,
      type,
      startedAtMs: startMs,
      endedAtMs: endMs,
      durationMinutes,
      rakaat: parsedRakaat,
      notes: notes.trim() || undefined,
      linkedQuranRef: linkedRef,
      createdAt: existing?.createdAt ?? nowMs,
      updatedAt: nowMs,
    });

    setSelectedNightKey(refNight);
    resetFormToNight(refNight);
  };

  // Distinct recent reference nights from existing sessions
  const loggedNightKeys = Array.from(
    new Set(wc.qiyamSessions.map((s) => s.referenceNightKey))
  ).sort((a, b) => b.localeCompare(a));

  return (
    <div className="space-y-6">
      {/* Night Reference Banner */}
      <section className="dayflow-card-warm rounded-3xl p-5 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <MoonStar className="h-5 w-5 text-[#B45309]" aria-hidden="true" />
              <h1 className="text-xl font-extrabold text-[#0F2C59]">سجل القيام والتهجد والوتر</h1>
            </div>
            <p className="mt-1 text-xs text-slate-600">
              الليلة المرجعية: <strong className="text-[#0F2C59]">{formatArabicDateKey(selectedNightKey, meta.timeZone)}</strong> ·
              حدود الليل ({meta.displayNameAr}): من المغرب {nightBoundaries.maghribLabel} حتى الفجر {nightBoundaries.fajrLabel}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="date"
              data-testid="qiyam-night-input"
              aria-label="اختيار الليلة المرجعية"
              value={selectedNightKey}
              onChange={(e) => {
                if (e.target.value) {
                  setSelectedNightKey(e.target.value);
                  if (!editingId) resetFormToNight(e.target.value);
                }
              }}
              className="min-h-[44px] rounded-xl border border-amber-200 bg-white px-3 text-xs font-bold text-[#0F2C59]"
            />
            <button
              type="button"
              onClick={() => {
                setSelectedNightKey(autoNight.referenceNightKey);
                if (!editingId) resetFormToNight(autoNight.referenceNightKey);
              }}
              className="min-h-[44px] rounded-xl bg-[#0F2C59] px-3 text-xs font-bold text-white"
            >
              الليلة الحالية تلقائياً
            </button>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2.5 text-center text-xs">
          <div className="rounded-2xl border border-amber-200/70 bg-white/90 p-3">
            <p className="text-slate-500">جلسات هذه الليلة</p>
            <p
              data-testid="qiyam-night-sessions-count"
              className="mt-0.5 tabular-nums text-lg font-extrabold text-[#0F2C59]"
            >
              {nightSessions.length}
            </p>
          </div>
          <div className="rounded-2xl border border-amber-200/70 bg-white/90 p-3">
            <p className="text-slate-500">مجموع الركعات</p>
            <p
              data-testid="qiyam-night-rakaat-total"
              className="mt-0.5 tabular-nums text-lg font-extrabold text-[#059669]"
            >
              {totalNightRakaat}
            </p>
          </div>
          <div className="rounded-2xl border border-amber-200/70 bg-white/90 p-3">
            <p className="text-slate-500">المدة الإجمالية</p>
            <p className="mt-0.5 tabular-nums text-lg font-extrabold text-[#B45309]">
              {totalNightMinutes} دقيقة
            </p>
          </div>
        </div>
      </section>

      {/* Add / Edit Qiyam Session Form */}
      <section aria-label="إضافة أو تعديل جلسة قيام" className="dayflow-card rounded-3xl p-5 sm:p-6">
        <h2 className="text-lg font-extrabold text-[#0F2C59]">
          {editingId ? 'تعديل جلسة قيام الليل' : 'إضافة جلسة قيام جديدة'}
        </h2>
        <p className="mt-1 text-xs text-slate-600">
          تُسجل الجلسات التي تبدأ قبل منتصف الليل وتنتهي بعده تلقائياً ضمن نفس الليلة المرجعية، وتُحسب المدة بدقة دون استنتاج الركعات تلقائياً.
        </p>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {formError && (
            <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700">
              {formError}
            </p>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">نوع العبادة</label>
              <select
                data-testid="qiyam-type-select"
                value={type}
                onChange={(e) => setType(e.target.value as QiyamWorshipType)}
                className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-[#0F2C59]"
              >
                {Object.entries(QIYAM_TYPE_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">تاريخ البداية</label>
              <input
                type="date"
                data-testid="qiyam-start-date"
                value={startDateKey}
                onChange={(e) => setStartDateKey(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-bold text-[#0F2C59]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">وقت البداية</label>
              <input
                type="time"
                data-testid="qiyam-start-time"
                value={startTime24}
                onChange={(e) => setStartTime24(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-bold text-[#0F2C59]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">تاريخ الانتهاء</label>
              <input
                type="date"
                data-testid="qiyam-end-date"
                value={endDateKey}
                onChange={(e) => setEndDateKey(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-bold text-[#0F2C59]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">وقت الانتهاء</label>
              <input
                type="time"
                data-testid="qiyam-end-time"
                value={endTime24}
                onChange={(e) => setEndTime24(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-bold text-[#0F2C59]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
            <div className="sm:col-span-3">
              <label className="mb-1 block text-xs font-bold text-slate-700">عدد الركعات</label>
              <input
                type="number"
                min={0}
                data-testid="qiyam-rakaat-input"
                value={rakaat}
                onChange={(e) => setRakaat(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-bold text-[#0F2C59]"
              />
            </div>
            <div className="sm:col-span-9">
              <label className="mb-1 block text-xs font-bold text-slate-700">ملاحظة اختيارية</label>
              <input
                type="text"
                data-testid="qiyam-notes-input"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="مثال: دعاء القنوت أو تيسير في التلاوة..."
                className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-[#0F2C59]"
              />
            </div>
          </div>

          {/* Optional Linked Quran Reading Reference (Explicit Non-Duplication Guarantee) */}
          <div className="rounded-2xl border border-sky-100 bg-sky-50/55 p-3.5">
            <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-[#0F2C59]">
              <input
                type="checkbox"
                data-testid="qiyam-link-quran-checkbox"
                checked={linkQuran}
                onChange={(e) => setLinkQuran(e.target.checked)}
                className="h-4 w-4 accent-[#0F2C59]"
              />
              <span>ربط مرجع سورة وآيات مقروءة في هذه الجلسة (اختياري)</span>
            </label>

            {linkQuran && (
              <div className="mt-3 space-y-2.5">
                <p className="flex items-start gap-1.5 text-[11px] text-slate-600">
                  <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0F2C59]" aria-hidden="true" />
                  <span>
                    هذا الربط مرجعي لجلسة القيام فقط، ولا يكرر تلقائياً سجلات الحفظ أو جلسات القرآن المستقلة.
                  </span>
                </p>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  <select
                    value={linkedSurahNumber}
                    onChange={(e) => {
                      const num = Number(e.target.value);
                      setLinkedSurahNumber(num);
                      setLinkedStartAyah('1');
                      setLinkedEndAyah(String(getSurahByNumber(num).ayahCount));
                    }}
                    className="min-h-[42px] rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-[#0F2C59]"
                  >
                    {QURAN_SURAHS.map((s) => (
                      <option key={s.number} value={s.number}>
                        {s.number}. سورة {s.nameAr} ({s.ayahCount} آية)
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={1}
                    value={linkedStartAyah}
                    onChange={(e) => setLinkedStartAyah(e.target.value)}
                    placeholder="من آية"
                    className="min-h-[42px] rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-[#0F2C59]"
                  />
                  <input
                    type="number"
                    min={1}
                    value={linkedEndAyah}
                    onChange={(e) => setLinkedEndAyah(e.target.value)}
                    placeholder="إلى آية"
                    className="min-h-[42px] rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-[#0F2C59]"
                  />
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="submit"
              data-testid="qiyam-save-btn"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#0F2C59] px-5 text-xs font-bold text-white hover:bg-[#173D7A]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>{editingId ? 'حفظ التعديلات' : 'تسجيل جلسة القيام'}</span>
            </button>
            {editingId && (
              <button
                type="button"
                onClick={() => resetFormToNight(selectedNightKey)}
                className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-4 text-xs font-bold text-slate-700"
              >
                إلغاء التعديل
              </button>
            )}
          </div>
        </form>
      </section>

      {/* Multi-Session List for Selected Reference Night */}
      <section aria-label="جلسات هذه الليلة" className="dayflow-card rounded-3xl p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-extrabold text-[#0F2C59]">
            جلسات ليلة {formatArabicDateKey(selectedNightKey, meta.timeZone)}
          </h2>
          {loggedNightKeys.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {loggedNightKeys.slice(0, 5).map((nk) => (
                <button
                  key={nk}
                  type="button"
                  onClick={() => setSelectedNightKey(nk)}
                  className={`min-h-[34px] rounded-lg border px-2.5 text-[11px] font-bold ${
                    nk === selectedNightKey
                      ? 'border-[#0F2C59] bg-[#0F2C59] text-white'
                      : 'border-slate-200 bg-[#F4F7FA] text-[#0F2C59]'
                  }`}
                >
                  {nk}
                </button>
              ))}
            </div>
          )}
        </div>

        {nightSessions.length === 0 ? (
          <p className="mt-4 rounded-2xl border border-slate-100 bg-[#F4F7FA] p-4 text-center text-xs text-slate-600">
            لا توجد جلسات مسجلة لهذه الليلة بعد — يمكنك تسجيل جلسة واحدة أو عدة جلسات متفرقة.
          </p>
        ) : (
          <div className="mt-4 space-y-3">
            {nightSessions.map((session) => {
              const linkedSurah = session.linkedQuranRef
                ? getSurahByNumber(session.linkedQuranRef.surahNumber)
                : null;
              return (
                <div
                  key={session.id}
                  data-testid={`qiyam-session-${session.id}`}
                  className="rounded-2xl border border-slate-100 bg-[#F4F7FA] p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-lg bg-[#0F2C59] px-2.5 py-0.5 text-xs font-bold text-white">
                          {QIYAM_TYPE_LABELS[session.type]}
                        </span>
                        <span className="tabular-nums text-xs font-extrabold text-[#059669]">
                          {session.rakaat} ركعات
                        </span>
                        <span className="inline-flex items-center gap-1 tabular-nums text-xs font-bold text-[#B45309]">
                          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                          {session.durationMinutes} دقيقة
                        </span>
                      </div>
                      <p className="mt-1.5 text-xs text-slate-600">
                        من {formatTimeMsInZone(session.startedAtMs, meta.timeZone)} إلى{' '}
                        {formatTimeMsInZone(session.endedAtMs, meta.timeZone)}
                      </p>
                      {linkedSurah && session.linkedQuranRef && (
                        <p className="mt-1 inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F2C59]">
                          <BookOpen className="h-3.5 w-3.5 text-[#10B981]" aria-hidden="true" />
                          <span>
                            مرجع التلاوة: سورة {linkedSurah.nameAr}
                            {session.linkedQuranRef.startAyah
                              ? ` (آية ${session.linkedQuranRef.startAyah}–${session.linkedQuranRef.endAyah ?? session.linkedQuranRef.startAyah})`
                              : ''}
                          </span>
                        </p>
                      )}
                      {session.notes && (
                        <p className="mt-1 text-xs text-slate-600">{session.notes}</p>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => loadSessionForEdit(session)}
                        aria-label="تعديل الجلسة"
                        className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-slate-200 bg-white text-[#0F2C59] hover:bg-sky-50"
                      >
                        <Edit3 className="h-4 w-4" aria-hidden="true" />
                      </button>

                      {confirmDeleteId === session.id ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            data-testid={`qiyam-confirm-delete-${session.id}`}
                            onClick={() => {
                              onDeleteQiyamSession(session.id);
                              setConfirmDeleteId(null);
                            }}
                            className="min-h-[40px] rounded-xl bg-rose-600 px-2.5 text-xs font-bold text-white"
                          >
                            حذف
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-2 text-xs font-bold text-slate-600"
                          >
                            إلغاء
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(session.id)}
                          aria-label="حذف الجلسة"
                          className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-rose-200 bg-rose-50 text-rose-700"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
