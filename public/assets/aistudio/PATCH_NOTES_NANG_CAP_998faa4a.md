# Bản nâng cấp Gia sư Ngữ văn 10 – tương thích Kho_Du_Lieu_NguVan

## Những gì đã thay đổi

1. **Kết nối Apps Script**: trình duyệt gọi API cùng nguồn `/api/apps-script`; Express mới gọi Google Apps Script. Điều này tránh để browser tự xử lý CORS/redirect của Web App khi gửi POST. Proxy chỉ cho phép HTTPS tới `script.google.com` và `script.googleusercontent.com`.
2. **Giữ nguyên dữ liệu hiện có**: `Exams_Bank`, `Synced_Files` và `KetQua_HocTap` không bị xóa hoặc đổi tên. Hàm migration thêm/cập nhật dữ liệu sang cấu trúc ứng dụng theo kiểu idempotent (dựa trên `ID_De`, không nhập trùng).
3. **Ngân hàng đề**: dữ liệu `Exams_Bank` có `LoaiDe` chứa `DocHieu` được chuyển sang `DocHieu_TuLuan`, giữ nguyên JSON gốc trong `NoiDung_JSON` và giữ sheet nguồn.
4. **Kết quả học tập**: đọc được cả bộ tiêu đề cũ của ứng dụng (`ID_BaiNop`, `ID_User`, ...) lẫn bộ tiêu đề đang có trong file (`ThoiGian`, `ID_HocSinh`, `HoTen`, `Lop`, `PhanHe`, `MaDe`, `DiemSo`, `XP`, `NhanXet`). Khi ghi kết quả, code ghi theo tên cột hiện hữu, không ghi lệch cột.
5. **Synced_Files**: bổ sung cột `ThoiGianDongBo` nếu thiếu, không xóa các cột/dòng cũ.
6. **Tạo tài khoản học sinh**: giữ đăng ký tự phục vụ hiện có và bổ sung API/biểu mẫu để giáo viên tạo tài khoản học sinh. Mật khẩu được băm bằng scrypt trong máy chủ ứng dụng.
7. **Đăng nhập dự phòng**: lỗi gọi Apps Script không còn chặn đường đăng nhập nội bộ cũ; ứng dụng sẽ tiếp tục thử xác thực qua Express.
8. **Nhập bảng tính**: có thao tác nhập từ URL/ID của một Google Sheets khác, nhập các dòng mới theo `ID_De` rồi chạy migration. Tệp `.xlsx` cần được chuyển đổi thành Google Sheets trước khi dùng thao tác này.

## Các bước triển khai bắt buộc

### A. Google Sheets

- Mở file Excel `Kho_Du_Lieu_NguVan.xlsx` trong Google Drive.
- Chọn **Tệp → Lưu dưới dạng Google Trang tính** để chuyển thành bảng tính Google native.
- Nếu đang dùng một Google Sheets đích khác, dùng chức năng nhập bảng tính trong trang Giáo viên và dán URL/ID của bảng tính nguồn.
- Đảm bảo tài khoản triển khai Apps Script có quyền đọc/ghi bảng tính đích và đọc bảng tính nguồn.

### B. Google Apps Script

- Mở Apps Script gắn với bảng tính đích.
- Thay toàn bộ nội dung `Code.gs` bằng phiên bản trong thư mục `Van10_Backend` của gói ZIP.
- Trong **Project Settings → Script Properties**, thiết lập `DRIVE_FOLDER_ID` nếu dùng quét thư mục DOCX; thiết lập `GEMINI_API_KEY` nếu dùng tính năng phân tích AI.
- Triển khai lại **Web app**: Execute as = tài khoản chủ sở hữu; Who has access phải phù hợp chính sách tổ chức của thầy (thường Anyone nếu ứng dụng ngoài miền Google Workspace; nếu tổ chức chặn Anyone thì cần cấu hình xác thực theo miền).
- Dùng URL Web App kết thúc bằng `/exec`, lưu trong trang Giáo viên.

### C. Tài khoản giáo viên QuangLong

File Excel thầy cung cấp **không có sheet `Users` và không chứa bản ghi tài khoản giáo viên**, vì vậy không thể trích xuất mật khẩu cũ từ file này. Mã nguồn ứng dụng ban đầu dùng biến môi trường `TEACHER_USERNAME`/`TEACHER_PASSWORD` cho tài khoản máy chủ.

Để giữ đúng tài khoản hiện tại, đặt `TEACHER_USERNAME=QuangLong` và đặt `TEACHER_PASSWORD` bằng mật khẩu hiện tại trong phần Secrets của môi trường triển khai (không ghi mật khẩu vào mã nguồn hoặc gửi qua chat). Nếu máy chủ đang chạy chế độ thiết lập lần đầu, đăng nhập/thiết lập bằng tài khoản `QuangLong`, sau đó lưu hai biến này để tài khoản không mất khi máy chủ khởi động lại.

### D. Kiểm tra

- Mở `/exec` của Apps Script trên trình duyệt: phải trả JSON `status: ok` hoặc JSON danh sách mặc định, không phải trang đăng nhập Google.
- Đăng nhập giáo viên `QuangLong`.
- Kiểm tra tab ngân hàng đề có đề `Tạ lỗi cánh đồng - Trương Nam Hương`.
- Thử đăng ký học sinh, đăng nhập học sinh, nộp bài và kiểm tra dòng mới trong `KetQua_HocTap`.
- Thử tạo tài khoản học sinh từ trang Giáo viên.

## Giới hạn đã biết

- File được tải lên trong cuộc trò chuyện là `.xlsx`, không phải một Google Sheets native đang được cấp quyền cho Apps Script. Vì vậy không thể tự cấp quyền Drive hoặc xác minh URL Google Sheets thật từ file này.
- Tạo tài khoản qua API của ứng dụng hiện được lưu trong bộ nhớ máy chủ như kiến trúc ban đầu; muốn dữ liệu tài khoản bền vững sau khi khởi động lại, cần triển khai đăng nhập/đăng ký hoàn toàn qua sheet `Users` và có cơ chế đồng bộ session thống nhất. Tài khoản giáo viên tiếp tục dựa trên Secrets máy chủ như bản gốc.
- Chưa thể kiểm thử end-to-end với Google Apps Script thực tế vì chưa có URL `/exec`, quyền Google Drive và môi trường Secrets của thầy.
