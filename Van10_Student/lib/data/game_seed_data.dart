/// Dữ liệu mẫu (Seed Data) phong phú chuẩn Ngữ văn 10–12 (GDPT 2018)
/// Gồm: 3 màn Trúc Xinh, 10 câu Đoán Chữ Văn Học, 3 bộ Ghép Cặp Chữ Tốc Độ.

class TrucXinhPair {
  final String left;
  final String right;
  const TrucXinhPair(this.left, this.right);
}

class TrucXinhStage {
  final String id;
  final String grade;
  final String title;
  final String secretAnswer;
  final String secretHint;
  final String imageUrl;
  final String artTheme; // 'tay_nguyen' | 'truyen_kieu' | 'tay_tien'
  final List<TrucXinhPair> pairs;

  const TrucXinhStage({
    required this.id,
    required this.grade,
    required this.title,
    required this.secretAnswer,
    required this.secretHint,
    this.imageUrl = '',
    required this.artTheme,
    required this.pairs,
  });
}

class DoanChuQuestion {
  final String id;
  final String grade;
  final String keyword;
  final String clue;
  final String quote;
  final String knowledgeCard;
  final String imageUrl;

  const DoanChuQuestion({
    required this.id,
    required this.grade,
    required this.keyword,
    required this.clue,
    required this.quote,
    required this.knowledgeCard,
    this.imageUrl = '',
  });
}

class GhepCapPair {
  final String id;
  final String left;
  final String right;

  const GhepCapPair({
    required this.id,
    required this.left,
    required this.right,
  });
}

class GhepCapSet {
  final String id;
  final String grade;
  final String title;
  final List<GhepCapPair> pairs;

  const GhepCapSet({
    required this.id,
    required this.grade,
    required this.title,
    required this.pairs,
  });
}

/// Chuẩn hóa tiếng Việt không dấu, viết hoa để đối chiếu đáp án linh hoạt trên điện thoại.
String normalizeVietnamese(String input) {
  const withDia =
      'àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ'
      'ÀÁẠẢÃÂẦẤẬẨẪĂẰẮẶẲẴÈÉẸẺẼÊỀẾỆỂỄÌÍỊỈĨÒÓỌỎÕÔỒỐỘỔỖƠỜỚỢỞỠÙÚỤỦŨƯỪỨỰỬỮỲÝỴỶỸĐ';
  const withoutDia =
      'aaaaaaaaaaaaaaaaaeeeeeeeeeeeiiiiiooooooooooooooooouuuuuuuuuuuyyyyyd'
      'AAAAAAAAAAAAAAAAAEEEEEEEEEEEIIIIIOOOOOOOOOOOOOOOOOUUUUUUUUUUUYYYYYD';
  final sb = StringBuffer();
  for (int i = 0; i < input.length; i++) {
    final ch = input[i];
    final idx = withDia.indexOf(ch);
    sb.write(idx >= 0 ? withoutDia[idx] : ch);
  }
  return sb
      .toString()
      .toUpperCase()
      .replaceAll(RegExp(r'[^A-Z0-9 ]'), '')
      .replaceAll(RegExp(r'\s+'), ' ')
      .trim();
}

const List<TrucXinhStage> kSeedTrucXinhStages = [
  TrucXinhStage(
    id: 'tx-10',
    grade: '10',
    title: 'Bức tranh Sử thi Tây Nguyên (Khối 10)',
    secretAnswer: 'DAM SAN',
    secretHint: 'Người anh hùng sử thi Ê-đê dũng mãnh đánh thắng Mtao Mxây và đi bắt Nữ Thần Mặt Trời.',
    artTheme: 'tay_nguyen',
    pairs: [
      TrucXinhPair('Đăm Săn', 'Sử thi Ê-đê'),
      TrucXinhPair('Ô-đi-xê', 'Hô-me-rơ'),
      TrucXinhPair('M’Drong Dăm', 'H’Bia Sun'),
      TrucXinhPair('Trong lời mẹ hát', 'Trương Nam Hương'),
      TrucXinhPair('Phóng đại', 'Tầm vóc anh hùng'),
      TrucXinhPair('Thơ Đường luật', 'Thất ngôn bát cú'),
    ],
  ),
  TrucXinhStage(
    id: 'tx-11',
    grade: '11',
    title: 'Tuyệt tác Truyện thơ Nôm & Lãng mạn (Khối 11)',
    secretAnswer: 'TRUYEN KIEU',
    secretHint: 'Kiệt tác 3254 câu thơ lục bát của Đại thi hào Nguyễn Du.',
    artTheme: 'truyen_kieu',
    pairs: [
      TrucXinhPair('Nguyễn Du', 'Truyện Kiều'),
      TrucXinhPair('Xuân Diệu', 'Vội vàng'),
      TrucXinhPair('Nam Cao', 'Chí Phèo'),
      TrucXinhPair('Nguyễn Tuân', 'Chữ người tử tù'),
      TrucXinhPair('Lưu Quang Vũ', 'Hồn Trương Ba, da hàng thịt'),
      TrucXinhPair('Hàn Mặc Tử', 'Đây thôn Vĩ Dạ'),
    ],
  ),
  TrucXinhStage(
    id: 'tx-12',
    grade: '12',
    title: 'Hành khúc Tây Tiến & Văn học Hiện đại (Khối 12)',
    secretAnswer: 'TAY TIEN',
    secretHint: 'Bài thơ hào hùng, lãng mạn của Quang Dũng gắn với sông Mã và đoàn binh không mọc tóc.',
    artTheme: 'tay_tien',
    pairs: [
      TrucXinhPair('Quang Dũng', 'Tây Tiến'),
      TrucXinhPair('Nguyễn Khoa Điềm', 'Đất Nước'),
      TrucXinhPair('Nguyễn Minh Châu', 'Chiếc thuyền ngoài xa'),
      TrucXinhPair('Vũ Trọng Phụng', 'Số đỏ'),
      TrucXinhPair('Nguyễn Dữ', 'Truyền kì mạn lục'),
      TrucXinhPair('Tố Hữu', 'Việt Bắc'),
    ],
  ),
];

const List<DoanChuQuestion> kSeedDoanChuQuestions = [
  DoanChuQuestion(
    id: 'dc-1',
    grade: '10',
    keyword: 'SU THI',
    clue: 'Thể loại tự sự dân gian quy mô lớn ngợi ca người anh hùng cộng đồng.',
    quote: '"Gặp bảy hòn núi chàng chỉ nhảy một cái là qua..."',
    knowledgeCard:
        'Sử thi anh hùng phản ánh những sự kiện trọng đại của cộng đồng qua hình tượng người anh hùng kì vĩ và bút pháp phóng đại.',
  ),
  DoanChuQuestion(
    id: 'dc-2',
    grade: '10',
    keyword: 'PHONG DAI',
    clue: 'Biện pháp tu từ phóng lớn quy mô, tính chất của sự vật để gây ấn tượng mạnh.',
    quote: '"Nhảy một cái vượt qua bảy ngọn núi, bảy thác nước..."',
    knowledgeCard:
        'Phóng đại (nói quá) là đặc trưng nghệ thuật nổi bật trong sử thi giúp tô đậm sức mạnh phi thường của nhân vật.',
  ),
  DoanChuQuestion(
    id: 'dc-3',
    grade: '10',
    keyword: 'AN DU',
    clue: 'Gọi tên sự vật, hiện tượng này bằng tên sự vật, hiện tượng khác có nét tương đồng.',
    quote: '"Thời gian chạy qua tóc mẹ / Một màu trắng đến nôn nao..."',
    knowledgeCard:
        'Ẩn dụ giúp câu thơ giàu sức gợi hình, gợi cảm và mở rộng tầng nghĩa biểu tượng sâu lắng.',
  ),
  DoanChuQuestion(
    id: 'dc-4',
    grade: '10',
    keyword: 'LUC BAT',
    clue: 'Thể thơ truyền thống của dân tộc Việt Nam gồm cặp câu 6 chữ và 8 chữ.',
    quote: '"Trăm năm trong cõi người ta / Chữ tài chữ mệnh khéo là ghét nhau."',
    knowledgeCard:
        'Thơ lục bát có âm điệu uyển chuyển, giàu nhạc tính, gieo vần lưng giữa chữ thứ 6 câu lục và chữ thứ 6 câu bát.',
  ),
  DoanChuQuestion(
    id: 'dc-5',
    grade: '11',
    keyword: 'BI KICH',
    clue: 'Thể loại kịch khai thác xung đột căng thẳng giữa khát vọng cao đẹp và thực tại nghiệt ngã.',
    quote: '"Không thể bên trong một đằng, bên ngoài một nẻo được. Tôi muốn được là tôi toàn vẹn."',
    knowledgeCard:
        'Bi kịch thanh lọc tâm hồn người đọc (catharsis) thông qua sự lựa chọn quyết liệt bảo vệ phẩm giá của nhân vật.',
  ),
  DoanChuQuestion(
    id: 'dc-6',
    grade: '11',
    keyword: 'TUONG TRUNG',
    clue: 'Trào lưu thơ dùng hình ảnh có tính biểu tượng và nhạc điệu tinh tế để gợi thế giới tâm linh.',
    quote: '"Sóng gợn tràng giang buồn điệp điệp..."',
    knowledgeCard:
        'Thơ tượng trưng chú trọng sự tương giao giữa các giác quan, nhạc tính và ý nghĩa đa tầng.',
  ),
  DoanChuQuestion(
    id: 'dc-7',
    grade: '11',
    keyword: 'TUY BUT',
    clue: 'Thể loại kí thiên về biểu lộ cảm xúc, suy tư phóng khoáng và cái tôi tài hoa của tác giả.',
    quote: '"Sông Đà tuôn dài tuôn dài như một áng tóc trữ tình..."',
    knowledgeCard:
        'Tùy bút kết hợp chất liệu đời sống thực tế với cảm xúc trữ tình đậm nét và ngôn ngữ giàu chất thơ.',
  ),
  DoanChuQuestion(
    id: 'dc-8',
    grade: '12',
    keyword: 'TRUYEN KI',
    clue: 'Thể loại văn xuôi trung đại kết hợp yếu tố hiện thực và yếu tố kì ảo.',
    quote: '"Truyền kì mạn lục" — thiên cổ kì bút của Nguyễn Dữ.',
    knowledgeCard:
        'Truyện truyền kì mượn thế giới ma quái, tiên thần để phản ánh sâu sắc hiện thực xã hội và số phận con người.',
  ),
  DoanChuQuestion(
    id: 'dc-9',
    grade: '12',
    keyword: 'HAI KICH',
    clue: 'Thể loại kịch dùng tiếng cười châm biếm, phê phán những thói hư tật xấu.',
    quote: 'Nhân vật tạo nên tình huống "dở khóc dở cười" để phơi bày sự giả dối.',
    knowledgeCard:
        'Hài kịch xây dựng xung đột giữa cái thấp kém tự tô vẽ với chuẩn mực đạo đức lành mạnh của xã hội.',
  ),
  DoanChuQuestion(
    id: 'dc-10',
    grade: '12',
    keyword: 'PHONG SU',
    clue: 'Thể loại kí điều tra, ghi chép chân thực các sự kiện, vấn đề nóng của đời sống xã hội.',
    quote: '"Cơm thầy cơm cô", "Kĩ nghệ lấy Tây" — Vũ Trọng Phụng.',
    knowledgeCard:
        'Phóng sự kết hợp tính thời sự xác thực của báo chí với nghệ thuật miêu tả, bình luận sắc sảo của văn học.',
  ),
];

const List<GhepCapSet> kSeedGhepCapSets = [
  GhepCapSet(
    id: 'gc-10',
    grade: '10',
    title: 'Khối 10 · Sử thi, Thơ & Biện pháp tu từ',
    pairs: [
      GhepCapPair(id: '10-1', left: 'Sử thi Ê-đê', right: 'Đăm Săn, M’Drong Dăm'),
      GhepCapPair(id: '10-2', left: 'Hô-me-rơ', right: 'Sử thi Ô-đi-xê'),
      GhepCapPair(id: '10-3', left: 'Trương Nam Hương', right: 'Trong lời mẹ hát'),
      GhepCapPair(id: '10-4', left: 'Phóng đại', right: 'Tô đậm tầm vóc anh hùng'),
      GhepCapPair(id: '10-5', left: 'Nguyễn Trãi', right: 'Bình Ngô đại cáo'),
      GhepCapPair(id: '10-6', left: 'Chèo cổ', right: 'Xúy Vân giả dại'),
    ],
  ),
  GhepCapSet(
    id: 'gc-11',
    grade: '11',
    title: 'Khối 11 · Truyện thơ Nôm, Thơ Mới & Truyện ngắn',
    pairs: [
      GhepCapPair(id: '11-1', left: 'Nguyễn Du', right: 'Truyện Kiều'),
      GhepCapPair(id: '11-2', left: 'Nam Cao', right: 'Chí Phèo'),
      GhepCapPair(id: '11-3', left: 'Xuân Diệu', right: 'Vội vàng'),
      GhepCapPair(id: '11-4', left: 'Hàn Mặc Tử', right: 'Đây thôn Vĩ Dạ'),
      GhepCapPair(id: '11-5', left: 'Nguyễn Tuân', right: 'Chữ người tử tù'),
      GhepCapPair(id: '11-6', left: 'Lưu Quang Vũ', right: 'Hồn Trương Ba, da hàng thịt'),
    ],
  ),
  GhepCapSet(
    id: 'gc-12',
    grade: '12',
    title: 'Khối 12 · Thơ hiện đại, Tiểu thuyết & Truyền kì',
    pairs: [
      GhepCapPair(id: '12-1', left: 'Quang Dũng', right: 'Tây Tiến'),
      GhepCapPair(id: '12-2', left: 'Vũ Trọng Phụng', right: 'Số đỏ'),
      GhepCapPair(id: '12-3', left: 'Nguyễn Minh Châu', right: 'Chiếc thuyền ngoài xa'),
      GhepCapPair(id: '12-4', left: 'Nguyễn Dữ', right: 'Truyền kì mạn lục'),
      GhepCapPair(id: '12-5', left: 'Nguyễn Khoa Điềm', right: 'Đất Nước'),
      GhepCapPair(id: '12-6', left: 'Hồ Chí Minh', right: 'Tuyên ngôn Độc lập'),
    ],
  ),
];
