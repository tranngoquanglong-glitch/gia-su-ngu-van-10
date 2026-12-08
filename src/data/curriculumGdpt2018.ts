import type {
  DoanChuItem,
  ExamSection,
  GhepCapSet,
  GradeLevel,
  TrucXinhStage,
} from '../types/app.ts';

export interface GradeCurriculum {
  label: string;
  DocHieu: string[];
  NLVH: string[];
  NLXH: string[];
  DGNL: string[];
}

export const CURRICULUM_GDPT2018: Record<GradeLevel, GradeCurriculum> = {
  '10': {
    label: 'Khối 10',
    DocHieu: [
      'Thần thoại',
      'Sử thi',
      'Thơ Đường luật',
      'Thơ tự do',
      'Truyện ngắn',
      'Chèo / Tuồng',
      'Văn bản thông tin',
    ],
    NLVH: [
      'Thần thoại',
      'Sử thi',
      'Thơ Đường luật',
      'Thơ tự do',
      'Truyện ngắn',
      'Chèo / Tuồng',
      'Văn bản thông tin',
    ],
    NLXH: [
      'Nghị luận về một vấn đề xã hội',
      'Bài luận thuyết phục người khác từ bỏ một thói quen hay quan niệm',
    ],
    DGNL: [
      'Đọc hiểu cụm (5 câu)',
      'Tìm lỗi sai (từ vựng / ngữ pháp)',
      'Từ không cùng nhóm',
      'Điền từ ngữ cảnh',
      'Đoạn trích đơn',
    ],
  },
  '11': {
    label: 'Khối 11',
    DocHieu: [
      'Truyện thơ Nôm',
      'Thơ tượng trưng',
      'Truyện ngắn hiện đại',
      'Kí / Tùy bút / Tản văn',
      'Bi kịch',
    ],
    NLVH: [
      'Truyện thơ Nôm',
      'Thơ tượng trưng',
      'Truyện ngắn hiện đại',
      'Kí / Tùy bút / Tản văn',
      'Bi kịch',
    ],
    NLXH: [
      'Nghị luận về một hiện tượng đời sống',
      'Nghị luận về một tư tưởng, đạo lí',
    ],
    DGNL: [
      'Đọc hiểu cụm (5 câu)',
      'Tìm lỗi sai (từ vựng / ngữ pháp)',
      'Từ không cùng nhóm',
      'Điền từ ngữ cảnh',
      'Đoạn trích đơn',
    ],
  },
  '12': {
    label: 'Khối 12',
    DocHieu: [
      'Truyện truyền kì',
      'Tiểu thuyết hiện đại',
      'Thơ hiện đại',
      'Phóng sự / Hồi kí / Nhật kí',
      'Hài kịch',
      'So sánh, đánh giá hai tác phẩm',
    ],
    NLVH: [
      'Truyện truyền kì',
      'Tiểu thuyết hiện đại',
      'Thơ hiện đại',
      'Phóng sự / Hồi kí / Nhật kí',
      'Hài kịch',
      'So sánh, đánh giá hai tác phẩm',
    ],
    NLXH: [
      'Nghị luận về một vấn đề liên quan đến tuổi trẻ (~600 chữ)',
    ],
    DGNL: [
      'Đọc hiểu cụm (5 câu)',
      'Tìm lỗi sai (từ vựng / ngữ pháp)',
      'Từ không cùng nhóm',
      'Điền từ ngữ cảnh',
      'Đoạn trích đơn',
    ],
  },
};

export function getGenresForGradeSection(
  grade: GradeLevel,
  section: ExamSection,
): string[] {
  return CURRICULUM_GDPT2018[grade][section];
}

export const INITIAL_TRUC_XINH: TrucXinhStage[] = [
  {
    id: 'tx-10-damsan',
    grade: '10',
    title: 'Màn 1 · Sử thi Tây Nguyên (Khối 10)',
    secretAnswer: 'Đăm Săn',
    secretAliases: ['dam san', 'su thi dam san', 'chien thang mtao mxay'],
    artworkTheme: 'dam_san',
    artworkCaption: 'Hình tượng người anh hùng Đăm Săn múa khiên giữa đại ngàn Tây Nguyên.',
    pairs: [
      { id: 'p1', left: 'Đăm Săn', right: 'Sử thi anh hùng Ê-đê' },
      { id: 'p2', left: 'Ô-đi-xê', right: 'Hô-me-rơ (Hy Lạp)' },
      { id: 'p3', left: 'Trong lời mẹ hát', right: 'Trương Nam Hương' },
      { id: 'p4', left: 'M’Drong Dăm', right: 'Giao chiến Mtao Ak' },
      { id: 'p5', left: 'Phép phóng đại', right: 'Tô đậm tầm vóc sử thi' },
      { id: 'p6', left: 'Vần chân cách', right: '“xanh – chanh”' },
    ],
  },
  {
    id: 'tx-11-kieu',
    grade: '11',
    title: 'Màn 2 · Truyện thơ Nôm & Thơ tượng trưng (Khối 11)',
    secretAnswer: 'Truyện Kiều',
    secretAliases: ['truyen kieu', 'doan truong tan thanh', 'thuy kieu', 'nguyen du'],
    artworkTheme: 'truyen_kieu',
    artworkCaption: 'Đêm trăng vầng nguyệt & tiếng đàn Kiều trong kiệt tác Truyện Kiều (Nguyễn Du).',
    pairs: [
      { id: 'k1', left: 'Nguyễn Du', right: 'Truyện Kiều (Lục bát)' },
      { id: 'k2', left: 'Xuân Diệu', right: 'Đây mùa thu tới' },
      { id: 'k3', left: 'Nam Cao', right: 'Chí Phèo' },
      { id: 'k4', left: 'Lưu Quang Vũ', right: 'Bi kịch Vũ Như Tô / Kịch hiện đại' },
      { id: 'k5', left: 'Nguyễn Tuân', right: 'Tùy bút giàu chất tài hoa' },
      { id: 'k6', left: 'Tả cảnh ngụ tình', right: 'Bút pháp cổ điển bậc thầy' },
    ],
  },
  {
    id: 'tx-12-taytien',
    grade: '12',
    title: 'Màn 3 · Hào khí Thơ hiện đại (Khối 12)',
    secretAnswer: 'Tây Tiến',
    secretAliases: ['tay tien', 'quang dung', 'doan binh tay tien'],
    artworkTheme: 'tay_tien',
    artworkCaption: 'Đoàn binh Tây Tiến hành quân giữa sương mù núi cao miền Tây Bắc (Quang Dũng).',
    pairs: [
      { id: 't1', left: 'Quang Dũng', right: 'Tây Tiến (Lãng mạn & bi tráng)' },
      { id: 't2', left: 'Tố Hữu', right: 'Việt Bắc (Thơ trữ tình chính trị)' },
      { id: 't3', left: 'Nguyễn Dữ', right: 'Truyền kì mạn lục' },
      { id: 't4', left: 'Vũ Trọng Phụng', right: 'Số đỏ (Hài kịch trào phúng)' },
      { id: 't5', left: 'Nguyễn Minh Châu', right: 'Chiếc thuyền ngoài xa' },
      { id: 't6', left: 'Hồ Chí Minh', right: 'Tuyên ngôn Độc lập' },
    ],
  },
];

export const INITIAL_DOAN_CHU: DoanChuItem[] = [
  {
    id: 'dc-01',
    grade: '10',
    keyword: 'SU THI',
    clue: 'Thể loại tự sự dân gian quy mô lớn kể về chiến công kỳ vĩ của người anh hùng đại diện cho cộng đồng.',
    quote: '“Gặp bảy hòn núi chàng chỉ nhảy một cái là qua…”',
    knowledgeCard: 'Sử thi (anh hùng ca) sử dụng rộng rãi nghệ thuật so sánh trùng điệp, phóng đại và không gian kỳ vĩ gắn với khát vọng cộng đồng (VD: Đăm Săn, M’Drong Dăm, Ô-đi-xê).',
  },
  {
    id: 'dc-02',
    grade: '10',
    keyword: 'PHONG DAI',
    clue: 'Biện pháp tu từ phóng lớn quy mô, tính chất của sự vật để gây ấn tượng mạnh về sức mạnh hoặc tầm vóc.',
    quote: '“Nhà lớn, nhà nhỏ trong buôn bị gió khiên chàng làm cho tốc mái bay hết.”',
    knowledgeCard: 'Phóng đại (nói quá / khoa trương) đặc biệt phổ biến trong sử thi nhằm tôn vinh tài năng phi thường của người anh hùng.',
  },
  {
    id: 'dc-03',
    grade: '10',
    keyword: 'AN DU',
    clue: 'Gọi tên sự vật, hiện tượng này bằng tên sự vật, hiện tượng khác có nét tương đồng (so sánh ngầm).',
    quote: '“Dòng sông lời mẹ ngọt ngào / Đưa con đi cùng đất nước.”',
    knowledgeCard: 'Ẩn dụ giúp hình ảnh thơ hàm súc, giàu sức gợi cảm. Trong “Trong lời mẹ hát”, “dòng sông lời mẹ” ẩn dụ cho mạch nguồn yêu thương bất tận của mẹ.',
  },
  {
    id: 'dc-04',
    grade: '10',
    keyword: 'DAO NGU',
    clue: 'Biện pháp tu từ cú pháp thay đổi trật tự thông thường của cụm từ để nhấn mạnh hình ảnh hoặc cảm xúc.',
    quote: '“Chòng chành nhịp võng ca dao.”',
    knowledgeCard: 'Đưa từ láy “chòng chành” lên đầu câu thơ làm nổi bật nhịp đung đưa êm ả của chiếc võng và âm điệu ngọt ngào của lời ru.',
  },
  {
    id: 'dc-05',
    grade: '11',
    keyword: 'LUC BAT',
    clue: 'Thể thơ truyền thống Việt Nam gồm cặp câu sáu chữ và tám chữ luân phiên, giàu nhạc tính.',
    quote: '“Trăm năm trong cõi người ta / Chữ tài chữ mệnh khéo là ghét nhau.”',
    knowledgeCard: 'Thể thơ lục bát đạt đến đỉnh cao nghệ thuật trong Truyện Kiều của đại thi hào Nguyễn Du.',
  },
  {
    id: 'dc-06',
    grade: '11',
    keyword: 'TUONG TRUNG',
    clue: 'Khuynh hướng thơ dùng hình ảnh thiên nhiên, màu sắc, âm thanh để gợi lên thế giới cảm giác huyền diệu sâu xa.',
    quote: '“Rặng liễu đìu hiu đứng chịu tang / Tóc buồn buông xuống lệ ngàn hàng.”',
    knowledgeCard: 'Thơ tượng trưng chú trọng tính nhạc và sự tương giao giữa các giác quan (tiêu biểu: Xuân Diệu, Hàn Mặc Tử, Bích Khê).',
  },
  {
    id: 'dc-07',
    grade: '11',
    keyword: 'BI KICH',
    clue: 'Thể loại kịch phản ánh xung đột gay gắt giữa khát vọng cao đẹp với thực tại nghiệt ngã dẫn đến kết cục bi thương.',
    quote: 'Xung đột giữa nghệ sĩ thiên tài và nỗi thống khổ của nhân dân trong Cửu Trùng Đài.',
    knowledgeCard: 'Bi kịch mang lại hiệu ứng thanh lọc tâm hồn (Catharsis), giúp người xem suy ngẫm sâu sắc về lý tưởng và trách nhiệm.',
  },
  {
    id: 'dc-08',
    grade: '12',
    keyword: 'TRUYEN KI',
    clue: 'Thể loại văn xuôi trung đại phản ánh hiện thực qua những yếu tố kì ảo, hoang đường nhưng thấm đẫm tinh thần nhân văn.',
    quote: '“Truyền kì mạn lục” — thiên cổ kì bút của Nguyễn Dữ.',
    knowledgeCard: 'Truyện truyền kì kết hợp giữa yếu tố hiện thực và kì ảo để gửi gắm triết lí nhân sinh và phê phán bất công xã hội.',
  },
  {
    id: 'dc-09',
    grade: '12',
    keyword: 'BI TRANG',
    clue: 'Cảm hứng kết hợp giữa mất mát đau thương và khí phách hào hùng, bất khuất, không hề bi lụy.',
    quote: '“Áo bào thay chiếu anh về đất / Sông Mã gầm lên khúc độc hành.”',
    knowledgeCard: 'Cảm hứng lãng mạn và tinh thần bi tráng là hai đặc sắc làm nên tượng đài bất tử về người lính trong “Tây Tiến” (Quang Dũng).',
  },
  {
    id: 'dc-10',
    grade: '12',
    keyword: 'TRIEN VONG',
    clue: 'Hoặc “KHAT VONG” — từ khóa cốt lõi khi viết NLXH về tuổi trẻ và bản lĩnh công dân thời đại mới (đáp án: KHAT VONG).',
    quote: '“Tuổi trẻ không có khát vọng như cánh buồm thiếu gió giữa đại dương.”',
    knowledgeCard: 'Trong đề NLXH Khối 12 (~600 chữ), các luận điểm về khát vọng cống hiến, tự chủ số và trách nhiệm cộng đồng luôn đạt điểm sáng tạo cao.',
  },
];

// Fix dc-10 keyword cleanly so clue matches answer unambiguously
INITIAL_DOAN_CHU[9] = {
  id: 'dc-10',
  grade: '12',
  keyword: 'KHAT VONG',
  clue: 'Ước muốn lớn lao, cháy bỏng thôi thúc tuổi trẻ vươn lên cống hiến và kiến tạo giá trị mới.',
  quote: '“Tuổi trẻ không có ngọn lửa này tựa như con thuyền mất phương hướng giữa đại dương.”',
  knowledgeCard: 'Trong bài NLXH Khối 12 (~600 chữ), biết kết nối khát vọng cá nhân với trách nhiệm cộng đồng giúp bài viết sâu sắc và giàu sức thuyết phục.',
};

export const INITIAL_GHEP_CAP: GhepCapSet[] = [
  {
    id: 'gc-10-01',
    grade: '10',
    title: 'Khối 10 · Tác phẩm – Đặc trưng nghệ thuật',
    pairs: [
      { id: 'g10-1', left: 'M’Drong Dăm', right: 'Phóng đại tầm vóc anh hùng Ê-đê' },
      { id: 'g10-2', left: 'Đăm Săn xin giống lúa', right: 'Tù trưởng chăm lo mùa vụ ấm no' },
      { id: 'g10-3', left: 'Ô-đi-xê (Hô-me-rơ)', right: 'Tên giả “Chẳng Có Ai” giàu trí tuệ' },
      { id: 'g10-4', left: 'Trong lời mẹ hát', right: 'Thể thơ 6 chữ, vần chân “xanh – chanh”' },
      { id: 'g10-5', left: 'Kiểm soát cảm xúc', right: 'Văn bản nghị luận xã hội hiện đại' },
      { id: 'g10-6', left: 'Thơ Đường luật', right: 'Niêm, luật, đối chặt chẽ 7 chữ 8 câu' },
    ],
  },
  {
    id: 'gc-11-01',
    grade: '11',
    title: 'Khối 11 · Tác giả – Phong cách tiêu biểu',
    pairs: [
      { id: 'g11-1', left: 'Nguyễn Du', right: 'Bút pháp tả cảnh ngụ tình bậc thầy' },
      { id: 'g11-2', left: 'Xuân Diệu', right: 'Cảm xúc thiết tha, giao cảm thiên nhiên' },
      { id: 'g11-3', left: 'Nam Cao', right: 'Phân tích tâm lí sắc sảo, triết lí nhân sinh' },
      { id: 'g11-4', left: 'Nguyễn Tuân', right: 'Tùy bút uyên bác, tài hoa, giàu chất tạo hình' },
      { id: 'g11-5', left: 'Nguyễn Huy Tưởng', right: 'Xung đột bi kịch giữa nghệ thuật và đời sống' },
      { id: 'g11-6', left: 'Hàn Mặc Tử', right: 'Trăng – hồn – máu giàu màu sắc tượng trưng' },
    ],
  },
  {
    id: 'gc-12-01',
    grade: '12',
    title: 'Khối 12 · Biện pháp & Tác phẩm trọng tâm',
    pairs: [
      { id: 'g12-1', left: 'Tây Tiến (Quang Dũng)', right: 'Bút pháp lãng mạn kết hợp bi tráng' },
      { id: 'g12-2', left: 'Việt Bắc (Tố Hữu)', right: 'Đối đáp “Mình – Ta” đậm đà tính dân tộc' },
      { id: 'g12-3', left: 'Truyền kì mạn lục', right: 'Kết hợp yếu tố kì ảo & phê phán hiện thực' },
      { id: 'g12-4', left: 'Số đỏ (Vũ Trọng Phụng)', right: 'Trào phúng sắc bén, mâu thuẫn hài kịch' },
      { id: 'g12-5', left: 'Chiếc thuyền ngoài xa', right: 'Nghịch lí giữa nghệ thuật và cuộc đời' },
      { id: 'g12-6', left: 'So sánh 2 tác phẩm', right: 'Tìm điểm tương đồng, khác biệt & lí giải' },
    ],
  },
];
