import type {
  DgnlExam,
  LiteratureExam,
  StudentLeaderboardEntry,
  SubmissionRecord,
} from '../types/app.ts';
import { enhanceGraduationExam } from './graduationExamDefaults.ts';

const RAW_INITIAL_LITERATURE_EXAMS: LiteratureExam[] = [
  {
    id: 'exam-mdrong-dam',
    grade: '10',
    title: 'Đề GK1 — Sử thi M’Drong Dăm & Nghị luận về Lòng biết ơn',
    genre: 'Sử thi anh hùng · NLXH',
    sourceLabel: 'Đề kiểm tra giữa HK1 Ngữ văn 10 (PDF gốc)',
    pdfAssetPath: '/assets/aistudio/SU_THI__MDONGDAM_-_NGHI_LUAN_VE_LONG_BIET_ON_bf578428.pdf',
    passageTitle: 'M’Drong Dăm giao chiến với Mtao Ak (Trích Sử thi Ê-đê)',
    passageText: `(Tóm tắt cốt truyện: M’Drong Dăm là con của nàng H’Bia K nhí và chàng Dăm Bhu giàu có. Chàng có vợ là nàng H’Bia Sun xinh đẹp. Sắc đẹp của nàng khiến các tù trưởng quanh vùng ghen tỵ. Lần lượt đợi những lúc M’Drong Dăm vắng nhà, các tù trưởng Mtao Ak, Mtao Anur và Mtao Kuăt lại kiếm cớ đến thăm chơi nhà, lừa bắt H’Bia Sun. Nhờ mái tóc dài của H’Bia Sun biến thành chim cu báo tin, M’Drong Dăm đánh nhau với các tù trưởng trên, giành lại được vợ mình...)

Mtao Ak hét nô lệ mang khiên đao tới, nhảy xuống đất định chém M’Drong Dăm, nhưng lưỡi đao của ông ta chém không trúng. Mtao Ak liên tục đuổi đánh M’Drong Dăm. Chàng chạy quanh chuồng heo, ông ta chém nát chuồng heo. Chàng chạy quanh chuồng bò, ông ta chém nát chuồng bò, làm heo bò của ông chết la liệt. M’Drong Dăm nấp dưới bụng voi, Mtao Ak chém voi đứt đôi. Nấp dưới gầm nhà, ông ta chém chết con trâu đực buộc ở đó. M’Drong Dăm vừa chạy nhảy, trêu chọc vừa chế nhạo:
M’Drong Dăm: – Tiếc con voi quá. Sao bác lại chém voi đực nhà mình vậy? Tiếc con trâu quá! Sao bác lại chém trâu nhà mình?

Trong lúc nô lệ mở trói cho H’Bia Sun, Mtao Ak lại đòi ăn cơm nếp. H’Bia Sun ném cục cơm nếp, Mtao Ak chưa kịp bắt đã bị M’Drong Dăm tóm mất. Bà vợ cả của ông ta cầm cục cơm ném tiếp cho chồng. Mtao Ak đưa tay ra đón lấy cục cơm nếp, nhưng M’Drong Dăm đã ngửa cái khiên ra đón lấy. Chàng vừa ăn vừa lia đao, múa khiên. Gặp bảy hòn núi chàng chỉ nhảy một cái là qua. Gặp bảy thác nước chàng chỉ nhún một lần là vượt qua, nhảy tiếp từ đồi này sang đồi kia. Chàng luồn qua cả đám mây đen, chỉ loáng thoáng thấy tua khố bay theo trong mây.

Mtao Ak nghỉ ngơi ăn cơm hút thuốc, ngủ thiêm thiếp một chút. Sau đó dậy lại hút thuốc, ăn cơm nếp, uống nước. Xong rồi bảo M’Drong Dăm tiếp tục đuổi đánh nhau. Mtao Ak bắt đầu nhảy. Ông ta nhảy như khúc gỗ, như người ta treo đá ở chân, như ai treo cối giã gạo ở vai. Đưa tay về phía Tây làm vỡ bầu nước, đưa chân về phía Đông cũng làm vỡ bầu nước.

Nói rồi chàng cầm khiên đao đuổi đánh Mtao Ak. Hắn trốn trong chuồng heo, lũ heo đuổi cắn; chạy vào chuồng bò, đàn bò đuổi húc; dựa vào thân voi, con voi đá. Mtao Ak trốn vào đâu, M’Drong Dăm cũng chém tan tành nơi đó. Trốn dưới gầm nhà, các cột bị chém gãy đôi. Nhà lớn, nhà nhỏ trong buôn bị gió khiên chàng làm cho tốc mái bay hết. Sau lần nhảy cuối cùng, chàng chém trúng bắp chân ông ta, máu tràn ra khắp nơi. Lần nhảy thứ hai chàng chém đứt cánh tay, Mtao Ak ngã gục xuống. Tiếng kêu khóc vang lên thảm thiết.`,
    passageFootnote: 'Trích "M’Drong Dăm – Sử thi Ê-đê", NXB Khoa học xã hội, 1972, trang 36.',
    mcqQuestions: [
      {
        id: 'md-q1',
        number: 1,
        question: 'Phương thức biểu đạt chính của văn bản là:',
        options: [
          { key: 'A', text: 'Nghị luận.' },
          { key: 'B', text: 'Tự sự.' },
          { key: 'C', text: 'Miêu tả.' },
          { key: 'D', text: 'Biểu cảm.' },
        ],
        correctKey: 'B',
        points: 0.5,
        explanation: 'Văn bản kể lại chuỗi sự kiện cuộc giao chiến giữa M’Drong Dăm và Mtao Ak nên phương thức biểu đạt chính là Tự sự.',
      },
      {
        id: 'md-q2',
        number: 2,
        question: 'Văn bản trên thuộc thể loại nào?',
        options: [
          { key: 'A', text: 'Thần thoại suy nguyên.' },
          { key: 'B', text: 'Thần thoại anh hùng.' },
          { key: 'C', text: 'Sử thi thần thoại.' },
          { key: 'D', text: 'Sử thi anh hùng.' },
        ],
        correctKey: 'D',
        points: 0.5,
        explanation: 'M’Drong Dăm là sử thi anh hùng của đồng bào Ê-đê, ngợi ca chiến công và sức mạnh người anh hùng cộng đồng.',
      },
      {
        id: 'md-q3',
        number: 3,
        question: 'Nhân vật chính trong văn bản là:',
        options: [
          { key: 'A', text: 'H’Bia Sun.' },
          { key: 'B', text: 'Mtao Ak.' },
          { key: 'C', text: 'M’Drong Dăm.' },
          { key: 'D', text: 'Mẹ H’Bia Sun.' },
        ],
        correctKey: 'C',
        points: 0.5,
        explanation: 'M’Drong Dăm là nhân vật trung tâm xuyên suốt cuộc chiến bảo vệ gia đình và uy danh buôn làng.',
      },
      {
        id: 'md-q4',
        number: 4,
        question: '“Mtao Ak nghỉ ngơi ăn cơm hút thuốc, ngủ thiêm thiếp một chút. Sau đó dậy lại hút thuốc, ăn cơm nếp, uống nước” là lời của:',
        options: [
          { key: 'A', text: 'Lời người kể chuyện.' },
          { key: 'B', text: 'Lời của Mtao Ak.' },
          { key: 'C', text: 'Lời của M’Drong Dăm.' },
          { key: 'D', text: 'Lời nhân vật.' },
        ],
        correctKey: 'A',
        points: 0.5,
        explanation: 'Đây là lời trần thuật khách quan ở ngôi thứ ba từ người kể chuyện.',
      },
      {
        id: 'md-q5',
        number: 5,
        question: 'Chi tiết nào trong tác phẩm thể hiện tài năng kém cỏi của Mtao Ak trong cuộc giao chiến với M’Drong Dăm?',
        options: [
          { key: 'A', text: 'Vừa ăn vừa lia đao, múa khiên.' },
          { key: 'B', text: 'Thích nàng như thích quả chua, ưa nàng như ưa quả ngọt.' },
          { key: 'C', text: 'Luồn qua cả đám mây đen, chỉ loáng thoáng thấy tua khố bay theo trong mây.' },
          { key: 'D', text: 'Nhảy như khúc gỗ, như người ta treo đá ở chân, như ai treo cối giã gạo ở vai.' },
        ],
        correctKey: 'D',
        points: 0.5,
        explanation: 'Hình ảnh so sánh phóng đại sự nặng nề, vụng về của Mtao Ak làm nổi bật sự kém cỏi trước M’Drong Dăm.',
      },
      {
        id: 'md-q6',
        number: 6,
        question: 'Trong đoạn trích, M’Drong Dăm chiến đấu với mục đích gì?',
        options: [
          { key: 'A', text: 'Khoe tài lia đao và múa khiên.' },
          { key: 'B', text: 'Giành lại vợ và bảo vệ cuộc sống yên lành của buôn làng.' },
          { key: 'C', text: 'Trả thù cho cha mẹ.' },
          { key: 'D', text: 'Hạnh phúc của cá nhân.' },
        ],
        correctKey: 'B',
        points: 0.5,
        explanation: 'Người anh hùng sử thi chiến đấu vì danh dự, giành lại vợ (H’Bia Sun) và bảo vệ sự bình yên cho buôn làng.',
      },
      {
        id: 'md-q7',
        number: 7,
        question: 'Dòng nào KHÔNG thể hiện đúng ý nghĩa của chiến thắng mà M’Drong Dăm đã đạt được trong văn bản trên?',
        options: [
          { key: 'A', text: 'Vẻ đẹp của người anh hùng lí tưởng trong mơ ước của cộng đồng.' },
          { key: 'B', text: 'Sức mạnh của chính nghĩa.' },
          { key: 'C', text: 'Chinh phục những vùng đất mới và thu phục những nô lệ mới.' },
          { key: 'D', text: 'Kẻ ác bị trừng phạt.' },
        ],
        correctKey: 'C',
        points: 0.5,
        explanation: 'Đoạn trích không nhằm mục đích xâm lược hay thu phục vùng đất mới mà đề cao chính nghĩa và trừng phạt kẻ ác.',
      },
    ],
    shortAnswerQuestions: [
      {
        id: 'md-sa8',
        number: 8,
        question: 'Em hãy nêu tác dụng của biện pháp tu từ phóng đại trong những câu văn: “Gặp bảy hòn núi chàng chỉ nhảy một cái là qua. Gặp bảy thác nước chàng chỉ nhún một lần là vượt qua, nhảy tiếp từ đồi này sang đồi kia”?',
        maxPoints: 0.5,
        teacherAnswerKey: 'Tác dụng của biện pháp tu từ phóng đại:\n- Tăng sức gợi hình, gợi cảm, tạo sự sinh động hấp dẫn cho câu văn.\n- Tô đậm sức mạnh, tài năng phi thường và tầm vóc kì vĩ của người anh hùng M’Drong Dăm.',
        scoringGuide: 'Đúng mỗi ý 0.25 điểm. Chấp nhận cách diễn đạt khác tương đương ngữ nghĩa.',
      },
      {
        id: 'md-sa9',
        number: 9,
        question: 'Cảm nhận của em về nhân vật người anh hùng M’Drong Dăm trong văn bản trên? (viết trong khoảng từ 5 đến 7 dòng).',
        maxPoints: 1.0,
        teacherAnswerKey: '- M’Drong Dăm mang vẻ đẹp dũng mãnh, mưu trí, sức mạnh phi thường, hội tụ sức mạnh và vẻ đẹp của cả cộng đồng.\n- Chàng đại diện cho ước mơ, khát vọng của người dân Tây Nguyên về người thủ lĩnh tài ba chiến thắng mọi thế lực xấu xa, bảo vệ buôn làng.',
        scoringGuide: 'Đủ 2 ý chính đạt 1.0 điểm; 1 ý đạt 0.5 điểm.',
      },
      {
        id: 'md-sa10',
        number: 10,
        question: 'Theo em, tác phẩm “M’Drong Dăm” (Sử thi Ê-đê) còn ý nghĩa với cuộc sống chúng ta hôm nay không? Vì sao?',
        maxPoints: 1.0,
        teacherAnswerKey: '- Khẳng định: Tác phẩm vẫn còn nguyên giá trị, ý nghĩa với cuộc sống hôm nay.\n- Lý giải: Những phẩm chất cao đẹp của M’Drong Dăm vẫn là phẩm chất cần có của con người và người lãnh đạo hiện đại: tinh thần trách nhiệm với cộng đồng, trọng danh dự, đoàn kết, dũng cảm dám đương đầu với khó khăn thử thách và bảo vệ lẽ phải.',
        scoringGuide: 'Nêu rõ quan điểm (0.5đ) + Lý giải thuyết phục (0.5đ).',
      },
    ],
    essayPrompt: {
      id: 'essay-long-biet-on',
      type: 'NLXH',
      title: 'Nghị luận về sự cần thiết của Lòng biết ơn',
      prompt: 'Theo anh/chị, lòng biết ơn trong cuộc sống có cần thiết không? Hãy viết bài văn nghị luận (khoảng 600 chữ) nêu suy nghĩ của anh/chị về vấn đề này.',
      maxPoints: 4.0,
      keyPoints: [
        'Giải thích lòng biết ơn: sự ghi nhớ, trân trọng và đền đáp công lao của người khác dành cho mình.',
        'Khẳng định sự cần thiết: là đạo lí truyền thống dân tộc ("Uống nước nhớ nguồn"), nền tảng hình thành nhân cách đẹp và xây dựng xã hội nhân ái.',
        'Dẫn chứng thực tế cụ thể và phân tích sâu theo công thức Bằng chứng -> Phân tích -> Ý nghĩa.',
        'Mở rộng phê phán lối sống vô ơn, ích kỷ; rút ra bài học nhận thức và hành động cho bản thân.',
      ],
    },
    updatedAt: '2026-12-01',
  },
  {
    id: 'exam-dam-san',
    grade: '10',
    title: 'Đề GK1 — Sử thi Đăm Săn xin giống lúa & Quảng cáo sai lệch',
    genre: 'Sử thi anh hùng · NLXH',
    sourceLabel: 'Đề kiểm tra giữa HK1 Ngữ văn 10 (PDF gốc)',
    pdfAssetPath: '/assets/aistudio/S__thi-___m_S_n__i_xin_gi_ng_l_a_c_a_Tr_i-_Ngh__lu_n_v__qu_ng_c_o_sai_l_ch_0cc058bf.pdf',
    passageTitle: 'Đăm Săn đi xin giống lúa của Ông Trời (Trích Sử thi Ê-đê)',
    passageText: `Đăm Săn nghỉ một ngày, ngơi một đêm, ở không thêm một chiều, một sáng. Chàng gọi:
Đăm Săn: – Hỡi bà con dân làng, hỡi các em các cháu: Hội hè đã vãn. Bây giờ chúng ta phải bắt tay vào công việc làm ăn, phải đi thăm rẫy, thăm ruộng kẻo hụt muối thiếu thuốc, đến quả kênh, củ năn cũng không có mà ăn. (Nói với tôi tớ) Bớ các con, chúng ta đi phát rẫy dọn ruộng, chúng ta đi rừng săn thú nào!
Thế là họ ra đi tìm rừng làm một rẫy bảy vạt núi. Phát xong, họ đốn cây. Sau đó ít lâu, họ đốt. Rồi, bà con xem, ai làm cỏ cứ làm cỏ, ai cào cứ cào.
Tôi tớ: – Ồ, thế mà chúng ta đã làm xong cỏ rồi đó! Chúng ta cũng đã cào xong. Trời đã bắt đầu mưa. Bớ anh em, ta đi trỉa nào!
Đăm Săn: – Khoan, khoan, ơ các con! Hãy đợi ta lên ông trời xin giống về đã!
Nói rồi Đăm Săn ra đi.
Đăm Săn: – Ới ông ơi, ới ông ơi, thả thang xuống cho cháu!
Ông Trời: – Cháu lên có việc gì đó? Việc gấp lắm phải không?
Đăm Săn: – Không có việc gì gấp đâu ông ạ. Cháu chỉ lên xin ông giống lúa thôi.
Ông trời lấy giống lúa cho Đăm Săn. Ông cho đủ thứ, mỗi thứ một hạt.
Đăm Săn: – Ông ơi, từng này sao đủ trỉa!
Ông Trời: – Sao lại không đủ? Cháu cứ trỉa mỗi góc một thứ, mỗi góc một thứ là đủ đấy cháu ạ.
Đăm Săn tụt xuống đất ra về. Về đến nơi, chàng ra lệnh:
Đăm Săn: – Ơ nghìn chim sẻ, ơ vạn chim ngói, ơ tất cả tôi tớ của ta bằng này, các ngươi hãy một trăm người vạch luống, một nghìn người vạch lỗ trỉa đi!
Thế là, bà con xem người đông nghìn nghịt tới tấp gieo trỉa, trông mù mịt như một đêm không trăng, tối kịt như một mớ tơ đen vừa nhuộm, người cứ ùn ùn như kiến như mối.
Chòi rẫy làm xong, Đăm Săn ngủ lại để canh thú rừng đến phá rẫy, đuổi con két, con công, đuổi con gà rừng, chim sẻ, chim ngói, coi chừng lũ khỉ trọc đến phá nương. Còn Hơ Nhị, Hơ Bhị thì ngồi may áo ở cửa chòi phía đông, người ngồi dưới gầm nhà dệt vải.`,
    passageFootnote: 'Theo Bùi Mạnh Nhị (chủ biên), Văn học dân gian – Những tác phẩm chọn lọc, NXB Giáo dục, 2008, tr. 159–160.',
    mcqQuestions: [],
    shortAnswerQuestions: [
      {
        id: 'ds-sa1',
        number: 1,
        question: 'Câu chuyện được kể vào thời gian nào?',
        maxPoints: 0.5,
        teacherAnswerKey: 'Thời gian của câu chuyện: sau khi hội hè đã vãn (sau khi Đăm Săn nghỉ ngơi một ngày một đêm).',
        scoringGuide: 'Nêu đúng mốc thời gian sau khi hội hè đã vãn đạt 0.5 điểm.',
      },
      {
        id: 'ds-sa4',
        number: 4,
        question: 'Nêu nội dung bao quát của văn bản trên.',
        maxPoints: 1.0,
        teacherAnswerKey: 'Văn bản kể về việc Đăm Săn kêu gọi dân làng bắt tay vào lao động sản xuất, phát rẫy làm nương, lên gặp Ông Trời xin giống lúa quý về gieo trồng mùa vụ và dựng chòi canh giữ rẫy bảo vệ thành quả lao động.',
        scoringGuide: 'Đảm bảo đủ 2 ý: kêu gọi dân làng lao động mùa vụ và lên xin giống lúa của Ông Trời.',
      },
      {
        id: 'ds-sa5',
        number: 5,
        question: 'Nhận xét cách xưng hô của Đăm Săn với Ông Trời?',
        maxPoints: 1.0,
        teacherAnswerKey: 'Đăm Săn xưng "cháu" và gọi Ông Trời là "ông": thể hiện thái độ lễ phép, tôn trọng, kính trọng nhưng đồng thời vô cùng gần gũi, thân tình và bình đẳng giữa người anh hùng sử thi với thần linh.',
        scoringGuide: 'Chỉ ra cách xưng hô Cháu - Ông và nhận xét sắc thái tôn trọng nhưng gần gũi.',
      },
      {
        id: 'ds-sa6',
        number: 6,
        question: 'Qua văn bản, người dân Tây Nguyên muốn ca ngợi điều gì ở người anh hùng Đăm Săn?',
        maxPoints: 1.0,
        teacherAnswerKey: 'Ca ngợi Đăm Săn là vị tù trưởng đầy uy quyền, có trách nhiệm chăm lo đời sống ấm no cho dân làng, siêng năng lao động, được tất cả mọi người tin tưởng và cả thần linh (Ông Trời) yêu quý, giúp đỡ.',
        scoringGuide: 'Nêu được uy quyền, trách nhiệm với cộng đồng và sự tin yêu của dân làng lẫn thần linh.',
      },
    ],
    essayPrompt: {
      id: 'essay-quang-cao-sai-lech',
      type: 'NLXH',
      title: 'Nghị luận về quảng cáo sai lệch trên mạng xã hội',
      prompt: 'Viết bài văn nghị luận (khoảng 600 chữ) bàn về hiện tượng quảng cáo sai lệch trên các nền tảng mạng xã hội hiện nay.',
      maxPoints: 4.0,
      keyPoints: [
        'Giải thích & biểu hiện: quảng cáo thổi phồng công dụng, sai sự thật (thuốc đông y, mỹ phẩm, giả mạo đài truyền hình) tràn lan trên mạng xã hội.',
        'Nguyên nhân chủ quan (lợi nhuận bất chấp, người tiêu dùng nhẹ dạ) và khách quan (kiểm soát nội dung số chưa chặt).',
        'Tác hại: ảnh hưởng tài chính, sức khỏe người dùng, nhiễu loạn thị trường và doanh nghiệp chân chính.',
        'Giải pháp đồng bộ từ cá nhân (cảnh giác, kiểm chứng), nền tảng mạng xã hội (lọc chặn) và cơ quan quản lý nhà nước.',
      ],
    },
    updatedAt: '2026-12-02',
  },
  {
    id: 'exam-odyssey',
    grade: '10',
    title: 'Đề GK1 — Sử thi Ô-đi-xê & Sức mạnh trí tuệ con người',
    genre: 'Sử thi Hy Lạp · NLXH',
    sourceLabel: 'THPT Tam Đảo II — Ngữ văn 10 (PDF gốc)',
    pdfAssetPath: '/assets/aistudio/S__Thi-_O-di-xe-_Nghi_lu_n_v__v_n____s_c_m_nh_c_a_tr__tu__con_ng__i_de036b9d.pdf',
    passageTitle: 'Ô-đi-xê dùng mưu thoát khỏi hang gã khổng lồ Pô-li-phem (Hô-me-rơ)',
    passageText: `[…]
– Hỡi ngài Pô-li-phem to lớn, vừa rồi ngài tỏ ý muốn biết tên tuổi quang vinh của tôi, vậy tôi xin phép được xưng danh. Nhưng về phần ngài, dù sao ngài cũng nên ban cho tôi một tặng vật để tỏ lòng hiếu khách như ngài vừa mới nhắc chứ! Tôi chắc ngài sẽ không quên... Tên tôi là: "Chẳng Có Ai". Cha mẹ tôi và anh em bạn hữu của tôi đều gọi tôi là thằng "Chẳng Có Ai". Ô-đi-xê nói xong, Pô-li-phem đáp lại bằng một giọng lạnh lùng, tàn nhẫn:
– Này… Này… "Chẳng Có Ai" nghe đây. Ta sẽ ăn thịt nhà ngươi cuối cùng sau khi các bạn ngươi không còn đứa nào để thịt nữa. Đó là tặng phẩm của ta để tỏ lòng mến khách!

Nói xong hắn lảo đảo chệnh choạng rồi nằm vật xuống đất, mặt tái đi, mắt đờ ra. Pô-li-phem đã say quá, hắn lăn ra ngủ, ngủ như chết.
Ô-đi-xê lập tức cùng anh em vùi chiếc cọc nhọn vào bếp lửa. Khi chiếc cọc nhọn đã bốc cháy đỏ rực, Ô-đi-xê lôi nó ra và chàng cùng với anh em khiêng nó đến bên gã khổng lồ Pô-li-phem không một hiệu lệnh nhưng mọi người đều hành động nhịp nhàng và ăn khớp với nhau. Chiếc cọc được đung đưa hai nhịp để lấy đà. Đến nhịp thứ ba nó lao thẳng vào con mắt độc nhất của gã khổng lồ. Máu vọt ra. Con ngươi và lông mi cháy gặp máu rít lên những tiếng xèo xèo như sắt nung trong lò rèn đem nhúng vào nước lạnh.

Pô-li-phem thét lên một tiếng khủng khiếp, gọi tên những gã Xi-clốp ở hang lân cận. Nghe tiếng gọi, các gã khổng lồ vội chạy đến đứng xa xa vây trước cửa hang, hỏi:
– Này hỡi, Pô-li-phem! Phải chăng có kẻ nào dùng mưu lừa anh hoặc dùng sức mạnh đánh anh để cướp đàn súc vật béo mập của anh?
Từ cuối hang, Pô-li-phem rên rỉ trả lời:
– Các bạn ơi! Kẻ nào cưỡng bức tôi, cướp đàn súc vật của tôi ư? Không! Không phải đâu! "Chẳng Có Ai" dùng mưu hại tôi chứ không dùng sức mạnh cưỡng bức tôi. […]`,
    passageFootnote: 'Trích sử thi "Ô-đi-xê" của Hô-me-rơ (Đề kiểm tra GK1 THPT Tam Đảo II).',
    mcqQuestions: [
      {
        id: 'od-q1',
        number: 1,
        question: 'Kí hiệu […] ở đầu và cuối văn bản có ý nghĩa gì?',
        options: [
          { key: 'A', text: 'Đánh dấu cho thành phần chêm xen.' },
          { key: 'B', text: 'Đánh dấu cho thành phần cước chú.' },
          { key: 'C', text: 'Đánh dấu cho thành phần bị tỉnh lược.' },
          { key: 'D', text: 'Đánh dấu cho thành phần phụ chú.' },
        ],
        correctKey: 'C',
        points: 0.5,
        explanation: 'Dấu […] đặt ở đầu và cuối đoạn trích dùng để báo hiệu phần văn bản đã được lược bỏ.',
      },
      {
        id: 'od-q2',
        number: 2,
        question: 'Văn bản trên thuộc thể loại gì?',
        options: [
          { key: 'A', text: 'Thần thoại.' },
          { key: 'B', text: 'Sử thi.' },
          { key: 'C', text: 'Cổ tích.' },
          { key: 'D', text: 'Ngụ ngôn.' },
        ],
        correctKey: 'B',
        points: 0.5,
        explanation: 'Ô-đi-xê là bộ sử thi anh hùng nổi tiếng của Hy Lạp cổ đại do Hô-me-rơ sáng tác.',
      },
      {
        id: 'od-q5',
        number: 5,
        question: 'Sự kiện trung tâm của văn bản trên là gì?',
        options: [
          { key: 'A', text: 'Ô-đi-xê nói tên tuổi cho Pô-li-phem biết.' },
          { key: 'B', text: 'Ô-đi-xê đòi Pô-li-phem phải tỏ lòng hiếu khách.' },
          { key: 'C', text: 'Ô-đi-xê cùng các bạn tìm cách trốn khỏi hang.' },
          { key: 'D', text: 'Ô-đi-xê cùng các bạn dùng cọc nhọn đâm vào mắt Pô-li-phem.' },
        ],
        correctKey: 'D',
        points: 0.5,
        explanation: 'Cao trào và sự kiện trung tâm là cảnh Ô-đi-xê cùng đồng đội hợp sức dùng cọc lửa đâm mù mắt độc nhất của gã khổng lồ.',
      },
      {
        id: 'od-q6',
        number: 6,
        question: 'Trong văn bản, nhân vật Ô-đi-xê được khắc họa nổi bật với vẻ đẹp gì?',
        options: [
          { key: 'A', text: 'Vẻ đẹp sức mạnh.' },
          { key: 'B', text: 'Vẻ đẹp trí tuệ.' },
          { key: 'C', text: 'Vẻ đẹp ngoại hình.' },
          { key: 'D', text: 'Vẻ đẹp phẩm chất.' },
        ],
        correctKey: 'B',
        points: 0.5,
        explanation: 'Trí tuệ sắc sảo, mưu lược bình tĩnh của Ô-đi-xê thể hiện rõ qua kế hoạch đặt tên giả "Chẳng Có Ai" và đánh lừa cả bầy Xi-clốp.',
      },
    ],
    shortAnswerQuestions: [
      {
        id: 'od-sa8',
        number: 8,
        question: 'Chi tiết nào trong văn bản khiến bạn thích thú nhất? Vì sao?',
        maxPoints: 0.5,
        teacherAnswerKey: 'Học sinh tự do lựa chọn chi tiết tiêu biểu và lý giải thuyết phục. Tham khảo: Chi tiết Ô-đi-xê xưng tên là "Chẳng Có Ai", bởi chi tiết này thể hiện trí tuệ sắc sảo, sự bình tĩnh khôn ngoan, gây hiểu nhầm cho đồng bọn Xi-clốp và ngăn chúng truy tìm báo thù.',
        scoringGuide: 'Chọn đúng chi tiết trong văn bản (0.25đ) + Lý giải thuyết phục (0.25đ).',
      },
      {
        id: 'od-sa9',
        number: 9,
        question: 'Bạn hãy chỉ ra cảm hứng chủ đạo của văn bản trên?',
        maxPoints: 1.0,
        teacherAnswerKey: 'Cảm hứng chủ đạo là cảm hứng ngợi ca: ngợi ca vẻ đẹp trí tuệ, bản lĩnh khôn ngoan và tinh thần đoàn kết của người anh hùng Ô-đi-xê trong cuộc chiến không cân sức với gã khổng lồ Xi-clốp.',
        scoringGuide: 'Nêu trúng cảm hứng ngợi ca vẻ đẹp trí tuệ của Ô-đi-xê đạt 1.0 điểm.',
      },
    ],
    essayPrompt: {
      id: 'essay-tri-tue',
      type: 'NLXH',
      title: 'Nghị luận về Sức mạnh của trí tuệ con người',
      prompt: 'Bạn hãy viết bài văn nghị luận (khoảng 600 chữ) bàn về sức mạnh của trí tuệ con người.',
      maxPoints: 4.0,
      keyPoints: [
        'Giải thích trí tuệ: khả năng nhận thức, tư duy sáng tạo và vận dụng tri thức giải quyết hiệu quả các vấn đề thực tiễn.',
        'Bàn luận sức mạnh: giải quyết công việc hiệu quả, ứng phó nhanh nhạy trong nghịch cảnh, mở lối sáng tạo và cống hiến cho nhân loại.',
        'Giải pháp rèn luyện: không ngừng học hỏi, phản biện, kết hợp tri thức với thực hành và đạo đức.',
      ],
    },
    updatedAt: '2026-12-03',
  },
  {
    id: 'exam-kiem-soat-cam-xuc',
    grade: '10',
    title: 'Đề CK1 — Kỹ năng kiểm soát cảm xúc & Vai trò của ước mơ',
    genre: 'Văn bản nghị luận · NLXH',
    sourceLabel: 'Đề kiểm tra cuối HK1 Ngữ văn 10 (PDF gốc)',
    pdfAssetPath: '/assets/aistudio/-_VB_NGH__LU_N-_K__N_NG_K_M_CH__C_M_X_C-_VAI_TR____C_M__0766ae82.pdf',
    passageTitle: 'Kỹ năng kiểm soát cảm xúc quan trọng hơn chúng ta nghĩ',
    passageText: `Kiểm soát cảm xúc là cách mà chúng ta đưa cảm xúc trở về trạng thái cân bằng thông qua các phương diện như ngôn ngữ, hình thể,… Trong cuộc sống, khi luôn phải đối mặt với nhiều loại cảm xúc, từ cảm xúc yêu thương, cảm giác khó chịu, sự sợ hãi, nếu không có kỹ năng kiềm chế cảm xúc, chúng ta sẽ dễ hành động nóng vội, khó kiểm soát hậu quả, thậm chí vô tình làm tổn thương người khác.

Cảm xúc có sức mạnh phi thường, đó là lý do tại sao học cách kiểm soát chúng cũng quan trọng không kém. Đa phần chúng ta thường hành động dựa vào cảm xúc vì đó là bản năng. Nhưng hãy thử tưởng tượng nếu ta cứ luôn thả trôi những cảm xúc tiêu cực và để nó bộc phát theo tâm trạng cá nhân thì chắc rằng cuộc sống này sẽ luôn ngập chìm trong nỗi đau và sự thù ghét.

Thông thường, nguyên nhân lớn nhất khiến chúng ta khó kiểm soát cảm xúc chính là sự nóng giận. Người Nhật có câu: “Đừng hành động khi đang giận dữ”, bởi họ cho rằng khi giận dữ chúng ta thường vô thức nói ra những lời lẽ khó nghe, làm tổn thương đến những người mà mình yêu quý và có thể sẽ nhận lấy rất nhiều hậu quả không thể sửa chữa.

Ở những tình huống khó khăn khiến cảm xúc dần trở nên tiêu cực, hãy cho bản thân một chút thời gian để xử lý thông tin, thả lỏng người và hít thở sâu để giữ bình tĩnh. Hãy thay thế những suy nghĩ tiêu cực bằng góc độ nhìn nhận tích cực hơn, sử dụng ngôn từ khích lệ, động viên và rèn luyện sự tự tin. Kiểm soát cảm xúc là điều không hề dễ dàng, nhưng một khi rèn luyện được kỹ năng này, cuộc sống của chúng ta sẽ trở nên tươi đẹp và hạnh phúc hơn.`,
    passageFootnote: 'Trích "Kỹ năng kiểm soát cảm xúc quan trọng hơn chúng ta nghĩ", blog Nhịp sống khỏe.',
    mcqQuestions: [],
    shortAnswerQuestions: [
      {
        id: 'cx-sa2',
        number: 2,
        question: 'Nêu luận đề của văn bản trên.',
        maxPoints: 0.5,
        teacherAnswerKey: 'Luận đề: Kỹ năng kiểm soát cảm xúc (tầm quan trọng và cách rèn luyện kỹ năng kiểm soát cảm xúc trong cuộc sống).',
        scoringGuide: 'Xác định trúng trọng tâm "kỹ năng kiểm soát cảm xúc" đạt 0.5 điểm.',
      },
      {
        id: 'cx-sa4',
        number: 4,
        question: 'Theo tác giả và văn bản, cần làm gì để kiểm soát cảm xúc hiệu quả?',
        maxPoints: 0.5,
        teacherAnswerKey: 'Để kiểm soát cảm xúc hiệu quả cần: điều chỉnh cơ thể (thả lỏng, hít thở sâu, cho bản thân thời gian bình tĩnh), chuyển hướng suy nghĩ theo góc nhìn tích cực, sử dụng ngôn từ khích lệ phù hợp và rèn luyện sự tự tin.',
        scoringGuide: 'Nêu được từ 2 giải pháp trở lên đạt 0.5 điểm; 1 giải pháp đạt 0.25 điểm.',
      },
      {
        id: 'cx-sa6',
        number: 6,
        question: '“Kiểm soát cảm xúc là điều không hề dễ dàng, nhưng một khi rèn luyện được kỹ năng này, cuộc sống của chúng ta sẽ trở nên tươi đẹp và hạnh phúc hơn.” Anh/chị có đồng tình với quan điểm trên không? Vì sao? (Trình bày trong một đoạn văn 4–8 câu).',
        maxPoints: 1.5,
        teacherAnswerKey: '- Nêu rõ quan điểm (Đồng tình).\n- Lý giải: (1) Kiểm soát cảm xúc đòi hỏi sự bình tĩnh, tự tin, trải nghiệm và rèn luyện bền bỉ nên không dễ; (2) Khi làm chủ được cảm xúc, ta tránh được xung đột, giữ gìn các mối quan hệ tốt đẹp, làm việc hiệu quả và sống an vui hơn.',
        scoringGuide: 'Quan điểm (0.25đ) + Lý giải thuyết phục 2 vế (1.0đ) + Hình thức đoạn văn 4–8 câu (0.25đ).',
      },
    ],
    essayPrompt: {
      id: 'essay-uoc-mo',
      type: 'NLXH',
      title: 'Nghị luận về Vai trò của ước mơ',
      prompt: 'Anh/Chị hãy viết bài văn nghị luận (khoảng 600 chữ) bàn về vai trò của ước mơ đối với tuổi trẻ và cuộc sống.',
      maxPoints: 4.0,
      keyPoints: [
        'Giải thích ước mơ: khát vọng, dự định, hoài bão tốt đẹp con người hướng tới trong tương lai.',
        'Vai trò: động lực vượt khó, ngọn hải đăng soi đường, rèn luyện ý chí kiên cường và định vị giá trị sống.',
        'Phê phán lối sống buông xuôi, không mục tiêu hoặc ước mơ viển vông thiếu hành động.',
        'Bài học nhận thức và hành động: nuôi dưỡng ước mơ gắn với kế hoạch học tập, rèn luyện cụ thể.',
      ],
    },
    updatedAt: '2026-12-04',
  },
  {
    id: 'exam-trong-loi-me-hat',
    grade: '10',
    title: 'Đề CK1 — Thơ Trong lời mẹ hát & NLVH hai khổ thơ đầu',
    genre: 'Thơ trữ tình · NLVH',
    sourceLabel: 'Đề kiểm tra HK1 Ngữ văn 10 — TP.HCM (PDF gốc)',
    pdfAssetPath: '/assets/aistudio/L_P_10_-_TH__TR__T_NH-_TRONG_L_I_M__H_T_-_NLVH_V___O_N_TH__5e9ea50e.pdf',
    passageTitle: 'Trong lời mẹ hát — Trương Nam Hương',
    passageText: `(1) Tuổi thơ chở đầy cổ tích
Dòng sông lời mẹ ngọt ngào
Đưa con đi cùng đất nước
Chòng chành nhịp võng ca dao.

(2) Con gặp trong lời mẹ hát
Cánh cò trắng, dải đồng xanh
Con yêu màu vàng hoa mướp
"Con gà cục tác lá chanh".

(3) Khóm trúc, lùm tre huyền thoại,
Lời ru vấn vít dây trầu
Vầng trăng mẹ thời con gái,
Vẫn còn thơm ngát hương cau.

(4) Con nghe thập thình tiếng cối
Mẹ ngồi giã gạo ru con
Lạy trời đừng giông đừng bão
Cho nồi cơm mẹ đầy hơn.

(5) Con nghe dập dờn sóng lúa
Lời ru hóa hạt gạo rồi
Thương mẹ một đời khốn khó
Vẫn giàu những tiếng ru nôi.

(6) Áo mẹ bạc phơ bạc phếch
Vải nâu bục mối chỉ sờn
Thương mẹ một đời cay đắng
Sao lời mẹ vẫn thảo thơm.

(7) Thời gian chạy qua tóc mẹ
Một màu trắng đến nôn nao
Lưng mẹ cứ còng dần xuống
Cho con ngày một thêm cao.

(8) Mẹ ơi trong lời mẹ hát
Có cả cuộc đời hiện ra
Lời ru chắp con đôi cánh
Lớn rồi con sẽ bay xa.`,
    passageFootnote: 'Trương Nam Hương, tập "Ban mai xanh", NXB Đồng Nai, 1994.',
    mcqQuestions: [],
    shortAnswerQuestions: [
      {
        id: 'mh-sa1',
        number: 1,
        question: 'Bài thơ trên được viết theo thể thơ nào? Chỉ ra những điều mà con “nghe” được nhắc đến trong bài thơ.',
        maxPoints: 1.0,
        teacherAnswerKey: '- Thể thơ: sáu chữ (lục ngôn / sáu tiếng).\n- Những điều con "nghe" được trong bài thơ: "thập thình tiếng cối" (khổ 4) và "dập dờn sóng lúa" (khổ 5).',
        scoringGuide: 'Đúng thể thơ 0.5đ; đúng 2 chi tiết "nghe" 0.5đ (mỗi ý 0.25đ).',
      },
      {
        id: 'mh-sa4',
        number: 4,
        question: 'Chỉ ra và nêu tác dụng của cách gieo vần trong khổ thơ: “Con gặp trong lời mẹ hát / Cánh cò trắng, dải đồng xanh / Con yêu màu vàng hoa mướp / Con gà cục tác lá chanh”.',
        maxPoints: 1.5,
        teacherAnswerKey: '- Cách gieo vần: gieo vần chân, vần cách ở cuối câu 2 và câu 4 ("xanh" – "chanh").\n- Tác dụng:\n  + Tạo nhạc tính, âm điệu nhẹ nhàng, du dương và sự liên kết cho khổ thơ.\n  + Gợi tả sinh động, mộc mạc những hình ảnh bình dị, gần gũi của làng quê Việt Nam trong lời hát ru của mẹ.',
        scoringGuide: 'Chỉ đúng vần chân "xanh - chanh" (0.5đ) + Nêu đủ 2 tác dụng (1.0đ).',
      },
      {
        id: 'mh-sa5',
        number: 5,
        question: 'Nêu chủ đề của bài thơ “Trong lời mẹ hát”.',
        maxPoints: 1.0,
        teacherAnswerKey: 'Qua hình ảnh lời hát ru của mẹ, bài thơ thể hiện tình cảm yêu thương sâu sắc, lòng biết ơn vô bờ đối với công lao hi sinh thầm lặng của mẹ, đồng thời ca ngợi tình yêu quê hương đất nước bình dị mà mẹ đã truyền trao cho con.',
        scoringGuide: 'Nêu trúng tình mẫu tử/lòng biết ơn mẹ gắn với tình yêu quê hương qua lời ru đạt 1.0 điểm.',
      },
    ],
    essayPrompt: {
      id: 'essay-trong-loi-me-hat',
      type: 'NLVH',
      title: 'Phân tích, đánh giá hai khổ đầu bài thơ "Trong lời mẹ hát"',
      prompt: 'Anh/chị hãy viết bài văn nghị luận (khoảng 600 chữ) phân tích, đánh giá nội dung và một số nét đặc sắc về nghệ thuật trong hai khổ đầu bài thơ "Trong lời mẹ hát" của Trương Nam Hương.',
      excerpt: `Tuổi thơ chở đầy cổ tích
Dòng sông lời mẹ ngọt ngào
Đưa con đi cùng đất nước
Chòng chành nhịp võng ca dao.

Con gặp trong lời mẹ hát
Cánh cò trắng, dải đồng xanh
Con yêu màu vàng hoa mướp
"Con gà cục tác lá chanh".`,
      maxPoints: 4.0,
      keyPoints: [
        'Mở bài: Giới thiệu tác giả Trương Nam Hương, bài thơ "Trong lời mẹ hát" và vấn đề nghị luận (hai khổ thơ đầu).',
        'Nội dung: Lời hát ru nuôi dưỡng tâm hồn tuổi thơ qua cổ tích, ca dao và mở ra không gian làng quê tươi đẹp (cánh cò trắng, đồng xanh, hoa mướp vàng, câu ca dao dân gian).',
        'Nghệ thuật: Thể thơ 6 chữ mộc mạc; ẩn dụ ("dòng sông lời mẹ"), đảo ngữ ("chòng chành nhịp võng"), gieo vần cách ("ngào – dao", "xanh – chanh") tạo nhịp võng đưa êm ái.',
        'Đánh giá & Kết bài: Khẳng định tình yêu thương, lòng biết ơn mẹ sâu sắc và sức lay động bền lâu của đoạn thơ.',
      ],
    },
    updatedAt: '2026-12-05',
    isNew: true,
  },
  {
    id: 'exam-11-mua-thu-tuong-trung',
    grade: '11',
    title: 'Đề Khối 11 — Thơ tượng trưng "Đây mùa thu tới" & Nghị luận tư tưởng',
    genre: 'Thơ tượng trưng · NLVH',
    sourceLabel: 'Ngữ văn 11 — Chương trình GDPT 2018',
    passageTitle: 'Đây mùa thu tới (Trích) — Xuân Diệu',
    passageText: `Rặng liễu đìu hiu đứng chịu tang,
Tóc buồn buông xuống lệ ngàn hàng;
Đây mùa thu tới — mùa thu tới
Với áo mơ phai dệt lá vàng.

Hơn một loài hoa đã rụng cành
Trong vườn sắc đỏ rũa màu xanh;
Những luồng run rẩy rung rinh lá...
Đôi nhánh khô gầy xương mỏng manh.

Thỉnh thoảng nàng trăng tự ngẩn ngơ...
Non xa khởi sự nhạt sương mờ...
Đã nghe rét mướt luồn trong gió...
Đã vắng người sang những chuyến đò...`,
    passageFootnote: 'Xuân Diệu, tập "Thơ thơ" (1938).',
    mcqQuestions: [
      {
        id: 'k11-q1',
        number: 1,
        question: 'Khổ thơ đầu sử dụng nổi bật biện pháp tu từ nào để miêu tả rặng liễu?',
        options: [
          { key: 'A', text: 'Nhân hóa và ẩn dụ.' },
          { key: 'B', text: 'Nói giảm nói tránh.' },
          { key: 'C', text: 'Chơi chữ.' },
          { key: 'D', text: 'Điệp vòng.' },
        ],
        correctKey: 'A',
        points: 0.5,
        explanation: 'Rặng liễu được nhân hóa như thiếu nữ “đứng chịu tang”, mái tóc rủ buồn và lá rơi như “lệ ngàn hàng”.',
      },
      {
        id: 'k11-q2',
        number: 2,
        question: 'Sắc thái cảm xúc bao trùm đoạn trích trên là gì?',
        options: [
          { key: 'A', text: 'Vui tươi, rộn ràng ngày hội.' },
          { key: 'B', text: 'Bâng khuâng, se sắt, u buồn trước bước đi của mùa thu.' },
          { key: 'C', text: 'Hùng tráng, bi tráng của chiến trường.' },
          { key: 'D', text: 'Châm biếm, mỉa mai thói đời.' },
        ],
        correctKey: 'B',
        points: 0.5,
        explanation: 'Thiên nhiên chuyển sắc phai tàn gợi nỗi buồn tinh tế, nhạy cảm đặc trưng của hồn thơ Xuân Diệu.',
      },
      {
        id: 'k11-q3',
        number: 3,
        question: 'Cụm từ “những luồng run rẩy rung rinh lá” đặc sắc nhờ yếu tố nghệ thuật nào?',
        options: [
          { key: 'A', text: 'Từ láy giàu thanh âm gợi cảm giác chuyển động tinh vi của gió thu.' },
          { key: 'B', text: 'Điển cố cổ điển Trung Hoa.' },
          { key: 'C', text: 'Lối kể chuyện khách quan.' },
          { key: 'D', text: 'Ngôn ngữ khẩu ngữ sinh hoạt.' },
        ],
        correctKey: 'A',
        points: 0.5,
        explanation: 'Chuỗi phụ âm đầu “r” trong “run rẩy rung rinh” tạo nhạc tính tinh tế và cảm giác se lạnh giao mùa.',
      },
    ],
    shortAnswerQuestions: [
      {
        id: 'k11-sa1',
        number: 4,
        question: 'Chỉ ra yếu tố tượng trưng qua sự tương giao giác quan trong câu thơ “Đã nghe rét mướt luồn trong gió”.',
        maxPoints: 1.0,
        teacherAnswerKey: '- Sự chuyển đổi cảm giác (tương giao giác quan): "rét mướt" vốn cảm nhận bằng xúc giác nhưng lại được nhà thơ "nghe" (thính giác) như một sinh thể đang len lỏi "luồn trong gió".\n- Tác dụng: Diễn tả sự cảm nhận vô cùng tinh vi, nhạy cảm của chủ thể trữ tình trước bước chuyển âm thầm của mùa thu.',
        scoringGuide: 'Chỉ đúng hiện tượng chuyển đổi cảm giác (0.5đ) + Nêu tác dụng (0.5đ).',
      },
    ],
    essayPrompt: {
      id: 'essay-11-tuong-trung',
      type: 'NLVH',
      title: 'Phân tích yếu tố tượng trưng trong đoạn trích "Đây mùa thu tới"',
      prompt: 'Anh/Chị hãy viết bài văn nghị luận (khoảng 600 chữ) phân tích vẻ đẹp của bức tranh mùa thu và yếu tố tượng trưng trong ba khổ thơ trên của Xuân Diệu.',
      maxPoints: 4.0,
      keyPoints: [
        'Giới thiệu tác giả Xuân Diệu, bài thơ và nét đặc sắc của thơ tượng trưng.',
        'Phân tích hình ảnh rặng liễu, áo mơ phai, hoa rụng và sự chuyển động tinh vi của thiên nhiên.',
        'Làm rõ nhạc tính, sự tương giao giác quan và nỗi buồn nhân thế ẩn sau cảnh thu.',
        'Đánh giá đóng góp cách tân của Xuân Diệu cho Thơ mới Việt Nam.',
      ],
    },
    updatedAt: '2026-12-06',
    isNew: true,
  },
  {
    id: 'exam-12-tuoi-tre-hien-dai',
    grade: '12',
    title: 'Đề Khối 12 — Thơ hiện đại "Tây Tiến" & Bản lĩnh tuổi trẻ thời đại số',
    genre: 'Thơ hiện đại · NLXH Tuổi trẻ',
    sourceLabel: 'Ngữ văn 12 — Chuẩn minh họa GDPT 2018',
    passageTitle: 'Tây Tiến (Trích) — Quang Dũng',
    passageText: `Sông Mã xa rồi Tây Tiến ơi!
Nhớ về rừng núi, nhớ chơi vơi.
Sài Khao sương lấp đoàn quân mỏi,
Mường Lát hoa về trong đêm hơi.

Dốc lên khúc khuỷu dốc thăm thẳm,
Heo hút cồn mây, súng ngửi trời.
Ngàn thước lên cao, ngàn thước xuống,
Nhà ai Pha Luông mưa xa khơi.`,
    passageFootnote: 'Quang Dũng, sáng tác năm 1948 tại Phù Lưu Chanh.',
    mcqQuestions: [
      {
        id: 'k12-q1',
        number: 1,
        question: 'Hai từ “nhớ chơi vơi” ở dòng thơ thứ hai gợi sắc thái cảm xúc như thế nào?',
        options: [
          { key: 'A', text: 'Nỗi nhớ mờ nhạt, thoáng qua.' },
          { key: 'B', text: 'Nỗi nhớ da diết, mênh mang, bao trùm không gian và thời gian.' },
          { key: 'C', text: 'Nỗi lo âu trước khó khăn vật chất.' },
          { key: 'D', text: 'Sự hờn trách đồng đội.' },
        ],
        correctKey: 'B',
        points: 0.5,
        explanation: '“Chơi vơi” kết hợp hiệp vần “ơi” tạo âm hưởng vang vọng, diễn tả nỗi nhớ rộng mở, khắc khoải khôn nguôi.',
      },
      {
        id: 'k12-q2',
        number: 2,
        question: 'Hình ảnh “súng ngửi trời” thể hiện phẩm chất nào của người lính Tây Tiến?',
        options: [
          { key: 'A', text: 'Sự bi quan trước núi cao vực sâu.' },
          { key: 'B', text: 'Nét tinh nghịch, lạc quan, hào hoa bất chấp gian khổ.' },
          { key: 'C', text: 'Kĩ thuật chế tạo vũ khí hiện đại.' },
          { key: 'D', text: 'Thái độ thờ ơ với cảnh vật thiên nhiên.' },
        ],
        correctKey: 'B',
        points: 0.5,
        explanation: 'Phép nhân hóa “súng ngửi trời” vừa khắc họa độ cao chót vót của đỉnh núi vừa cho thấy hồn lính trẻ trung, hóm hỉnh.',
      },
      {
        id: 'k12-q3',
        number: 3,
        question: 'Câu thơ “Nhà ai Pha Luông mưa xa khơi” dùng toàn thanh bằng nhằm mục đích gì?',
        options: [
          { key: 'A', text: 'Tạo cảm giác gập ghềnh, trắc trở.' },
          { key: 'B', text: 'Mở ra không gian mênh mông, êm dịu, xoa dịu nỗi nhọc nhằn hành quân.' },
          { key: 'C', text: 'Nhấn mạnh tiếng bom đạn dữ dội.' },
          { key: 'D', text: 'Thể hiện sự vội vã của đoàn quân.' },
        ],
        correctKey: 'B',
        points: 0.5,
        explanation: 'Sau 3 câu nhiều thanh trắc gân guốc, câu toàn thanh bằng tạo điểm nghỉ nhẹ nhàng, mở ra bức tranh sơn thủy thơ mộng.',
      },
    ],
    shortAnswerQuestions: [
      {
        id: 'k12-sa1',
        number: 4,
        question: 'Phân tích hiệu quả nghệ thuật của thanh điệu và phép điệp trong câu thơ: “Ngàn thước lên cao, ngàn thước xuống”.',
        maxPoints: 1.0,
        teacherAnswerKey: '- Điệp từ "ngàn thước" kết hợp cặp từ trái nghĩa "lên cao – xuống" và nhịp cắt đôi 4/3 tạo hình ảnh dốc núi dựng đứng, hiểm trở, gập ghềnh đến rợn ngợp.\n- Qua đó làm nổi bật sự gian khổ tột cùng của cung đường hành quân và ý chí kiên cường của người lính Tây Tiến.',
        scoringGuide: 'Chỉ ra điệp từ/đối lập/ngắt nhịp (0.5đ) + Tác dụng khắc họa địa hình và bản lĩnh người lính (0.5đ).',
      },
    ],
    essayPrompt: {
      id: 'essay-12-tuoi-tre-ban-linh',
      type: 'NLXH',
      title: 'Nghị luận về bản lĩnh vượt gian khó của tuổi trẻ hôm nay',
      prompt: 'Từ tinh thần dấn thân của thế hệ trẻ đi trước, anh/chị hãy viết bài văn nghị luận (khoảng 600 chữ) bàn về sự cần thiết của bản lĩnh vượt qua vùng an toàn đối với người trẻ trong thời đại mới.',
      maxPoints: 4.0,
      keyPoints: [
        'Giải thích "vùng an toàn" và "bản lĩnh vượt qua vùng an toàn".',
        'Bàn luận ý nghĩa: khai phá tiềm năng bản thân, thích ứng kỷ nguyên AI và đóng góp giá trị mới cho xã hội.',
        'Mở rộng phản đề: phân biệt dấn thân có trí tuệ với liều lĩnh mù quáng.',
        'Bài học hành động cụ thể cho học sinh lớp 12 trước ngưỡng cửa trưởng thành.',
      ],
    },
    updatedAt: '2026-12-07',
    isNew: true,
  },
];

export const INITIAL_LITERATURE_EXAMS: LiteratureExam[] = RAW_INITIAL_LITERATURE_EXAMS.map(
  enhanceGraduationExam,
);

export const INITIAL_DGNL_EXAMS: DgnlExam[] = [
  {
    id: 'dgnl-2026-01',
    grade: '10',
    ten_de: 'Đề Bài thi đánh giá năng lực quốc gia chuẩn 2026 — Số 01 (Đủ 5 dạng bài trọng tâm)',
    nguon: 'GiaoVien',
    ngay_cap_nhat: '2026-12-06',
    isNew: true,
    cau_hoi: [
      {
        id: 'd1-q1',
        dang_cau: 'DocHieuCum',
        ngu_lieu:
          'Sử thi Tây Nguyên không chỉ là kho tàng truyện kể bằng lời hát nói (khan) mà còn là cuốn bách khoa sống động về lịch sử, phong tục, tín ngưỡng và khát vọng cộng đồng. Trong không gian nhà dài bập bùng bếp lửa, nghệ nhân kể khan hóa thân vào từng nhân vật anh hùng như Đăm Săn hay M’Drong Dăm, biến tiếng chiêng, gió đại ngàn thành nhịp điệu hùng tráng nuôi dưỡng niềm tự hào buôn làng qua nhiều thế hệ.',
        cau_hoi: 'Theo đoạn trích, vai trò nổi bật nhất của sử thi Tây Nguyên đối với cộng đồng là gì?',
        lua_chon: {
          A: 'Ghi chép chính xác niên đại lịch sử hành chính của các buôn làng.',
          B: 'Lưu giữ lịch sử, phong tục, tín ngưỡng và bồi đắp niềm tự hào cộng đồng.',
          C: 'Phản ánh mâu thuẫn kinh tế giữa các thương nhân vùng cao.',
          D: 'Chỉ phục vụ giải trí cá nhân trong những dịp lễ hội cuối năm.',
        },
        dap_an_dung: 'B',
        goi_y_khi_sai:
          'Hãy đọc lại câu đầu tiên và câu cuối đoạn trích: sử thi được ví như "cuốn bách khoa sống động" về điều gì và nuôi dưỡng tinh thần nào?',
        giai_thich:
          'Đoạn trích khẳng định rõ sử thi là cuốn bách khoa về lịch sử, phong tục, tín ngưỡng và khát vọng cộng đồng, giúp nuôi dưỡng niềm tự hào buôn làng.',
      },
      {
        id: 'd1-q2',
        dang_cau: 'DocHieuCum',
        ngu_lieu:
          'Sử thi Tây Nguyên không chỉ là kho tàng truyện kể bằng lời hát nói (khan) mà còn là cuốn bách khoa sống động về lịch sử, phong tục, tín ngưỡng và khát vọng cộng đồng. Trong không gian nhà dài bập bùng bếp lửa, nghệ nhân kể khan hóa thân vào từng nhân vật anh hùng như Đăm Săn hay M’Drong Dăm, biến tiếng chiêng, gió đại ngàn thành nhịp điệu hùng tráng nuôi dưỡng niềm tự hào buôn làng qua nhiều thế hệ.',
        cau_hoi: 'Từ "khan" trong đoạn trích dùng để chỉ hình thức diễn xướng nào?',
        lua_chon: {
          A: 'Múa xoang tập thể quanh cây nêu.',
          B: 'Hát đối đáp giao duyên ngoài nương rẫy.',
          C: 'Hát kể sử thi bằng lời hát nói của nghệ nhân.',
          D: 'Hòa tấu cồng chiêng không lời.',
        },
        dap_an_dung: 'C',
        goi_y_khi_sai:
          'Chú ý cụm từ đặt ngay trước dấu ngoặc đơn "(khan)" ở câu văn thứ nhất.',
        giai_thich:
          'Văn bản giải thích trực tiếp ngay trong câu 1: "truyện kể bằng lời hát nói (khan)".',
      },
      {
        id: 'd1-q3',
        dang_cau: 'DocHieuCum',
        ngu_lieu:
          'Sử thi Tây Nguyên không chỉ là kho tàng truyện kể bằng lời hát nói (khan) mà còn là cuốn bách khoa sống động về lịch sử, phong tục, tín ngưỡng và khát vọng cộng đồng. Trong không gian nhà dài bập bùng bếp lửa, nghệ nhân kể khan hóa thân vào từng nhân vật anh hùng như Đăm Săn hay M’Drong Dăm, biến tiếng chiêng, gió đại ngàn thành nhịp điệu hùng tráng nuôi dưỡng niềm tự hào buôn làng qua nhiều thế hệ.',
        cau_hoi: 'Biện pháp tu từ nổi bật trong cụm từ "cuốn bách khoa sống động" là gì?',
        lua_chon: {
          A: 'Hoán dụ.',
          B: 'Ẩn dụ.',
          C: 'Nói giảm nói tránh.',
          D: 'Điệp cấu trúc.',
        },
        dap_an_dung: 'B',
        goi_y_khi_sai:
          'Tác giả gọi sử thi là "cuốn bách khoa sống động" dựa trên nét tương đồng về sự phong phú tri thức chứ không dùng từ "như". Đây là phép tu từ nào?',
        giai_thich:
          'Đây là phép ẩn dụ (so sánh ngầm) nhằm nhấn mạnh dung lượng tri thức văn hóa phong phú, giàu sức sống của sử thi Tây Nguyên.',
      },
      {
        id: 'd1-q4',
        dang_cau: 'TimLoiSai',
        ngu_lieu:
          'Xác định bộ phận mắc lỗi dùng từ hoặc ngữ pháp trong câu sau: "Qua tác phẩm Trong lời mẹ hát đã cho chúng ta thấy vẻ đẹp bình dị của tình mẫu tử thiêng liêng."',
        cau_hoi: 'Câu văn trên mắc lỗi ngữ pháp nào?',
        lua_chon: {
          A: 'Thiếu vị ngữ.',
          B: 'Thiếu chủ ngữ do dùng thừa quan hệ từ "Qua".',
          C: 'Sai quy chiếu đại từ.',
          D: 'Dùng từ sai nghĩa Hán Việt.',
        },
        dap_an_dung: 'B',
        goi_y_khi_sai:
          'Hãy thử xác định thành phần chủ ngữ đứng trước cụm vị ngữ "đã cho chúng ta thấy...". Cụm "Qua tác phẩm..." đang giữ chức vụ trạng ngữ!',
        giai_thich:
          'Cụm "Qua tác phẩm Trong lời mẹ hát" là trạng ngữ, khiến câu bị khuyết chủ ngữ. Cần bỏ từ "Qua" hoặc thêm chủ ngữ "tác giả" sau dấu phẩy.',
      },
      {
        id: 'd1-q5',
        dang_cau: 'TimLoiSai',
        ngu_lieu:
          'Đọc câu sau: "Mặc dù thời tiết rất khắc nghiệt nhưng đội tình nguyện vẫn hoàn thành xuất sắc nhiệm vụ cứu trợ đầy yếu điểm cho bà con vùng lũ."',
        cau_hoi: 'Từ nào bị dùng sai nghĩa trong câu trên?',
        lua_chon: {
          A: 'khắc nghiệt',
          B: 'tình nguyện',
          C: 'yếu điểm',
          D: 'cứu trợ',
        },
        dap_an_dung: 'C',
        goi_y_khi_sai:
          'Phân biệt giữa "yếu điểm" (điểm quan trọng, cốt yếu — Hán Việt) với "điểm yếu" (nhược điểm). Tuy nhiên trong cụm "nhiệm vụ cứu trợ đầy yếu điểm" ngữ nghĩa có hợp lý không?',
        giai_thich:
          'Từ "yếu điểm" nghĩa là điểm quan trọng, nhưng đặt trong cấu trúc "đầy yếu điểm" gây hiểu nhầm và kết hợp từ không chuẩn; đúng văn cảnh phải dùng "ý nghĩa" hoặc "trọng yếu".',
      },
      {
        id: 'd1-q6',
        dang_cau: 'TuKhongCungNhom',
        ngu_lieu: 'Xét trường nghĩa và đặc điểm cấu tạo của bốn từ Hán Việt sau.',
        cau_hoi: 'Chọn một từ KHÔNG cùng nhóm với các từ còn lại:',
        lua_chon: {
          A: 'Sử thi',
          B: 'Thần thoại',
          C: 'Truyền thuyết',
          D: 'Nghị luận',
        },
        dap_an_dung: 'D',
        goi_y_khi_sai:
          'Ba trong bốn đáp án là các thể loại truyện kể dân gian thuộc nhóm tự sự dân gian; đáp án còn lại thuộc phương thức biểu đạt / loại văn bản khác.',
        giai_thich:
          'Sử thi, Thần thoại và Truyền thuyết đều là thể loại văn học dân gian (tự sự); Nghị luận là phương thức biểu đạt/loại văn bản bàn luận vấn đề.',
      },
      {
        id: 'd1-q7',
        dang_cau: 'TuKhongCungNhom',
        ngu_lieu: 'Xét nhóm từ ghép dựa trên quan hệ ngữ nghĩa giữa các tiếng cấu tạo.',
        cau_hoi: 'Chọn một từ KHÔNG cùng nhóm về cấu tạo từ:',
        lua_chon: {
          A: 'Chòng chành',
          B: 'Thập thình',
          C: 'Dập dờn',
          D: 'Ngọt ngào',
        },
        dap_an_dung: 'D',
        goi_y_khi_sai:
          'Thử phân loại theo sắc thái từ tượng thanh / tượng hình mô phỏng chuyển động – âm thanh với từ miêu tả hương vị/cảm giác.',
        giai_thich:
          '"Chòng chành", "thập thình", "dập dờn" đều là từ láy tượng hình/tượng thanh xuất hiện trong bài thơ "Trong lời mẹ hát"; "ngọt ngào" là từ láy chỉ vị giác/cảm xúc.',
      },
      {
        id: 'd1-q8',
        dang_cau: 'DienTu',
        ngu_lieu:
          '“Kiểm soát cảm xúc không có nghĩa là _____ cảm xúc một cách gượng ép, mà là nhận diện và _____ chúng theo hướng tích cực, hài hòa.”',
        cau_hoi: 'Chọn cặp từ thích hợp nhất điền vào hai chỗ trống theo đúng thứ tự:',
        lua_chon: {
          A: 'kìm nén / điều tiết',
          B: 'giải phóng / xóa bỏ',
          C: 'phớt lờ / kích động',
          D: 'tán dương / che giấu',
        },
        dap_an_dung: 'A',
        goi_y_khi_sai:
          'Chú ý quan hệ tương phản "không có nghĩa là ... một cách gượng ép, mà là ... theo hướng tích cực". Vế 1 cần động từ mang sắc thái đè nén tiêu cực, vế 2 cần động từ điều chỉnh chủ động.',
        giai_thich:
          'Cặp từ "kìm nén / điều tiết" diễn đạt chính xác bản chất khoa học của kỹ năng làm chủ cảm xúc.',
      },
      {
        id: 'd1-q9',
        dang_cau: 'DienTu',
        ngu_lieu:
          '“Bằng trí tuệ sắc bén và bản lĩnh _____, Ô-đi-xê đã biến cái tên giả ‘Chẳng Có Ai’ thành vũ khí _____ giúp đồng đội thoát khỏi hang gã khổng lồ.”',
        cau_hoi: 'Chọn cặp từ thích hợp nhất để hoàn thiện câu văn:',
        lua_chon: {
          A: 'nóng nảy / thô sơ',
          B: 'kiên cường / lợi hại',
          C: 'yếu đuối / bất ngờ',
          D: 'bàng quan / hữu hạn',
        },
        dap_an_dung: 'B',
        goi_y_khi_sai:
          'Câu văn mang sắc thái ngợi ca người anh hùng Ô-đi-xê. Hãy chọn cặp tính từ thể hiện phẩm chất dũng cảm và hiệu quả mưu lược cao.',
        giai_thich:
          '"Kiên cường" kết hợp chuẩn với "bản lĩnh", và "lợi hại" làm nổi bật tính hiệu quả sắc bén của mưu kế ngôn từ.',
      },
      {
        id: 'd1-q10',
        dang_cau: 'DoanTrichDon',
        ngu_lieu:
          '“Thời gian chạy qua tóc mẹ / Một màu trắng đến nôn nao / Lưng mẹ cứ còng dần xuống / Cho con ngày một thêm cao.” (Trương Nam Hương)',
        cau_hoi: 'Nghệ thuật đối lập ở hai dòng thơ cuối ("Lưng mẹ cứ còng dần xuống / Cho con ngày một thêm cao") chủ yếu nhằm thể hiện điều gì?',
        lua_chon: {
          A: 'Quy luật phát triển thể chất tự nhiên của con người.',
          B: 'Sự hi sinh thầm lặng của mẹ để đánh đổi lấy sự trưởng thành của con.',
          C: 'Nỗi sợ hãi trước tốc độ trôi nhanh của thời gian.',
          D: 'Cảnh sinh hoạt vất vả nơi đồng ruộng làng quê.',
        },
        dap_an_dung: 'B',
        goi_y_khi_sai:
          'Chú ý quan hệ nguyên nhân – mục đích ẩn sau từ "Cho" và cặp hình ảnh tương phản "còng dần xuống" – "ngày một thêm cao".',
        giai_thich:
          'Phép tương phản sâu sắc kết hợp từ "cho" khắc họa sự hi sinh vô điều kiện của mẹ: mẹ chấp nhận già yếu đi để con khôn lớn, trưởng thành.',
      },
    ],
  },
  {
    id: 'dgnl-2026-02',
    grade: '12',
    ten_de: 'Đề Bài thi đánh giá năng lực quốc gia — Số 02 (Chuyên đề Tư duy ngôn ngữ & Thơ trữ tình)',
    nguon: 'AI_TuTao',
    ngay_cap_nhat: '2026-12-04',
    isNew: false,
    cau_hoi: [
      {
        id: 'd2-q1',
        dang_cau: 'DoanTrichDon',
        ngu_lieu:
          '“Người Nhật có câu: ‘Đừng hành động khi đang giận dữ’, bởi khi giận dữ ta dễ buông lời tổn thương người mình yêu quý và gánh lấy hậu quả khó sửa chữa.”',
        cau_hoi: 'Việc trích dẫn câu ngạn ngữ Nhật Bản trong đoạn nghị luận trên có tác dụng chính là gì?',
        lua_chon: {
          A: 'Tạo sắc thái hài hước cho đoạn văn.',
          B: 'Tăng tính thuyết phục, độ tin cậy cho luận điểm về tác hại của sự nóng giận.',
          C: 'Giới thiệu văn hóa ẩm thực truyền thống của Nhật Bản.',
          D: 'Thay thế hoàn toàn cho phần giải thích khái niệm cảm xúc.',
        },
        dap_an_dung: 'B',
        goi_y_khi_sai:
          'Trong văn nghị luận, trích dẫn danh ngôn hay tục ngữ của nhân loại thường phục vụ trực tiếp cho sức nặng của lý lẽ.',
        giai_thich:
          'Trích dẫn câu nói đúc kết kinh nghiệm sống giúp củng cố lập luận và gia tăng sức thuyết phục đối với người đọc.',
      },
      {
        id: 'd2-q2',
        dang_cau: 'TimLoiSai',
        ngu_lieu:
          '“Lòng biết ơn là một truyền thống quý báu đã được ông cha ta lưu truyền từ thế hệ này đến thế hệ khác, đồng thời nó cũng là chiếc chìa khóa giúp mở ra cánh cửa hạnh phúc.”',
        cau_hoi: 'Xét về diễn đạt, câu văn trên thuộc trường hợp nào?',
        lua_chon: {
          A: 'Sai lỗi chính tả nghiêm trọng.',
          B: 'Đúng chuẩn ngữ pháp, rõ nghĩa và giàu hình ảnh.',
          C: 'Thiếu cả chủ ngữ lẫn vị ngữ.',
          D: 'Mâu thuẫn logic giữa hai vế câu.',
        },
        dap_an_dung: 'B',
        goi_y_khi_sai:
          'Kiểm tra cấu trúc C-V của cả hai vế nối bằng quan hệ từ "đồng thời". Có lỗi sai nào thực sự tồn tại không?',
        giai_thich:
          'Câu ghép có đủ chủ ngữ – vị ngữ ở hai vế, liên kết mạch lạc và sử dụng hình ảnh ẩn dụ "chiếc chìa khóa" hợp lý.',
      },
      {
        id: 'd2-q3',
        dang_cau: 'TuKhongCungNhom',
        ngu_lieu: 'Xét 4 biện pháp tu từ thường gặp trong thơ trữ tình Việt Nam.',
        cau_hoi: 'Biện pháp nào KHÔNG thuộc nhóm tu từ từ vựng (nghĩa)?',
        lua_chon: {
          A: 'Ẩn dụ',
          B: 'Hoán dụ',
          C: 'Nhân hóa',
          D: 'Đảo ngữ',
        },
        dap_an_dung: 'D',
        goi_y_khi_sai:
          'Phân biệt giữa phép tu từ dựa trên chuyển nghĩa từ (tu từ từ vựng) và phép tu từ thay đổi trật tự cú pháp trong câu.',
        giai_thich:
          'Ẩn dụ, Hoán dụ và Nhân hóa là biện pháp tu từ từ vựng; Đảo ngữ là biện pháp tu từ cú pháp.',
      },
      {
        id: 'd2-q4',
        dang_cau: 'DienTu',
        ngu_lieu:
          '“Quảng cáo sai lệch trên mạng xã hội không chỉ gây thiệt hại cho người tiêu dùng mà còn làm _____ niềm tin của cộng đồng đối với thương hiệu chân chính.”',
        cau_hoi: 'Từ nào điền vào chỗ trống chính xác và tự nhiên nhất?',
        lua_chon: {
          A: 'xói mòn',
          B: 'bồi đắp',
          C: 'lan tỏa',
          D: 'khơi nguồn',
        },
        dap_an_dung: 'A',
        goi_y_khi_sai:
          'Văn cảnh nêu tác hại tiêu cực của quảng cáo sai sự thật. Tìm động từ diễn tả sự suy giảm dần dần về niềm tin.',
        giai_thich:
          '"Xói mòn niềm tin" là kết hợp từ chuẩn xác, biểu cảm để diễn tả sự suy giảm nghiêm trọng uy tín và lòng tin.',
      },
    ],
  },
];

export const INITIAL_LEADERBOARD: StudentLeaderboardEntry[] = [
  {
    id: 'stu-01',
    username: 'minhkhoi',
    fullName: 'Nguyễn Minh Khôi',
    className: '10A1',
    grade: '10',
    xp: 1840,
    tbDocHieuTN: 9.2,
    tbDocHieuTL: 8.8,
    tbNLXH: 8.9,
    tbNLVH: 9.0,
    tbDGNL: 9.1,
    tbGame: 9.4,
    avgScore: 9.0,
    completedCount: 11,
    weakestSkill: 'Đọc hiểu Tự luận (8.8đ)',
    lastActive: '2026-12-06',
  },
  {
    id: 'stu-02',
    username: 'giahan',
    fullName: 'Trần Gia Hân',
    className: '10A1',
    grade: '10',
    xp: 1520,
    tbDocHieuTN: 8.8,
    tbDocHieuTL: 8.5,
    tbNLXH: 8.6,
    tbNLVH: 8.1,
    tbDGNL: 8.7,
    tbGame: 9.0,
    avgScore: 8.5,
    completedCount: 8,
    weakestSkill: 'Viết NLVH (8.1đ)',
    lastActive: '2026-12-06',
    isCurrentUser: true,
  },
  {
    id: 'stu-03',
    username: 'baonam',
    fullName: 'Lê Hoàng Bảo Nam',
    className: '11A2',
    grade: '11',
    xp: 1390,
    tbDocHieuTN: 8.5,
    tbDocHieuTL: 7.4,
    tbNLXH: 8.2,
    tbNLVH: 8.1,
    tbDGNL: 8.4,
    tbGame: 8.8,
    avgScore: 8.1,
    completedCount: 7,
    weakestSkill: 'Đọc hiểu Tự luận (7.4đ)',
    lastActive: '2026-12-05',
  },
  {
    id: 'stu-04',
    username: 'quynhanh',
    fullName: 'Phạm Quỳnh Anh',
    className: '12A1',
    grade: '12',
    xp: 1120,
    tbDocHieuTN: 8.0,
    tbDocHieuTL: 7.9,
    tbNLXH: 8.3,
    tbNLVH: 8.5,
    tbDGNL: 7.5,
    tbGame: 8.2,
    avgScore: 8.2,
    completedCount: 6,
    weakestSkill: 'Bài thi đánh giá năng lực quốc gia (7.5đ)',
    lastActive: '2026-12-05',
  },
  {
    id: 'stu-05',
    username: 'nhatminh',
    fullName: 'Đỗ Nhật Minh',
    className: '10A2',
    grade: '10',
    xp: 940,
    tbDocHieuTN: 7.8,
    tbDocHieuTL: 7.4,
    tbNLXH: 7.5,
    tbNLVH: 6.8,
    tbDGNL: 7.9,
    tbGame: 8.5,
    avgScore: 7.4,
    completedCount: 5,
    weakestSkill: 'Viết NLVH (6.8đ)',
    lastActive: '2026-12-04',
  },
  {
    id: 'stu-06',
    username: 'thaovy',
    fullName: 'Vũ Thảo Vy',
    className: '11A1',
    grade: '11',
    xp: 780,
    tbDocHieuTN: 7.6,
    tbDocHieuTL: 7.5,
    tbNLXH: 7.8,
    tbNLVH: 7.7,
    tbDGNL: 7.0,
    tbGame: 8.0,
    avgScore: 7.7,
    completedCount: 4,
    weakestSkill: 'Bài thi đánh giá năng lực quốc gia (7.0đ)',
    lastActive: '2026-12-04',
  },
  {
    id: 'stu-07',
    username: 'ducanh',
    fullName: 'Bùi Đức Anh',
    className: '10A1',
    grade: '10',
    xp: 560,
    tbDocHieuTN: 7.0,
    tbDocHieuTL: 6.4,
    tbNLXH: 7.1,
    tbNLVH: 6.9,
    tbDGNL: 7.2,
    tbGame: 7.8,
    avgScore: 6.9,
    completedCount: 3,
    weakestSkill: 'Đọc hiểu Tự luận (6.4đ)',
    lastActive: '2026-12-02',
  },
];

export const INITIAL_SUBMISSIONS: SubmissionRecord[] = [
  {
    id: 'sub-101',
    studentId: 'stu-02',
    title: 'Đọc hiểu TN — Sử thi M’Drong Dăm',
    category: 'DocHieuTN',
    submittedAt: '2026-12-05',
    score10: 9.0,
    xpEarned: 120,
    aiSummary: 'Nắm vững đặc trưng thể loại sử thi anh hùng và nhận diện chính xác ngôi kể, lời người kể chuyện.',
    rubricBreakdown: [
      { name: 'Nhận biết thể loại & PTBĐ', score: 2.0, maxScore: 2.0, comment: 'Trả lời đúng 100% câu nhận biết.' },
      { name: 'Thông hiểu chi tiết nghệ thuật', score: 2.0, maxScore: 2.0, comment: 'Phân biệt tốt hình ảnh Mtao Ak và M’Drong Dăm.' },
      { name: 'Xác định mục đích & ý nghĩa', score: 1.5, maxScore: 2.0, comment: 'Cần đọc kỹ từ phủ định "KHÔNG" ở câu 7.' },
      { name: 'Tốc độ hoàn thành', score: 2.0, maxScore: 2.0, comment: 'Hoàn thành trong 6 phút.' },
      { name: 'Tính chính xác tổng thể', score: 1.5, maxScore: 2.0, comment: 'Đạt 6/7 câu trắc nghiệm chuẩn.' },
    ],
  },
  {
    id: 'sub-102',
    studentId: 'stu-02',
    title: 'Đọc hiểu TL — Sử thi Ô-đi-xê (AI Chấm tương đối)',
    category: 'DocHieuTL',
    submittedAt: '2026-12-04',
    score10: 8.5,
    xpEarned: 140,
    aiSummary: 'Đạt 88% ý chuẩn theo ngữ nghĩa. Diễn đạt tự nhiên, nắm trúng vẻ đẹp trí tuệ của Ô-đi-xê qua tên giả "Chẳng Có Ai".',
    rubricBreakdown: [
      { name: 'Độ khớp ngữ nghĩa (Semantic Match)', score: 2.2, maxScore: 2.5, comment: 'Bao phủ tốt luận điểm cốt lõi về mưu trí.' },
      { name: 'Bám sát dẫn chứng văn bản', score: 1.8, maxScore: 2.0, comment: 'Trích dẫn đúng chi tiết "Chẳng Có Ai".' },
      { name: 'Diễn đạt mạch lạc', score: 1.8, maxScore: 2.0, comment: 'Câu văn rõ ràng, ít lỗi lặp.' },
      { name: 'Lý giải chiều sâu cảm hứng', score: 1.5, maxScore: 2.0, comment: 'Nên bổ sung tinh thần đoàn kết của đồng đội.' },
      { name: 'Hình thức & dung lượng', score: 1.2, maxScore: 1.5, comment: 'Đảm bảo đúng yêu cầu số dòng.' },
    ],
  },
  {
    id: 'sub-103',
    studentId: 'stu-02',
    title: 'Viết NLXH — Sự cần thiết của Lòng biết ơn',
    category: 'NLXH',
    submittedAt: '2026-12-03',
    score10: 8.75,
    score4: 3.5,
    xpEarned: 210,
    aiSummary: 'Đạt Mức 4 (3.5/4.0). Luận điểm chặt chẽ, áp dụng tốt công thức Bằng chứng -> Phân tích -> Ý nghĩa; chỉ cần tinh gọn một vài câu lặp từ ở đoạn mở rộng.',
    rubricBreakdown: [
      { name: 'I. Nội dung kiến thức (2.5đ)', score: 2.25, maxScore: 2.5, comment: 'Đủ giải thích, bàn luận, phản đề và bài học.' },
      { name: 'II. Kĩ năng phân tích & lập luận (0.75đ)', score: 0.65, maxScore: 0.75, comment: 'Dẫn chứng gắn với phân tích ý nghĩa thuyết phục.' },
      { name: 'III. Hình thức & ngôn ngữ (0.75đ)', score: 0.6, maxScore: 0.75, comment: 'Bố cục 3 phần rõ ràng, dung lượng ~590 chữ.' },
      { name: 'Chính tả & ngữ pháp', score: 0.5, maxScore: 0.5, comment: 'Không mắc lỗi chính tả.' },
      { name: 'Sáng tạo & liên hệ bản thân', score: 0.5, maxScore: 0.5, comment: 'Giọng văn chân thành, gần gũi.' },
    ],
  },
  {
    id: 'sub-104',
    studentId: 'stu-02',
    title: 'Viết NLVH — Hai khổ đầu "Trong lời mẹ hát"',
    category: 'NLVH',
    submittedAt: '2026-12-01',
    score10: 8.1,
    score4: 3.25,
    xpEarned: 190,
    aiSummary: 'Đạt Mức 4 (3.25/4.0). Cảm thụ tốt hình ảnh làng quê và nhạc tính vần chân "xanh – chanh", cần đào sâu thêm phép đảo ngữ "chòng chành".',
    rubricBreakdown: [
      { name: 'I. Nội dung kiến thức (2.5đ)', score: 2.0, maxScore: 2.5, comment: 'Nêu đủ nội dung và đặc sắc nghệ thuật chính.' },
      { name: 'II. Kĩ năng phân tích & lập luận (0.75đ)', score: 0.6, maxScore: 0.75, comment: 'Có trích dẫn thơ rõ ràng, phân tích khá mượt.' },
      { name: 'III. Hình thức & ngôn ngữ (0.75đ)', score: 0.65, maxScore: 0.75, comment: 'Giàu cảm xúc, bố cục cân đối.' },
      { name: 'Trích dẫn chính xác ngữ liệu', score: 0.5, maxScore: 0.5, comment: 'Trích chính xác cả hai khổ thơ.' },
      { name: 'Đánh giá giá trị thẩm mĩ', score: 0.4, maxScore: 0.5, comment: 'Đoạn đánh giá cuối thân bài có thể sâu hơn.' },
    ],
  },
  {
    id: 'sub-201',
    studentId: 'stu-01',
    title: 'Bài thi đánh giá năng lực quốc gia — Đề chuẩn 2026 Số 01',
    category: 'DGNL',
    submittedAt: '2026-12-06',
    score10: 9.2,
    xpEarned: 185,
    aiSummary: 'Đạt 9/10 câu Bài thi đánh giá năng lực quốc gia, tư duy ngôn ngữ nhanh và chắc chắn ở dạng Tìm lỗi sai và Đọc hiểu cụm.',
    rubricBreakdown: [
      { name: 'Đọc hiểu cụm', score: 3.0, maxScore: 3.0, comment: 'Chính xác tuyệt đối.' },
      { name: 'Tư duy ngôn ngữ', score: 6.2, maxScore: 7.0, comment: 'Nhầm nhẹ 1 câu từ Hán Việt.' },
    ],
  },
  {
    id: 'sub-202',
    studentId: 'stu-07',
    title: 'Đọc hiểu TL — Sử thi Đăm Săn xin giống lúa',
    category: 'DocHieuTL',
    submittedAt: '2026-12-02',
    score10: 6.4,
    xpEarned: 95,
    aiSummary: 'Trả lời đúng ý nhận biết thời gian, nhưng phần nhận xét cách xưng hô Đăm Săn – Ông Trời còn ngắn và thiếu phân tích sắc thái bình đẳng.',
    rubricBreakdown: [
      { name: 'Độ khớp ngữ nghĩa', score: 3.2, maxScore: 5.0, comment: 'Thiếu ý phân tích sắc thái gần gũi.' },
      { name: 'Diễn đạt', score: 3.2, maxScore: 5.0, comment: 'Cần viết thành câu hoàn chỉnh hơn.' },
    ],
    weakTopics: ['Phân tích thái độ nhân vật', 'Triển khai ý trả lời tự luận'],
  },
  {
    id: 'sub-203',
    studentId: 'stu-05',
    title: 'Viết NLVH — Phân tích hai khổ đầu "Trong lời mẹ hát"',
    category: 'NLVH',
    submittedAt: '2026-12-04',
    score10: 6.8,
    score4: 2.75,
    xpEarned: 135,
    aiSummary: 'Còn thiên về kể lại nội dung khổ thơ, chưa khai thác sâu phép ẩn dụ "dòng sông lời mẹ" và nhịp thơ 6 chữ.',
    rubricBreakdown: [
      { name: 'I. Nội dung kiến thức (2.5đ)', score: 1.75, maxScore: 2.5, comment: 'Thiếu phân tích thủ pháp nghệ thuật.' },
      { name: 'II. Kĩ năng lập luận (0.75đ)', score: 0.5, maxScore: 0.75, comment: 'Chưa nối mượt bằng chứng với phân tích.' },
      { name: 'III. Hình thức (0.75đ)', score: 0.5, maxScore: 0.75, comment: 'Dung lượng hơi ngắn (~420 chữ).' },
    ],
    weakTopics: ['Phân tích biện pháp tu từ trong thơ', 'Mở rộng dung lượng bài NLVH'],
  },
];
