export type AudioRightsStatus = 'verified' | 'unverified' | 'unknown';

export interface AudioSourceRightsMetadata {
  originName: string;
  rightsStatus: AudioRightsStatus;
  rightsNoteAr: string;
  publicStreamAccessible: boolean;
}

export interface NaqshbandiTrack {
  id: string;
  titleAr: string;
  subtitleAr: string;
  audioUrl: string;
  rights: AudioSourceRightsMetadata;
}

export interface AsmaVoiceTrack {
  id: string;
  reciterAr: string;
  styleAr: string;
  audioUrl: string;
  isPrimary?: boolean;
  rights: AudioSourceRightsMetadata;
}

const ARCHIVE_ORG_UNVERIFIED_RIGHTS: AudioSourceRightsMetadata = {
  originName: 'Internet Archive (archive.org)',
  rightsStatus: 'unverified',
  rightsNoteAr:
    'ملف صوتي متاح عبر archive.org للاستماع العام؛ لم يُتحقق من تراخيص الاستخدام التجاري.',
  publicStreamAccessible: true,
};

export const NAQSHBANDI_IBTIHALAT: NaqshbandiTrack[] = [
  {
    id: 'naqshbandi-mawlay',
    titleAr: 'مولاي إني ببابك قد بسطّت يدي',
    subtitleAr: 'الابتهال الخالد للشيخ سيد النقشبندي في المناجاة والرجاء',
    audioUrl:
      'https://archive.org/download/20210512_20210512_1236/%D9%85%D9%88%D9%84%D8%A7%D9%8A_%D8%A5%D9%86%D9%8A_%D8%A8%D8%A8%D8%A7%D8%A8%D9%83_%D9%82%D8%AF_%D8%A8%D8%B3%D8%B7%D9%91%D8%AA_%D9%8A%D8%AF%D9%8A_-_%D8%A5%D8%A8%D8%AA%D9%87%D8%A7%D9%84_%D8%B1%D8%A7%D8%A6%D8%B9_%D9%84%D9%84%D8%B4%D9%8A%D8%AE_%D8%B3%D9%8A%D8%AF_%D8%A7%D9%84%D9%86%D9%82%D8%B4%D8%A8%D9%86%D8%AF%D9%8A.mp3',
    rights: { ...ARCHIVE_ORG_UNVERIFIED_RIGHTS },
  },
  {
    id: 'naqshbandi-agheeb',
    titleAr: 'أغيب وذو اللطائف لا يغيب',
    subtitleAr: 'ابتهال في التوكل على الله ولطفه الخفي بعباده',
    audioUrl:
      'https://archive.org/download/Sama3almelouk_yahoo_20160525/%D8%A3%D8%BA%D9%8A%D8%A8.mp3',
    rights: { ...ARCHIVE_ORG_UNVERIFIED_RIGHTS },
  },
  {
    id: 'naqshbandi-nafsi',
    titleAr: 'نفسي يا رب',
    subtitleAr: 'دعاء خاشع وتضرع إلى الله بطمأنينة القلب والسكينة',
    audioUrl:
      'https://archive.org/download/Sama3almelouk_yahoo_20160525/%D9%86%D9%81%D8%B3%D9%89%20%D9%8A%D8%A7%D8%B1%D8%A8.mp3',
    rights: { ...ARCHIVE_ORG_UNVERIFIED_RIGHTS },
  },
  {
    id: 'naqshbandi-yanoor',
    titleAr: 'يا نور كل شيء',
    subtitleAr: 'مناجاة روحانية في التسبيح والثناء على نور السماوات والأرض',
    audioUrl:
      'https://archive.org/download/Sama3almelouk_yahoo_20160525/%D9%8A%D8%A7%20%D9%86%D9%88%D8%B1.mp3',
    rights: { ...ARCHIVE_ORG_UNVERIFIED_RIGHTS },
  },
  {
    id: 'naqshbandi-ya-rabbi',
    titleAr: 'يا ربي إن عظمت ذنوبي',
    subtitleAr: 'ابتهال في الرجاء وعفو الله الواسع ومغفرته',
    audioUrl:
      'https://archive.org/download/Sama3almelouk_yahoo_20160525/%D9%8A%D8%A7%D8%B1%D8%A8%D9%8A%20%D8%A5%D9%86%20%D8%B9%D8%B8%D9%85%D8%AA%20%D8%B0%D9%86%D9%88%D8%A8%D9%8A.mp3',
    rights: { ...ARCHIVE_ORG_UNVERIFIED_RIGHTS },
  },
];

/**
 * Removed unverified commercial music source (cdn1.esm3.com Hisham Abbas track) per Phase 3 Audio Integrity audit.
 * Retained only the Archive.org Sheikh Sayed Naqshbandi track with explicit rights metadata.
 */
export const ASMA_AL_HUSNA_VOICES: AsmaVoiceTrack[] = [
  {
    id: 'asma-naqshbandi',
    reciterAr: 'الشيخ سيد النقشبندي',
    styleAr: 'ابتهال أسماء الله الحسنى الخاشع',
    audioUrl:
      'https://archive.org/download/qr_20201208/%D8%A3%D8%B3%D9%85%D8%A7%D8%A1%20%D8%A7%D9%84%D9%84%D9%87%20%D8%A7%D9%84%D8%AD%D8%B3%D9%86%D9%89%20%D8%A8%D8%B5%D9%88%D8%AA%20%D8%A7%D9%84%D8%B4%D9%8A%D8%AE%20%D8%B3%D9%8A%D8%AF%20%D8%A7%D9%84%D9%86%D9%82%D8%B4%D8%A8%D9%86%D8%AF%D9%8A.mp3',
    isPrimary: true,
    rights: { ...ARCHIVE_ORG_UNVERIFIED_RIGHTS },
  },
];

export const REMOVED_UNVERIFIED_AUDIO_HOSTS = ['cdn1.esm3.com'] as const;

export function getAdjacentNaqshbandiTrack(
  currentId: string,
  direction: 1 | -1 = 1
): NaqshbandiTrack {
  const idx = NAQSHBANDI_IBTIHALAT.findIndex((t) => t.id === currentId);
  if (idx === -1) return NAQSHBANDI_IBTIHALAT[0];
  const nextIdx =
    (idx + direction + NAQSHBANDI_IBTIHALAT.length) % NAQSHBANDI_IBTIHALAT.length;
  return NAQSHBANDI_IBTIHALAT[nextIdx];
}
