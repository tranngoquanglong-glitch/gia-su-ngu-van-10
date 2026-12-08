/**
 * Gia Sư Ngữ Văn THPT (GDPT 2018) — Google Apps Script Combined Backend
 * Sheets:
 *   1. Users             (ID_User, Username, PasswordHash, Role, HoTen, Lop, Khoi, XP, NgayTao, Last_Active)
 *   2. KetQua_HocTap     (ID_BaiNop, ID_User, TenBai, PhanHe, Diem10, XP_Nhan, NhanXetAI, LoiSai_Chinh, NgayNop)
 *   3. DocHieu_TuLuan    (ID_De, Khoi, TheLoai, TenDe, Nguon, NgayCapNhat, NoiDung_JSON)
 *   4. NganHang_DeViet   (ID_De, Khoi, LoaiViet, TenDe, Nguon, NgayCapNhat, NoiDung_JSON)
 *   5. DGNL_Bank         (ID_De, Khoi, TenDe, Nguon, NgayCapNhat, CauHoi_JSON)
 *   6. Game_VanHoc       (ID_Game, Khoi, LoaiGame, TieuDe, HinhAnh_URL, DuLieu_JSON)
 *   7. Synced_Files      (File_ID, File_Name, LoaiDe, ThoiGianDongBo)
 *
 * BẢO MẬT & CẤU HÌNH (Vào Project Settings -> Script Properties để khai báo):
 *   - DRIVE_FOLDER_ID : ID (hoặc link) thư mục Google Drive chứa đề (.docx/.gdoc/.pdf/.txt).
 *                       Nếu bỏ trống, hệ thống tự tìm hoặc tạo thư mục "De_Thi_Ngu_Van" trên Drive.
 *   - GEMINI_API_KEY  : Khóa Gemini API của bạn (tùy chọn — nếu bỏ trống, script vẫn trích xuất văn bản thuần trả về cho Web App phân tích).
 *   - TEACHER_SECRET  : Mã bảo mật Giáo viên (tùy chọn)
 *   (Khuyến nghị bật dịch vụ Drive API nâng cao: Services -> + -> Drive API v2/v3 để chuyển .docx -> Google Doc tạm)
 */

var DEFAULT_DRIVE_FOLDER_ID = '1l4c8bM-hmtlD-LOrEDA_SrBkKDI5ZfT5';
var DEFAULT_DRIVE_FOLDER_NAME = 'De_Thi_Ngu_Van';

var CONFIG = {
  // Đọc từ Script Properties; nếu chưa thiết lập sẽ tự dùng thư mục Drive mặc định của dự án
  get DRIVE_FOLDER_ID() {
    return PropertiesService.getScriptProperties().getProperty('DRIVE_FOLDER_ID') || DEFAULT_DRIVE_FOLDER_ID;
  },
  get GEMINI_API_KEY() {
    return PropertiesService.getScriptProperties().getProperty('GEMINI_API_KEY') || '';
  }
};

/**
 * Chạy 1 lần trong Apps Script Editor (tùy chọn) để lưu sẵn DRIVE_FOLDER_ID vào Script Properties.
 * Lưu ý: KHÔNG bắt buộc phải khai báo GEMINI_API_KEY trong Script Properties — Web App sẽ tự phân tích bằng Gemini.
 */
function setupDefaultScriptProperties() {
  var props = PropertiesService.getScriptProperties();
  if (!props.getProperty('DRIVE_FOLDER_ID')) {
    props.setProperty('DRIVE_FOLDER_ID', DEFAULT_DRIVE_FOLDER_ID);
  }
  return {
    status: 'ok',
    DRIVE_FOLDER_ID: props.getProperty('DRIVE_FOLDER_ID'),
    hasGeminiKey: Boolean(props.getProperty('GEMINI_API_KEY'))
  };
}

var SHEET_USERS = 'Users';
var SHEET_RESULTS = 'KetQua_HocTap';
var SHEET_DOCHIEU = 'DocHieu_TuLuan';
var SHEET_DEVIET = 'NganHang_DeViet';
var SHEET_DGNL = 'DGNL_Bank';
var SHEET_GAMES = 'Game_VanHoc';
var SHEET_SYNCED = 'Synced_Files';

function getOrCreateSheet_(name, headers) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
    if (headers && headers.length > 0) {
      sheet.appendRow(headers);
    }
  }
  return sheet;
}

function headerIndex_(headers, names, fallback) {
  for (var i = 0; i < names.length; i++) {
    var idx = headers.indexOf(names[i]);
    if (idx >= 0) return idx;
  }
  return fallback;
}

function extractSpreadsheetId_(value) {
  var text = String(value || '').trim();
  var match = text.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  return match ? match[1] : text;
}

function extractFolderId_(value) {
  var text = String(value || '').trim();
  if (!text) return '';
  var folderMatch = text.match(/\/folders\/([a-zA-Z0-9-_]+)/);
  if (folderMatch) return folderMatch[1];
  var idParamMatch = text.match(/[?&]id=([a-zA-Z0-9-_]+)/);
  if (idParamMatch) return idParamMatch[1];
  return text;
}

function ensureDefaultTeachers_(uSheet) {
  var rows = uSheet.getDataRange().getValues();
  var existing = {};
  for (var i = 1; i < rows.length; i++) {
    existing[String(rows[i][1] || '').trim().toLowerCase()] = true;
  }
  var today = new Date().toISOString().slice(0, 10);
  var defaults = [
    ['TCH-QUANGLONG', 'quanglong', '8cff023cc207$726756d9d24e2d92d71cb26ee44e2d366a7a88ee7790cce64351a47ee37c2a13', 'teacher', 'Thầy Quang Long', 'GV', '10', 0, today, today],
    ['TCH-ADMIN', 'admin', '12e7de117283$417460264705b4c7fd3630ddbef40e3e78208507dedec89f016f63063065dbb1', 'teacher', 'Quản trị viên Admin', 'GV', '10', 0, today, today]
  ];
  for (var j = 0; j < defaults.length; j++) {
    if (!existing[defaults[j][1]]) {
      uSheet.appendRow(defaults[j]);
    }
  }
}

// Import idempotently from legacy Exams_Bank tab if present (never deletes original sheet)
function migrateLegacyExamBank_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var source = ss.getSheetByName('Exams_Bank');
  if (!source || source.getLastRow() < 2) return { imported: 0 };
  var target = getOrCreateSheet_(SHEET_DOCHIEU, [
    'ID_De', 'Khoi', 'TheLoai', 'TenDe', 'Nguon', 'NgayCapNhat', 'NoiDung_JSON'
  ]);
  var sourceValues = source.getDataRange().getValues();
  var sourceHeaders = sourceValues[0].map(function (v) { return String(v || '').trim(); });
  var iId = headerIndex_(sourceHeaders, ['ID_De'], 0);
  var iGrade = headerIndex_(sourceHeaders, ['Khoi'], 1);
  var iType = headerIndex_(sourceHeaders, ['LoaiDe'], 2);
  var iTitle = headerIndex_(sourceHeaders, ['TenDe'], 3);
  var iJson = headerIndex_(sourceHeaders, ['NoiDung_JSON'], 4);
  var iDate = headerIndex_(sourceHeaders, ['NgayCapNhat'], 5);
  var existing = target.getDataRange().getValues();
  var known = {};
  for (var r = 1; r < existing.length; r++) known[String(existing[r][0])] = true;
  var imported = 0;
  for (var row = 1; row < sourceValues.length; row++) {
    var record = sourceValues[row];
    var id = String(record[iId] || '').trim();
    var type = String(record[iType] || '').trim();
    if (!id || known[id] || type.indexOf('DocHieu') < 0) continue;
    var rawJson = record[iJson];
    var parsed;
    try { parsed = typeof rawJson === 'string' ? JSON.parse(rawJson) : rawJson; }
    catch (err) { continue; }
    var title = String(record[iTitle] || (parsed && parsed.ten_de) || 'Đề đọc hiểu');
    var genre = String((parsed && (parsed.the_loai || parsed.genre)) || type);
    var date = record[iDate] || new Date();
    target.appendRow([
      id,
      String(record[iGrade] || (parsed && parsed.khoi) || '10'),
      genre,
      title,
      'Exams_Bank',
      date,
      JSON.stringify(parsed || {})
    ]);
    known[id] = true;
    imported++;
  }
  return { imported: imported };
}

function mergeImportedSheet_(sourceBook, destinationBook, sheetName, keyHeaders) {
  var source = sourceBook.getSheetByName(sheetName);
  if (!source || source.getLastRow() < 1) return 0;
  var sourceValues = source.getDataRange().getValues();
  var sourceHeaders = sourceValues[0].map(function (v) { return String(v || '').trim(); });
  var dest = destinationBook.getSheetByName(sheetName);
  if (!dest) dest = destinationBook.insertSheet(sheetName);
  if (dest.getLastRow() === 0) dest.getRange(1, 1, 1, sourceHeaders.length).setValues([sourceValues[0]]);
  var destValues = dest.getDataRange().getValues();
  var destHeaders = destValues[0].map(function (v) { return String(v || '').trim(); });
  var keyIndexes = keyHeaders.map(function (name) { return sourceHeaders.indexOf(name); });
  if (keyIndexes.some(function (idx) { return idx < 0; })) throw new Error('Thiếu cột khóa trong sheet ' + sheetName + ': ' + keyHeaders.join(', '));
  var aliases = {
    'ID_User': ['ID_HocSinh'], 'ID_HocSinh': ['ID_User'],
    'TenBai': ['MaDe'], 'MaDe': ['TenBai'],
    'Diem10': ['DiemSo'], 'DiemSo': ['Diem10'],
    'XP_Nhan': ['XP'], 'XP': ['XP_Nhan'],
    'NhanXetAI': ['NhanXet'], 'NhanXet': ['NhanXetAI'],
    'NgayNop': ['ThoiGian'], 'ThoiGian': ['NgayNop']
  };
  function findMatchingIndex_(headers, name) {
    var exact = headers.indexOf(name);
    if (exact >= 0) return exact;
    var alternatives = aliases[name] || [];
    for (var a = 0; a < alternatives.length; a++) {
      var found = headers.indexOf(alternatives[a]);
      if (found >= 0) return found;
    }
    return -1;
  }
  var known = {};
  for (var r = 1; r < destValues.length; r++) {
    var key = keyHeaders.map(function (name) {
      var di = findMatchingIndex_(destHeaders, name);
      return di >= 0 ? String(destValues[r][di] || '') : '';
    }).join('|');
    if (key.replace(/\|/g, '')) known[key] = true;
  }
  var additions = [];
  for (var j = 1; j < sourceValues.length; j++) {
    var sourceRow = sourceValues[j];
    var sourceKey = keyIndexes.map(function (idx) { return String(sourceRow[idx] || ''); }).join('|');
    if (!sourceKey.replace(/\|/g, '') || known[sourceKey]) continue;
    var mapped = new Array(destHeaders.length).fill('');
    for (var c = 0; c < destHeaders.length; c++) {
      var si = findMatchingIndex_(sourceHeaders, destHeaders[c]);
      if (si >= 0) mapped[c] = sourceRow[si];
      else if (destHeaders[c] === 'ID_BaiNop') mapped[c] = 'IMPORTED-' + sourceKey;
    }
    additions.push(mapped);
    known[sourceKey] = true;
  }
  if (additions.length) dest.getRange(dest.getLastRow() + 1, 1, additions.length, destHeaders.length).setValues(additions);
  return additions.length;
}

function importSpreadsheetById_(spreadsheetId) {
  var id = extractSpreadsheetId_(spreadsheetId);
  if (!id) throw new Error('Thiếu ID hoặc URL Google Sheets.');
  var external = SpreadsheetApp.openById(id);
  var destination = SpreadsheetApp.getActiveSpreadsheet();
  var examsImported = mergeImportedSheet_(external, destination, 'Exams_Bank', ['ID_De']);
  var syncImported = mergeImportedSheet_(external, destination, 'Synced_Files', ['File_ID']);
  var resultsImported = mergeImportedSheet_(external, destination, 'KetQua_HocTap', ['ThoiGian', 'ID_HocSinh', 'MaDe']);
  var migration = migrateLegacyExamBank_();
  return {
    imported: examsImported,
    synced_files_imported: syncImported,
    results_imported: resultsImported,
    migrated: migration.imported,
    message: 'Đã nhập các trang Exams_Bank, Synced_Files và KetQua_HocTap; dữ liệu trùng khóa được bỏ qua.'
  };
}

function initAllSheets() {
  var uSheet = getOrCreateSheet_(SHEET_USERS, [
    'ID_User', 'Username', 'PasswordHash', 'Role', 'HoTen', 'Lop', 'Khoi', 'XP', 'NgayTao', 'Last_Active'
  ]);
  ensureDefaultTeachers_(uSheet);
  getOrCreateSheet_(SHEET_RESULTS, [
    'ID_BaiNop', 'ID_User', 'TenBai', 'PhanHe', 'Diem10', 'XP_Nhan', 'NhanXetAI', 'LoiSai_Chinh', 'NgayNop'
  ]);
  getOrCreateSheet_(SHEET_DOCHIEU, [
    'ID_De', 'Khoi', 'TheLoai', 'TenDe', 'Nguon', 'NgayCapNhat', 'NoiDung_JSON'
  ]);
  getOrCreateSheet_(SHEET_DEVIET, [
    'ID_De', 'Khoi', 'LoaiViet', 'TenDe', 'Nguon', 'NgayCapNhat', 'NoiDung_JSON'
  ]);
  getOrCreateSheet_(SHEET_DGNL, [
    'ID_De', 'Khoi', 'TenDe', 'Nguon', 'NgayCapNhat', 'CauHoi_JSON'
  ]);
  getOrCreateSheet_(SHEET_GAMES, [
    'ID_Game', 'Khoi', 'LoaiGame', 'TieuDe', 'HinhAnh_URL', 'DuLieu_JSON'
  ]);
  var syncSheet = getOrCreateSheet_(SHEET_SYNCED, [
    'File_ID', 'File_Name', 'LoaiDe', 'ThoiGianDongBo'
  ]);
  if (syncSheet.getLastColumn() < 4) syncSheet.getRange(1, 4).setValue('ThoiGianDongBo');
  migrateLegacyExamBank_();
}

function jsonResponse_(payload) {
  return ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}

function sha256Hex_(input, salt) {
  var raw = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, salt + ':' + input);
  return raw.map(function (b) {
    var v = (b < 0 ? b + 256 : b).toString(16);
    return v.length === 1 ? '0' + v : v;
  }).join('');
}

function doGet(e) {
  initAllSheets();
  var action = (e && e.parameter && e.parameter.action) ? e.parameter.action : 'get_dgnl_exams';
  var khoiFilter = (e && e.parameter && e.parameter.khoi) ? String(e.parameter.khoi).trim() : '';

  if (action === 'get_dgnl_exams') {
    var sheet = getOrCreateSheet_(SHEET_DGNL);
    var rows = sheet.getDataRange().getValues();
    var exams = [];
    for (var i = 1; i < rows.length; i++) {
      try {
        var g = String(rows[i][1] || '10');
        if (khoiFilter && g !== khoiFilter) continue;
        exams.push({
          id: rows[i][0],
          grade: g,
          ten_de: rows[i][2],
          nguon: rows[i][3] || 'GiaoVien',
          ngay_cap_nhat: String(rows[i][4] || ''),
          cau_hoi: JSON.parse(rows[i][5] || '[]')
        });
      } catch (err) {}
    }
    exams.sort(function (a, b) {
      return b.ngay_cap_nhat.localeCompare(a.ngay_cap_nhat);
    });
    return jsonResponse_({ status: 'ok', exams: exams });
  }

  if (action === 'get_exams') {
    var dhRows = getOrCreateSheet_(SHEET_DOCHIEU).getDataRange().getValues();
    var dvRows = getOrCreateSheet_(SHEET_DEVIET).getDataRange().getValues();
    var list = [];
    for (var j = 1; j < dhRows.length; j++) {
      try {
        var dhGrade = String(dhRows[j][1] || '10');
        if (khoiFilter && dhGrade !== khoiFilter) continue;
        list.push({
          id: dhRows[j][0],
          grade: dhGrade,
          loai_de: 'DocHieu',
          the_loai: dhRows[j][2],
          title: dhRows[j][3],
          source: dhRows[j][4],
          updatedAt: String(dhRows[j][5] || ''),
          data: JSON.parse(dhRows[j][6] || '{}')
        });
      } catch (err2) {}
    }
    for (var m = 1; m < dvRows.length; m++) {
      try {
        var dvGrade = String(dvRows[m][1] || '10');
        if (khoiFilter && dvGrade !== khoiFilter) continue;
        list.push({
          id: dvRows[m][0],
          grade: dvGrade,
          loai_de: dvRows[m][2] || 'NLXH',
          title: dvRows[m][3],
          source: dvRows[m][4],
          updatedAt: String(dvRows[m][5] || ''),
          data: JSON.parse(dvRows[m][6] || '{}')
        });
      } catch (err3) {}
    }
    return jsonResponse_({ status: 'ok', exams: list });
  }

  if (action === 'get_games') {
    var gSheet = getOrCreateSheet_(SHEET_GAMES);
    var gRows = gSheet.getDataRange().getValues();
    var games = [];
    for (var k = 1; k < gRows.length; k++) {
      try {
        var gKhoi = String(gRows[k][1] || '10');
        if (khoiFilter && gKhoi !== khoiFilter) continue;
        games.push({
          id: gRows[k][0],
          khoi: gKhoi,
          loai_game: gRows[k][2],
          tieu_de: gRows[k][3],
          hinh_anh_url: String(gRows[k][4] || ''),
          du_lieu: JSON.parse(gRows[k][5] || '{}')
        });
      } catch (err4) {}
    }
    return jsonResponse_({ status: 'ok', games: games });
  }

  if (action === 'get_synced_files') {
    var sRows = getOrCreateSheet_(SHEET_SYNCED).getDataRange().getValues();
    var files = [];
    for (var s = 1; s < sRows.length; s++) {
      files.push({
        file_id: sRows[s][0],
        file_name: sRows[s][1],
        loai_de: sRows[s][2],
        thoi_gian_dong_bo: String(sRows[s][3] || '')
      });
    }
    files.reverse();
    return jsonResponse_({ status: 'ok', synced_files: files });
  }

  if (action === 'get_results') {
    var studentFilter = (e && e.parameter && e.parameter.id_hoc_sinh) ? String(e.parameter.id_hoc_sinh).trim() : '';
    var resultSheet = getOrCreateSheet_(SHEET_RESULTS);
    var resultRows = resultSheet.getDataRange().getValues();
    var headers = resultRows.length ? resultRows[0].map(function (v) { return String(v || '').trim(); }) : [];
    var ixId = headerIndex_(headers, ['ID_BaiNop'], 0);
    var ixStudent = headerIndex_(headers, ['ID_User', 'ID_HocSinh'], 1);
    var ixTitle = headerIndex_(headers, ['TenBai', 'MaDe'], 2);
    var ixCategory = headerIndex_(headers, ['PhanHe'], 3);
    var ixScore = headerIndex_(headers, ['Diem10', 'DiemSo'], 4);
    var ixXp = headerIndex_(headers, ['XP_Nhan', 'XP'], 5);
    var ixAi = headerIndex_(headers, ['NhanXetAI', 'NhanXet'], 6);
    var ixWeak = headerIndex_(headers, ['LoiSai_Chinh'], -1);
    var ixDate = headerIndex_(headers, ['NgayNop', 'ThoiGian'], 8);
    var results = [];
    for (var rr = 1; rr < resultRows.length; rr++) {
      var row = resultRows[rr];
      var sid = String(row[ixStudent] || '');
      if (studentFilter && sid !== studentFilter) continue;
      results.push({
        id: String(row[ixId] || ('RESULT-' + rr)),
        studentId: sid,
        title: String(row[ixTitle] || ''),
        category: String(row[ixCategory] || 'DocHieuTL'),
        score10: Number(row[ixScore] || 0),
        xpEarned: Number(row[ixXp] || 0),
        aiSummary: String(row[ixAi] || ''),
        loi_sai_chinh: ixWeak >= 0 ? String(row[ixWeak] || '') : '',
        submittedAt: String(row[ixDate] || '')
      });
    }
    results.reverse();
    return jsonResponse_({ status: 'ok', results: results });
  }

  if (action === 'get_leaderboard') {
    var uRows = getOrCreateSheet_(SHEET_USERS).getDataRange().getValues();
    var board = [];
    for (var u = 1; u < uRows.length; u++) {
      if (String(uRows[u][3]) === 'teacher') continue;
      board.push({
        ID_HS: uRows[u][0],
        HoTen: uRows[u][4],
        Lop: uRows[u][5],
        Khoi: String(uRows[u][6] || '10'),
        XP_TichLuy: Number(uRows[u][7] || 0),
        Last_Active: String(uRows[u][9] || uRows[u][8] || '')
      });
    }
    board.sort(function (a, b) {
      return b.XP_TichLuy - a.XP_TichLuy;
    });
    return jsonResponse_({ status: 'ok', leaderboard: board });
  }

  return jsonResponse_({ status: 'error', message: 'Unknown action: ' + action });
}

function appendResultCompat_(sheet, data) {
  var lastCol = Math.max(sheet.getLastColumn(), 1);
  var headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(function (v) { return String(v || '').trim(); });
  var legacySchema = headers.indexOf('ID_BaiNop') >= 0;
  var row = new Array(headers.length).fill('');
  function put(names, legacyFallback, value) {
    var index = headerIndex_(headers, names, legacySchema ? legacyFallback : -1);
    if (index >= 0 && index < row.length) row[index] = value;
  }
  put(['ID_BaiNop'], 0, data.id);
  put(['ID_User', 'ID_HocSinh'], 1, data.userId);
  put(['TenBai', 'MaDe'], 2, data.title);
  put(['PhanHe'], 3, data.category);
  put(['Diem10', 'DiemSo'], 4, data.score);
  put(['XP_Nhan', 'XP'], 5, data.xp);
  put(['NhanXetAI', 'NhanXet'], 6, data.summary);
  put(['LoiSai_Chinh'], 7, data.weakness);
  put(['NgayNop', 'ThoiGian'], 8, data.date);
  put(['HoTen'], -1, data.fullName || '');
  put(['Lop'], -1, data.className || '');
  sheet.appendRow(row);
}

function doPost(e) {
  initAllSheets();
  var body = {};
  try {
    body = JSON.parse((e && e.postData && e.postData.contents) ? e.postData.contents : '{}');
  } catch (err) {
    return jsonResponse_({ status: 'error', message: 'Invalid JSON payload' });
  }

  var action = body.action || '';

  if (action === 'import_spreadsheet') {
    try {
      var imported = importSpreadsheetById_(body.spreadsheetId || body.url || body.id);
      return jsonResponse_({
        status: 'ok',
        imported: imported.imported,
        synced_files_imported: imported.synced_files_imported,
        results_imported: imported.results_imported,
        migrated: imported.migrated,
        message: imported.message
      });
    } catch (importError) {
      return jsonResponse_({ status: 'error', message: String(importError && importError.message || importError) });
    }
  }

  // Hỗ trợ cả trigger_sync (mới) và sync_drive_now (tương thích ngược)
  if (action === 'trigger_sync' || action === 'sync_drive_now') {
    var result = autoSyncDriveDocx({
      folderId: body.folderId || body.driveFolderId || body.DRIVE_FOLDER_ID || '',
      forceResync: Boolean(body.forceResync),
      extractOnly: Boolean(body.extractOnly)
    });
    return jsonResponse_(result);
  }

  if (action === 'register_student' || action === 'register') {
    var uSheet = getOrCreateSheet_(SHEET_USERS);
    var username = String(body.username || '').trim().toLowerCase();
    var password = String(body.password || '');
    if (username.length < 3 || password.length < 6) {
      return jsonResponse_({ status: 'error', message: 'Tên đăng nhập (>=3) hoặc mật khẩu (>=6) không hợp lệ.' });
    }
    var existing = uSheet.getDataRange().getValues();
    for (var i = 1; i < existing.length; i++) {
      if (String(existing[i][1]).toLowerCase() === username) {
        return jsonResponse_({ status: 'error', message: 'Tên đăng nhập đã tồn tại.' });
      }
    }
    var userId = 'STU-' + new Date().getTime();
    var salt = Utilities.getUuid().slice(0, 12);
    var storedHash = salt + '$' + sha256Hex_(password, salt);
    var todayNow = new Date().toISOString().slice(0, 10);
    uSheet.appendRow([
      userId,
      username,
      storedHash,
      'student',
      String(body.fullName || body.ho_ten || username),
      String(body.className || body.lop || '10A1'),
      String(body.grade || body.khoi || '10'),
      100,
      todayNow,
      todayNow
    ]);
    return jsonResponse_({ status: 'ok', userId: userId, username: username });
  }

  if (action === 'teacher_setup') {
    var tSheet = getOrCreateSheet_(SHEET_USERS);
    var tUser = String(body.username || 'giaovien').trim().toLowerCase();
    var tPass = String(body.password || '');
    if (tUser.length < 3 || tPass.length < 6) {
      return jsonResponse_({ status: 'error', message: 'Tài khoản (>=3) hoặc mật khẩu (>=6) không hợp lệ.' });
    }
    var tRows = tSheet.getDataRange().getValues();
    for (var tr = 1; tr < tRows.length; tr++) {
      if (String(tRows[tr][3] || '').toLowerCase() === 'teacher') {
        return jsonResponse_({ status: 'error', message: 'Tài khoản Giáo viên đã được thiết lập trước đó.' });
      }
    }
    var tId = 'TCH-' + new Date().getTime();
    var tSalt = Utilities.getUuid().slice(0, 12);
    var tHash = tSalt + '$' + sha256Hex_(tPass, tSalt);
    var tNow = new Date().toISOString().slice(0, 10);
    var tName = String(body.fullName || 'Giáo viên Ngữ văn THPT');
    tSheet.appendRow([tId, tUser, tHash, 'teacher', tName, 'GV', '10', 0, tNow, tNow]);
    return jsonResponse_({
      status: 'ok',
      user: {
        id: tId,
        username: tUser,
        role: 'teacher',
        fullName: tName,
        className: 'GV',
        grade: '10',
        xp: 0,
        lastActive: tNow
      }
    });
  }

  if (action === 'login') {
    var lSheet = getOrCreateSheet_(SHEET_USERS);
    var loginRole = String(body.role || '').trim().toLowerCase();
    var loginUser = String(body.username || '').trim().toLowerCase();
    var loginPass = String(body.password || '');
    var rows = lSheet.getDataRange().getValues();
    var hasAnyTeacher = false;
    for (var r = 1; r < rows.length; r++) {
      var rowRole = String(rows[r][3] || 'student').toLowerCase();
      if (rowRole === 'teacher') hasAnyTeacher = true;
      if (String(rows[r][1]).toLowerCase() === loginUser && (!loginRole || rowRole === loginRole)) {
        var parts = String(rows[r][2] || '').split('$');
        if (parts.length === 2 && sha256Hex_(loginPass, parts[0]) === parts[1]) {
          var activeStamp = new Date().toISOString().slice(0, 10);
          lSheet.getRange(r + 1, 10).setValue(activeStamp);
          return jsonResponse_({
            status: 'ok',
            user: {
              id: rows[r][0],
              username: rows[r][1],
              role: rowRole,
              fullName: rows[r][4],
              className: rows[r][5],
              grade: String(rows[r][6] || '10'),
              xp: Number(rows[r][7] || 0),
              lastActive: activeStamp
            }
          });
        }
      }
    }
    if (loginRole === 'teacher' && !hasAnyTeacher && loginUser.length >= 3 && loginPass.length >= 6) {
      var firstTId = 'TCH-' + new Date().getTime();
      var firstSalt = Utilities.getUuid().slice(0, 12);
      var firstHash = firstSalt + '$' + sha256Hex_(loginPass, firstSalt);
      var firstNow = new Date().toISOString().slice(0, 10);
      var firstName = String(body.fullName || body.username || 'Giáo viên Ngữ văn THPT');
      lSheet.appendRow([firstTId, loginUser, firstHash, 'teacher', firstName, 'GV', '10', 0, firstNow, firstNow]);
      return jsonResponse_({
        status: 'ok',
        user: {
          id: firstTId,
          username: loginUser,
          role: 'teacher',
          fullName: firstName,
          className: 'GV',
          grade: '10',
          xp: 0,
          lastActive: firstNow
        }
      });
    }
    return jsonResponse_({ status: 'error', message: 'Sai tên đăng nhập hoặc mật khẩu.' });
  }

  // Ghi nhận kết quả học tập / Trò chơi (PhanHe="Game") & tự động cộng XP + Last_Active vào sheet Users
  if (action === 'submit_result') {
    var rSheet = getOrCreateSheet_(SHEET_RESULTS);
    var subId = 'SUB-' + new Date().getTime();
    var userIdVal = String(body.userId || body.id_hoc_sinh || body.ID_User || '');
    var phanHeVal = String(body.PhanHe || body.category || 'DocHieuTN');
    var xpEarned = Number(body.xpEarned || body.XP_Nhan || 0);
    var loiSaiVal = String(body.loi_sai_chinh || body.LoiSai_Chinh || '');
    var userRows = getOrCreateSheet_(SHEET_USERS).getDataRange().getValues();
    var fullName = '';
    var className = '';
    for (var ur = 1; ur < userRows.length; ur++) {
      if (String(userRows[ur][0]) === userIdVal) {
        fullName = String(userRows[ur][4] || '');
        className = String(userRows[ur][5] || '');
        break;
      }
    }
    appendResultCompat_(rSheet, {
      id: subId,
      userId: userIdVal,
      title: String(body.title || body.TenBai || ''),
      category: phanHeVal,
      score: Number(body.score10 || body.Diem10 || 0),
      xp: xpEarned,
      summary: String(body.aiSummary || body.NhanXetAI || ''),
      weakness: loiSaiVal,
      date: new Date().toISOString(),
      fullName: fullName,
      className: className
    });

    var updatedXp = addXpToUser_(userIdVal, xpEarned);
    return jsonResponse_({ status: 'ok', id: subId, xp_total: updatedXp });
  }

  if (action === 'upload_dgnl_exam') {
    var dSheet = getOrCreateSheet_(SHEET_DGNL);
    var idDe = 'DGNL-' + new Date().getTime();
    var today = new Date().toISOString().slice(0, 10);
    dSheet.appendRow([
      idDe,
      String(body.grade || body.khoi || '10'),
      String(body.ten_de || 'Đề ĐGNL mới'),
      String(body.nguon || 'GiaoVien'),
      today,
      JSON.stringify(body.cau_hoi || [])
    ]);
    return jsonResponse_({ status: 'ok', id: idDe, ngay_cap_nhat: today });
  }

  if (action === 'mark_drive_file_synced') {
    var mFileId = String(body.file_id || '').trim();
    var mFileName = String(body.file_name || '').trim();
    var mLoai = String(body.loai_de || 'DocHieu');
    if (!mFileId) {
      return jsonResponse_({ status: 'error', message: 'Thiếu file_id.' });
    }
    var mSheet = getOrCreateSheet_(SHEET_SYNCED);
    mSheet.appendRow([mFileId, mFileName, mLoai, new Date().toISOString()]);
    return jsonResponse_({ status: 'ok', file_id: mFileId });
  }

  // Lưu đề thiết kế từ Web Giáo viên vào đúng sheet (DocHieu_TuLuan / NganHang_DeViet / DGNL_Bank)
  if (action === 'upload_exam') {
    var loai = String(body.loai_de || 'DocHieu');
    var gradeStr = String(body.khoi || body.grade || '10');
    var titleStr = String(body.ten_de || 'Đề Ngữ văn mới');
    var sourceStr = String(body.nguon || 'GiaoVien');
    var dateStr = new Date().toISOString().slice(0, 10);

    if (loai === 'DGNL') {
      var idDgnl = 'DGNL-' + new Date().getTime();
      getOrCreateSheet_(SHEET_DGNL).appendRow([
        idDgnl, gradeStr, titleStr, sourceStr, dateStr, JSON.stringify(body.cau_hoi || body.noi_dung || [])
      ]);
      return jsonResponse_({ status: 'ok', id: idDgnl, sheet: SHEET_DGNL });
    } else if (loai === 'NLXH' || loai === 'NLVH') {
      var idViet = 'VIET-' + new Date().getTime();
      getOrCreateSheet_(SHEET_DEVIET).appendRow([
        idViet, gradeStr, loai, titleStr, sourceStr, dateStr, JSON.stringify(body.noi_dung || body)
      ]);
      return jsonResponse_({ status: 'ok', id: idViet, sheet: SHEET_DEVIET });
    } else {
      var idDh = 'DH-' + new Date().getTime();
      getOrCreateSheet_(SHEET_DOCHIEU).appendRow([
        idDh, gradeStr, String(body.the_loai || 'Đọc hiểu'), titleStr, sourceStr, dateStr, JSON.stringify(body.noi_dung || body)
      ]);
      return jsonResponse_({ status: 'ok', id: idDh, sheet: SHEET_DOCHIEU });
    }
  }

  // Giáo viên / AI đẩy màn chơi mới vào Game_VanHoc
  if (action === 'upload_game') {
    var gameSheet = getOrCreateSheet_(SHEET_GAMES);
    var gameId = 'GAME-' + new Date().getTime();
    gameSheet.appendRow([
      gameId,
      String(body.khoi || '10'),
      String(body.loai_game || 'DoanChu'),
      String(body.tieu_de || 'Màn chơi Văn học mới'),
      String(body.hinh_anh_url || ''),
      JSON.stringify(body.du_lieu || {})
    ]);
    return jsonResponse_({ status: 'ok', id: gameId, sheet: SHEET_GAMES });
  }

  return jsonResponse_({ status: 'error', message: 'Unsupported POST action: ' + action });
}

function addXpToUser_(userId, xpDelta) {
  if (!userId || xpDelta <= 0) return 0;
  var uSheet = getOrCreateSheet_(SHEET_USERS);
  var rows = uSheet.getDataRange().getValues();
  var nowLabel = new Date().toISOString().slice(0, 16).replace('T', ' ');
  for (var i = 1; i < rows.length; i++) {
    if (String(rows[i][0]) === userId || String(rows[i][1]) === userId) {
      var nextXp = Number(rows[i][7] || 0) + xpDelta;
      uSheet.getRange(i + 1, 8).setValue(nextXp);
      uSheet.getRange(i + 1, 10).setValue(nowLabel);
      return nextXp;
    }
  }
  return xpDelta;
}

/**
 * Tìm thư mục Drive theo ID (từ request hoặc Script Properties);
 * nếu chưa cấu hình ID cụ thể, tự động tìm hoặc tạo thư mục tên "De_Thi_Ngu_Van".
 */
function resolveDriveFolder_(overrideFolderId) {
  var rawId = extractFolderId_(overrideFolderId) || extractFolderId_(CONFIG.DRIVE_FOLDER_ID);
  if (rawId) {
    try {
      var byId = DriveApp.getFolderById(rawId);
      return { folder: byId, folderId: byId.getId(), folderName: byId.getName(), autoCreated: false };
    } catch (err) {
      throw new Error('Không thể mở thư mục Google Drive có ID "' + rawId + '". Kiểm tra lại ID thư mục hoặc quyền truy cập: ' + String(err));
    }
  }

  var folders = DriveApp.getFoldersByName(DEFAULT_DRIVE_FOLDER_NAME);
  if (folders.hasNext()) {
    var existing = folders.next();
    return { folder: existing, folderId: existing.getId(), folderName: existing.getName(), autoCreated: false };
  }

  var created = DriveApp.createFolder(DEFAULT_DRIVE_FOLDER_NAME);
  return { folder: created, folderId: created.getId(), folderName: created.getName(), autoCreated: true };
}

/**
 * Kiểm tra tệp có phải định dạng đề hỗ trợ (.docx, .doc, Google Docs, .pdf, .txt) hay không.
 */
function classifySupportedDriveFile_(file) {
  var mime = String(file.getMimeType() || '');
  var name = String(file.getName() || '').toLowerCase();

  var isDocxMime =
    mime === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
    mime === 'application/vnd.ms-word.document.macroEnabled.12' ||
    mime === MimeType.MICROSOFT_WORD ||
    mime === 'application/msword';

  if (isDocxMime || name.slice(-5) === '.docx' || name.slice(-4) === '.doc') {
    return 'word';
  }
  if (mime === MimeType.GOOGLE_DOCS || mime === 'application/vnd.google-apps.document') {
    return 'gdoc';
  }
  if (mime === MimeType.PDF || mime === 'application/pdf' || name.slice(-4) === '.pdf') {
    return 'pdf';
  }
  if (mime === MimeType.PLAIN_TEXT || mime === 'text/plain' || name.slice(-4) === '.txt') {
    return 'txt';
  }
  return '';
}

/**
 * Chuyển tệp Word (.docx/.doc) hoặc PDF sang Google Docs tạm để đọc văn bản thuần:
 * - Hỗ trợ cả Advanced Drive Service v3 (name) và v2 (title)
 * - Tự động fallback sang Drive REST API v3 qua ScriptApp.getOAuthToken() nếu chưa bật Advanced Drive Service
 */
function copyToTempGoogleDoc_(fileId, fileName) {
  var tempTitle = 'TMP_SYNC_' + fileName + '_' + new Date().getTime();

  // 1. Thử Advanced Drive Service (v3 rồi v2)
  if (typeof Drive !== 'undefined' && Drive && Drive.Files && typeof Drive.Files.copy === 'function') {
    try {
      var v3Doc = Drive.Files.copy(
        { name: tempTitle, mimeType: MimeType.GOOGLE_DOCS },
        fileId,
        { supportsAllDrives: true }
      );
      if (v3Doc && v3Doc.id) return v3Doc.id;
    } catch (v3Err) {
      try {
        var v2Doc = Drive.Files.copy(
          { title: tempTitle, mimeType: MimeType.GOOGLE_DOCS },
          fileId
        );
        if (v2Doc && v2Doc.id) return v2Doc.id;
      } catch (v2Err) {
        // Tiếp tục thử REST fallback bên dưới
      }
    }
  }

  // 2. Fallback: Drive REST API v3 bằng OAuth token hiện tại của Apps Script
  var token = ScriptApp.getOAuthToken();
  var url = 'https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(fileId) + '/copy?supportsAllDrives=true';
  var resp = UrlFetchApp.fetch(url, {
    method: 'post',
    contentType: 'application/json',
    headers: { Authorization: 'Bearer ' + token },
    payload: JSON.stringify({
      name: tempTitle,
      mimeType: 'application/vnd.google-apps.document'
    }),
    muteHttpExceptions: true
  });

  var code = resp.getResponseCode();
  var text = resp.getContentText();
  if (code >= 200 && code < 300) {
    var parsed = JSON.parse(text);
    if (parsed && parsed.id) return parsed.id;
  }

  throw new Error(
    'Không thể chuyển đổi file "' + fileName + '" sang Google Docs tạm (HTTP ' + code + '). ' +
    'Hãy bật Services -> Drive API trong Apps Script hoặc cấp quyền Drive. Chi tiết: ' + text.slice(0, 220)
  );
}

function extractFileContentFromDrive_(file, kind) {
  var fileId = file.getId();
  var fileName = file.getName();

  if (kind === 'gdoc') {
    return {
      rawText: String(DocumentApp.openById(fileId).getBody().getText() || '').trim(),
      pdfBase64: ''
    };
  }
  if (kind === 'txt') {
    return {
      rawText: String(file.getBlob().getDataAsString('UTF-8') || '').trim(),
      pdfBase64: ''
    };
  }

  var tempDocId = null;
  var ocrText = '';
  try {
    tempDocId = copyToTempGoogleDoc_(fileId, fileName);
    ocrText = String(DocumentApp.openById(tempDocId).getBody().getText() || '').trim();
  } catch (convErr) {
    if (kind !== 'pdf') {
      throw convErr;
    }
  } finally {
    if (tempDocId) {
      try {
        DriveApp.getFileById(tempDocId).setTrashed(true);
      } catch (cleanupErr) {}
    }
  }

  if (ocrText && (kind !== 'pdf' || ocrText.length >= 40)) {
    return { rawText: ocrText, pdfBase64: '' };
  }

  // Với PDF scan/ảnh hoặc PDF chưa trích xuất đủ chữ, gửi trực tiếp dữ liệu base64 cho Gemini xử lý inline_data
  if (kind === 'pdf') {
    var blob = file.getBlob();
    var bytes = blob.getBytes();
    if (bytes && bytes.length > 0 && bytes.length <= 10 * 1024 * 1024) {
      return {
        rawText: ocrText,
        pdfBase64: Utilities.base64Encode(bytes)
      };
    }
  }

  return { rawText: ocrText, pdfBase64: '' };
}

/**
 * Quét toàn bộ tệp đề (.docx, .doc, Google Docs, .pdf, .txt) trong thư mục Google Drive:
 * - Nếu chưa có DRIVE_FOLDER_ID, tự tìm hoặc tạo thư mục "De_Thi_Ngu_Van".
 * - Bỏ qua các File_ID đã đồng bộ thành công trong Synced_Files (không bỏ qua dòng ERROR cũ).
 * - Chuyển .docx -> Google Doc tạm -> trích xuất plain text -> xóa bản tạm.
 * - Nếu có GEMINI_API_KEY trong Script Properties: bóc tách JSON, ghi vào sheet tương ứng & Synced_Files.
 * - Nếu chưa có GEMINI_API_KEY: trả về danh sách extracted_files kèm plain text để Web App phân tích qua Gemini.
 */
function autoSyncDriveDocx(options) {
  initAllSheets();
  options = options || {};
  var apiKey = CONFIG.GEMINI_API_KEY;
  var forceResync = Boolean(options.forceResync);
  var extractOnly = Boolean(options.extractOnly);

  var folderInfo;
  try {
    folderInfo = resolveDriveFolder_(options.folderId || '');
  } catch (folderErr) {
    return {
      status: 'error',
      synced_count: 0,
      synced_files: [],
      errors: [{ file_name: 'DRIVE_FOLDER', error: String(folderErr && folderErr.message || folderErr) }],
      message: String(folderErr && folderErr.message || folderErr)
    };
  }

  var syncedSheet = getOrCreateSheet_(SHEET_SYNCED);
  var syncedRows = syncedSheet.getDataRange().getValues();
  var alreadySynced = {};
  for (var i = 1; i < syncedRows.length; i++) {
    var rowFileId = String(syncedRows[i][0] || '').trim();
    var rowStatus = String(syncedRows[i][2] || '').trim();
    if (rowFileId && rowStatus.indexOf('ERROR') !== 0) {
      alreadySynced[rowFileId] = true;
    }
  }

  var files = folderInfo.folder.getFiles();
  var totalFilesInFolder = 0;
  var foundFiles = [];
  var alreadySyncedCount = 0;
  var syncedDetails = [];
  var extractedFiles = [];
  var errors = [];
  var nowIso = new Date().toISOString();
  var today = nowIso.slice(0, 10);

  while (files.hasNext()) {
    var file = files.next();
    if (file.isTrashed && file.isTrashed()) continue;
    totalFilesInFolder++;

    var fileId = file.getId();
    var fileName = file.getName();
    var mime = String(file.getMimeType() || '');
    var kind = classifySupportedDriveFile_(file);
    if (!kind) continue;

    var isAlreadySynced = !forceResync && Boolean(alreadySynced[fileId]);
    if (isAlreadySynced) {
      alreadySyncedCount++;
      foundFiles.push({
        file_id: fileId,
        file_name: fileName,
        mime_type: mime,
        kind: kind,
        already_synced: true
      });
      continue;
    }

    try {
      var extracted = extractFileContentFromDrive_(file, kind);
      var rawText = String(extracted.rawText || '').trim();
      var pdfBase64 = String(extracted.pdfBase64 || '').trim();

      if (!rawText && !pdfBase64) {
        throw new Error('Không trích xuất được nội dung chữ hoặc dữ liệu PDF từ tệp "' + fileName + '".');
      }

      foundFiles.push({
        file_id: fileId,
        file_name: fileName,
        mime_type: mime,
        kind: kind,
        already_synced: false,
        char_count: rawText.length
      });

      if (!apiKey || extractOnly) {
        extractedFiles.push({
          file_id: fileId,
          file_name: fileName,
          mime_type: mime,
          kind: kind,
          raw_text: rawText.slice(0, 35000),
          pdf_base64: pdfBase64 || undefined
        });
        continue;
      }

      var parsed = pdfBase64 && rawText.length < 40
        ? callGeminiExamParserPdf_(apiKey, fileName, pdfBase64)
        : callGeminiExamParser_(apiKey, fileName, rawText.slice(0, 28000));
      var loaiDe = (parsed && parsed.loai_de) ? String(parsed.loai_de) : 'DocHieu';
      var khoi = (parsed && parsed.khoi) ? String(parsed.khoi) : '10';
      var tenDe = (parsed && parsed.ten_de) ? String(parsed.ten_de) : fileName.replace(/\.(docx|doc|pdf|txt)$/i, '');

      if (loaiDe === 'DGNL') {
        getOrCreateSheet_(SHEET_DGNL).appendRow([
          'DGNL-DRV-' + new Date().getTime(),
          khoi,
          tenDe,
          'GoogleDrive',
          today,
          JSON.stringify((parsed && parsed.cau_hoi) || [])
        ]);
      } else if (loaiDe === 'NLXH' || loaiDe === 'NLVH') {
        getOrCreateSheet_(SHEET_DEVIET).appendRow([
          'VIET-DRV-' + new Date().getTime(),
          khoi,
          loaiDe,
          tenDe,
          'GoogleDrive',
          today,
          JSON.stringify(parsed || {})
        ]);
      } else {
        getOrCreateSheet_(SHEET_DOCHIEU).appendRow([
          'DH-DRV-' + new Date().getTime(),
          khoi,
          (parsed && parsed.the_loai) || 'Đọc hiểu',
          tenDe,
          'GoogleDrive',
          today,
          JSON.stringify(parsed || {})
        ]);
      }

      syncedSheet.appendRow([fileId, fileName, loaiDe, nowIso]);
      syncedDetails.push({
        file_id: fileId,
        file_name: fileName,
        loai_de: loaiDe,
        khoi: khoi,
        thoi_gian_dong_bo: nowIso
      });
    } catch (fileErr) {
      errors.push({
        file_id: fileId,
        file_name: fileName,
        error: String(fileErr && fileErr.message || fileErr)
      });
    }
  }

  var needsAiParse = extractedFiles.length > 0 && (!apiKey || extractOnly);
  var messageParts = [];

  if (folderInfo.autoCreated) {
    messageParts.push('Đã tự tạo thư mục "' + folderInfo.folderName + '" trên Google Drive (hãy tải file .docx vào thư mục này).');
  }
  if (syncedDetails.length > 0) {
    messageParts.push('Đã đồng bộ tự động ' + syncedDetails.length + ' file mới từ thư mục "' + folderInfo.folderName + '".');
  } else if (needsAiParse) {
    messageParts.push('Đã trích xuất dữ liệu từ ' + extractedFiles.length + ' file trong "' + folderInfo.folderName + '" để Web App phân tích bằng Gemini.');
  } else if (errors.length > 0) {
    messageParts.push('Tìm thấy ' + foundFiles.length + ' file đề trong "' + folderInfo.folderName + '" nhưng gặp ' + errors.length + ' lỗi khi xử lý.');
  } else if (foundFiles.length > 0 && alreadySyncedCount === foundFiles.length) {
    messageParts.push('Tìm thấy ' + foundFiles.length + ' file trong "' + folderInfo.folderName + '", tất cả đã được đồng bộ trước đó.');
  } else if (totalFilesInFolder === 0) {
    messageParts.push('Thư mục "' + folderInfo.folderName + '" (ID: ' + folderInfo.folderId + ') hiện đang trống.');
  } else {
    messageParts.push('Quét ' + totalFilesInFolder + ' tệp trong "' + folderInfo.folderName + '" nhưng không có file .docx / Google Docs / .pdf / .txt mới nào.');
  }

  return {
    status: (errors.length > 0 && syncedDetails.length === 0 && extractedFiles.length === 0) ? 'error' : 'ok',
    folder_id: folderInfo.folderId,
    folder_name: folderInfo.folderName,
    total_files_in_folder: totalFilesInFolder,
    matched_files_count: foundFiles.length,
    already_synced_count: alreadySyncedCount,
    found_files: foundFiles,
    synced_count: syncedDetails.length,
    synced_files: syncedDetails.map(function (d) { return d.file_name; }),
    synced_details: syncedDetails,
    extracted_files: extractedFiles,
    needs_ai_parse: needsAiParse,
    errors: errors,
    message: messageParts.join(' ')
  };
}

function buildExamParserPrompt_(fileName) {
  return (
    'Phân tích tệp đề Ngữ văn (tên tệp: ' + fileName + ') và trả về JSON chuẩn gồm:\n' +
    '- khoi: "10" | "11" | "12"\n' +
    '- loai_de: "DocHieu" | "NLXH" | "NLVH" | "DGNL"\n' +
    '- the_loai: chuỗi ngắn mô tả thể loại chuẩn GDPT 2018\n' +
    '- ten_de: tên đề ngắn gọn\n' +
    '- ngu_lieu: văn bản ngữ liệu chính (nếu có)\n' +
    '- nguon_trich: nguồn trích dẫn ngữ liệu (nếu có)\n' +
    '- cau_hoi_doc_hieu_tn: mảng câu trắc nghiệm đọc hiểu (number, question, optionA, optionB, optionC, optionD, correctKey, explanation)\n' +
    '- cau_hoi_doc_hieu_tl: mảng câu tự luận đọc hiểu (number, question, maxPoints, teacherAnswerKey, scoringGuide)\n' +
    '- cau_hoi: mảng câu hỏi nếu là DGNL (id, dang_cau, ngu_lieu, cau_hoi, lua_chon, dap_an_dung, goi_y_khi_sai, giai_thich)\n' +
    '- de_viet: { type: "NLXH" | "NLVH", title, prompt, keyPoints: [] } (nếu có phần Làm văn).\n' +
    'Chỉ giữ nội dung môn Ngữ văn.'
  );
}

function parseGeminiJsonOutput_(resp) {
  var code = resp.getResponseCode();
  var bodyText = resp.getContentText();
  var data = JSON.parse(bodyText);
  if (code < 200 || code >= 300 || data.error) {
    var errMsg = (data && data.error && data.error.message) ? data.error.message : ('HTTP ' + code);
    throw new Error('Gemini API lỗi: ' + errMsg);
  }
  var txt = data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts && data.candidates[0].content.parts[0].text;
  if (!txt) {
    throw new Error('Gemini API không trả về dữ liệu văn bản.');
  }
  var cleaned = String(txt).trim().replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
  return JSON.parse(cleaned);
}

function callGeminiExamParser_(apiKey, fileName, textContent) {
  var url = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=' + encodeURIComponent(apiKey);
  var prompt = buildExamParserPrompt_(fileName) + '\n\nNội dung tệp:\n' + textContent;

  var resp = UrlFetchApp.fetch(url, {
    method: 'post',
    contentType: 'application/json',
    payload: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { responseMimeType: 'application/json' }
    }),
    muteHttpExceptions: true
  });
  return parseGeminiJsonOutput_(resp);
}

function callGeminiExamParserPdf_(apiKey, fileName, pdfBase64) {
  var url = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=' + encodeURIComponent(apiKey);
  var prompt = buildExamParserPrompt_(fileName);

  var resp = UrlFetchApp.fetch(url, {
    method: 'post',
    contentType: 'application/json',
    payload: JSON.stringify({
      contents: [{
        parts: [
          { inline_data: { mime_type: 'application/pdf', data: pdfBase64 } },
          { text: prompt }
        ]
      }],
      generationConfig: { responseMimeType: 'application/json' }
    }),
    muteHttpExceptions: true
  });
  return parseGeminiJsonOutput_(resp);
}
