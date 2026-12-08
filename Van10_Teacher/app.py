"""
Van10_Teacher — Web Quản trị Giáo viên Ngữ văn THPT (Streamlit + Gemini API + Google Apps Script)
Chức năng:
  1. Đồng bộ kho đề Google Drive (.docx) qua trigger_sync & Nạp đề .docx/.pdf + AI sinh đề ĐGNL
  2. ✨ AI Hỗ trợ thiết kế đề kiểm tra chuẩn GDPT 2018 (Khối -> Phần -> Thể loại -> Thời gian)
     kèm chỉnh sửa, Lưu vào Kho & Đẩy xuống App Học sinh, hoặc xuất Word (.docx) in giấy
  3. 🎮 Quản lý Trò chơi Văn học (Trúc Xinh, Đoán Chữ, Ghép Cặp): thêm thủ công/link ảnh hoặc AI tạo mới -> Game_VanHoc
"""

import io
import json
import os
import requests
import streamlit as st
from docx import Document
from pypdf import PdfReader
from google import genai
from google.genai import types

st.set_page_config(page_title="Gia Sư Ngữ Văn — Cổng Giáo Viên", layout="wide")

GEMINI_API_KEY = os.environ.get("GEMINI_API_KEY", "")
DEFAULT_APPS_SCRIPT_URL = os.environ.get(
    "APPS_SCRIPT_URL",
    "https://script.google.com/macros/s/AKfycbzrwohl4kzt9sQfIzu7lgGbG0wxASzhcuBwgZmE7Ls6CHTKZOSSquYw4-NoIAbKEAbGXA/exec",
)

CURRICULUM_PATH = os.path.join(
    os.path.dirname(__file__), "..", "config", "curriculum_gdpt2018.json"
)
with open(CURRICULUM_PATH, "r", encoding="utf-8") as f:
    CURRICULUM = json.load(f)


def get_gemini_client():
    if not GEMINI_API_KEY:
        st.error("Chưa thiết lập biến môi trường GEMINI_API_KEY.")
        st.stop()
    return genai.Client(api_key=GEMINI_API_KEY)


def post_apps_script(url: str, payload: dict, timeout: int = 45) -> dict:
    resp = requests.post(
        url,
        data=json.dumps(payload, ensure_ascii=False),
        headers={"Content-Type": "text/plain;charset=utf-8"},
        timeout=timeout,
    )
    return resp.json()


def build_word_bytes(title: str, grade: str, duration_min: int, body_text: str) -> bytes:
    doc = Document()
    doc.add_heading(f"ĐỀ KIỂM TRA NGỮ VĂN KHỐI {grade} (GDPT 2018)", level=1)
    doc.add_paragraph(f"Chuyên đề: {title} | Thời gian làm bài: {duration_min} phút")
    for para in body_text.split("\n"):
        if para.strip():
            doc.add_paragraph(para.strip())
    buf = io.BytesIO()
    doc.save(buf)
    buf.seek(0)
    return buf.getvalue()


st.title("Cổng Giáo Viên — Gia Sư Ngữ Văn THPT (GDPT 2018)")
apps_script_url = st.sidebar.text_input(
    "Google Apps Script Web App URL", value=DEFAULT_APPS_SCRIPT_URL
)

tab1, tab2, tab3 = st.tabs([
    "🔄 Đồng bộ Drive & Ngân hàng ĐGNL",
    "✨ AI Hỗ trợ thiết kế đề kiểm tra",
    "🎮 Quản lý Trò chơi Văn học",
])

# =========================================================================
# TAB 1: ĐỒNG BỘ GOOGLE DRIVE (.DOCX) + NẠP ĐỀ + AI AUTO-GENERATOR ĐGNL
# =========================================================================
with tab1:
    st.subheader("1. Đồng bộ kho đề .docx từ Google Drive")
    col_sync_1, col_sync_2 = st.columns([1, 1])
    with col_sync_1:
        if st.button("🔄 Đồng bộ kho đề Drive ngay", type="primary"):
            if not apps_script_url.startswith("https://script.google.com/"):
                st.warning("Vui lòng nhập APPS_SCRIPT_URL hợp lệ ở thanh bên trái.")
            else:
                with st.spinner("Đang gọi trigger_sync quét tệp .docx trên Google Drive..."):
                    result = post_apps_script(
                        apps_script_url, {"action": "trigger_sync"}, timeout=90
                    )
                    if result.get("status") == "ok":
                        st.success(result.get("message", "Đồng bộ thành công!"))
                        st.session_state["last_synced_details"] = result.get("synced_details", [])
                    else:
                        st.error(result.get("message", "Không thể đồng bộ Google Drive."))

    with col_sync_2:
        if st.button("Xem lịch sử Synced_Files"):
            if apps_script_url.startswith("https://script.google.com/"):
                resp = requests.get(f"{apps_script_url}?action=get_synced_files", timeout=20)
                st.session_state["last_synced_details"] = resp.json().get("synced_files", [])

    if st.session_state.get("last_synced_details"):
        st.markdown("#### Danh sách tệp `.docx` vừa được AI tự động nạp")
        st.dataframe(st.session_state["last_synced_details"], use_container_width=True)

    st.divider()
    st.subheader("2. Nạp đề từ file (.docx / .pdf) hoặc dán văn bản -> Gemini bóc tách JSON")
    uploaded = st.file_uploader("Tải lên đề thi", type=["docx", "pdf", "txt"])
    pasted_text = st.text_area("Hoặc dán trực tiếp nội dung đề thi kèm đáp án", height=130)
    if st.button("Bóc tách đề bằng Gemini"):
        raw_text = pasted_text.strip()
        if uploaded is not None:
            if uploaded.name.endswith(".docx"):
                doc = Document(uploaded)
                raw_text = "\n".join(p.text for p in doc.paragraphs)
            elif uploaded.name.endswith(".pdf"):
                reader = PdfReader(uploaded)
                raw_text = "\n".join((page.extract_text() or "") for page in reader.pages)
            else:
                raw_text = uploaded.read().decode("utf-8", errors="ignore")

        if not raw_text:
            st.warning("Vui lòng tải file hoặc dán nội dung đề thi.")
        else:
            client = get_gemini_client()
            with st.spinner("Đang lọc môn Ngữ văn & trích xuất JSON chuẩn..."):
                res = client.models.generate_content(
                    model="gemini-2.5-flash",
                    contents=(
                        "Bóc tách đề thi ĐGNL / Ngữ văn sau thành JSON gồm: "
                        "grade (10/11/12), ten_de, cau_hoi (mảng object: id, dang_cau thuộc "
                        "[DocHieuCum, TimLoiSai, TuKhongCungNhom, DienTu, DoanTrichDon], "
                        "ngu_lieu, cau_hoi, lua_chon_A_B_C_D, dap_an_dung, goi_y_khi_sai, giai_thich). "
                        "Tự động lọc bỏ phần Khoa học/Lịch sử/Địa lý/Toán nếu có, chỉ giữ phần Ngữ văn – Ngôn ngữ:\n"
                        f"{raw_text[:28000]}"
                    ),
                    config=types.GenerateContentConfig(response_mime_type="application/json"),
                )
                st.session_state["parsed_dgnl_exam"] = json.loads(res.text)
                st.session_state["parsed_dgnl_source"] = "GiaoVien"

    st.divider()
    st.subheader("3. AI Tự động xây dựng kho đề thi ĐGNL (Few-shot Auto-Generator)")
    if st.button("✨ AI Tạo đề ĐGNL mới theo cấu trúc minh họa"):
        sample_exam = None
        if apps_script_url.startswith("https://script.google.com/"):
            try:
                sample_resp = requests.get(f"{apps_script_url}?action=get_dgnl_exams", timeout=20)
                exams_list = sample_resp.json().get("exams", [])
                if exams_list:
                    sample_exam = exams_list[0]
            except Exception:
                sample_exam = None

        client = get_gemini_client()
        with st.spinner("AI đang sáng tạo bộ đề ĐGNL Ngữ văn mới đủ 5 dạng câu hỏi..."):
            few_shot_ctx = (
                f"Đề mẫu tham khảo cấu trúc từ DGNL_Bank:\n{json.dumps(sample_exam, ensure_ascii=False)[:8000]}\n"
                if sample_exam
                else "Sử dụng cấu trúc đề ĐGNL chuẩn gồm đủ 5 dạng: DocHieuCum, TimLoiSai, TuKhongCungNhom, DienTu, DoanTrichDon.\n"
            )
            res = client.models.generate_content(
                model="gemini-2.5-flash",
                contents=(
                    f"{few_shot_ctx}"
                    "Hãy sáng tạo 1 đề ĐGNL Ngữ văn hoàn toàn mới (không trùng ngữ liệu mẫu) ở định dạng JSON "
                    "gồm ten_de và cau_hoi (mảng câu hỏi đủ 5 dạng: DocHieuCum, TimLoiSai, TuKhongCungNhom, DienTu, DoanTrichDon; "
                    "mỗi câu có id, dang_cau, ngu_lieu, cau_hoi, lua_chon_A_B_C_D, dap_an_dung, goi_y_khi_sai, giai_thich)."
                ),
                config=types.GenerateContentConfig(response_mime_type="application/json"),
            )
            st.session_state["parsed_dgnl_exam"] = json.loads(res.text)
            st.session_state["parsed_dgnl_source"] = "AI_TuTao"

    if "parsed_dgnl_exam" in st.session_state:
        st.markdown("#### Xem trước đề chuẩn hóa trước khi đẩy lên App Học sinh")
        st.json(st.session_state["parsed_dgnl_exam"])
        if st.button("Đẩy lên App Học sinh (Lưu vào DGNL_Bank)", type="primary"):
            if not apps_script_url.startswith("https://script.google.com/"):
                st.warning("Vui lòng nhập APPS_SCRIPT_URL hợp lệ ở thanh bên trái.")
            else:
                exam_obj = st.session_state["parsed_dgnl_exam"]
                result = post_apps_script(
                    apps_script_url,
                    {
                        "action": "upload_dgnl_exam",
                        "grade": exam_obj.get("grade", "10"),
                        "ten_de": exam_obj.get("ten_de", "Đề ĐGNL Ngữ văn mới"),
                        "nguon": st.session_state.get("parsed_dgnl_source", "GiaoVien"),
                        "cau_hoi": exam_obj.get("cau_hoi", []),
                    },
                )
                if result.get("status") == "ok":
                    st.success("Đã đẩy đề lên DGNL_Bank! App Học sinh sẽ tự đồng bộ ngay khi mở mục ĐGNL.")
                else:
                    st.error(result.get("message", "Không thể đẩy đề lên Google Sheets."))

# =========================================================================
# TAB 2: ✨ AI HỖ TRỢ THIẾT KẾ ĐỀ KIỂM TRA GDPT 2018 (+ LƯU KHO & XUẤT .DOCX)
# =========================================================================
with tab2:
    st.subheader("✨ AI Hỗ trợ thiết kế đề kiểm tra chuẩn GDPT 2018")
    col1, col2, col3, col4 = st.columns(4)
    grade = col1.selectbox("Khối lớp", ["10", "11", "12"])
    section = col2.selectbox(
        "Phần kiểm tra",
        ["DocHieu", "NLXH", "NLVH", "DGNL"],
        format_func=lambda s: {
            "DocHieu": "Đọc hiểu",
            "NLXH": "NLXH",
            "NLVH": "NLVH",
            "DGNL": "ĐGNL",
        }[s],
    )
    genre = col3.selectbox("Thể loại / Kiểu bài", CURRICULUM["grades"][grade][section])
    duration = col4.selectbox("Thời gian làm bài (phút)", [15, 45, 60, 90], index=3)
    difficulty = st.radio("Mức độ đề", ["Cơ bản", "Vận dụng", "Nâng cao"], horizontal=True)

    if st.button("✨ AI Sinh đề kèm Ma trận & Hướng dẫn chấm", type="primary"):
        client = get_gemini_client()
        with st.spinner("AI đang biên soạn ngữ liệu ngoài SGK, Ma trận đặc tả & Hướng dẫn chấm..."):
            prompt = (
                f"Thiết kế 1 đề kiểm tra Ngữ văn Khối {grade} chuẩn chương trình GDPT 2018.\n"
                f"- Phần: {section} | Thể loại / Kiểu bài: {genre}\n"
                f"- Thời gian làm bài: {duration} phút | Mức độ: {difficulty}\n"
                f"Yêu cầu bắt buộc:\n"
                f"1. Chọn ngữ liệu hoàn toàn NGOÀI SGK (có xuất xứ rõ ràng).\n"
                f"2. Trình bày đầy đủ: A. MA TRẬN ĐẶC TẢ (Nhận biết / Thông hiểu / Vận dụng), "
                f"B. ĐỀ KIỂM TRA CHÍNH THỨC, C. HƯỚNG DẪN CHẤM & RUBRIC CHI TIẾT."
            )
            res = client.models.generate_content(model="gemini-2.5-flash", contents=prompt)
            st.session_state["designed_exam_text"] = res.text
            st.session_state["designed_exam_meta"] = {
                "grade": grade,
                "section": section,
                "genre": genre,
                "duration": duration,
                "title": f"Đề {section} Khối {grade} — {genre} ({duration} phút)",
            }

    if "designed_exam_text" in st.session_state:
        meta = st.session_state["designed_exam_meta"]
        st.markdown("#### Xem & chỉnh sửa nội dung đề trước khi lưu hoặc in giấy")
        edited_text = st.text_area(
            "Nội dung đề & Hướng dẫn chấm (có thể chỉnh sửa trực tiếp)",
            value=st.session_state["designed_exam_text"],
            height=360,
        )
        st.session_state["designed_exam_text"] = edited_text

        c_save, c_word = st.columns(2)
        with c_save:
            if st.button("💾 Lưu vào Kho & Đẩy xuống App Học sinh", type="primary"):
                if not apps_script_url.startswith("https://script.google.com/"):
                    st.warning("Vui lòng nhập APPS_SCRIPT_URL hợp lệ ở thanh bên trái.")
                else:
                    res_push = post_apps_script(
                        apps_script_url,
                        {
                            "action": "upload_exam",
                            "khoi": meta["grade"],
                            "loai_de": meta["section"],
                            "the_loai": meta["genre"],
                            "ten_de": meta["title"],
                            "nguon": "GiaoVien_AI",
                            "noi_dung": {
                                "duration_min": meta["duration"],
                                "raw_markdown": edited_text,
                            },
                        },
                    )
                    if res_push.get("status") == "ok":
                        st.success(f"Đã lưu đề vào sheet `{res_push.get('sheet')}` và đồng bộ xuống App Học sinh!")
                    else:
                        st.error(res_push.get("message", "Lỗi khi lưu đề lên Google Sheets."))

        with c_word:
            word_bytes = build_word_bytes(meta["title"], meta["grade"], meta["duration"], edited_text)
            st.download_button(
                "📄 Xuất file Word (.docx) để in giấy",
                data=word_bytes,
                file_name=f"DeNguVan_Khoi{meta['grade']}_{meta['section']}.docx",
                mime="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            )

# =========================================================================
# TAB 3: 🎮 QUẢN LÝ TRÒ CHƠI VĂN HỌC (THỦ CÔNG + AI TỰ SINH -> GAME_VANHOC)
# =========================================================================
with tab3:
    st.subheader("🎮 Quản lý Trò chơi Văn học (Trúc Xinh · Đoán Chữ · Ghép Cặp)")
    g_col1, g_col2 = st.columns(2)
    g_grade = g_col1.selectbox("Chọn Khối lớp", ["10", "11", "12"], key="game_grade")
    g_type = g_col2.selectbox(
        "Loại trò chơi",
        ["TrucXinh", "DoanChu", "GhepCap"],
        format_func=lambda x: {
            "TrucXinh": "Trúc Xinh (Lật 12 ô mở tranh bí mật)",
            "DoanChu": "Đoán Chữ Văn Học (5 tim + Giải mã kiến thức)",
            "GhepCap": "Ghép Cặp Chữ Tốc Độ (60 giây + Combo)",
        }[x],
    )

    mode = st.radio(
        "Phương thức tạo màn chơi",
        ["✨ AI Tự sinh bộ câu hỏi Game", "✍️ Giáo viên nhập thủ công / dán link ảnh"],
        horizontal=True,
    )

    if mode.startswith("✨"):
        g_image_url = st.text_input(
            "Link ảnh minh họa (tùy chọn, dùng cho Trúc Xinh / Đoán Chữ)",
            placeholder="https://...",
        )
        if st.button("✨ AI Sinh bộ câu hỏi Trò chơi mới", type="primary"):
            client = get_gemini_client()
            with st.spinner("AI đang sáng tạo màn chơi văn học chuẩn GDPT 2018..."):
                schema_hint = (
                    '{"tieu_de":"...","dap_an_tranh":"...","goi_y_tranh":"...","cap_ghep":[{"trai":"...","phai":"..."}]} (đúng 6 cặp cho 12 ô)'
                    if g_type == "TrucXinh"
                    else '{"tieu_de":"...","cau_hoi":[{"tu_khoa":"IN HOA KHONG DAU","goi_y":"...","trich_dan":"...","giai_ma":"..."}]} (5 câu)'
                    if g_type == "DoanChu"
                    else '{"tieu_de":"...","cap_ghep":[{"trai":"...","phai":"..."}]} (8 cặp)'
                )
                res = client.models.generate_content(
                    model="gemini-2.5-flash",
                    contents=(
                        f"Tạo dữ liệu trò chơi {g_type} môn Ngữ văn Khối {g_grade} chuẩn GDPT 2018 "
                        f"theo đúng định dạng JSON sau: {schema_hint}"
                    ),
                    config=types.GenerateContentConfig(response_mime_type="application/json"),
                )
                parsed_game = json.loads(res.text)
                st.session_state["draft_game"] = {
                    "khoi": g_grade,
                    "loai_game": g_type,
                    "tieu_de": parsed_game.get("tieu_de", f"{g_type} Khối {g_grade} (AI)"),
                    "hinh_anh_url": g_image_url.strip(),
                    "du_lieu": parsed_game,
                }
    else:
        manual_title = st.text_input("Tiêu đề màn chơi", value=f"Màn {g_type} Khối {g_grade}")
        manual_img = st.text_input("HinhAnh_URL (ảnh bức tranh bí mật / minh họa)", placeholder="https://...")
        default_json = (
            '{\n  "dap_an_tranh": "Tây Tiến",\n  "goi_y_tranh": "Bài thơ nổi tiếng của Quang Dũng",\n  "cap_ghep": [\n    {"trai": "Quang Dũng", "phai": "Tây Tiến"},\n    {"trai": "Sông Mã", "phai": "Khúc độc hành"},\n    {"trai": "Đoàn binh", "phai": "Không mọc tóc"},\n    {"trai": "Mường Lát", "phai": "Hoa về trong đêm hơi"},\n    {"trai": "Dốc lên", "phai": "Khúc khuỷu thăm thẳm"},\n    {"trai": "Sài Khao", "phai": "Sương lấp đoàn quân mỏi"}\n  ]\n}'
            if g_type == "TrucXinh"
            else '{\n  "cau_hoi": [\n    {"tu_khoa": "AN DU", "goi_y": "Gọi tên sự vật này bằng tên sự vật khác có nét tương đồng", "trich_dan": "Ngày ngày mặt trời đi qua trên lăng...", "giai_ma": "Ẩn dụ tăng sức gợi hình, gợi cảm sâu sắc."}\n  ]\n}'
            if g_type == "DoanChu"
            else '{\n  "cap_ghep": [\n    {"trai": "Nguyễn Du", "phai": "Truyện Kiều"},\n    {"trai": "Hồ Xuân Hương", "phai": "Bánh trôi nước"}\n  ]\n}'
        )
        raw_json_str = st.text_area("DuLieu_JSON màn chơi", value=default_json, height=200)
        if st.button("Chuẩn bị bản xem trước"):
            try:
                st.session_state["draft_game"] = {
                    "khoi": g_grade,
                    "loai_game": g_type,
                    "tieu_de": manual_title,
                    "hinh_anh_url": manual_img.strip(),
                    "du_lieu": json.loads(raw_json_str),
                }
            except json.JSONDecodeError as exc:
                st.error(f"JSON chưa hợp lệ: {exc}")

    if "draft_game" in st.session_state:
        st.markdown("#### Xem trước màn chơi trước khi đẩy lên `Game_VanHoc`")
        st.json(st.session_state["draft_game"])
        if st.button("🚀 Đẩy thẳng lên Game_VanHoc (App Học sinh)", type="primary"):
            if not apps_script_url.startswith("https://script.google.com/"):
                st.warning("Vui lòng nhập APPS_SCRIPT_URL hợp lệ ở thanh bên trái.")
            else:
                dg = st.session_state["draft_game"]
                res_game = post_apps_script(
                    apps_script_url,
                    {
                        "action": "upload_game",
                        "khoi": dg["khoi"],
                        "loai_game": dg["loai_game"],
                        "tieu_de": dg["tieu_de"],
                        "hinh_anh_url": dg["hinh_anh_url"],
                        "du_lieu": dg["du_lieu"],
                    },
                )
                if res_game.get("status") == "ok":
                    st.success(f"Đã lưu màn chơi `{dg['tieu_de']}` vào sheet `Game_VanHoc`!")
                else:
                    st.error(res_game.get("message", "Không thể đẩy màn chơi lên Google Sheets."))
