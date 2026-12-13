export const GAS_COMPLETE_CODE_GS = `// =========================================================================
// RUMAH TAHFIZH AL JAZARY (RTAJ) - GOOGLE APPS SCRIPT BACKEND TERPADU
// Schema-Adaptive (Cocok dgn Kolom Lama/Baru) + Baca Sel Terisi + Cache + Role-Scoped
// =========================================================================

var TIMEZONE = 'Asia/Jakarta';
var DRIVE_FOLDER_BUKTI = 'RTAJ - Bukti Transfer Infaq';
var DRIVE_FOLDER_TTD = 'RTAJ - Tanda Tangan & Stempel';
var SHEET_CACHE_TTL = 90; // detik

var HEADERS_SANTRI = [
  'idSantri', 'namaSantri', 'halaqoh', 'musyrif', 'namaWali', 'noWaWali',
  'tanggalLahir', 'nominalInfaq', 'statusAktif', 'kelas', 'program', 'catatan'
];
var HEADERS_USERS = [
  'idUser', 'username', 'password', 'nama', 'role', 'noWa', 'halaqoh', 'updatedAt'
];
var HEADERS_KONFIRMASI = [
  'idKonfirmasi', 'tanggalSubmit', 'idSantri', 'namaSantri', 'halaqoh', 'namaWali',
  'noWa', 'bulanInfaq', 'metodeTransfer', 'nominal', 'catatanWali', 'buktiUrl',
  'previewImageUrl', 'status', 'catatanAdmin', 'waSent', 'waLink', 'verifiedAt', 'verifiedBy'
];
var HEADERS_TRANSAKSI = [
  'idTransaksi', 'tanggal', 'jenis', 'kategori', 'idSantri', 'namaSantri',
  'bulanInfaq', 'nominal', 'keterangan', 'metode', 'noWa', 'waLink', 'waSent', 'petugas'
];
var HEADERS_HAFALAN = [
  'idSetoran', 'tanggal', 'idSantri', 'namaSantri', 'halaqoh', 'musyrif',
  'jenisSetoran', 'juz', 'namaSurat', 'suratAkhir', 'ayatDari', 'ayatSampai',
  'halaman', 'program', 'jilid', 'halamanAwal', 'halamanAkhir', 'nilai',
  'keterangan', 'predikat', 'catatanMusyrif', 'noWaWali', 'waLink', 'waSent'
];
var HEADERS_TEMPLATE = ['idTemplate', 'kode', 'nama', 'isi', 'keterangan'];
var HEADERS_PRESENSI = [
  'idPresensi', 'tanggal', 'idSantri', 'namaSantri', 'halaqoh', 'program',
  'musyrif', 'status', 'jpl', 'catatan'
];
var HEADERS_JADWAL = [
  'idJadwal', 'program', 'halaqoh', 'musyrif', 'hari', 'jamMulai',
  'jamSelesai', 'status', 'catatanPerubahan', 'updatedAt'
];
var HEADERS_RAPORT = [
  'idSantri', 'tahunPelajaranHijri', 'tahunPelajaranMasehi', 'programLabel', 'jumlahCapaian',
  'keputusan', 'kedisiplinan', 'catatan', 'tanggalHijri', 'tanggalMasehi', 'ketuaNama', 'musyrifNama',
  'sakitJplOverride', 'izinJplOverride', 'alpaJplOverride'
];
var HEADERS_SIGNATURES = ['key', 'value', 'updatedAt'];

var SHEET_ALIASES = {
  Santri: ['Santri', 'Data_Santri', 'Data Santri', 'Master_Santri', 'DB_INFAK_RTAJ_SYSTEM', 'DB_Santri', 'Database_Santri', 'Daftar_Santri'],
  Users: ['Users', 'User', 'Akun', 'Pengguna', 'Login', 'Role_Akses'],
  Konfirmasi_Infaq: ['Konfirmasi_Infaq', 'Konfirmasi Infaq', 'Konfirmasi'],
  Transaksi_Kas: ['Transaksi_Kas', 'Transaksi Kas', 'Kas', 'Buku_Kas'],
  Setoran_Hafalan: ['Setoran_Hafalan', 'Setoran Hafalan', 'Hafalan'],
  Template_WA: ['Template_WA', 'Template WA', 'Pengaturan_WA'],
  Presensi: ['Presensi', 'Absensi', 'Presensi_Santri'],
  Jadwal_Halaqoh: ['Jadwal_Halaqoh', 'Jadwal Halaqoh', 'Jadwal_KBM', 'Jadwal'],
  Raport_Meta: ['Raport_Meta', 'Raport', 'Rapor', 'Raport_Akhir'],
  Signatures: ['Signatures', 'Tanda_Tangan', 'TTD_Lembaga']
};

function doGet(e) {
  try {
    var params = (e && e.parameter) ? e.parameter : {};
    var action = String(params.action || '').trim();
    if (action === 'getDashboardData' && params.username && params.password) {
      var ss = SpreadsheetApp.getActiveSpreadsheet();
      return jsonResponse_(handleLogin_(ss, {
        username: params.username,
        password: params.password
      }));
    }
  } catch (err) {
    return jsonResponse_({
      status: 'error',
      message: 'Server GAS error: ' + (err && err.message ? err.message : String(err))
    });
  }
  return jsonResponse_({
    status: 'success',
    service: 'Portal Manajemen RTAJ (Google Apps Script)',
    timestamp: new Date().toISOString()
  });
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  var locked = false;
  try {
    resetRequestMemo_();
    var rawBody = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    var body = JSON.parse(rawBody);
    var action = String(body.action || '').trim();

    if (!action) {
      return jsonResponse_({ status: 'error', message: 'Parameter action wajib diisi.' });
    }

    var ss = SpreadsheetApp.getActiveSpreadsheet();

    // Operasi baca (login / getDashboardData) tidak perlu lock tulis atau cek seluruh header sheet
    if (action === 'login') {
      return jsonResponse_(handleLogin_(ss, body));
    }
    if (action === 'getDashboardData') {
      return jsonResponse_(handleGetDashboardData_(ss, body));
    }

    // Operasi tulis memakai ScriptLock
    locked = lock.tryLock(15000);

    var extResult = handleRtajExtendedAction_(ss, action, body);
    if (extResult !== null) {
      return jsonResponse_(extResult);
    }

    switch (action) {
      case 'submitKonfirmasiInfaq':
        ensureTargetSheet_(ss, 'Konfirmasi_Infaq', HEADERS_KONFIRMASI);
        return jsonResponse_(handleSubmitKonfirmasi_(ss, body));

      case 'verifyKonfirmasiInfaq':
      case 'approveKonfirmasiInfaq':
      case 'rejectKonfirmasiInfaq':
      case 'verifikasiKonfirmasiInfaq':
      case 'prosesKonfirmasiInfaq':
        ensureTargetSheet_(ss, 'Konfirmasi_Infaq', HEADERS_KONFIRMASI);
        ensureTargetSheet_(ss, 'Transaksi_Kas', HEADERS_TRANSAKSI);
        return jsonResponse_(handleVerifyKonfirmasi_(ss, action, body));

      case 'updateKonfirmasiInfaq':
      case 'editKonfirmasiInfaq':
      case 'saveKonfirmasiInfaq':
        ensureTargetSheet_(ss, 'Konfirmasi_Infaq', HEADERS_KONFIRMASI);
        return jsonResponse_(handleUpdateKonfirmasi_(ss, body));

      case 'deleteKonfirmasiInfaq':
      case 'hapusKonfirmasiInfaq':
      case 'cancelKonfirmasiInfaq':
        return jsonResponse_(handleDeleteById_(ss, 'Konfirmasi_Infaq', body.idKonfirmasi, ['idKonfirmasi', 'ID_Konfirmasi', 'id'], 'Konfirmasi infaq'));

      case 'submitTransaksiKas':
      case 'inputTransaksiKas':
      case 'addTransaksiKas':
      case 'submitPembayaranInfaq':
        ensureTargetSheet_(ss, 'Transaksi_Kas', HEADERS_TRANSAKSI);
        return jsonResponse_(handleSubmitTransaksi_(ss, body));

      case 'updateTransaksiKas':
      case 'editTransaksiKas':
      case 'saveTransaksiKas':
        ensureTargetSheet_(ss, 'Transaksi_Kas', HEADERS_TRANSAKSI);
        return jsonResponse_(handleUpdateTransaksi_(ss, body));

      case 'deleteTransaksiKas':
      case 'hapusTransaksiKas':
      case 'removeTransaksiKas':
        return jsonResponse_(handleDeleteById_(ss, 'Transaksi_Kas', body.idTransaksi, ['idTransaksi', 'ID_Transaksi', 'id'], 'Transaksi kas'));

      case 'submitSetoranHafalan':
      case 'inputSetoranHafalan':
      case 'addSetoranHafalan':
      case 'submitHafalan':
        ensureTargetSheet_(ss, 'Setoran_Hafalan', HEADERS_HAFALAN);
        return jsonResponse_(handleSubmitHafalan_(ss, body));

      case 'updateSetoranHafalan':
      case 'editSetoranHafalan':
      case 'saveSetoranHafalan':
      case 'updateHafalan':
        ensureTargetSheet_(ss, 'Setoran_Hafalan', HEADERS_HAFALAN);
        return jsonResponse_(handleUpdateHafalan_(ss, body));

      case 'deleteSetoranHafalan':
      case 'hapusSetoranHafalan':
      case 'deleteHafalan':
      case 'hapusHafalan':
        return jsonResponse_(handleDeleteById_(ss, 'Setoran_Hafalan', body.idSetoran, ['idSetoran', 'ID_Setoran', 'id'], 'Setoran hafalan'));

      case 'crudSantri':
      case 'submitSantri':
      case 'saveSantri':
      case 'addDataSantri':
      case 'tambahDataSantri':
      case 'updateDataSantri':
      case 'editDataSantri':
      case 'deleteDataSantri':
      case 'hapusDataSantri':
      case 'removeSantri':
        ensureTargetSheet_(ss, 'Santri', HEADERS_SANTRI);
        return jsonResponse_(handleCrudSantri_(ss, action, body));

      case 'syncRoles':
        ensureTargetSheet_(ss, 'Santri', HEADERS_SANTRI);
        ensureTargetSheet_(ss, 'Users', HEADERS_USERS);
        return jsonResponse_(handleSyncRoles_(ss));

      case 'markWaSent':
        return jsonResponse_(handleMarkWaSent_(ss, body));

      case 'saveTemplateWA':
      case 'updateTemplateWA':
      case 'saveWaTemplate':
      case 'savePengaturanWA':
        ensureTargetSheet_(ss, 'Template_WA', HEADERS_TEMPLATE);
        return jsonResponse_(handleSaveTemplates_(ss, body));

      default:
        return jsonResponse_({ status: 'error', message: 'Action tidak dikenali: ' + action });
    }
  } catch (err) {
    return jsonResponse_({
      status: 'error',
      message: 'Server GAS error: ' + (err && err.message ? err.message : String(err))
    });
  } finally {
    if (locked) lock.releaseLock();
  }
}

function jsonResponse_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

// =========================================================================
// HELPERS: SHEET ALIAS, FIELD NORMALIZER, CONTENT-ONLY READER + CACHE
// =========================================================================

function normalizeKey_(k) {
  return String(k || '').toLowerCase().replace(/[\\s_-]/g, '');
}

function pickField_(obj, keys, fallback) {
  if (!obj) return fallback;
  for (var i = 0; i < keys.length; i++) {
    var k = keys[i];
    if (obj[k] !== undefined && obj[k] !== null && obj[k] !== '') {
      return obj[k];
    }
  }
  var normMap = {};
  Object.keys(obj).forEach(function (rawK) {
    normMap[normalizeKey_(rawK)] = obj[rawK];
  });
  for (var j = 0; j < keys.length; j++) {
    var val = normMap[normalizeKey_(keys[j])];
    if (val !== undefined && val !== null && val !== '') {
      return val;
    }
  }
  return fallback;
}

function normalizeRoleGas_(rawRole) {
  var s = String(rawRole || '').trim().toLowerCase();
  if (s === 'admin' || s === 'administrator') return 'Admin';
  if (s === 'pengajar' || s === 'musyrif' || s === 'ustadz' || s === 'guru') return 'Pengajar';
  return 'Wali_Santri';
}

function parseNumberGas_(val, fallback) {
  var fb = (fallback !== undefined) ? fallback : 0;
  if (typeof val === 'number') return isNaN(val) ? fb : val;
  var raw = String(val === null || val === undefined ? '' : val).trim();
  if (!raw) return fb;
  var cleaned = raw.replace(/[^0-9.,-]/g, '');
  if (!cleaned) return fb;
  cleaned = cleaned.replace(/[.,](\\d{1,2})$/, function (m, _g, offset) {
    var before = cleaned.slice(0, offset);
    if (before.indexOf('.') !== -1 || before.indexOf(',') !== -1 || m === ',00' || m === '.00') {
      return '';
    }
    return m;
  });
  var digitsOnly = cleaned.replace(/[.,]/g, '');
  var num = Number(digitsOnly);
  return isNaN(num) ? fb : num;
}

var _REQ_SHEET_MEMO = {};
var _REQ_DATA_MEMO = {};
var _REQ_RAW_CACHE_MEMO = {};

function resetRequestMemo_() {
  _REQ_SHEET_MEMO = {};
  _REQ_DATA_MEMO = {};
  _REQ_RAW_CACHE_MEMO = {};
}

function resolveSheet_(ss, canonicalName) {
  if (_REQ_SHEET_MEMO.hasOwnProperty(canonicalName)) {
    return _REQ_SHEET_MEMO[canonicalName];
  }
  var aliases = SHEET_ALIASES[canonicalName] || [canonicalName];
  for (var i = 0; i < aliases.length; i++) {
    var sh = ss.getSheetByName(aliases[i]);
    if (sh) {
      _REQ_SHEET_MEMO[canonicalName] = sh;
      return sh;
    }
  }
  var wantedNorm = aliases.map(normalizeKey_);
  var all = ss.getSheets();
  for (var j = 0; j < all.length; j++) {
    if (wantedNorm.indexOf(normalizeKey_(all[j].getName())) !== -1) {
      _REQ_SHEET_MEMO[canonicalName] = all[j];
      return all[j];
    }
  }
  // Auto-detect sheet by row-1 header signature if tab was renamed
  if (canonicalName === 'Santri' || canonicalName === 'Users') {
    for (var k = 0; k < all.length; k++) {
      var candidate = all[k];
      if (candidate.getLastRow() < 1 || candidate.getLastColumn() < 3) continue;
      var hdrs = candidate.getRange(1, 1, 1, Math.min(15, candidate.getLastColumn())).getValues()[0].map(normalizeKey_);
      if (canonicalName === 'Santri' && hdrs.indexOf('idsantri') !== -1 && hdrs.indexOf('namasantri') !== -1) {
        _REQ_SHEET_MEMO[canonicalName] = candidate;
        return candidate;
      }
      if (canonicalName === 'Users' && hdrs.indexOf('username') !== -1 && hdrs.indexOf('password') !== -1 && hdrs.indexOf('role') !== -1) {
        _REQ_SHEET_MEMO[canonicalName] = candidate;
        return candidate;
      }
    }
  }
  _REQ_SHEET_MEMO[canonicalName] = null;
  return null;
}

function ensureTargetSheet_(ss, canonicalName, headers) {
  var sheet = resolveSheet_(ss, canonicalName);
  if (!sheet) {
    sheet = ss.insertSheet(canonicalName);
    sheet.appendRow(headers);
    sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold');
    _REQ_SHEET_MEMO[canonicalName] = sheet;
    return sheet;
  }
  var cache = CacheService.getScriptCache();
  var hdrCacheKey = 'rtaj_hdr_v3_' + ss.getId() + '_' + canonicalName;
  if (cache.get(hdrCacheKey)) {
    return sheet;
  }
  if (sheet.getLastRow() >= 1 && headers && headers.length > 0) {
    var lastCol = Math.max(1, sheet.getLastColumn());
    var existing = sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(function (h) {
      return String(h || '').trim();
    });
    var existingNorm = existing.map(normalizeKey_);
    headers.forEach(function (hdr) {
      if (existingNorm.indexOf(normalizeKey_(hdr)) === -1) {
        var newCol = sheet.getLastColumn() + 1;
        sheet.getRange(1, newCol).setValue(hdr).setFontWeight('bold');
        existing.push(hdr);
        existingNorm.push(normalizeKey_(hdr));
      }
    });
  }
  try {
    cache.put(hdrCacheKey, '1', 3600);
  } catch (e) {}
  return sheet;
}

function ensureUsersReady_(ss) {
  var existing = getSheetObjectsCached_(ss, 'Users');
  var shUsers = resolveSheet_(ss, 'Users');
  if (!shUsers || existing.length === 0) {
    shUsers = ensureTargetSheet_(ss, 'Users', HEADERS_USERS);
    if (shUsers.getLastRow() < 2) {
      shUsers.appendRow([
        'USR-ADMIN-1', 'admin', 'admin123', 'Administrator RTAJ',
        'Admin', '', '-', new Date().toISOString()
      ]);
      invalidateSheets_(ss, ['Users']);
    }
    return shUsers;
  }
  var hasAdmin = existing.some(function (u) {
    return normalizeRoleGas_(pickField_(u, ['role', 'Role', 'hakAkses'], '')) === 'Admin';
  });
  if (!hasAdmin) {
    writeRowByHeaders_(shUsers, -1, HEADERS_USERS, {
      idUser: 'USR-ADMIN-1',
      username: 'admin',
      password: 'admin123',
      nama: 'Administrator RTAJ',
      role: 'Admin',
      noWa: '',
      halaqoh: '-',
      updatedAt: new Date().toISOString()
    });
    invalidateSheets_(ss, ['Users']);
  }
  return shUsers;
}

function formatCellValue_(val, headerName) {
  if (val === null || val === undefined || val === '') return '';
  if (Object.prototype.toString.call(val) === '[object Date]' && !isNaN(val.getTime())) {
    var h = normalizeKey_(headerName);
    if (h === 'tanggallahir' || h === 'tgllahir' || h === 'dob') {
      return Utilities.formatDate(val, TIMEZONE, 'ddMMyyyy');
    }
    if (h === 'updatedat' || h === 'verifiedat' || h === 'timestamp' || h === 'createdat') {
      return Utilities.formatDate(val, TIMEZONE, "yyyy-MM-dd'T'HH:mm:ss");
    }
    return Utilities.formatDate(val, TIMEZONE, 'yyyy-MM-dd');
  }
  if (typeof val === 'string') return val.trim();
  return val;
}

// HANYA membaca baris & kolom yang memiliki konten/header (tidak memakai getDataRange penuh)
// serta mengabaikan sel kosong agar pembacaan & JSON super ringan
function sheetToObjects_(sheet) {
  if (!sheet) return [];
  var lastRow = sheet.getLastRow();
  var lastCol = sheet.getLastColumn();
  if (lastRow < 2 || lastCol < 1) return [];

  var rawHeaders = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
  var effectiveCols = 0;
  for (var c = rawHeaders.length - 1; c >= 0; c--) {
    if (String(rawHeaders[c] || '').trim() !== '') {
      effectiveCols = c + 1;
      break;
    }
  }
  if (effectiveCols === 0) return [];

  var headers = [];
  for (var h = 0; h < effectiveCols; h++) {
    headers.push(String(rawHeaders[h] || '').trim());
  }

  var values = sheet.getRange(2, 1, lastRow - 1, effectiveCols).getValues();
  var rows = [];
  for (var i = 0; i < values.length; i++) {
    var row = values[i];
    var hasValue = false;
    var obj = {};
    for (var j = 0; j < effectiveCols; j++) {
      var hdr = headers[j];
      if (!hdr) continue;
      var rawCell = row[j];
      if (rawCell === '' || rawCell === null || rawCell === undefined) continue;
      var formatted = formatCellValue_(rawCell, hdr);
      if (formatted !== '' && formatted !== null && formatted !== undefined) {
        obj[hdr] = formatted;
        hasValue = true;
      }
    }
    if (hasValue) rows.push(obj);
  }
  return rows;
}

function cacheKeyForSheet_(ss, canonicalName) {
  return 'rtaj_v4_' + ss.getId() + '_' + canonicalName;
}

function preloadSheetCaches_(ss, canonicalNames) {
  var cache = CacheService.getScriptCache();
  var keys = [];
  var keyToName = {};
  (canonicalNames || []).forEach(function (name) {
    if (_REQ_DATA_MEMO.hasOwnProperty(name)) return;
    var k = cacheKeyForSheet_(ss, name);
    keys.push(k);
    keyToName[k] = name;
  });
  if (keys.length === 0) return;
  try {
    var batch = cache.getAll(keys);
    Object.keys(batch || {}).forEach(function (k) {
      var val = batch[k];
      if (!val) return;
      _REQ_RAW_CACHE_MEMO[k] = val;
    });
  } catch (e) {}
}

function getSheetObjectsCached_(ss, canonicalName) {
  if (_REQ_DATA_MEMO.hasOwnProperty(canonicalName)) {
    return _REQ_DATA_MEMO[canonicalName];
  }
  var cache = CacheService.getScriptCache();
  var key = cacheKeyForSheet_(ss, canonicalName);
  try {
    var raw = _REQ_RAW_CACHE_MEMO.hasOwnProperty(key) ? _REQ_RAW_CACHE_MEMO[key] : cache.get(key);
    if (raw) {
      if (raw.indexOf('__CHUNKED__:') === 0) {
        var totalChunks = parseInt(raw.split(':')[1], 10) || 0;
        if (totalChunks > 0) {
          var cKeys = [];
          for (var c = 0; c < totalChunks; c++) cKeys.push(key + '_c' + c);
          var cMap = cache.getAll(cKeys);
          var joined = '';
          var complete = true;
          for (var i = 0; i < totalChunks; i++) {
            if (!cMap[key + '_c' + i]) { complete = false; break; }
            joined += cMap[key + '_c' + i];
          }
          if (complete) {
            var parsedChunked = JSON.parse(joined);
            _REQ_DATA_MEMO[canonicalName] = parsedChunked;
            return parsedChunked;
          }
        }
      } else {
        var parsed = JSON.parse(raw);
        _REQ_DATA_MEMO[canonicalName] = parsed;
        return parsed;
      }
    }
  } catch (e) {}

  var sh = resolveSheet_(ss, canonicalName);
  var rows = sheetToObjects_(sh);
  _REQ_DATA_MEMO[canonicalName] = rows;
  try {
    var serialized = JSON.stringify(rows);
    if (serialized.length < 90000) {
      cache.put(key, serialized, SHEET_CACHE_TTL);
    } else if (serialized.length < 450000) {
      var chunkSize = 85000;
      var numChunks = Math.ceil(serialized.length / chunkSize);
      var toPut = {};
      toPut[key] = '__CHUNKED__:' + numChunks;
      for (var p = 0; p < numChunks; p++) {
        toPut[key + '_c' + p] = serialized.slice(p * chunkSize, (p + 1) * chunkSize);
      }
      cache.putAll(toPut, SHEET_CACHE_TTL);
    }
  } catch (e) {}
  return rows;
}

function invalidateSheets_(ss, sheetNames) {
  try {
    var cache = CacheService.getScriptCache();
    var keys = [];
    (sheetNames || []).forEach(function (name) {
      delete _REQ_DATA_MEMO[name];
      var base = cacheKeyForSheet_(ss, name);
      delete _REQ_RAW_CACHE_MEMO[base];
      keys.push(base);
      for (var i = 0; i < 6; i++) keys.push(base + '_c' + i);
    });
    if (keys.length > 0) cache.removeAll(keys);
  } catch (e) {}
}

function writeRowByHeaders_(sheet, rowIdx, headersDefault, dataObj) {
  var lastCol = Math.max(1, sheet.getLastColumn());
  var rawHeaders = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
  var effectiveCols = 0;
  for (var c = rawHeaders.length - 1; c >= 0; c--) {
    if (String(rawHeaders[c] || '').trim() !== '') {
      effectiveCols = c + 1;
      break;
    }
  }
  var headers = effectiveCols > 0 ? rawHeaders.slice(0, effectiveCols) : headersDefault;

  var normMap = {};
  Object.keys(dataObj || {}).forEach(function (k) {
    normMap[normalizeKey_(k)] = dataObj[k];
  });

  var rowValues = headers.map(function (hdr) {
    var key = normalizeKey_(hdr);
    if (normMap.hasOwnProperty(key) && normMap[key] !== undefined && normMap[key] !== null) {
      return normMap[key];
    }
    return '';
  });

  if (rowIdx > 0) {
    sheet.getRange(rowIdx, 1, 1, rowValues.length).setValues([rowValues]);
  } else {
    sheet.appendRow(rowValues);
  }
}

// Cari kolom ID dari header baris 1 dan baca HANYA kolom ID tersebut
function findRowIndexById_(sheet, idValue, idHeaderAliases) {
  if (!sheet || !idValue) return -1;
  var lastRow = sheet.getLastRow();
  var lastCol = sheet.getLastColumn();
  if (lastRow < 2 || lastCol < 1) return -1;

  var headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
  var idCol = 1;
  var aliases = (idHeaderAliases && idHeaderAliases.length > 0) ? idHeaderAliases : ['id'];
  var wantedNorm = aliases.map(normalizeKey_);
  for (var c = 0; c < headers.length; c++) {
    if (wantedNorm.indexOf(normalizeKey_(headers[c])) !== -1) {
      idCol = c + 1;
      break;
    }
  }

  var ids = sheet.getRange(2, idCol, lastRow - 1, 1).getValues();
  var target = String(idValue).trim();
  for (var i = 0; i < ids.length; i++) {
    if (String(ids[i][0] || '').trim() === target) {
      return i + 2; // 1-indexed sheet row
    }
  }
  return -1;
}

function readRowObjectByIndex_(sheet, rowIdx) {
  if (!sheet || rowIdx < 2 || sheet.getLastColumn() < 1) return {};
  var lastCol = sheet.getLastColumn();
  var headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
  var row = sheet.getRange(rowIdx, 1, 1, lastCol).getValues()[0];
  var obj = {};
  for (var j = 0; j < headers.length; j++) {
    var hdr = String(headers[j] || '').trim();
    if (!hdr) continue;
    var formatted = formatCellValue_(row[j], hdr);
    if (formatted !== '' && formatted !== null && formatted !== undefined) {
      obj[hdr] = formatted;
    }
  }
  return obj;
}

function normalizePhoneDigits_(phone) {
  var digits = String(phone || '').replace(/\\D/g, '');
  if (digits.indexOf('0') === 0) {
    digits = '62' + digits.slice(1);
  } else if (digits.indexOf('8') === 0) {
    digits = '62' + digits;
  }
  return digits;
}

function normalizeDdmmyyyy_(raw) {
  if (!raw && raw !== 0) return '';
  if (Object.prototype.toString.call(raw) === '[object Date]' && !isNaN(raw.getTime())) {
    return Utilities.formatDate(raw, TIMEZONE, 'ddMMyyyy');
  }
  var s = String(raw).trim();
  var iso = s.match(/^(\\d{4})[-/](\\d{1,2})[-/](\\d{1,2})/);
  if (iso) {
    return ('0' + iso[3]).slice(-2) + ('0' + iso[2]).slice(-2) + iso[1];
  }
  var dmy = s.match(/^(\\d{1,2})[-/](\\d{1,2})[-/](\\d{4})/);
  if (dmy) {
    return ('0' + dmy[1]).slice(-2) + ('0' + dmy[2]).slice(-2) + dmy[3];
  }
  var digits = s.replace(/\\D/g, '');
  if (digits.length === 7) digits = '0' + digits;
  return digits;
}

function getOrCreateFolder_(folderName) {
  var folders = DriveApp.getFoldersByName(folderName);
  if (folders.hasNext()) return folders.next();
  return DriveApp.createFolder(folderName);
}

function saveBase64ToDrive_(base64Str, mimeType, fileName, folderName) {
  if (!base64Str) return null;
  var cleanBase64 = String(base64Str).replace(/^data:[^;]+;base64,/, '');
  var bytes = Utilities.base64Decode(cleanBase64);
  var blob = Utilities.newBlob(bytes, mimeType || 'image/jpeg', fileName || ('rtaj_' + Date.now() + '.jpg'));
  var folder = getOrCreateFolder_(folderName);
  var file = folder.createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  var fileId = file.getId();
  return {
    buktiUrl: file.getUrl(),
    previewImageUrl: 'https://drive.google.com/thumbnail?id=' + fileId + '&sz=w1200'
  };
}

function formatRupiahGas_(num) {
  var n = Math.round(Number(num) || 0);
  return 'Rp' + String(n).replace(/\\B(?=(\\d{3})+(?!\\d))/g, '.');
}

function buildWaLink_(phone, text) {
  var target = normalizePhoneDigits_(phone);
  var encoded = encodeURIComponent(text || '');
  return target ? ('https://wa.me/' + target + '?text=' + encoded) : ('https://wa.me/?text=' + encoded);
}

function getTemplateText_(ss, kode, fallbackText) {
  var rows = getSheetObjectsCached_(ss, 'Template_WA');
  for (var i = 0; i < rows.length; i++) {
    var rowKode = String(pickField_(rows[i], ['kode', 'idTemplate', 'key'], '')).toLowerCase();
    if (rowKode === String(kode).toLowerCase()) {
      var isi = pickField_(rows[i], ['isi', 'template', 'pesan', 'content'], '');
      if (isi) return String(isi);
    }
  }
  return fallbackText;
}

function buildKwitansiWaLink_(ss, params) {
  var tpl = getTemplateText_(
    ss,
    'kwitansi_infaq',
    "Assalamu'alaikum warahmatullahi wabarakatuh Bapak/Ibu {nama_wali}.\\nAlhamdulillah pembayaran infaq Ananda {nama_santri} untuk periode {bulan} sebesar {nominal} telah kami terima dan verifikasi.\\nJazakumullahu khairan katsiran."
  );
  var text = tpl
    .replace(/\\{nama_wali\\}/gi, params.namaWali || 'Wali Santri')
    .replace(/\\{nama_santri\\}/gi, params.namaSantri || '-')
    .replace(/\\{bulan\\}/gi, params.bulanInfaq || '-')
    .replace(/\\{nominal\\}/gi, formatRupiahGas_(params.nominal))
    .replace(/\\{tanggal\\}/gi, params.tanggal || Utilities.formatDate(new Date(), TIMEZONE, 'yyyy-MM-dd'));
  return buildWaLink_(params.noWa, text);
}

function buildHafalanWaLink_(ss, params) {
  var cleanJilid = (params.jilid && String(params.jilid).trim() !== '-') ? String(params.jilid).trim() : '';
  var isIdad = String(params.jenisSetoran || '').toLowerCase().indexOf('idad') !== -1 || Boolean(cleanJilid);
  var materi = isIdad
    ? (cleanJilid || params.namaSurat) + ' (Hal. ' + (params.halamanAwal || params.ayatDari) + '-' + (params.halamanAkhir || params.ayatSampai) + ')'
    : 'Juz ' + params.juz + ', QS. ' + params.namaSurat + ' ayat ' + params.ayatDari + '-' + params.ayatSampai;
  var msg =
    "*LAPORAN SETORAN - RUMAH TAHFIZH AL JAZARY (RTAJ)*\\n\\n" +
    "Assalamu'alaikum Bapak/Ibu Wali dari Ananda *" + (params.namaSantri || '-') + "*.\\n" +
    "• Jenis: *" + (params.jenisSetoran || 'Ziyadah') + "*\\n" +
    "• Materi: *" + materi + "*\\n" +
    (params.nilai ? "• Nilai: *" + params.nilai + "*\\n" : "") +
    "• Predikat: *" + (params.predikat || 'Jayyid') + "*\\n" +
    (params.catatanMusyrif ? "• Catatan: _" + params.catatanMusyrif + "_\\n" : "") +
    "\\nJazakumullahu khairan katsiran.";
  return buildWaLink_(params.noWaWali, msg);
}

// =========================================================================
// CORE HANDLERS (SCHEMA-ADAPTIVE, ROLE-SCOPED & CACHE-ENABLED)
// =========================================================================

function handleLogin_(ss, body) {
  var usernameInput = String(body.username || '').trim();
  var passwordInput = String(body.password || '').trim();
  if (!usernameInput || !passwordInput) {
    return { status: 'error', message: 'Username / No. WhatsApp dan Password wajib diisi.' };
  }

  preloadSheetCaches_(ss, ['Users', 'Santri', 'Signatures', 'Jadwal_Halaqoh']);
  ensureUsersReady_(ss);
  var users = getSheetObjectsCached_(ss, 'Users');
  var santriList = getSheetObjectsCached_(ss, 'Santri');
  var inputPhone = normalizePhoneDigits_(usernameInput);
  var inputLower = usernameInput.toLowerCase();
  var inputDdmmyyyy = normalizeDdmmyyyy_(passwordInput);

  var waliChildren = [];
  if (inputPhone) {
    santriList.forEach(function (s) {
      var sPhone = normalizePhoneDigits_(pickField_(s, ['noWaWali', 'No_WA', 'No_WA_Wali', 'noWa', 'waWali', 'telepon'], ''));
      if (sPhone && sPhone === inputPhone) {
        waliChildren.push(s);
      }
    });
  }

  var matchedUser = null;
  for (var i = 0; i < users.length; i++) {
    var u = users[i];
    var uNameRaw = String(pickField_(u, ['username', 'user', 'idUser', 'noWa', 'No_WA'], '')).trim();
    var uName = uNameRaw.toLowerCase();
    var uNoWa = String(pickField_(u, ['noWa', 'No_WA', 'noWaWali', 'telepon', 'username'], '')).trim();
    var uPhone = normalizePhoneDigits_(uNoWa);
    var uPassRaw = pickField_(u, ['password', 'pass', 'pin', 'tanggalLahir', 'Tanggal_Lahir'], '');
    var uPass = String(uPassRaw).trim();
    var uRole = normalizeRoleGas_(pickField_(u, ['role', 'Role', 'hakAkses'], 'Wali_Santri'));

    var isUserMatch = (uName && uName === inputLower) || (inputPhone && uPhone && uPhone === inputPhone);
    if (!isUserMatch) continue;

    var passMatches = (uPass === passwordInput);
    if (!passMatches && uRole === 'Wali_Santri' && inputDdmmyyyy) {
      passMatches = (normalizeDdmmyyyy_(uPassRaw) === inputDdmmyyyy) || waliChildren.some(function (c) {
        var tgl = pickField_(c, ['tanggalLahir', 'Tanggal_Lahir', 'tglLahir', 'dob'], '');
        return tgl && normalizeDdmmyyyy_(tgl) === inputDdmmyyyy;
      });
    }

    if (passMatches) {
      matchedUser = {
        idUser: String(pickField_(u, ['idUser', 'ID_User', 'id', 'username'], uNameRaw)),
        username: uNameRaw || uPhone,
        nama: String(pickField_(u, ['nama', 'Nama', 'namaLengkap', 'displayName'], uNameRaw)),
        role: uRole,
        noWa: uNoWa,
        halaqoh: String(pickField_(u, ['halaqoh', 'Halaqoh', 'halaqohAmpuan'], ''))
      };
      break;
    }
  }

  if (!matchedUser && waliChildren.length > 0) {
    var passValid = waliChildren.some(function (c) {
      var tglLahir = pickField_(c, ['tanggalLahir', 'Tanggal_Lahir', 'tglLahir', 'dob'], '');
      return tglLahir && normalizeDdmmyyyy_(tglLahir) === inputDdmmyyyy;
    });
    if (passValid) {
      var firstChild = waliChildren[0];
      matchedUser = {
        idUser: 'WALI-' + inputPhone,
        username: inputPhone,
        nama: String(pickField_(firstChild, ['namaWali', 'Nama_Wali', 'wali'], 'Wali Santri')),
        role: 'Wali_Santri',
        noWa: String(pickField_(firstChild, ['noWaWali', 'No_WA', 'noWa'], inputPhone)),
        halaqoh: String(pickField_(firstChild, ['halaqoh', 'Halaqoh'], ''))
      };
    }
  }

  if (!matchedUser) {
    return { status: 'error', message: 'Username/No. WA atau Password/Tanggal Lahir (DDMMYYYY) tidak cocok.' };
  }

  var role = matchedUser.role;
  if (role === 'Wali_Santri' && waliChildren.length === 0 && inputPhone) {
    santriList.forEach(function (s) {
      var sPhone = normalizePhoneDigits_(pickField_(s, ['noWaWali', 'No_WA', 'No_WA_Wali', 'noWa', 'waWali', 'telepon'], ''));
      if (sPhone && sPhone === inputPhone) {
        waliChildren.push(s);
      }
    });
  }

  var firstChildId = waliChildren.length > 0
    ? String(pickField_(waliChildren[0], ['idSantri', 'ID_Santri', 'id'], ''))
    : '';

  var userPayload = {
    idUser: matchedUser.idUser || matchedUser.username,
    username: matchedUser.username,
    nama: matchedUser.nama || matchedUser.username,
    role: role,
    noWa: matchedUser.noWa || '',
    halaqoh: matchedUser.halaqoh || '',
    daftarAnak: waliChildren,
    activeSantriId: firstChildId
  };

  return buildPortalBundleResponse_(ss, userPayload, santriList);
}

function handleGetDashboardData_(ss, body) {
  return handleLogin_(ss, body);
}

function buildSantriLookup_(list) {
  var idMap = {};
  var nameMap = {};
  (list || []).forEach(function (s) {
    var sid = String(pickField_(s, ['idSantri', 'ID_Santri', 'id'], '')).trim();
    var sname = String(pickField_(s, ['namaSantri', 'Nama_Santri', 'nama'], '')).trim().toLowerCase();
    if (sid) idMap[sid] = true;
    if (sname) nameMap[sname] = true;
  });
  return { idMap: idMap, nameMap: nameMap };
}

function matchSantriRow_(row, lookup) {
  var sid = String(pickField_(row, ['idSantri', 'ID_Santri'], '')).trim();
  if (sid && lookup.idMap[sid]) return true;
  var sname = String(pickField_(row, ['namaSantri', 'Nama_Santri', 'santri'], '')).trim().toLowerCase();
  if (sname && lookup.nameMap[sname]) return true;
  return false;
}

function buildPortalBundleResponse_(ss, userPayload, santriList) {
  var role = normalizeRoleGas_(userPayload.role);

  var extMeta = getSignaturesAndJadwal_(ss);
  var jadwalList = extMeta.jadwalList;
  var signatures = extMeta.signatures;

  // 1. WALI SANTRI: Hanya baca data milik anak-anaknya & lewati Transaksi_Kas / Template_WA
  if (role === 'Wali_Santri') {
    var children = userPayload.daftarAnak || [];
    var childLookup = buildSantriLookup_(children);

    var konfWali = getSheetObjectsCached_(ss, 'Konfirmasi_Infaq').filter(function (r) {
      return matchSantriRow_(r, childLookup);
    }).reverse();

    var hafalanWali = getSheetObjectsCached_(ss, 'Setoran_Hafalan').filter(function (r) {
      return matchSantriRow_(r, childLookup);
    }).reverse();

    var presensiWali = getSheetObjectsCached_(ss, 'Presensi').filter(function (r) {
      return matchSantriRow_(r, childLookup);
    }).reverse();

    var raportWali = getSheetObjectsCached_(ss, 'Raport_Meta').filter(function (r) {
      var rid = String(pickField_(r, ['idSantri', 'ID_Santri'], '')).trim();
      return Boolean(rid && childLookup.idMap[rid]);
    });

    return {
      status: 'success',
      user: userPayload,
      summary: {
        saldoAkhir: 0,
        totalPemasukan: 0,
        totalPengeluaran: 0,
        pemasukanBulanIni: 0,
        pengeluaranBulanIni: 0,
        pendingCount: konfWali.filter(function (k) {
          return String(pickField_(k, ['status', 'Status'], '')).toLowerCase() === 'pending';
        }).length
      },
      santriList: children,
      childrenList: children,
      konfirmasiList: konfWali,
      transaksiList: [],
      hafalanList: hafalanWali,
      templates: [],
      presensiList: presensiWali,
      jadwalList: jadwalList,
      raportList: raportWali,
      signatures: signatures
    };
  }

  // 2. PENGAJAR / MUSYRIF: Hanya baca Santri, Hafalan, Presensi, Raport, Jadwal
  if (role === 'Pengajar') {
    var halaqohTokens = String(userPayload.halaqoh || '')
      .split(/[,;]+/)
      .map(function (h) { return h.trim().toLowerCase(); })
      .filter(function (h) { return Boolean(h) && h !== '-'; });
    var musyrifNameLower = String(userPayload.nama || '').trim().toLowerCase();
    var hasScope = halaqohTokens.length > 0;

    var scopedSantri = hasScope
      ? santriList.filter(function (s) {
          var sHal = String(pickField_(s, ['halaqoh', 'Halaqoh'], '')).trim().toLowerCase();
          var sMus = String(pickField_(s, ['musyrif', 'Musyrif', 'pengajar'], '')).trim().toLowerCase();
          return halaqohTokens.indexOf(sHal) !== -1 || (musyrifNameLower && sMus === musyrifNameLower);
        })
      : santriList;
    if (scopedSantri.length === 0) scopedSantri = santriList;
    var santriLookup = buildSantriLookup_(scopedSantri);

    var hafalanPengajar = getSheetObjectsCached_(ss, 'Setoran_Hafalan').filter(function (r) {
      if (!hasScope) return true;
      var rHal = String(pickField_(r, ['halaqoh', 'Halaqoh'], '')).trim().toLowerCase();
      var rMus = String(pickField_(r, ['musyrif', 'Musyrif', 'pengajar'], '')).trim().toLowerCase();
      return halaqohTokens.indexOf(rHal) !== -1 || (musyrifNameLower && rMus === musyrifNameLower) || matchSantriRow_(r, santriLookup);
    }).reverse();

    var presensiPengajar = getSheetObjectsCached_(ss, 'Presensi').filter(function (r) {
      if (!hasScope) return true;
      var rHal = String(pickField_(r, ['halaqoh', 'Halaqoh'], '')).trim().toLowerCase();
      var rMus = String(pickField_(r, ['musyrif', 'Musyrif', 'pengajar'], '')).trim().toLowerCase();
      return halaqohTokens.indexOf(rHal) !== -1 || (musyrifNameLower && rMus === musyrifNameLower) || matchSantriRow_(r, santriLookup);
    }).reverse();

    var raportPengajar = getSheetObjectsCached_(ss, 'Raport_Meta').filter(function (r) {
      if (!hasScope) return true;
      var rid = String(pickField_(r, ['idSantri', 'ID_Santri'], '')).trim();
      return Boolean(rid && santriLookup.idMap[rid]);
    });

    return {
      status: 'success',
      user: userPayload,
      summary: {
        saldoAkhir: 0,
        totalPemasukan: 0,
        totalPengeluaran: 0,
        pemasukanBulanIni: 0,
        pengeluaranBulanIni: 0,
        pendingCount: 0
      },
      santriList: scopedSantri,
      childrenList: [],
      konfirmasiList: [],
      transaksiList: [],
      hafalanList: hafalanPengajar,
      templates: [],
      presensiList: presensiPengajar,
      jadwalList: jadwalList,
      raportList: raportPengajar,
      signatures: signatures
    };
  }

  // 3. ADMIN: Preload seluruh cache dalam 1 batch IPC sebelum membaca
  preloadSheetCaches_(ss, [
    'Konfirmasi_Infaq', 'Transaksi_Kas', 'Setoran_Hafalan',
    'Template_WA', 'Presensi', 'Raport_Meta'
  ]);
  var konfirmasiList = getSheetObjectsCached_(ss, 'Konfirmasi_Infaq').slice().reverse();
  var transaksiList = getSheetObjectsCached_(ss, 'Transaksi_Kas').slice().reverse();
  var hafalanList = getSheetObjectsCached_(ss, 'Setoran_Hafalan').slice().reverse();
  var templates = getSheetObjectsCached_(ss, 'Template_WA');
  var presensiList = getSheetObjectsCached_(ss, 'Presensi').slice().reverse();
  var raportList = getSheetObjectsCached_(ss, 'Raport_Meta');

  var totalMasuk = 0;
  var totalKeluar = 0;
  transaksiList.forEach(function (t) {
    var nom = parseNumberGas_(pickField_(t, ['nominal', 'Nominal', 'jumlah'], 0), 0);
    var jns = String(pickField_(t, ['jenis', 'Jenis', 'tipe'], '')).toLowerCase();
    if (jns.indexOf('keluar') !== -1 || jns === 'expense') totalKeluar += nom;
    else totalMasuk += nom;
  });

  var pendingCount = konfirmasiList.filter(function (k) {
    return String(pickField_(k, ['status', 'Status'], '')).toLowerCase() === 'pending';
  }).length;

  return {
    status: 'success',
    user: userPayload,
    summary: {
      saldoAkhir: totalMasuk - totalKeluar,
      totalPemasukan: totalMasuk,
      totalPengeluaran: totalKeluar,
      pemasukanBulanIni: totalMasuk,
      pengeluaranBulanIni: totalKeluar,
      pendingCount: pendingCount
    },
    santriList: santriList,
    childrenList: userPayload.daftarAnak || [],
    konfirmasiList: konfirmasiList,
    transaksiList: transaksiList,
    hafalanList: hafalanList,
    templates: templates,
    presensiList: presensiList,
    jadwalList: jadwalList,
    raportList: raportList,
    signatures: signatures
  };
}

function findSantriByIdOrName_(ss, idSantri, namaSantri) {
  var list = getSheetObjectsCached_(ss, 'Santri');
  for (var i = 0; i < list.length; i++) {
    var sid = String(pickField_(list[i], ['idSantri', 'ID_Santri', 'id'], ''));
    if (idSantri && sid === String(idSantri)) return list[i];
  }
  for (var j = 0; j < list.length; j++) {
    var sname = String(pickField_(list[j], ['namaSantri', 'Nama_Santri', 'nama'], '')).trim().toLowerCase();
    if (namaSantri && sname === String(namaSantri).trim().toLowerCase()) {
      return list[j];
    }
  }
  return null;
}

function handleSubmitKonfirmasi_(ss, body) {
  var sh = resolveSheet_(ss, 'Konfirmasi_Infaq');
  var santri = findSantriByIdOrName_(ss, body.idSantri, body.namaSantri);
  var b64 = body.buktiBase64 || body.imageBase64 || body.fileBase64 || '';
  var fileInfo = { buktiUrl: '', previewImageUrl: '' };
  if (b64) {
    fileInfo = saveBase64ToDrive_(b64, body.mimeType, body.fileName, DRIVE_FOLDER_BUKTI) || fileInfo;
  }

  var idKonf = 'KNF-' + Date.now();
  var nowIso = Utilities.formatDate(new Date(), TIMEZONE, "yyyy-MM-dd'T'HH:mm:ss");
  var noWa = body.noWa || (santri ? pickField_(santri, ['noWaWali', 'No_WA', 'noWa'], '') : '');
  writeRowByHeaders_(sh, -1, HEADERS_KONFIRMASI, {
    idKonfirmasi: idKonf,
    tanggalSubmit: nowIso,
    idSantri: body.idSantri || (santri ? pickField_(santri, ['idSantri', 'ID_Santri'], '') : ''),
    namaSantri: body.namaSantri || (santri ? pickField_(santri, ['namaSantri', 'Nama_Santri'], '-') : '-'),
    halaqoh: santri ? pickField_(santri, ['halaqoh', 'Halaqoh'], '-') : (body.halaqoh || '-'),
    namaWali: santri ? pickField_(santri, ['namaWali', 'Nama_Wali'], '-') : (body.namaWali || '-'),
    noWa: noWa ? ("'" + String(noWa).replace(/^'/, '')) : '',
    bulanInfaq: body.bulanInfaq || '',
    metodeTransfer: body.metodeTransfer || 'Transfer',
    nominal: parseNumberGas_(body.nominal, 0),
    catatanWali: body.catatanWali || '',
    buktiUrl: fileInfo.buktiUrl,
    previewImageUrl: fileInfo.previewImageUrl,
    status: 'Pending',
    catatanAdmin: '',
    waSent: false,
    waLink: '',
    verifiedAt: '',
    verifiedBy: ''
  });
  invalidateSheets_(ss, ['Konfirmasi_Infaq']);

  return {
    status: 'success',
    idKonfirmasi: idKonf,
    message: 'Konfirmasi infaq berhasil dikirim. Menunggu verifikasi Admin.'
  };
}

function handleVerifyKonfirmasi_(ss, action, body) {
  var sh = resolveSheet_(ss, 'Konfirmasi_Infaq');
  var rowIdx = findRowIndexById_(sh, body.idKonfirmasi, ['idKonfirmasi', 'ID_Konfirmasi', 'id']);
  if (rowIdx < 0) return { status: 'error', message: 'ID Konfirmasi tidak ditemukan.' };

  var target = readRowObjectByIndex_(sh, rowIdx);
  var tId = pickField_(target, ['idKonfirmasi', 'ID_Konfirmasi', 'id'], '');
  if (!tId) return { status: 'error', message: 'Data konfirmasi tidak ditemukan.' };

  var tNoWa = pickField_(target, ['noWa', 'No_WA', 'noWaWali'], '');
  var tNamaWali = pickField_(target, ['namaWali', 'Nama_Wali', 'wali'], 'Wali Santri');
  var tNamaSantri = pickField_(target, ['namaSantri', 'Nama_Santri', 'santri'], '-');
  var tIdSantri = pickField_(target, ['idSantri', 'ID_Santri'], '');
  var tBulan = pickField_(target, ['bulanInfaq', 'Bulan_Infaq', 'bulan'], '-');
  var tNominal = parseNumberGas_(pickField_(target, ['nominal', 'Nominal', 'jumlah'], 0), 0);
  var tMetode = pickField_(target, ['metodeTransfer', 'Metode_Transfer', 'metode'], 'Transfer');
  var tPrevStatus = String(pickField_(target, ['status', 'Status'], 'Pending')).toLowerCase();

  var rawDecision = String(body.decision || body.status || body.keputusan || '').toLowerCase();
  var decision = 'Approved';
  if (action.toLowerCase().indexOf('reject') !== -1 || rawDecision.indexOf('reject') !== -1 || rawDecision.indexOf('tolak') !== -1) {
    decision = 'Rejected';
  }

  var nowIso = Utilities.formatDate(new Date(), TIMEZONE, "yyyy-MM-dd'T'HH:mm:ss");
  var todayStr = Utilities.formatDate(new Date(), TIMEZONE, 'yyyy-MM-dd');
  var catatanAdmin = body.catatanAdmin || '';
  var waLink = '';

  if (decision === 'Approved') {
    waLink = buildKwitansiWaLink_(ss, {
      noWa: tNoWa,
      namaWali: tNamaWali,
      namaSantri: tNamaSantri,
      bulanInfaq: tBulan,
      nominal: tNominal,
      tanggal: todayStr
    });
    if (tPrevStatus !== 'approved') {
      var shKas = resolveSheet_(ss, 'Transaksi_Kas');
      writeRowByHeaders_(shKas, -1, HEADERS_TRANSAKSI, {
        idTransaksi: 'TRX-' + Date.now(),
        tanggal: todayStr,
        jenis: 'Pemasukan',
        kategori: 'Infaq Bulanan Santri',
        idSantri: tIdSantri,
        namaSantri: tNamaSantri,
        bulanInfaq: tBulan,
        nominal: tNominal,
        keterangan: 'Verifikasi konfirmasi ' + tId + (tBulan ? ' (' + tBulan + ')' : ''),
        metode: tMetode,
        noWa: tNoWa,
        waLink: waLink,
        waSent: false,
        petugas: body.adminName || 'Admin'
      });
    }
  } else {
    var rejectTpl = getTemplateText_(
      ss,
      'penolakan_infaq',
      "Assalamu'alaikum Bapak/Ibu {nama_wali}.\\nMohon maaf konfirmasi infaq Ananda {nama_santri} ({bulan}) belum dapat disetujui. Catatan: {catatan_admin}. Silakan kirim ulang melalui portal RTAJ."
    );
    var msgReject = rejectTpl
      .replace(/\\{nama_wali\\}/gi, tNamaWali)
      .replace(/\\{nama_santri\\}/gi, tNamaSantri)
      .replace(/\\{bulan\\}/gi, tBulan)
      .replace(/\\{catatan_admin\\}/gi, catatanAdmin || 'Mohon periksa kembali bukti transfer');
    waLink = buildWaLink_(tNoWa, msgReject);
  }

  target.status = decision;
  target.catatanAdmin = catatanAdmin;
  target.waLink = waLink;
  target.verifiedAt = nowIso;
  target.verifiedBy = body.adminName || 'Admin';
  writeRowByHeaders_(sh, rowIdx, HEADERS_KONFIRMASI, target);
  invalidateSheets_(ss, ['Konfirmasi_Infaq', 'Transaksi_Kas']);

  return {
    status: 'success',
    waLink: waLink,
    message: decision === 'Approved' ? 'Pembayaran disetujui & masuk buku kas.' : 'Konfirmasi pembayaran ditolak.'
  };
}

function handleUpdateKonfirmasi_(ss, body) {
  var sh = resolveSheet_(ss, 'Konfirmasi_Infaq');
  var rowIdx = findRowIndexById_(sh, body.idKonfirmasi, ['idKonfirmasi', 'ID_Konfirmasi', 'id']);
  if (rowIdx < 0) return { status: 'error', message: 'ID Konfirmasi tidak ditemukan.' };

  var existing = readRowObjectByIndex_(sh, rowIdx);
  var b64 = body.buktiBase64 || body.imageBase64 || body.fileBase64 || '';
  if (b64) {
    var uploaded = saveBase64ToDrive_(b64, body.mimeType, body.fileName, DRIVE_FOLDER_BUKTI);
    if (uploaded) {
      existing.buktiUrl = uploaded.buktiUrl;
      existing.previewImageUrl = uploaded.previewImageUrl;
    }
  }
  if (body.bulanInfaq !== undefined) existing.bulanInfaq = body.bulanInfaq;
  if (body.metodeTransfer !== undefined) existing.metodeTransfer = body.metodeTransfer;
  if (body.nominal !== undefined) existing.nominal = parseNumberGas_(body.nominal, 0);
  if (body.catatanWali !== undefined) existing.catatanWali = body.catatanWali;
  if (body.catatanAdmin !== undefined) existing.catatanAdmin = body.catatanAdmin;
  if (body.status !== undefined) existing.status = body.status;

  writeRowByHeaders_(sh, rowIdx, HEADERS_KONFIRMASI, existing);
  invalidateSheets_(ss, ['Konfirmasi_Infaq']);
  return { status: 'success', message: 'Data konfirmasi berhasil diperbarui.' };
}

function handleSubmitTransaksi_(ss, body) {
  var sh = resolveSheet_(ss, 'Transaksi_Kas');
  var santri = findSantriByIdOrName_(ss, body.idSantri, body.namaSantri);
  var idTrx = 'TRX-' + Date.now();
  var tanggal = body.tanggal || Utilities.formatDate(new Date(), TIMEZONE, 'yyyy-MM-dd');
  var jenis = body.jenis || 'Pemasukan';
  var noWa = santri ? pickField_(santri, ['noWaWali', 'No_WA', 'noWa'], '') : (body.noWa || '');
  var nomVal = parseNumberGas_(body.nominal, 0);
  var waLink = '';
  if (jenis === 'Pemasukan' && noWa) {
    waLink = buildKwitansiWaLink_(ss, {
      noWa: noWa,
      namaWali: santri ? pickField_(santri, ['namaWali', 'Nama_Wali'], 'Wali Santri') : 'Wali Santri',
      namaSantri: body.namaSantri || (santri ? pickField_(santri, ['namaSantri', 'Nama_Santri'], '-') : '-'),
      bulanInfaq: body.bulanInfaq || '-',
      nominal: nomVal,
      tanggal: tanggal
    });
  }

  writeRowByHeaders_(sh, -1, HEADERS_TRANSAKSI, {
    idTransaksi: idTrx,
    tanggal: tanggal,
    jenis: jenis,
    kategori: body.kategori || 'Infaq Bulanan Santri',
    idSantri: body.idSantri || (santri ? pickField_(santri, ['idSantri', 'ID_Santri'], '') : ''),
    namaSantri: body.namaSantri || (santri ? pickField_(santri, ['namaSantri', 'Nama_Santri'], '') : ''),
    bulanInfaq: body.bulanInfaq || '',
    nominal: nomVal,
    keterangan: body.keterangan || '',
    metode: body.metode || 'Tunai',
    noWa: noWa,
    waLink: waLink,
    waSent: false,
    petugas: body.petugas || 'Admin'
  });
  invalidateSheets_(ss, ['Transaksi_Kas']);

  return {
    status: 'success',
    idTransaksi: idTrx,
    waLink: waLink,
    message: 'Transaksi kas berhasil dicatat.'
  };
}

function handleUpdateTransaksi_(ss, body) {
  var sh = resolveSheet_(ss, 'Transaksi_Kas');
  var rowIdx = findRowIndexById_(sh, body.idTransaksi, ['idTransaksi', 'ID_Transaksi', 'id']);
  if (rowIdx < 0) return { status: 'error', message: 'ID Transaksi tidak ditemukan.' };
  var existing = readRowObjectByIndex_(sh, rowIdx);
  var santri = findSantriByIdOrName_(ss, body.idSantri, body.namaSantri);

  if (body.tanggal) existing.tanggal = body.tanggal;
  if (body.jenis) existing.jenis = body.jenis;
  if (body.kategori) existing.kategori = body.kategori;
  if (body.idSantri !== undefined) existing.idSantri = body.idSantri;
  if (body.namaSantri !== undefined) existing.namaSantri = body.namaSantri;
  else if (santri) existing.namaSantri = pickField_(santri, ['namaSantri', 'Nama_Santri'], '');
  if (body.bulanInfaq !== undefined) existing.bulanInfaq = body.bulanInfaq;
  if (body.nominal !== undefined) existing.nominal = parseNumberGas_(body.nominal, 0);
  if (body.metode) existing.metode = body.metode;
  if (body.keterangan !== undefined) existing.keterangan = body.keterangan;
  if (body.petugas) existing.petugas = body.petugas;

  writeRowByHeaders_(sh, rowIdx, HEADERS_TRANSAKSI, existing);
  invalidateSheets_(ss, ['Transaksi_Kas']);
  return { status: 'success', message: 'Transaksi kas diperbarui.' };
}

function handleSubmitHafalan_(ss, body) {
  var sh = resolveSheet_(ss, 'Setoran_Hafalan');
  var santri = findSantriByIdOrName_(ss, body.idSantri, body.namaSantri);
  var idSetoran = 'HFL-' + Date.now();
  var noWaWali = santri ? pickField_(santri, ['noWaWali', 'No_WA', 'noWa'], '') : (body.noWaWali || '');
  var namaSantriVal = body.namaSantri || (santri ? pickField_(santri, ['namaSantri', 'Nama_Santri'], '-') : '-');
  var waLink = buildHafalanWaLink_(ss, {
    noWaWali: noWaWali,
    namaSantri: namaSantriVal,
    jenisSetoran: body.jenisSetoran,
    juz: body.juz,
    namaSurat: body.namaSurat,
    ayatDari: body.ayatDari,
    ayatSampai: body.ayatSampai,
    jilid: body.jilid,
    halamanAwal: body.halamanAwal,
    halamanAkhir: body.halamanAkhir,
    nilai: body.nilai,
    predikat: body.predikat,
    catatanMusyrif: body.catatanMusyrif
  });

  writeRowByHeaders_(sh, -1, HEADERS_HAFALAN, {
    idSetoran: idSetoran,
    tanggal: body.tanggal || Utilities.formatDate(new Date(), TIMEZONE, 'yyyy-MM-dd'),
    idSantri: body.idSantri || (santri ? pickField_(santri, ['idSantri', 'ID_Santri'], '') : ''),
    namaSantri: namaSantriVal,
    halaqoh: body.halaqoh || (santri ? pickField_(santri, ['halaqoh', 'Halaqoh'], '-') : '-'),
    musyrif: body.musyrif || (santri ? pickField_(santri, ['musyrif', 'Musyrif'], '-') : '-'),
    jenisSetoran: body.jenisSetoran || 'Ziyadah',
    juz: Number(body.juz || 30),
    namaSurat: body.namaSurat || '-',
    suratAkhir: body.suratAkhir || body.namaSurat || '-',
    ayatDari: Number(body.ayatDari || 1),
    ayatSampai: Number(body.ayatSampai || 1),
    halaman: body.halaman || '-',
    program: body.program || (santri ? pickField_(santri, ['program', 'Program'], '') : ''),
    jilid: body.jilid || '',
    halamanAwal: body.halamanAwal !== undefined ? Number(body.halamanAwal) : Number(body.ayatDari || 1),
    halamanAkhir: body.halamanAkhir !== undefined ? Number(body.halamanAkhir) : Number(body.ayatSampai || 1),
    nilai: body.nilai !== undefined ? body.nilai : '',
    keterangan: body.keterangan || 'Disetorkan',
    predikat: body.predikat || 'Jayyid',
    catatanMusyrif: body.catatanMusyrif || '',
    noWaWali: noWaWali,
    waLink: waLink,
    waSent: false
  });
  invalidateSheets_(ss, ['Setoran_Hafalan']);

  return {
    status: 'success',
    idSetoran: idSetoran,
    waLink: waLink,
    message: 'Setoran hafalan berhasil disimpan.'
  };
}

function handleUpdateHafalan_(ss, body) {
  var sh = resolveSheet_(ss, 'Setoran_Hafalan');
  var rowIdx = findRowIndexById_(sh, body.idSetoran, ['idSetoran', 'ID_Setoran', 'id']);
  if (rowIdx < 0) return { status: 'error', message: 'ID Setoran tidak ditemukan.' };
  var existing = readRowObjectByIndex_(sh, rowIdx);
  var merged = Object.assign({}, existing, body);
  merged.waLink = buildHafalanWaLink_(ss, merged);
  writeRowByHeaders_(sh, rowIdx, HEADERS_HAFALAN, merged);
  invalidateSheets_(ss, ['Setoran_Hafalan']);
  return { status: 'success', message: 'Setoran hafalan diperbarui.' };
}

function mergeCommaTokens_(existingStr, addStr) {
  var seen = {};
  var out = [];
  [existingStr, addStr].forEach(function (src) {
    String(src || '').split(/[,;]+/).forEach(function (part) {
      var clean = part.trim();
      if (!clean || clean === '-') return;
      var low = clean.toLowerCase();
      if (!seen[low]) {
        seen[low] = true;
        out.push(clean);
      }
    });
  });
  return out.length > 0 ? out.join(', ') : '-';
}

// Sinkronisasi cepat 1 baris Santri -> Sheet Users (dipakai oleh CRUD Portal & Trigger onEdit Sheet)
function syncSingleSantriRowToUsers_(ss, santriRow) {
  if (!santriRow) return;
  var shUsers = ensureUsersReady_(ss);
  var lastRow = shUsers.getLastRow();
  var lastCol = Math.max(1, shUsers.getLastColumn());
  var headers = shUsers.getRange(1, 1, 1, lastCol).getValues()[0];
  var normHeaders = headers.map(normalizeKey_);

  var colId = normHeaders.indexOf('iduser');
  var colUser = normHeaders.indexOf('username');
  var colNoWa = normHeaders.indexOf('nowa');
  var usersValues = lastRow >= 2 ? shUsers.getRange(2, 1, lastRow - 1, lastCol).getValues() : [];

  var findUserRowIdx = function (targetId, targetUsernameLower, targetPhone) {
    for (var i = 0; i < usersValues.length; i++) {
      var r = usersValues[i];
      var rId = colId >= 0 ? String(r[colId] || '').trim() : '';
      var rU = colUser >= 0 ? String(r[colUser] || '').replace(/^'/, '').trim().toLowerCase() : '';
      var rWa = colNoWa >= 0 ? normalizePhoneDigits_(r[colNoWa]) : '';
      if (targetId && rId === targetId) return i + 2;
      if (targetUsernameLower && rU === targetUsernameLower) return i + 2;
      if (targetPhone && (rWa === targetPhone || normalizePhoneDigits_(rU) === targetPhone)) return i + 2;
    }
    return -1;
  };

  var nowIso = new Date().toISOString();
  var halaqoh = String(pickField_(santriRow, ['halaqoh', 'Halaqoh', 'kelompok'], '-')).trim() || '-';

  // 1. Upsert akun Wali_Santri berdasarkan No WA Wali
  var rawWa = String(pickField_(santriRow, ['noWaWali', 'No_WA', 'No_WA_Wali', 'noWa', 'waWali', 'telepon'], '')).replace(/^'/, '').trim();
  var phone = normalizePhoneDigits_(rawWa);
  if (phone) {
    var waliId = 'WALI-' + phone;
    var namaWali = String(pickField_(santriRow, ['namaWali', 'Nama_Wali', 'wali'], '')).trim();
    var tgl = normalizeDdmmyyyy_(pickField_(santriRow, ['tanggalLahir', 'Tanggal_Lahir', 'tglLahir', 'dob'], ''));
    var waliRowIdx = findUserRowIdx(waliId, phone.toLowerCase(), phone);
    if (waliRowIdx > 0) {
      var existingWali = readRowObjectByIndex_(shUsers, waliRowIdx);
      existingWali.idUser = existingWali.idUser || waliId;
      existingWali.username = "'" + phone;
      if (tgl) existingWali.password = "'" + tgl;
      else if (existingWali.password) existingWali.password = "'" + String(existingWali.password).replace(/^'/, '');
      if (namaWali && namaWali !== '-') existingWali.nama = namaWali;
      existingWali.role = 'Wali_Santri';
      existingWali.noWa = "'" + rawWa;
      existingWali.halaqoh = mergeCommaTokens_(existingWali.halaqoh, halaqoh);
      existingWali.updatedAt = nowIso;
      writeRowByHeaders_(shUsers, waliRowIdx, HEADERS_USERS, existingWali);
    } else {
      writeRowByHeaders_(shUsers, -1, HEADERS_USERS, {
        idUser: waliId,
        username: "'" + phone,
        password: "'" + (tgl || '01012015'),
        nama: (namaWali && namaWali !== '-') ? namaWali : 'Wali Santri',
        role: 'Wali_Santri',
        noWa: "'" + rawWa,
        halaqoh: halaqoh,
        updatedAt: nowIso
      });
    }
  }

  // 2. Upsert akun Pengajar / Musyrif berdasarkan nama Musyrif
  var musyrif = String(pickField_(santriRow, ['musyrif', 'Musyrif', 'pengajar', 'ustadz'], '')).trim();
  if (musyrif && musyrif !== '-') {
    var mKey = musyrif.toLowerCase().replace(/\\s+/g, '.').replace(/[^a-z0-9.]/g, '');
    if (mKey) {
      var musId = 'MUS-' + mKey;
      var musRowIdx = findUserRowIdx(musId, mKey, '');
      if (musRowIdx > 0) {
        var existingMus = readRowObjectByIndex_(shUsers, musRowIdx);
        existingMus.nama = musyrif;
        existingMus.role = 'Pengajar';
        existingMus.halaqoh = mergeCommaTokens_(existingMus.halaqoh, halaqoh);
        existingMus.updatedAt = nowIso;
        writeRowByHeaders_(shUsers, musRowIdx, HEADERS_USERS, existingMus);
      } else {
        writeRowByHeaders_(shUsers, -1, HEADERS_USERS, {
          idUser: musId,
          username: mKey,
          password: 'rtaj123',
          nama: musyrif,
          role: 'Pengajar',
          noWa: '',
          halaqoh: halaqoh,
          updatedAt: nowIso
        });
      }
    }
  }

  invalidateSheets_(ss, ['Users']);
}

function handleCrudSantri_(ss, action, body) {
  var sh = resolveSheet_(ss, 'Santri');
  var mode = String(body.mode || body.operation || body.subAction || '').toLowerCase();
  if (!mode) {
    if (action.toLowerCase().indexOf('delete') !== -1 || action.toLowerCase().indexOf('hapus') !== -1) mode = 'delete';
    else if (action.toLowerCase().indexOf('update') !== -1 || action.toLowerCase().indexOf('edit') !== -1) mode = 'update';
    else mode = 'create';
  }

  if (mode === 'delete') {
    var delRes = handleDeleteById_(ss, 'Santri', body.idSantri, ['idSantri', 'ID_Santri', 'id'], 'Data santri');
    if (delRes.status === 'success') {
      ensureTargetSheet_(ss, 'Users', HEADERS_USERS);
      handleSyncRoles_(ss);
    }
    return delRes;
  }

  var idSantri = body.idSantri || ('STR-' + Date.now());
  var rawWa = String(body.noWaWali || body.noWa || '').replace(/^'/, '').trim();
  var tglStr = normalizeDdmmyyyy_(body.tanggalLahir);
  var payload = {
    idSantri: idSantri,
    namaSantri: String(body.namaSantri || '').trim(),
    halaqoh: String(body.halaqoh || '-').trim(),
    musyrif: String(body.musyrif || '-').trim(),
    namaWali: String(body.namaWali || '-').trim(),
    noWaWali: rawWa ? ("'" + rawWa) : '',
    tanggalLahir: tglStr ? ("'" + tglStr) : '',
    nominalInfaq: parseNumberGas_(body.nominalInfaq, 0),
    statusAktif: body.statusAktif || 'Aktif',
    kelas: body.kelas || body.program || '',
    program: body.program || body.kelas || '',
    catatan: body.catatan || ''
  };

  if (mode === 'update') {
    var rowIdx = findRowIndexById_(sh, idSantri, ['idSantri', 'ID_Santri', 'id']);
    if (rowIdx < 0) return { status: 'error', message: 'ID Santri tidak ditemukan.' };
    var existingSantri = readRowObjectByIndex_(sh, rowIdx);
    var mergedSantri = Object.assign({}, existingSantri, payload);
    writeRowByHeaders_(sh, rowIdx, HEADERS_SANTRI, mergedSantri);
    invalidateSheets_(ss, ['Santri']);
    syncSingleSantriRowToUsers_(ss, mergedSantri);
    return { status: 'success', idSantri: idSantri, message: 'Data santri & akun Users berhasil diperbarui.' };
  }

  writeRowByHeaders_(sh, -1, HEADERS_SANTRI, payload);
  invalidateSheets_(ss, ['Santri']);
  syncSingleSantriRowToUsers_(ss, payload);
  return { status: 'success', idSantri: idSantri, message: 'Santri baru & akun Users otomatis ditambahkan.' };
}

// =========================================================================
// TRIGGER OTOMATIS GOOGLE SHEETS: Edit / Paste di Sheet Santri -> Update Users
// =========================================================================

function isSantriSheet_(ss, sheet) {
  if (!sheet) return false;
  var name = sheet.getName();
  var aliases = SHEET_ALIASES.Santri || ['Santri'];
  var nameNorm = normalizeKey_(name);
  for (var i = 0; i < aliases.length; i++) {
    if (normalizeKey_(aliases[i]) === nameNorm) return true;
  }
  if (sheet.getLastRow() >= 1 && sheet.getLastColumn() >= 3) {
    var hdrs = sheet.getRange(1, 1, 1, Math.min(15, sheet.getLastColumn())).getValues()[0].map(normalizeKey_);
    if (hdrs.indexOf('idsantri') !== -1 && hdrs.indexOf('namasantri') !== -1) return true;
  }
  return false;
}

function onEdit(e) {
  try {
    if (!e || !e.range) return;
    var sh = e.range.getSheet();
    var ss = e.source || SpreadsheetApp.getActiveSpreadsheet();
    if (!isSantriSheet_(ss, sh)) return;
    invalidateSheets_(ss, ['Santri']);

    var startRow = e.range.getRow();
    var numRows = e.range.getNumRows();
    if (startRow + numRows - 1 < 2) return;

    if (numRows > 1) {
      ensureTargetSheet_(ss, 'Users', HEADERS_USERS);
      handleSyncRoles_(ss);
      return;
    }
    var rowObj = readRowObjectByIndex_(sh, startRow);
    var hasNama = String(pickField_(rowObj, ['namaSantri', 'Nama_Santri', 'nama'], '')).trim();
    var hasWa = String(pickField_(rowObj, ['noWaWali', 'No_WA', 'noWa', 'waWali'], '')).trim();
    var hasMusyrif = String(pickField_(rowObj, ['musyrif', 'Musyrif', 'pengajar'], '')).trim();
    if (hasNama || hasWa || (hasMusyrif && hasMusyrif !== '-')) {
      syncSingleSantriRowToUsers_(ss, rowObj);
    }
  } catch (err) {
    // Abaikan error trigger agar tidak mengganggu input spreadsheet
  }
}

function onSpreadsheetChange(e) {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    invalidateSheets_(ss, ['Santri']);
    if (e && (e.changeType === 'INSERT_ROW' || e.changeType === 'REMOVE_ROW' || e.changeType === 'EDIT')) {
      ensureTargetSheet_(ss, 'Users', HEADERS_USERS);
      handleSyncRoles_(ss);
    }
  } catch (err) {}
}

function aktifkanAutoSyncTrigger() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var triggers = ScriptApp.getProjectTriggers();
  triggers.forEach(function (t) {
    if (t.getHandlerFunction() === 'onSpreadsheetChange') {
      ScriptApp.deleteTrigger(t);
    }
  });
  ScriptApp.newTrigger('onSpreadsheetChange')
    .forSpreadsheet(ss)
    .onChange()
    .create();
}

function handleSyncRoles_(ss) {
  var shUsers = resolveSheet_(ss, 'Users');
  var santriList = sheetToObjects_(resolveSheet_(ss, 'Santri'));
  var existingUsers = sheetToObjects_(shUsers);

  var preservedAdmins = [];
  var existingPengajarPass = {};
  var existingUserKeys = {};

  existingUsers.forEach(function (u) {
    var role = normalizeRoleGas_(pickField_(u, ['role', 'Role', 'hakAkses'], 'Wali_Santri'));
    var uname = String(pickField_(u, ['username', 'Username', 'user', 'noWa'], '')).trim();
    var key = uname.toLowerCase();
    if (key) existingUserKeys[key] = true;
    if (role === 'Admin') {
      preservedAdmins.push({
        idUser: String(pickField_(u, ['idUser', 'ID_User', 'id'], 'USR-ADMIN')),
        username: uname || 'admin',
        password: String(pickField_(u, ['password', 'Password', 'pass'], 'admin123')),
        nama: String(pickField_(u, ['nama', 'Nama', 'namaLengkap'], 'Administrator RTAJ')),
        role: 'Admin',
        noWa: String(pickField_(u, ['noWa', 'No_WA'], '')),
        halaqoh: String(pickField_(u, ['halaqoh', 'Halaqoh'], '-')),
        updatedAt: new Date().toISOString()
      });
    } else if (role === 'Pengajar' && key) {
      existingPengajarPass[key] = String(pickField_(u, ['password', 'Password', 'pass'], 'rtaj123'));
    }
  });

  if (preservedAdmins.length === 0) {
    preservedAdmins.push({
      idUser: 'USR-ADMIN-1',
      username: 'admin',
      password: 'admin123',
      nama: 'Administrator RTAJ',
      role: 'Admin',
      noWa: '',
      halaqoh: '-',
      updatedAt: new Date().toISOString()
    });
  }

  var musyrifMap = {};
  var musyrifHalaqohs = {};
  var waliMap = {};

  santriList.forEach(function (s) {
    var musyrif = String(pickField_(s, ['musyrif', 'Musyrif', 'pengajar', 'ustadz'], '')).trim();
    var halaqoh = String(pickField_(s, ['halaqoh', 'Halaqoh', 'kelompok'], '')).trim();
    if (musyrif && musyrif !== '-') {
      var mKey = musyrif.toLowerCase().replace(/\\s+/g, '.').replace(/[^a-z0-9.]/g, '');
      if (halaqoh && halaqoh !== '-') {
        if (!musyrifHalaqohs[mKey]) musyrifHalaqohs[mKey] = [];
        if (musyrifHalaqohs[mKey].indexOf(halaqoh) === -1) {
          musyrifHalaqohs[mKey].push(halaqoh);
        }
      }
      if (!musyrifMap[mKey]) {
        musyrifMap[mKey] = {
          idUser: 'MUS-' + mKey,
          username: mKey,
          password: existingPengajarPass[mKey] || 'rtaj123',
          nama: musyrif,
          role: 'Pengajar',
          noWa: '',
          halaqoh: halaqoh || '-',
          updatedAt: new Date().toISOString()
        };
      } else if (musyrifHalaqohs[mKey] && musyrifHalaqohs[mKey].length > 0) {
        musyrifMap[mKey].halaqoh = musyrifHalaqohs[mKey].join(', ');
      }
    }

    var rawPhone = String(pickField_(s, ['noWaWali', 'No_WA', 'No_WA_Wali', 'noWa', 'telepon'], '')).trim();
    var phone = normalizePhoneDigits_(rawPhone);
    if (phone) {
      if (!waliMap[phone]) {
        var tgl = normalizeDdmmyyyy_(pickField_(s, ['tanggalLahir', 'Tanggal_Lahir', 'tglLahir', 'dob'], '')) || '01012015';
        waliMap[phone] = {
          idUser: 'WALI-' + phone,
          username: "'" + phone,
          password: "'" + tgl,
          nama: String(pickField_(s, ['namaWali', 'Nama_Wali', 'wali'], 'Wali Santri')),
          role: 'Wali_Santri',
          noWa: "'" + (rawPhone || phone).replace(/^'/, ''),
          halaqoh: halaqoh || '-',
          updatedAt: new Date().toISOString()
        };
      }
    }
  });

  var finalUsers = [].concat(preservedAdmins);
  var addedCount = 0;
  var updatedCount = 0;

  Object.keys(musyrifMap).forEach(function (k) {
    var rec = musyrifMap[k];
    if (existingUserKeys[rec.username.toLowerCase()]) updatedCount++;
    else addedCount++;
    finalUsers.push(rec);
  });

  Object.keys(waliMap).forEach(function (k) {
    var rec = waliMap[k];
    var cleanU = String(rec.username).replace(/^'/, '').toLowerCase();
    if (existingUserKeys[cleanU]) updatedCount++;
    else addedCount++;
    finalUsers.push(rec);
  });

  if (shUsers.getLastRow() > 1) {
    shUsers.deleteRows(2, shUsers.getLastRow() - 1);
  }
  if (finalUsers.length > 0) {
    var rowsMatrix = finalUsers.map(function (u) {
      return [
        u.idUser || '', u.username || '', u.password || '', u.nama || '',
        u.role || 'Wali_Santri', u.noWa || '', u.halaqoh || '-', u.updatedAt || ''
      ];
    });
    shUsers.getRange(2, 1, rowsMatrix.length, HEADERS_USERS.length).setValues(rowsMatrix);
  }
  invalidateSheets_(ss, ['Users']);

  return {
    status: 'success',
    totalPengajar: Object.keys(musyrifMap).length,
    totalWali: Object.keys(waliMap).length,
    addedCount: addedCount,
    updatedCount: updatedCount,
    message: 'Sinkronisasi role selesai.'
  };
}

function handleMarkWaSent_(ss, body) {
  var sheetName = null;
  var idVal = null;
  var idAliases = ['id'];
  if (body.idKonfirmasi) {
    sheetName = 'Konfirmasi_Infaq';
    idVal = body.idKonfirmasi;
    idAliases = ['idKonfirmasi', 'ID_Konfirmasi', 'id'];
  } else if (body.idTransaksi) {
    sheetName = 'Transaksi_Kas';
    idVal = body.idTransaksi;
    idAliases = ['idTransaksi', 'ID_Transaksi', 'id'];
  } else if (body.idSetoran) {
    sheetName = 'Setoran_Hafalan';
    idVal = body.idSetoran;
    idAliases = ['idSetoran', 'ID_Setoran', 'id'];
  }
  if (!sheetName || !idVal) return { status: 'error', message: 'ID target tidak ditemukan.' };

  var sh = resolveSheet_(ss, sheetName);
  var rowIdx = findRowIndexById_(sh, idVal, idAliases);
  if (rowIdx < 0) return { status: 'error', message: 'Data target tidak ditemukan.' };
  var obj = readRowObjectByIndex_(sh, rowIdx);
  obj.waSent = true;
  writeRowByHeaders_(sh, rowIdx, null, obj);
  invalidateSheets_(ss, [sheetName]);
  return { status: 'success', message: 'Status WA tercatat terkirim.' };
}

function handleSaveTemplates_(ss, body) {
  var sh = resolveSheet_(ss, 'Template_WA');
  var list = Array.isArray(body.templates) ? body.templates : [];
  if (sh.getLastRow() > 1) {
    sh.deleteRows(2, sh.getLastRow() - 1);
  }
  if (list.length > 0) {
    var matrix = list.map(function (t) {
      return [t.idTemplate || '', t.kode || '', t.nama || '', t.isi || '', t.keterangan || ''];
    });
    sh.getRange(2, 1, matrix.length, HEADERS_TEMPLATE.length).setValues(matrix);
  }
  invalidateSheets_(ss, ['Template_WA']);
  return { status: 'success', message: 'Template WhatsApp disimpan.' };
}

function handleDeleteById_(ss, canonicalName, idVal, idAliases, label) {
  var sh = resolveSheet_(ss, canonicalName);
  var rowIdx = findRowIndexById_(sh, idVal, idAliases);
  if (rowIdx < 0) return { status: 'error', message: label + ' tidak ditemukan.' };
  sh.deleteRow(rowIdx);
  invalidateSheets_(ss, [canonicalName]);
  return { status: 'success', message: label + ' berhasil dihapus.' };
}

// =========================================================================
// EKSTENSI TERPADU: Presensi | Jadwal_Halaqoh | Raport_Meta | Signatures
// =========================================================================

function getSignaturesAndJadwal_(ss) {
  var sigRows = getSheetObjectsCached_(ss, 'Signatures');
  var signatures = { musyrifSignatures: {} };
  sigRows.forEach(function (r) {
    var k = pickField_(r, ['key', 'Key'], '');
    var v = pickField_(r, ['value', 'Value'], '');
    if (k === 'ketuaSignatureUrl') signatures.ketuaSignatureUrl = v;
    else if (k === 'stempelUrl') signatures.stempelUrl = v;
    else if (k === 'keuanganSignatureUrl') signatures.keuanganSignatureUrl = v;
    else if (k === 'musyrifSignatures' && v) {
      try { signatures.musyrifSignatures = JSON.parse(v); } catch (e) {}
    }
  });
  return {
    jadwalList: getSheetObjectsCached_(ss, 'Jadwal_Halaqoh'),
    signatures: signatures
  };
}

function storeSignatureValueSafe_(value, labelName) {
  var str = String(value || '');
  if (str.indexOf('data:image/') === 0 && str.length > 45000) {
    var uploaded = saveBase64ToDrive_(str, 'image/png', labelName + '_' + Date.now() + '.png', DRIVE_FOLDER_TTD);
    if (uploaded && uploaded.previewImageUrl) return uploaded.previewImageUrl;
  }
  return str;
}

function handleRtajExtendedAction_(ss, action, body) {
  if (action === 'submitPresensiBatch' || action === 'submitPresensi' || action === 'inputPresensi') {
    var sh = ensureTargetSheet_(ss, 'Presensi', HEADERS_PRESENSI);
    var records = body.records || [];
    var existingIndexMap = {};
    var lastRowP = sh.getLastRow();
    if (lastRowP >= 2) {
      var headersP = sh.getRange(1, 1, 1, Math.min(6, sh.getLastColumn())).getValues()[0].map(normalizeKey_);
      var tglIdx = headersP.indexOf('tanggal') !== -1 ? headersP.indexOf('tanggal') : 1;
      var santriIdx = headersP.indexOf('idsantri') !== -1 ? headersP.indexOf('idsantri') : 2;
      var keysCols = sh.getRange(2, 1, lastRowP - 1, Math.max(tglIdx, santriIdx) + 1).getValues();
      for (var k = 0; k < keysCols.length; k++) {
        var tglVal = formatCellValue_(keysCols[k][tglIdx], 'tanggal');
        var sIdVal = String(keysCols[k][santriIdx] || '');
        if (tglVal || sIdVal) {
          existingIndexMap[tglVal + '|' + sIdVal] = k + 2;
        }
      }
    }

    var appendRows = [];
    records.forEach(function (r, idx) {
      var lookupKey = String(r.tanggal || '') + '|' + String(r.idSantri || '');
      var foundRow = existingIndexMap[lookupKey] || -1;
      var rowObj = {
        idPresensi: r.idPresensi || ('PRS-' + Date.now() + '-' + (idx + 1)),
        tanggal: r.tanggal,
        idSantri: r.idSantri,
        namaSantri: r.namaSantri,
        halaqoh: r.halaqoh,
        program: r.program || '',
        musyrif: r.musyrif,
        status: r.status,
        jpl: Number(r.jpl || 1),
        catatan: r.catatan || ''
      };
      if (foundRow > 0) {
        writeRowByHeaders_(sh, foundRow, HEADERS_PRESENSI, rowObj);
      } else {
        appendRows.push([
          rowObj.idPresensi, rowObj.tanggal, rowObj.idSantri, rowObj.namaSantri,
          rowObj.halaqoh, rowObj.program, rowObj.musyrif, rowObj.status, rowObj.jpl, rowObj.catatan
        ]);
      }
    });
    if (appendRows.length > 0) {
      var startRow = Math.max(2, sh.getLastRow() + 1);
      sh.getRange(startRow, 1, appendRows.length, HEADERS_PRESENSI.length).setValues(appendRows);
    }
    invalidateSheets_(ss, ['Presensi']);
    return { status: 'success', message: records.length + ' presensi tersimpan.' };
  }

  if (action === 'updatePresensi' || action === 'editPresensi' || action === 'deletePresensi' || action === 'hapusPresensi') {
    var shP = ensureTargetSheet_(ss, 'Presensi', HEADERS_PRESENSI);
    var rowP = findRowIndexById_(shP, body.idPresensi, ['idPresensi', 'ID_Presensi', 'id']);
    if (rowP < 0) return { status: 'error', message: 'ID Presensi tidak ditemukan.' };
    if (action === 'deletePresensi' || action === 'hapusPresensi') {
      shP.deleteRow(rowP);
      invalidateSheets_(ss, ['Presensi']);
      return { status: 'success', message: 'Presensi dihapus.' };
    }
    writeRowByHeaders_(shP, rowP, HEADERS_PRESENSI, {
      idPresensi: body.idPresensi,
      tanggal: body.tanggal,
      idSantri: body.idSantri,
      namaSantri: body.namaSantri,
      halaqoh: body.halaqoh,
      program: body.program || '',
      musyrif: body.musyrif,
      status: body.status,
      jpl: Number(body.jpl || 1),
      catatan: body.catatan || ''
    });
    invalidateSheets_(ss, ['Presensi']);
    return { status: 'success', message: 'Presensi diperbarui.' };
  }

  if (action === 'saveJadwalHalaqoh' || action === 'deleteJadwalHalaqoh' || action === 'saveJadwal' || action === 'deleteJadwal' || action === 'crudJadwal') {
    var shJ = ensureTargetSheet_(ss, 'Jadwal_Halaqoh', HEADERS_JADWAL);
    if (body.mode === 'reset' && Array.isArray(body.jadwalList)) {
      if (shJ.getLastRow() > 1) shJ.deleteRows(2, shJ.getLastRow() - 1);
      if (body.jadwalList.length > 0) {
        var jMatrix = body.jadwalList.map(function (j) {
          return [
            j.idJadwal || '', j.program || '', j.halaqoh || '', j.musyrif || '', j.hari || '',
            j.jamMulai || '', j.jamSelesai || '', j.status || 'Aktif', j.catatanPerubahan || '',
            j.updatedAt || new Date().toISOString()
          ];
        });
        shJ.getRange(2, 1, jMatrix.length, HEADERS_JADWAL.length).setValues(jMatrix);
      }
      invalidateSheets_(ss, ['Jadwal_Halaqoh']);
      return { status: 'success', message: 'Jadwal standar berhasil dimuat ulang.' };
    }
    var rowJ = findRowIndexById_(shJ, body.idJadwal, ['idJadwal', 'ID_Jadwal', 'id']);
    if (action === 'deleteJadwalHalaqoh' || action === 'deleteJadwal' || body.mode === 'delete') {
      if (rowJ < 0) return { status: 'error', message: 'ID Jadwal tidak ditemukan.' };
      shJ.deleteRow(rowJ);
      invalidateSheets_(ss, ['Jadwal_Halaqoh']);
      return { status: 'success', message: 'Jadwal dihapus.' };
    }
    var jadwalObj = {
      idJadwal: body.idJadwal || ('JDW-' + Date.now()),
      program: body.program,
      halaqoh: body.halaqoh,
      musyrif: body.musyrif,
      hari: body.hari,
      jamMulai: body.jamMulai,
      jamSelesai: body.jamSelesai,
      status: body.status || 'Aktif',
      catatanPerubahan: body.catatanPerubahan || '',
      updatedAt: new Date().toISOString()
    };
    writeRowByHeaders_(shJ, rowJ, HEADERS_JADWAL, jadwalObj);
    invalidateSheets_(ss, ['Jadwal_Halaqoh']);
    return { status: 'success', message: rowJ > 0 ? 'Jadwal diperbarui.' : 'Jadwal baru ditambahkan.' };
  }

  if (action === 'saveRaportMeta' || action === 'saveRaport' || action === 'updateRaport') {
    var shR = ensureTargetSheet_(ss, 'Raport_Meta', HEADERS_RAPORT);
    var rowR = findRowIndexById_(shR, body.idSantri, ['idSantri', 'ID_Santri', 'id']);
    var raportObj = {
      idSantri: body.idSantri,
      tahunPelajaranHijri: body.tahunPelajaranHijri || '',
      tahunPelajaranMasehi: body.tahunPelajaranMasehi || '',
      programLabel: body.programLabel || '',
      jumlahCapaian: body.jumlahCapaian || '',
      keputusan: body.keputusan || 'Lulus',
      kedisiplinan: body.kedisiplinan || 'B',
      catatan: body.catatan || '',
      tanggalHijri: body.tanggalHijri || '',
      tanggalMasehi: body.tanggalMasehi || '',
      ketuaNama: body.ketuaNama || '',
      musyrifNama: body.musyrifNama || '',
      sakitJplOverride: (body.sakitJplOverride !== undefined && body.sakitJplOverride !== null && body.sakitJplOverride !== '') ? Number(body.sakitJplOverride) : '',
      izinJplOverride: (body.izinJplOverride !== undefined && body.izinJplOverride !== null && body.izinJplOverride !== '') ? Number(body.izinJplOverride) : '',
      alpaJplOverride: (body.alpaJplOverride !== undefined && body.alpaJplOverride !== null && body.alpaJplOverride !== '') ? Number(body.alpaJplOverride) : ''
    };
    writeRowByHeaders_(shR, rowR, HEADERS_RAPORT, raportObj);
    invalidateSheets_(ss, ['Raport_Meta']);
    return { status: 'success', message: rowR > 0 ? 'Rapor santri diperbarui.' : 'Rapor santri disimpan.' };
  }

  if (action === 'saveSignatures' || action === 'saveTandaTangan' || action === 'savePengaturanLembaga') {
    var shS = ensureTargetSheet_(ss, 'Signatures', HEADERS_SIGNATURES);
    if (shS.getLastRow() > 1) shS.deleteRows(2, shS.getLastRow() - 1);
    var nowIso = new Date().toISOString();
    var musyrifMap = body.musyrifSignatures || {};
    var safeMusyrif = {};
    Object.keys(musyrifMap).forEach(function (name) {
      safeMusyrif[name] = storeSignatureValueSafe_(musyrifMap[name], 'ttd_musyrif_' + name);
    });
    shS.getRange(2, 1, 4, 3).setValues([
      ['ketuaSignatureUrl', storeSignatureValueSafe_(body.ketuaSignatureUrl, 'ttd_ketua'), nowIso],
      ['stempelUrl', storeSignatureValueSafe_(body.stempelUrl, 'stempel_rtaj'), nowIso],
      ['keuanganSignatureUrl', storeSignatureValueSafe_(body.keuanganSignatureUrl, 'ttd_keuangan'), nowIso],
      ['musyrifSignatures', JSON.stringify(safeMusyrif), nowIso]
    ]);
    invalidateSheets_(ss, ['Signatures']);
    return { status: 'success', message: 'Tanda tangan & stempel lembaga tersimpan.' };
  }

  return null;
}
`;

export const GAS_EXTENSION_SCRIPT = GAS_COMPLETE_CODE_GS;
