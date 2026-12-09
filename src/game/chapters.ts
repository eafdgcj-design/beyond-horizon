export interface ChapterDef {
  id: number;
  title: string;
  subtitle: string;
  gravity: number;
  ready: boolean;
  brief: string;
}

export const CHAPTERS: ChapterDef[] = [
  {
    id: 0,
    title: 'التدريب: موقع الإطلاق',
    subtitle: 'الحركة والكاميرا والدفع النفاث',
    gravity: 1.0,
    ready: true,
    brief:
      'جاذبية الأرض الكاملة. تعلّم الحركة بالجويستيك، الجري، القفز، والدفع النفاث. اقترب من الحطام واضغط تفاعل لبدء المهمة.',
  },
  {
    id: 1,
    title: 'الفصل 1: المدار والثقب الدودي',
    subtitle: 'جاذبية صفرية',
    gravity: 0.0,
    ready: true,
    brief: 'قُد المركبة Ranger والتحم بمحطة إنديورانس الدوّارة، ثم اعبر الثقب الدودي وتجنّب حلقات التشويه.',
  },
  {
    id: 2,
    title: 'الفصل 2: كوكب المحيط',
    subtitle: 'جاذبية ثقيلة 1.30G',
    gravity: 1.3,
    ready: false,
    brief: 'أمواج مدّ عاتية تحت غارغانتوا. ابحث عن الصندوق الأسود وأضئ المنارات.',
  },
  {
    id: 3,
    title: 'الفصل 3: كوكب الجليد',
    subtitle: 'جاذبية خفيفة 0.80G',
    gravity: 0.8,
    ready: false,
    brief: 'عاصفة ثلجية وقفزات عالية. أعد تشغيل جهاز الإرسال في المحطة المهجورة.',
  },
  {
    id: 4,
    title: 'الفصل 4: غارغانتوا والتيسراكت',
    subtitle: 'مناورة حول الثقب الأسود',
    gravity: 0.6,
    ready: false,
    brief: 'مقلاع حول غارغانتوا، ثم دخول التيسراكت ونقل البيانات الكمومية.',
  },
];

export function chapterById(id: number): ChapterDef {
  return CHAPTERS.find((c) => c.id === id) ?? CHAPTERS[0];
}
