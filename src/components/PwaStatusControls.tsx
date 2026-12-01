import { Download, RefreshCw, Share, WifiOff, X } from 'lucide-react';
import { AppLanguage } from '../utils/i18n';

interface PwaInstallHeaderButtonProps {
  visible: boolean;
  lang: AppLanguage;
  onClick: () => void;
}

export function PwaInstallHeaderButton({ visible, lang, onClick }: PwaInstallHeaderButtonProps) {
  if (!visible) return null;

  return (
    <button
      type="button"
      data-testid="pwa-install-btn"
      onClick={onClick}
      aria-label={lang === 'en' ? 'Install DAYFLOW app' : 'تثبيت تطبيق DAYFLOW'}
      className="inline-flex min-h-[40px] shrink-0 items-center gap-1 rounded-xl border border-emerald-300/35 bg-emerald-500/20 px-2.5 text-xs font-bold text-white transition-colors hover:bg-emerald-500/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FDB813]"
    >
      <Download className="h-3.5 w-3.5 text-[#FDB813]" aria-hidden="true" />
      <span className="hidden sm:inline">{lang === 'en' ? 'Install' : 'تثبيت'}</span>
    </button>
  );
}

interface PwaOfflineBannerProps {
  isOnline: boolean;
  lang: AppLanguage;
}

export function PwaOfflineBanner({ isOnline, lang }: PwaOfflineBannerProps) {
  if (isOnline) return null;

  return (
    <div
      role="status"
      data-testid="pwa-offline-banner"
      className="mb-4 flex items-center gap-3 rounded-2xl border border-amber-300/80 bg-amber-50/95 px-4 py-3 text-amber-950 shadow-xs"
    >
      <WifiOff className="h-5 w-5 shrink-0 text-amber-700" aria-hidden="true" />
      <div className="min-w-0 flex-1 text-xs leading-relaxed sm:text-sm">
        <p className="font-bold">
          {lang === 'en' ? 'Offline mode active' : 'أنت تعمل الآن بدون اتصال بالإنترنت'}
        </p>
        <p className="text-amber-900/90">
          {lang === 'en'
            ? 'Your tasks, prayers, azkar, and local progress remain saved. Live Quran/Adhan audio streams require an internet connection.'
            : 'تبقى مهامك وصلواتك والأذكار وسجلاتك محفوظة محلياً. تتطلب تلاوات القرآن والأذان المباشرة اتصالاً بالإنترنت.'}
        </p>
      </div>
    </div>
  );
}

interface PwaUpdateToastProps {
  needRefresh: boolean;
  lang: AppLanguage;
  onConfirmUpdate: () => void;
  onDismiss: () => void;
}

export function PwaUpdateToast({
  needRefresh,
  lang,
  onConfirmUpdate,
  onDismiss,
}: PwaUpdateToastProps) {
  if (!needRefresh) return null;

  return (
    <div
      role="status"
      data-testid="pwa-update-toast"
      className="fixed bottom-20 left-4 right-4 z-50 mx-auto flex max-w-md items-center justify-between gap-3 rounded-2xl border border-[#0F2C59]/15 bg-[#0F2C59] px-4 py-3 text-white shadow-xl md:bottom-24"
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <RefreshCw className="h-4 w-4 shrink-0 text-[#FDB813]" aria-hidden="true" />
        <p className="text-xs font-semibold leading-snug sm:text-sm">
          {lang === 'en'
            ? 'A new version of DAYFLOW is ready.'
            : 'يتوفر تحديث جديد لتطبيق DAYFLOW.'}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-1.5">
        <button
          type="button"
          onClick={onConfirmUpdate}
          className="min-h-[36px] rounded-xl bg-[#FDB813] px-3 text-xs font-bold text-[#0F2C59] transition-colors hover:bg-[#FDE047]"
        >
          {lang === 'en' ? 'Update' : 'تحديث'}
        </button>
        <button
          type="button"
          onClick={onDismiss}
          aria-label={lang === 'en' ? 'Dismiss update' : 'لاحقاً'}
          className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-xl text-sky-100 hover:bg-white/10"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

interface PwaIosInstallDialogProps {
  open: boolean;
  lang: AppLanguage;
  onClose: () => void;
}

export function PwaIosInstallDialog({ open, lang, onClose }: PwaIosInstallDialogProps) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pwa-ios-install-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-4 backdrop-blur-xs sm:items-center"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-3xl bg-white p-5 text-[#0F2C59] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-50 text-[#0F2C59]">
              <Share className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 id="pwa-ios-install-title" className="text-base font-extrabold">
                {lang === 'en' ? 'Install DAYFLOW on iPhone / iPad' : 'تثبيت DAYFLOW على جهازك'}
              </h2>
              <p className="text-xs text-slate-500">Safari / iOS</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={lang === 'en' ? 'Close' : 'إغلاق'}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <ol className="mt-4 space-y-2 text-xs leading-relaxed text-slate-700 sm:text-sm">
          <li>
            {lang === 'en'
              ? '1. Tap the Share button in Safari.'
              : '1. اضغط على زر المشاركة (Share) في شريط متصفح Safari.'}
          </li>
          <li>
            {lang === 'en'
              ? '2. Choose "Add to Home Screen".'
              : '2. اختر «إضافة إلى الشاشة الرئيسية» (Add to Home Screen).'}
          </li>
          <li>
            {lang === 'en'
              ? '3. Tap "Add" to launch DAYFLOW in standalone mode.'
              : '3. اضغط «إضافة» ليظهر DAYFLOW كتطبيق مستقل على شاشتك.'}
          </li>
        </ol>
      </div>
    </div>
  );
}
