import { Sparkles } from 'lucide-react';
import { FutureImpactStats } from '../utils/dayFlowLogic';

interface FutureImpactBarProps {
  stats: FutureImpactStats;
}

export function FutureImpactBar({ stats }: FutureImpactBarProps) {
  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - stats.percentage / 100);

  return (
    <section
      aria-label="تأثيرك المستقبلي"
      className="dayflow-card rounded-3xl p-5 sm:p-6"
    >
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 shrink-0 text-[#FDB813]" aria-hidden="true" />
            <h2 className="text-lg font-bold text-[#0F2C59] sm:text-xl">تأثيرك المستقبلي</h2>
          </div>

          <p className="mt-1 text-xs font-medium text-slate-600">
            {stats.levelLabelAr} · {stats.completedPrayersCount}/{stats.totalPrayersCount} صلوات ·{' '}
            {stats.completedTasksCount}/{stats.totalTasksCount} مهام
          </p>

          <p className="mt-1.5 tabular-nums text-xs font-semibold text-[#10B981]">
            {stats.energyPoints} نقطة بركة وإنجاز
          </p>
        </div>

        {/* Emerald Green (#10B981) Circular Progress Ring */}
        <div
          role="progressbar"
          aria-valuenow={stats.percentage}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="مقياس إنجاز المهام والصلوات اليومية"
          className="relative flex h-24 w-24 shrink-0 items-center justify-center"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 84 84"
            className="h-full w-full -rotate-90"
          >
            <circle
              cx="42"
              cy="42"
              r={radius}
              fill="none"
              stroke="#E2E8F0"
              strokeWidth="7"
            />
            <circle
              cx="42"
              cy="42"
              r={radius}
              fill="none"
              stroke="#10B981"
              strokeWidth="7"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              className="transition-all duration-500 ease-out"
            />
          </svg>
          <span
            data-testid="future-impact-percentage"
            className="tabular-nums absolute text-xl font-extrabold text-[#0F2C59]"
          >
            {stats.percentage}%
          </span>
        </div>
      </div>

      {/* Spiritual Reflection in Amiri */}
      <p className="font-amiri mt-3.5 border-t border-slate-100 pt-3 text-base leading-relaxed text-slate-700 sm:text-lg">
        {stats.reflectionAr}
      </p>
    </section>
  );
}
