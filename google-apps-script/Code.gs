/**
 * ============================================================================
 * CE-NPU Robotics Competition 2570 — Google Apps Script Backend (Code.gs)
 * สาขาวิชาคอมพิวเตอร์ศึกษา คณะครุศาสตร์ มหาวิทยาลัยนครพนม
 * ============================================================================
 * หน้าที่ของสคริปต์นี้:
 * 1. รับข้อมูลสมัครจากหน้าเว็บ + รับไฟล์อัปโหลด (บัตรนักเรียน / หนังสือรับรอง / รูปหุ่นยนต์)
 * 2. สร้างโฟลเดอร์แยกตามชื่อทีมใน Google Drive อัตโนมัติ พร้อมเปิดสิทธิ์ "ทุกคนที่มีลิงก์ดูได้"
 * 3. ยิงข้อมูลทั้งหมด + ลิงก์โฟลเดอร์ Google Drive เข้า Google Form ตัวเดิม (1FAIpQLSey0FtY1...)
 *    ทำให้ข้อมูลลงทั้งใน Google Form Responses และ Google Sheet ของฟอร์มเดิมอัตโนมัติ 100%!
 * 4. จัดการตารางรายชื่อทีม สถานะตรวจเอกสาร ตารางคะแนนสด (League / Knockout / Record 2 รอบ)
 *    และคำร้องอุทธรณ์ผลการแข่งขัน ให้หน้าเว็บดึงไปแสดงผลแบบ Real-time
 *
 * วิธีติดตั้ง (ใช้เวลา 2 นาที):
 * 1. เปิดไฟล์ Google Sheets ที่เชื่อมกับ Google Form ใบสมัครตัวเดิม
 * 2. ไปที่เมนู ส่วนขยาย (Extensions) > Apps Script
 * 3. ลบโค้ดเดิมทั้งหมด แล้ววางโค้ดไฟล์นี้ลงไป กด Save
 * 4. กดปุ่ม การทำให้ใช้งานได้ (Deploy) > รายการใหม่ (New deployment)
 *    - ประเภท: เว็บแอป (Web app)
 *    - ดำเนินการในฐานะ (Execute as): ฉัน (Me)
 *    - ผู้ที่มีสิทธิ์เข้าถึง (Who has access): ทุกคน (Anyone)
 * 5. คัดลอก Web App URL มาวางในหน้า "จัดการระบบ (Admin)" บนเว็บไซต์ หรือใส่ในไฟล์ .env
 * ============================================================================
 */

const GOOGLE_FORM_RESPONSE_URL =
  'https://docs.google.com/forms/d/e/1FAIpQLSey0FtY1wzavQlPAe7XX2Z0IOrhd-_PZRAm4QhQDf5VrbqSbg/formResponse';

// รหัสผ่านสำหรับกรรมการ/สตาฟอัปเดตสถานะทีมและกรอกคะแนนบนหน้าเว็บ (แก้ไขได้ตามต้องการ)
const ADMIN_PASSCODE = 'CENPU2570';

// ชื่อโฟลเดอร์หลักที่จะสร้างใน Google Drive ของบัญชีผู้จัดงานอัตโนมัติ
const ROOT_DRIVE_FOLDER_NAME = 'CE-NPU_Robotics_2570_เอกสารผู้สมัคร';

const SHEET_TEAMS = 'Web_Teams';
const SHEET_SCORES = 'Web_Scores';
const SHEET_STATE = 'Web_ArenaState';
const SHEET_APPEALS = 'Web_Appeals';

function styleHeaderRow_(sheet, colCount) {
  try {
    sheet.setFrozenRows(1);
    const headerRange = sheet.getRange(1, 1, 1, colCount);
    headerRange
      .setBackground('#1e2430')
      .setFontColor('#ffffff')
      .setFontWeight('bold')
      .setVerticalAlignment('middle');
    sheet.setRowHeight(1, 32);
  } catch (e) {
    // ignore styling errors
  }
}

function sanitizeFolderName_(name) {
  return String(name || 'ไม่ระบุ')
    .replace(/[\\/:*?"<>|]/g, '-')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80);
}

function getCategoryLabel_(category) {
  switch (String(category || '')) {
    case 'id_card':
      return 'บัตรนักเรียน';
    case 'school_letter':
      return 'หนังสือรับรอง';
    case 'robot_photo':
      return 'รูปหุ่นยนต์';
    default:
      return 'เอกสารเพิ่มเติม';
  }
}

function normalizePhone_(phone) {
  return String(phone || '').replace(/\D/g, '');
}

function extractDriveFolderId_(url) {
  const m = String(url || '').match(/folders\/([a-zA-Z0-9_-]+)/);
  return m ? m[1] : '';
}

function createTeamDriveFolder_(teamCode, teamName) {
  const rootFolder = getOrCreateRootFolder_();
  const safeTeamFolder = sanitizeFolderName_(teamCode + '_' + teamName);
  const existing = rootFolder.getFoldersByName(safeTeamFolder);
  const teamFolder = existing.hasNext() ? existing.next() : rootFolder.createFolder(safeTeamFolder);
  teamFolder.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  return teamFolder;
}

function saveUploadedFilesToFolder_(teamFolder, uploadedFiles, withTimestamp) {
  const savedNames = [];
  if (!uploadedFiles || !uploadedFiles.length) return savedNames;
  const stamp = withTimestamp
    ? Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyyMMdd-HHmm_')
    : '';
  for (let i = 0; i < uploadedFiles.length; i++) {
    const f = uploadedFiles[i];
    if (!f || !f.base64) continue;
    const bytes = Utilities.base64Decode(f.base64);
    const prefix = getCategoryLabel_(f.category);
    const safeName = sanitizeFolderName_(f.name || 'file');
    const finalName = stamp + prefix + '_' + safeName;
    const blob = Utilities.newBlob(bytes, f.mimeType || 'application/octet-stream', finalName);
    teamFolder.createFile(blob);
    savedNames.push(finalName);
  }
  return savedNames;
}

function ensureSheets_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  let teamsSheet = ss.getSheetByName(SHEET_TEAMS);
  if (!teamsSheet) {
    teamsSheet = ss.insertSheet(SHEET_TEAMS);
    teamsSheet.appendRow([
      'teamCode',
      'submittedAt',
      'email',
      'teamName',
      'school',
      'district',
      'province',
      'category',
      'primaryPhone',
      'lineId',
      'memberCount',
      'membersRaw',
      'mentorName',
      'mentorPhone',
      'mentorEmail',
      'robotName',
      'driveFolderUrl',
      'status',
      'statusNote',
      'group'
    ]);
    styleHeaderRow_(teamsSheet, 20);
  }

  let scoresSheet = ss.getSheetByName(SHEET_SCORES);
  if (!scoresSheet) {
    scoresSheet = ss.insertSheet(SHEET_SCORES);
    scoresSheet.appendRow([
      'teamCode',
      'teamName',
      'school',
      'robotName',
      'round1Score',
      'round1TimeSec',
      'round2Score',
      'round2TimeSec',
      'bestScore',
      'bestTimeSec',
      'disqualified',
      'note'
    ]);
    styleHeaderRow_(scoresSheet, 12);
  }

  let stateSheet = ss.getSheetByName(SHEET_STATE);
  if (!stateSheet) {
    stateSheet = ss.insertSheet(SHEET_STATE);
    stateSheet.appendRow(['key', 'jsonValue']);
    stateSheet.appendRow(['leagueMatches', '[]']);
    stateSheet.appendRow(['knockoutSlots', '[]']);
    styleHeaderRow_(stateSheet, 2);
  }

  let appealsSheet = ss.getSheetByName(SHEET_APPEALS);
  if (!appealsSheet) {
    appealsSheet = ss.insertSheet(SHEET_APPEALS);
    appealsSheet.appendRow([
      'id',
      'createdAt',
      'teamCode',
      'teamName',
      'contactPhone',
      'matchRef',
      'detail',
      'status'
    ]);
    styleHeaderRow_(appealsSheet, 8);
  }

  return { ss, teamsSheet, scoresSheet, stateSheet, appealsSheet };
}

function getOrCreateRootFolder_() {
  const folders = DriveApp.getFoldersByName(ROOT_DRIVE_FOLDER_NAME);
  if (folders.hasNext()) return folders.next();
  return DriveApp.createFolder(ROOT_DRIVE_FOLDER_NAME);
}

function jsonResponse_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON
  );
}

function doGet(e) {
  try {
    const action = (e && e.parameter && e.parameter.action) || 'publicData';
    const adminKey = (e && e.parameter && e.parameter.adminKey) || '';
    const isAdmin = adminKey === ADMIN_PASSCODE;

    if (action === 'ping') {
      const ss = SpreadsheetApp.getActiveSpreadsheet();
      const rootFolder = getOrCreateRootFolder_();
      return jsonResponse_({
        ok: true,
        service: 'CE-NPU Robotics 2570 Backend',
        sheetName: ss ? ss.getName() : 'Google Sheets',
        rootDriveFolderUrl: rootFolder.getUrl(),
        timestamp: new Date().toISOString()
      });
    }

    const { teamsSheet, scoresSheet, stateSheet, appealsSheet } = ensureSheets_();

    const teamRows = teamsSheet.getDataRange().getValues();
    const teams = [];
    for (let i = 1; i < teamRows.length; i++) {
      const r = teamRows[i];
      if (!r[0]) continue;
      const item = {
        id: String(r[0]),
        teamCode: String(r[0]),
        submittedAt: String(r[1]),
        teamName: String(r[3]),
        school: String(r[4]),
        district: String(r[5]),
        province: String(r[6]),
        category: String(r[7]),
        memberCount: Number(r[10] || 2),
        mentorName: String(r[12]),
        robotName: String(r[15]),
        status: String(r[17] || 'pending'),
        statusNote: String(r[18] || ''),
        group: String(r[19] || '')
      };
      if (isAdmin) {
        item.email = String(r[2]);
        item.primaryPhone = String(r[8]);
        item.driveFolderUrl = String(r[16]);
      }
      teams.push(item);
    }

    const scoreRows = scoresSheet.getDataRange().getValues();
    const recordScores = [];
    for (let i = 1; i < scoreRows.length; i++) {
      const r = scoreRows[i];
      if (!r[0]) continue;
      recordScores.push({
        teamId: String(r[0]),
        teamCode: String(r[0]),
        teamName: String(r[1]),
        school: String(r[2]),
        robotName: String(r[3]),
        round1Score: r[4] === '' ? null : Number(r[4]),
        round1TimeSec: r[5] === '' ? null : Number(r[5]),
        round2Score: r[6] === '' ? null : Number(r[6]),
        round2TimeSec: r[7] === '' ? null : Number(r[7]),
        bestScore: Number(r[8] || 0),
        bestTimeSec: r[9] === '' ? null : Number(r[9]),
        disqualified: Boolean(r[10]),
        note: String(r[11] || '')
      });
    }

    const stateRows = stateSheet.getDataRange().getValues();
    let leagueMatches = [];
    let knockoutSlots = [];
    for (let i = 1; i < stateRows.length; i++) {
      if (stateRows[i][0] === 'leagueMatches') {
        leagueMatches = JSON.parse(stateRows[i][1] || '[]');
      } else if (stateRows[i][0] === 'knockoutSlots') {
        knockoutSlots = JSON.parse(stateRows[i][1] || '[]');
      }
    }

    let appeals = [];
    if (isAdmin || action === 'adminData') {
      const appRows = appealsSheet.getDataRange().getValues();
      for (let i = 1; i < appRows.length; i++) {
        const r = appRows[i];
        if (!r[0]) continue;
        appeals.push({
          id: String(r[0]),
          createdAt: String(r[1]),
          teamCode: String(r[2]),
          teamName: String(r[3]),
          contactPhone: String(r[4]),
          matchRef: String(r[5]),
          detail: String(r[6]),
          status: String(r[7] || 'pending')
        });
      }
    }

    let rootDriveFolderUrl = '';
    if (isAdmin) {
      try {
        rootDriveFolderUrl = getOrCreateRootFolder_().getUrl();
      } catch (driveErr) {
        rootDriveFolderUrl = '';
      }
    }

    return jsonResponse_({
      ok: true,
      teams: teams,
      recordScores: recordScores,
      leagueMatches: leagueMatches,
      knockoutSlots: knockoutSlots,
      appeals: isAdmin ? appeals : [],
      rootDriveFolderUrl: rootDriveFolderUrl,
      serverTime: new Date().toISOString()
    });
  } catch (err) {
    return jsonResponse_({ ok: false, error: String(err) });
  }
}

function doPost(e) {
  try {
    const body = JSON.parse(e.postData.contents || '{}');
    const action = body.action;
    const { teamsSheet, scoresSheet, stateSheet, appealsSheet } = ensureSheets_();

    // 1. สมัครแข่งขัน + สร้างโฟลเดอร์ตามชื่อทีมใน Drive เราอัตโนมัติ + อัปโหลดไฟล์ + ส่งเข้า Google Form เดิม
    if (action === 'registerTeam') {
      const lock = LockService.getScriptLock();
      lock.waitLock(15000);
      try {
        const p = body.payload;
        const existingRows = teamsSheet.getLastRow();
        const nextNum = String(existingRows).padStart(3, '0');
        const teamCode = 'CE70-' + nextNum;
        const nowIso = new Date().toISOString();

        // สร้างโฟลเดอร์แยกตาม "รหัสทีม_ชื่อทีม" ใน Google Drive ของเราเสมอ (สิทธิ์ดูอย่างเดียว ปลอดภัย)
        const teamFolder = createTeamDriveFolder_(teamCode, p.teamName);
        const finalDriveUrl = teamFolder.getUrl();

        // จัดรูปแบบรายชื่อสมาชิกให้ตรงกับที่ Google Form กำหนดเป๊ะ
        const formatMember = function (m) {
          if (!m || !m.fullName) return '';
          return [
            m.fullName.trim(),
            m.grade || '-',
            m.emergencyPhone || '-',
            m.medicalNote || 'ไม่มี'
          ].join(' | ');
        };

        const validMembers = (p.members || []).filter(function (m) {
          return m && m.fullName && m.fullName.trim() !== '';
        });

        // สร้างไฟล์สรุปข้อมูลทีม + รายชื่อสมาชิกไว้ในโฟลเดอร์เพื่อให้กรรมการตรวจสอบได้ทันที
        const summaryLines = [
          '=== ข้อมูลทีมผู้สมัคร CE-NPU Robotics 2570 ===',
          'รหัสทีม: ' + teamCode,
          'ชื่อทีม: ' + p.teamName,
          'โรงเรียน: ' + p.school + ' (' + (p.district || '-') + ', ' + (p.province || '-') + ')',
          'ชื่อหุ่นยนต์: ' + p.robotName,
          'อาจารย์ผู้ควบคุมทีม: ' + p.mentorName + ' (' + (p.mentorPhone || '-') + ')',
          'อีเมลผู้ควบคุมทีม: ' + (p.mentorEmail || '-'),
          'เบอร์ติดต่อหลัก: ' + p.primaryPhone + ' | LINE: ' + (p.lineId || '-'),
          'อีเมลติดต่อหลัก: ' + (p.email || '-'),
          'เวลาที่สมัคร: ' + nowIso,
          '',
          '--- รายชื่อสมาชิก (' + validMembers.length + ' คน) ---'
        ];
        for (let i = 0; i < validMembers.length; i++) {
          summaryLines.push((i + 1) + '. ' + formatMember(validMembers[i]));
        }
        teamFolder.createFile(
          '_ข้อมูลทีม_' + teamCode + '.txt',
          summaryLines.join('\n'),
          MimeType.PLAIN_TEXT
        );

        // บันทึกไฟล์เอกสารที่อัปโหลดผ่านหน้าเว็บลงโฟลเดอร์ทีม
        const uploadedNames = saveUploadedFilesToFolder_(teamFolder, p.uploadedFiles, false);

        const m1 = formatMember(p.members[0]);
        const m2 = formatMember(p.members[1]);
        const m3 = formatMember(p.members[2]);
        const m4 = formatMember(p.members[3]);
        const mentorContact = [p.mentorPhone, p.mentorEmail].filter(Boolean).join(' | ');

        // ส่งเข้า Google Form ตัวเดิม (1FAIpQLSey0FtY1...)
        const formParts = [
          'fvv=1',
          'pageHistory=0,1,2,3',
          'emailAddress=' + encodeURIComponent(p.email || ''),
          'entry.1860922298=' + encodeURIComponent(p.teamName),
          'entry.2071514689=' + encodeURIComponent(p.school),
          'entry.1890262152=' + encodeURIComponent('รุ่นมัธยมศึกษาตอนปลาย'),
          'entry.1750320577=' + encodeURIComponent(p.district),
          'entry.344111643=' + encodeURIComponent(p.province),
          'entry.676585647=' + encodeURIComponent(p.primaryPhone),
          'entry.1044767699=' + encodeURIComponent(p.lineId || ''),
          'entry.273773288=' + encodeURIComponent(m1),
          'entry.1288011330=' + encodeURIComponent(m2),
          'entry.1234316231=' + encodeURIComponent(m3),
          'entry.587249961=' + encodeURIComponent(m4),
          'entry.1200912621=' + encodeURIComponent(p.mentorName),
          'entry.1995796366=' + encodeURIComponent(mentorContact),
          'entry.11602977=' + encodeURIComponent(p.robotName),
          'entry.2029967776=' + encodeURIComponent(finalDriveUrl),
          'entry.1412334167=' +
            encodeURIComponent(
              'ข้าพเจ้าและทีมงานขอรับรองว่าข้อมูลทั้งหมดเป็นความจริง และยินยอมปฏิบัติตามกติกาการแข่งขัน รวมถึงคำตัดสินของคณะกรรมการถือเป็นที่สิ้นสุด'
            ),
          'entry.1412334167=' +
            encodeURIComponent(
              'ทีมงานจะปฏิบัติตามมาตรการความปลอดภัยอย่างเคร่งครัด (เช่น การจัดเก็บและชาร์จแบตเตอรี่ LiPo อย่างปลอดภัย ไม่ใช้อุปกรณ์ที่ก่อให้เกิดความเสียหายต่อสนามหรืออันตรายต่อผู้ร่วมงาน)'
            ),
          'entry.1412334167=' +
            encodeURIComponent(
              'ยินยอมให้ผู้จัดงานบันทึกภาพถ่ายและวิดีโอของสมาชิกและหุ่นยนต์ เพื่อใช้ในการเผยแพร่และประชาสัมพันธ์กิจกรรม'
            )
        ];

        let googleFormSynced = false;
        try {
          const resp = UrlFetchApp.fetch(GOOGLE_FORM_RESPONSE_URL, {
            method: 'post',
            contentType: 'application/x-www-form-urlencoded',
            payload: formParts.join('&'),
            muteHttpExceptions: true
          });
          googleFormSynced = resp.getResponseCode() >= 200 && resp.getResponseCode() < 400;
        } catch (gfErr) {
          googleFormSynced = false;
        }

        teamsSheet.appendRow([
          teamCode,
          nowIso,
          p.email,
          p.teamName,
          p.school,
          p.district,
          p.province,
          'รุ่นมัธยมศึกษาตอนปลาย',
          p.primaryPhone,
          p.lineId || '',
          validMembers.length,
          JSON.stringify(validMembers),
          p.mentorName,
          p.mentorPhone,
          p.mentorEmail,
          p.robotName,
          finalDriveUrl,
          'pending',
          '',
          ''
        ]);

        scoresSheet.appendRow([
          teamCode,
          p.teamName,
          p.school,
          p.robotName,
          '',
          '',
          '',
          '',
          0,
          '',
          false,
          ''
        ]);

        return jsonResponse_({
          ok: true,
          teamCode: teamCode,
          driveFolderUrl: finalDriveUrl,
          uploadedCount: uploadedNames.length,
          googleFormSynced: googleFormSynced
        });
      } finally {
        lock.releaseLock();
      }
    }

    // 1.5 อัปโหลดเอกสารเพิ่มเติม/แก้ไขเอกสารทีหลังด้วยรหัสทีม + เบอร์โทรยืนยันตัวตน
    if (action === 'uploadTeamFiles') {
      const targetCode = String(body.teamCode || '').trim().toUpperCase();
      const inputPhone = normalizePhone_(body.verifyPhone);
      const files = body.files || [];

      if (!targetCode) {
        return jsonResponse_({ ok: false, error: 'กรุณาระบุรหัสทีม (เช่น CE70-001)' });
      }
      if (!inputPhone || inputPhone.length < 9) {
        return jsonResponse_({ ok: false, error: 'กรุณาระบุเบอร์โทรศัพท์ติดต่อหลักหรือเบอร์โค้ชให้ถูกต้อง' });
      }
      if (!files.length) {
        return jsonResponse_({ ok: false, error: 'กรุณาเลือกไฟล์อย่างน้อย 1 ไฟล์' });
      }

      const rows = teamsSheet.getDataRange().getValues();
      for (let i = 1; i < rows.length; i++) {
        const rowCode = String(rows[i][0] || '').trim().toUpperCase();
        if (rowCode === targetCode) {
          const primaryPhone = normalizePhone_(rows[i][8]);
          const mentorPhone = normalizePhone_(rows[i][13]);
          if (inputPhone !== primaryPhone && inputPhone !== mentorPhone) {
            return jsonResponse_({
              ok: false,
              error: 'เบอร์โทรศัพท์ไม่ตรงกับข้อมูลที่ลงทะเบียนไว้ของทีมนี้'
            });
          }

          const teamName = String(rows[i][3] || '');
          let folderUrl = String(rows[i][16] || '');
          let teamFolder = null;

          const existingFolderId = extractDriveFolderId_(folderUrl);
          if (existingFolderId) {
            try {
              teamFolder = DriveApp.getFolderById(existingFolderId);
            } catch (e) {
              teamFolder = null;
            }
          }
          if (!teamFolder) {
            teamFolder = createTeamDriveFolder_(rowCode, teamName);
            folderUrl = teamFolder.getUrl();
            teamsSheet.getRange(i + 1, 17).setValue(folderUrl);
          }

          const savedNames = saveUploadedFilesToFolder_(teamFolder, files, true);

          // หากสถานะเดิมคือ "ขอแก้ไขเอกสาร" ให้เปลี่ยนกลับเป็น "รอตรวจสอบ" อัตโนมัติ
          const currentStatus = String(rows[i][17] || 'pending');
          if (currentStatus === 'revision') {
            teamsSheet.getRange(i + 1, 18).setValue('pending');
          }
          const stampText = Utilities.formatDate(new Date(), 'Asia/Bangkok', 'dd/MM/yyyy HH:mm');
          teamsSheet
            .getRange(i + 1, 19)
            .setValue('ส่งเอกสารเพิ่ม ' + savedNames.length + ' ไฟล์ (' + stampText + ')');

          return jsonResponse_({
            ok: true,
            teamCode: rowCode,
            teamName: teamName,
            uploadedCount: savedNames.length,
            fileNames: savedNames
          });
        }
      }

      return jsonResponse_({ ok: false, error: 'ไม่พบรหัสทีม ' + targetCode + ' ในระบบ' });
    }

    // 2. ยื่นอุทธรณ์ผลการแข่งขัน
    if (action === 'submitAppeal') {
      const a = body.appeal;
      const appealId = 'AP-' + new Date().getTime().toString().slice(-6);
      appealsSheet.appendRow([
        appealId,
        new Date().toISOString(),
        a.teamCode || '-',
        a.teamName,
        a.contactPhone,
        a.matchRef,
        a.detail,
        'pending'
      ]);
      return jsonResponse_({ ok: true, appealId: appealId });
    }

    // ตรวจสอบรหัสผ่านแอดมินสำหรับคำสั่งแก้ไขข้อมูล
    if (body.adminKey !== ADMIN_PASSCODE) {
      return jsonResponse_({ ok: false, error: 'รหัสผู้ดูแลระบบไม่ถูกต้อง' });
    }

    if (action === 'verifyAdmin') {
      return jsonResponse_({ ok: true });
    }

    // 3. อัปเดตสถานะตรวจเอกสาร / กลุ่มลีกของทีม
    if (action === 'updateTeamStatus') {
      const rows = teamsSheet.getDataRange().getValues();
      for (let i = 1; i < rows.length; i++) {
        if (String(rows[i][0]) === String(body.teamCode)) {
          if (body.status !== undefined) teamsSheet.getRange(i + 1, 18).setValue(body.status);
          if (body.statusNote !== undefined) teamsSheet.getRange(i + 1, 19).setValue(body.statusNote);
          if (body.group !== undefined) teamsSheet.getRange(i + 1, 20).setValue(body.group);
          return jsonResponse_({ ok: true });
        }
      }
      return jsonResponse_({ ok: false, error: 'ไม่พบรหัสทีม' });
    }

    // 4. อัปเดตคะแนน Record 2 รอบ
    if (action === 'updateRecordScore') {
      const s = body.score;
      const rows = scoresSheet.getDataRange().getValues();
      const r1 = s.round1Score === null || s.round1Score === '' ? null : Number(s.round1Score);
      const r2 = s.round2Score === null || s.round2Score === '' ? null : Number(s.round2Score);
      const best = Math.max(r1 !== null ? r1 : 0, r2 !== null ? r2 : 0);
      let bestTime = null;
      if (r1 !== null && r2 !== null) {
        bestTime = r1 >= r2 ? s.round1TimeSec : s.round2TimeSec;
      } else if (r1 !== null) {
        bestTime = s.round1TimeSec;
      } else if (r2 !== null) {
        bestTime = s.round2TimeSec;
      }

      for (let i = 1; i < rows.length; i++) {
        if (String(rows[i][0]) === String(s.teamCode)) {
          scoresSheet.getRange(i + 1, 5, 1, 8).setValues([[
            r1 === null ? '' : r1,
            s.round1TimeSec === null ? '' : s.round1TimeSec,
            r2 === null ? '' : r2,
            s.round2TimeSec === null ? '' : s.round2TimeSec,
            best,
            bestTime === null ? '' : bestTime,
            Boolean(s.disqualified),
            s.note || ''
          ]]);
          return jsonResponse_({ ok: true });
        }
      }
      return jsonResponse_({ ok: false, error: 'ไม่พบทีมในตารางคะแนน' });
    }

    // 5. บันทึกตารางคู่แข่ง League / สาย Knockout
    if (action === 'saveArenaState') {
      const sRows = stateSheet.getDataRange().getValues();
      for (let i = 1; i < sRows.length; i++) {
        if (sRows[i][0] === 'leagueMatches' && body.leagueMatches !== undefined) {
          stateSheet.getRange(i + 1, 2).setValue(JSON.stringify(body.leagueMatches));
        }
        if (sRows[i][0] === 'knockoutSlots' && body.knockoutSlots !== undefined) {
          stateSheet.getRange(i + 1, 2).setValue(JSON.stringify(body.knockoutSlots));
        }
      }
      return jsonResponse_({ ok: true });
    }

    // 6. อัปเดตสถานะคำร้องอุทธรณ์
    if (action === 'updateAppealStatus') {
      const aRows = appealsSheet.getDataRange().getValues();
      for (let i = 1; i < aRows.length; i++) {
        if (String(aRows[i][0]) === String(body.appealId)) {
          appealsSheet.getRange(i + 1, 8).setValue(body.status || 'resolved');
          return jsonResponse_({ ok: true });
        }
      }
      return jsonResponse_({ ok: false, error: 'ไม่พบรหัสคำร้องอุทธรณ์' });
    }

    return jsonResponse_({ ok: false, error: 'Unknown action' });
  } catch (err) {
    return jsonResponse_({ ok: false, error: String(err) });
  }
}
