/**
 * Complete Google Apps Script (Code.gs) for Google Sheets + Telegram Bot Backend.
 * Users can copy this script into their Google Sheet (Extensions -> Apps Script)
 * and deploy it as a Web App (Execute as: Me, Who has access: Anyone).
 */
export const GOOGLE_APPS_SCRIPT_CODE = `/**
 * ============================================================================
 * KHENG SILA & SUENG PHANET — WEDDING INVITATION BACKEND (Google Apps Script)
 * Groom: ខេង សីលា | Bride: សុឹង ផាណេត
 * Wedding Date: Friday, December 4, 2026 at 5:00 PM
 * ============================================================================
 *
 * REQUIRED GOOGLE SHEETS (Automatically created on first run or setupDatabase()):
 * 1. Admins
 * 2. WeddingSettings
 * 3. Guests
 * 4. Invitations
 * 5. RSVP
 * 6. WeddingWishes
 * 7. ActivityLogs
 *
 * SCRIPT PROPERTIES (Project Settings -> Script Properties):
 * - TELEGRAM_BOT_TOKEN : Your Telegram Bot Token from @BotFather (NEVER exposed to frontend)
 * - TELEGRAM_CHAT_ID   : Admin Telegram Chat ID to receive notifications
 * - GAS_API_SECRET     : Optional shared secret between your Backend Proxy and Apps Script
 */

const SHEET_NAMES = {
  ADMINS: 'Admins',
  SETTINGS: 'WeddingSettings',
  GUESTS: 'Guests',
  INVITATIONS: 'Invitations',
  RSVP: 'RSVP',
  WISHES: 'WeddingWishes',
  LOGS: 'ActivityLogs'
};

function setupDatabase() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const schemas = {
    [SHEET_NAMES.ADMINS]: ['adminId', 'username', 'passwordHash', 'sessionToken', 'sessionExpiresAt', 'createdAt'],
    [SHEET_NAMES.SETTINGS]: ['key', 'value', 'updatedAt'],
    [SHEET_NAMES.GUESTS]: ['guestId', 'khmerName', 'englishName', 'slug', 'invitationToken', 'phoneNumber', 'category', 'allowedAttendees', 'invitationStatus', 'rsvpStatus', 'confirmedAttendees', 'createdAt', 'updatedAt'],
    [SHEET_NAMES.INVITATIONS]: ['invitationId', 'guestId', 'slug', 'invitationToken', 'personalizedUrl', 'status', 'openedAt', 'sentAt', 'createdAt'],
    [SHEET_NAMES.RSVP]: ['rsvpId', 'guestId', 'guestNameKm', 'guestNameEn', 'status', 'attendeeCount', 'allowedAttendees', 'message', 'submittedAt', 'updatedAt'],
    [SHEET_NAMES.WISHES]: ['wishId', 'guestId', 'guestName', 'guestSlug', 'message', 'status', 'createdAt'],
    [SHEET_NAMES.LOGS]: ['logId', 'timestamp', 'action', 'actor', 'status', 'details']
  };

  Object.keys(schemas).forEach(function(name) {
    let sheet = ss.getSheetByName(name);
    if (!sheet) {
      sheet = ss.insertSheet(name);
      sheet.appendRow(schemas[name]);
      sheet.getRange(1, 1, 1, schemas[name].length).setFontWeight('bold').setBackground('#F5EFE6');
      sheet.setFrozenRows(1);
    }
  });
  return { ok: true, message: 'All 7 wedding database sheets verified.' };
}

function doGet(e) {
  return handleRequest(e, 'GET');
}

function doPost(e) {
  return handleRequest(e, 'POST');
}

function handleRequest(e, method) {
  try {
    setupDatabase();
    let payload = {};
    if (method === 'POST' && e && e.postData && e.postData.contents) {
      payload = JSON.parse(e.postData.contents);
    } else if (e && e.parameter) {
      payload = e.parameter;
    }

    const scriptProps = PropertiesService.getScriptProperties();
    const expectedSecret = scriptProps.getProperty('GAS_API_SECRET');
    if (expectedSecret && payload.apiSecret !== expectedSecret) {
      return jsonResponse({ ok: false, error: 'Unauthorized API secret' });
    }

    const action = payload.action || 'ping';

    switch (action) {
      case 'ping':
        return jsonResponse({
          ok: true,
          connected: true,
          telegramConfigured: Boolean(scriptProps.getProperty('TELEGRAM_BOT_TOKEN') && scriptProps.getProperty('TELEGRAM_CHAT_ID')),
          timestamp: new Date().toISOString()
        });

      case 'getPublicWeddingSettings':
        return jsonResponse({ ok: true, settings: getSettingsObject(), wishes: getApprovedWishes() });

      case 'getPersonalizedInvitation':
        return jsonResponse(getPersonalizedInvitation(payload));

      case 'submitRSVP':
      case 'updateRSVP':
        return jsonResponse(submitOrUpdateRsvp(payload));

      case 'submitWeddingWish':
        return jsonResponse(submitWeddingWish(payload));

      case 'adminLogin':
        return jsonResponse(adminLogin(payload));

      case 'verifyAdminSession':
        return jsonResponse(verifyAdminSession(payload));

      case 'getAdminDashboardStats':
        return jsonResponse(getAdminDashboardData(payload));

      case 'createGuest':
        return jsonResponse(createGuest(payload));

      case 'updateGuest':
        return jsonResponse(updateGuest(payload));

      case 'deleteGuest':
        return jsonResponse(deleteGuest(payload));

      case 'generateInvitationToken':
        return jsonResponse(regenerateGuestToken(payload));

      case 'moderateWeddingWish':
        return jsonResponse(moderateWeddingWish(payload));

      case 'updateWeddingSettings':
        return jsonResponse(saveSettingsObject(payload));

      case 'configureTelegramProperties':
        return jsonResponse(configureTelegramProperties(payload));

      case 'testTelegramConnection':
        return jsonResponse(testTelegramConnection(payload));

      default:
        return jsonResponse({ ok: false, error: 'Unknown action: ' + action });
    }
  } catch (err) {
    logActivity('SYSTEM_ERROR', 'system', 'ERROR', String(err));
    return jsonResponse({ ok: false, error: String(err) });
  }
}

function jsonResponse(data) {
  return ContentService
    .createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}

function getSettingsObject() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEET_NAMES.SETTINGS);
  const rows = sheet.getDataRange().getValues();
  const map = {};
  for (let i = 1; i < rows.length; i++) {
    const k = rows[i][0];
    const v = rows[i][1];
    if (k) {
      try {
        map[k] = JSON.parse(v);
      } catch (_) {
        map[k] = v;
      }
    }
  }
  return Object.assign({
    groomNameKm: 'ខេង សីលា',
    brideNameKm: 'សុឹង ផាណេត',
    coupleNameEn: 'KHENG SILA & SUENG PHANET',
    groomNameEn: 'KHENG SILA',
    brideNameEn: 'SUENG PHANET',
    weddingDateISO: '2026-12-04T17:00:00+07:00',
    weddingDateDisplayKm: 'ថ្ងៃសុក្រ ទី០៤ ខែធ្នូ ឆ្នាំ២០២៦',
    weddingDateDisplayEn: 'Friday, December 4, 2026',
    weddingTimeDisplayKm: 'ម៉ោង ៥:០០ ល្ងាច',
    weddingTimeDisplayEn: '5:00 PM',
    telegramNotificationsEnabled: true,
    autoApproveWishes: true
  }, map);
}

function saveSettingsObject(payload) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEET_NAMES.SETTINGS);
  const newSettings = payload.settings || {};
  const nowIso = new Date().toISOString();

  sheet.clearContents();
  sheet.appendRow(['key', 'value', 'updatedAt']);
  Object.keys(newSettings).forEach(function(k) {
    sheet.appendRow([k, JSON.stringify(newSettings[k]), nowIso]);
  });
  logActivity('UPDATE_SETTINGS', 'admin', 'SUCCESS', 'Updated WeddingSettings in Google Sheets');
  return { ok: true, settings: getSettingsObject() };
}

function getApprovedWishes() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEET_NAMES.WISHES);
  const rows = sheet.getDataRange().getValues();
  const list = [];
  for (let i = 1; i < rows.length; i++) {
    if (rows[i][5] === 'Approved') {
      list.push({
        wishId: rows[i][0],
        guestId: rows[i][1],
        guestName: rows[i][2],
        guestSlug: rows[i][3],
        message: rows[i][4],
        status: rows[i][5],
        createdAt: rows[i][6]
      });
    }
  }
  return list.reverse();
}

function getPersonalizedInvitation(payload) {
  const slug = String(payload.slug || '').trim().toLowerCase();
  const token = String(payload.token || '').trim();
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const guestSheet = ss.getSheetByName(SHEET_NAMES.GUESTS);
  const rsvpSheet = ss.getSheetByName(SHEET_NAMES.RSVP);
  const rows = guestSheet.getDataRange().getValues();

  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    const rowSlug = String(r[3] || '').toLowerCase();
    const rowToken = String(r[4] || '');
    if ((token && rowToken === token) || (slug && rowSlug === slug && (!token || rowToken === token))) {
      // Mark opened
      if (r[8] !== 'Opened') {
        guestSheet.getRange(i + 1, 9).setValue('Opened');
      }
      // Find existing RSVP
      let existingRsvp = null;
      const rsvpRows = rsvpSheet.getDataRange().getValues();
      for (let j = 1; j < rsvpRows.length; j++) {
        if (rsvpRows[j][1] === r[0]) {
          existingRsvp = {
            status: rsvpRows[j][4],
            attendeeCount: Number(rsvpRows[j][5] || 0),
            message: rsvpRows[j][7],
            updatedAt: rsvpRows[j][9]
          };
          break;
        }
      }
      return {
        ok: true,
        invitation: {
          guestId: r[0],
          khmerName: r[1],
          englishName: r[2],
          slug: r[3],
          invitationToken: r[4],
          category: r[6],
          allowedAttendees: Number(r[7] || 1),
          invitationStatus: 'Opened',
          rsvpStatus: r[9] || 'Pending',
          existingRsvp: existingRsvp
        }
      };
    }
  }
  return { ok: false, error: 'Invitation not found or invalid token.' };
}

function createGuest(payload) {
  const g = payload.guest || {};
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const guestSheet = ss.getSheetByName(SHEET_NAMES.GUESTS);
  const invSheet = ss.getSheetByName(SHEET_NAMES.INVITATIONS);
  const nowIso = new Date().toISOString();

  guestSheet.appendRow([
    g.guestId,
    g.khmerName,
    g.englishName,
    g.slug,
    g.invitationToken,
    g.phoneNumber || '',
    g.category || 'Friends',
    Number(g.allowedAttendees || 2),
    g.invitationStatus || 'Created',
    g.rsvpStatus || 'Pending',
    Number(g.confirmedAttendees || 0),
    g.createdAt || nowIso,
    nowIso
  ]);

  invSheet.appendRow([
    'INV-' + g.guestId,
    g.guestId,
    g.slug,
    g.invitationToken,
    g.personalizedUrl || '',
    g.invitationStatus || 'Created',
    '',
    '',
    nowIso
  ]);

  logActivity('CREATE_GUEST', 'admin', 'SUCCESS', 'Added guest ' + (g.khmerName || g.englishName) + ' (' + g.guestId + ')');
  return { ok: true, guest: g };
}

function updateGuest(payload) {
  const g = payload.guest || {};
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const guestSheet = ss.getSheetByName(SHEET_NAMES.GUESTS);
  const rows = guestSheet.getDataRange().getValues();
  const nowIso = new Date().toISOString();

  for (let i = 1; i < rows.length; i++) {
    if (rows[i][0] === g.guestId) {
      guestSheet.getRange(i + 1, 1, 1, 13).setValues([[
        g.guestId,
        g.khmerName,
        g.englishName,
        g.slug,
        g.invitationToken,
        g.phoneNumber || '',
        g.category || 'Friends',
        Number(g.allowedAttendees || 2),
        g.invitationStatus || rows[i][8],
        g.rsvpStatus || rows[i][9],
        Number(g.confirmedAttendees ?? rows[i][10] ?? 0),
        rows[i][11] || nowIso,
        nowIso
      ]]);
      logActivity('UPDATE_GUEST', 'admin', 'SUCCESS', 'Updated guest ' + g.guestId);
      return { ok: true, guest: g };
    }
  }
  return { ok: false, error: 'Guest not found' };
}

function deleteGuest(payload) {
  const guestId = payload.guestId;
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const guestSheet = ss.getSheetByName(SHEET_NAMES.GUESTS);
  const rows = guestSheet.getDataRange().getValues();

  for (let i = 1; i < rows.length; i++) {
    if (rows[i][0] === guestId) {
      guestSheet.deleteRow(i + 1);
      logActivity('DELETE_GUEST', 'admin', 'SUCCESS', 'Deleted guest ' + guestId);
      return { ok: true };
    }
  }
  return { ok: false, error: 'Guest not found' };
}

function regenerateGuestToken(payload) {
  const guestId = payload.guestId;
  const newToken = payload.newToken || Utilities.getUuid().replace(/-/g, '');
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const guestSheet = ss.getSheetByName(SHEET_NAMES.GUESTS);
  const rows = guestSheet.getDataRange().getValues();

  for (let i = 1; i < rows.length; i++) {
    if (rows[i][0] === guestId) {
      guestSheet.getRange(i + 1, 5).setValue(newToken);
      logActivity('REGENERATE_TOKEN', 'admin', 'SUCCESS', 'Regenerated token for guest ' + guestId);
      return { ok: true, invitationToken: newToken };
    }
  }
  return { ok: false, error: 'Guest not found' };
}

function moderateWeddingWish(payload) {
  const wishId = payload.wishId;
  const actionType = payload.moderationAction; // 'Approved' | 'Hidden' | 'Delete'
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEET_NAMES.WISHES);
  const rows = sheet.getDataRange().getValues();

  for (let i = 1; i < rows.length; i++) {
    if (rows[i][0] === wishId) {
      if (actionType === 'Delete') {
        sheet.deleteRow(i + 1);
      } else {
        sheet.getRange(i + 1, 6).setValue(actionType);
      }
      logActivity('MODERATE_WISH', 'admin', 'SUCCESS', 'Wish ' + wishId + ' -> ' + actionType);
      return { ok: true };
    }
  }
  return { ok: false, error: 'Wish not found' };
}

function adminLogin(payload) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEET_NAMES.ADMINS);
  const rows = sheet.getDataRange().getValues();
  const username = String(payload.username || '').trim();
  const passwordHash = String(payload.passwordHash || '').trim();

  if (rows.length <= 1 && username && passwordHash) {
    const token = Utilities.getUuid() + Utilities.getUuid();
    const expires = new Date(Date.now() + 86400000 * 7).toISOString();
    sheet.appendRow(['ADM-01', username, passwordHash, token, expires, new Date().toISOString()]);
    logActivity('ADMIN_CREATED', username, 'SUCCESS', 'Initialized primary admin account in Google Sheets');
    return { ok: true, sessionToken: token, username: username };
  }

  for (let i = 1; i < rows.length; i++) {
    if (rows[i][1] === username && rows[i][2] === passwordHash) {
      const token = Utilities.getUuid() + Utilities.getUuid();
      const expires = new Date(Date.now() + 86400000 * 7).toISOString();
      sheet.getRange(i + 1, 4, 1, 2).setValues([[token, expires]]);
      logActivity('ADMIN_LOGIN', username, 'SUCCESS', 'Admin authenticated via Google Sheets');
      return { ok: true, sessionToken: token, username: username };
    }
  }
  logActivity('ADMIN_LOGIN_FAILED', username, 'WARNING', 'Invalid credentials');
  return { ok: false, error: 'Invalid admin credentials' };
}

function verifyAdminSession(payload) {
  const token = String(payload.sessionToken || '').trim();
  if (!token) return { ok: false };
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEET_NAMES.ADMINS);
  const rows = sheet.getDataRange().getValues();
  for (let i = 1; i < rows.length; i++) {
    if (rows[i][3] === token) {
      return { ok: true, username: rows[i][1] };
    }
  }
  return { ok: false };
}

function getAdminDashboardData() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const guestRows = ss.getSheetByName(SHEET_NAMES.GUESTS).getDataRange().getValues();
  const rsvpRows = ss.getSheetByName(SHEET_NAMES.RSVP).getDataRange().getValues();
  const wishRows = ss.getSheetByName(SHEET_NAMES.WISHES).getDataRange().getValues();
  const logRows = ss.getSheetByName(SHEET_NAMES.LOGS).getDataRange().getValues();

  const guests = [];
  for (let i = 1; i < guestRows.length; i++) {
    const r = guestRows[i];
    guests.push({
      guestId: r[0],
      khmerName: r[1],
      englishName: r[2],
      slug: r[3],
      invitationToken: r[4],
      phoneNumber: r[5],
      category: r[6],
      allowedAttendees: Number(r[7] || 1),
      invitationStatus: r[8],
      rsvpStatus: r[9],
      confirmedAttendees: Number(r[10] || 0),
      createdAt: r[11],
      updatedAt: r[12]
    });
  }

  const rsvps = [];
  for (let i = 1; i < rsvpRows.length; i++) {
    const r = rsvpRows[i];
    rsvps.push({
      rsvpId: r[0],
      guestId: r[1],
      guestNameKm: r[2],
      guestNameEn: r[3],
      status: r[4],
      attendeeCount: Number(r[5] || 0),
      allowedAttendees: Number(r[6] || 1),
      message: r[7],
      submittedAt: r[8],
      updatedAt: r[9]
    });
  }

  const wishes = [];
  for (let i = 1; i < wishRows.length; i++) {
    const r = wishRows[i];
    wishes.push({
      wishId: r[0],
      guestId: r[1],
      guestName: r[2],
      guestSlug: r[3],
      message: r[4],
      status: r[5],
      createdAt: r[6]
    });
  }

  const logs = [];
  for (let i = Math.max(1, logRows.length - 100); i < logRows.length; i++) {
    const r = logRows[i];
    logs.push({
      logId: r[0],
      timestamp: r[1],
      action: r[2],
      actor: r[3],
      status: r[4],
      details: r[5]
    });
  }

  return {
    ok: true,
    settings: getSettingsObject(),
    guests: guests,
    rsvps: rsvps.reverse(),
    wishes: wishes.reverse(),
    logs: logs.reverse()
  };
}

function configureTelegramProperties(payload) {
  const props = PropertiesService.getScriptProperties();
  if (payload.botToken) {
    props.setProperty('TELEGRAM_BOT_TOKEN', String(payload.botToken).trim());
  }
  if (payload.chatId) {
    props.setProperty('TELEGRAM_CHAT_ID', String(payload.chatId).trim());
  }
  logActivity('TELEGRAM_CONFIG_UPDATED', 'admin', 'SUCCESS', 'Updated Telegram Bot credentials in Script Properties');
  return {
    ok: true,
    telegramConfigured: Boolean(props.getProperty('TELEGRAM_BOT_TOKEN') && props.getProperty('TELEGRAM_CHAT_ID'))
  };
}

function testTelegramConnection() {
  const now = Utilities.formatDate(new Date(), Session.getScriptTimeZone() || 'Asia/Phnom_Penh', 'hh:mm a');
  const testMsg =
    '🔔 សារសាកល្បងប្រព័ន្ធ Telegram Bot\\n' +
    '━━━━━━━━━━━━━━━━━━\\n' +
    '💒 ពិធីមង្គលការ៖ ខេង សីលា & សុឹង ផាណេត\\n' +
    '📅 កាលបរិច្ឆេទ៖ ថ្ងៃសុក្រ ទី០៤ ខែធ្នូ ឆ្នាំ២០២៦ (ម៉ោង ៥:០០ ល្ងាច)\\n' +
    '🕒 ម៉ោងសាកល្បង៖ ' + now + '\\n' +
    '━━━━━━━━━━━━━━━━━━\\n' +
    '✅ ប្រព័ន្ធ Google Sheets + Apps Script + Telegram Bot ដំណើរការបានយ៉ាងល្អ!';
  return sendTelegramNotification(testMsg, true);
}

function logActivity(action, actor, status, details) {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName(SHEET_NAMES.LOGS);
    if (!sheet) return;
    sheet.appendRow([
      'LOG-' + Utilities.getUuid().slice(0, 8).toUpperCase(),
      new Date().toISOString(),
      action,
      actor || 'system',
      status || 'SUCCESS',
      details || ''
    ]);
  } catch (_) {}
}

function sendTelegramNotification(text, forceSend) {
  const scriptProps = PropertiesService.getScriptProperties();
  const botToken = scriptProps.getProperty('TELEGRAM_BOT_TOKEN');
  const chatId = scriptProps.getProperty('TELEGRAM_CHAT_ID');
  const settings = getSettingsObject();

  if (!forceSend && settings.telegramNotificationsEnabled === false) {
    logActivity('TELEGRAM_SKIPPED', 'system', 'WARNING', 'Telegram notifications are turned OFF in Admin Settings.');
    return { ok: false, skipped: true, reason: 'Telegram notifications disabled in settings' };
  }

  if (!botToken || !chatId) {
    logActivity('TELEGRAM_MISSING_CONFIG', 'system', 'ERROR', 'Missing TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_ID in Script Properties.');
    return { ok: false, error: 'Missing TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_ID in Script Properties' };
  }

  try {
    const url = 'https://api.telegram.org/bot' + botToken + '/sendMessage';
    const response = UrlFetchApp.fetch(url, {
      method: 'post',
      contentType: 'application/json',
      payload: JSON.stringify({
        chat_id: chatId,
        text: text
      }),
      muteHttpExceptions: true
    });
    const code = response.getResponseCode();
    const body = JSON.parse(response.getContentText());
    if (code === 200 && body.ok) {
      logActivity('TELEGRAM_NOTIFICATION', 'telegram-bot', 'SUCCESS', 'Notification delivered to Chat ID ' + chatId);
      return { ok: true };
    } else {
      logActivity('TELEGRAM_NOTIFICATION', 'telegram-bot', 'ERROR', 'Telegram API error: ' + response.getContentText());
      return { ok: false, error: body.description || 'Telegram API error' };
    }
  } catch (err) {
    logActivity('TELEGRAM_NOTIFICATION', 'telegram-bot', 'ERROR', String(err));
    return { ok: false, error: String(err) };
  }
}

function submitWeddingWish(payload) {
  const guestName = String(payload.guestName || '').trim();
  const message = String(payload.message || '').trim();
  const guestId = String(payload.cleanGuestId || payload.guestId || 'PUBLIC_VISITOR').trim();
  const guestSlug = String(payload.guestSlug || '').trim();

  if (!guestName || !message) {
    return { ok: false, error: 'Guest name and wish message are required.' };
  }
  if (message.length > 1000) {
    return { ok: false, error: 'Wish message must not exceed 1000 characters.' };
  }

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEET_NAMES.WISHES);
  const now = new Date();
  const wishId = 'WISH-' + Utilities.getUuid().slice(0, 8).toUpperCase();
  const settings = getSettingsObject();
  const status = settings.autoApproveWishes === false ? 'Pending' : 'Approved';

  // 1. Save to Google Sheets FIRST
  sheet.appendRow([wishId, guestId, guestName, guestSlug, message, status, now.toISOString()]);
  logActivity('SUBMIT_WISH', guestName, 'SUCCESS', 'Saved wish ' + wishId + ' (' + guestId + ')');

  // 2. Send Telegram notification automatically in clean Khmer format
  const formattedTime = Utilities.formatDate(now, Session.getScriptTimeZone() || 'Asia/Phnom_Penh', 'hh:mm a');
  const tgText = payload.customTelegramText ? String(payload.customTelegramText) : (
    '💌 សារជូនពរថ្មី (Wedding Wish)\\n' +
    '━━━━━━━━━━━━━━━━━━\\n' +
    '👤 ឈ្មោះភ្ញៀវ៖ ' + guestName + '\\n' +
    '💬 សារជូនពរ៖\\n«' + message + '»\\n' +
    '━━━━━━━━━━━━━━━━━━\\n' +
    '🕒 ម៉ោង៖ ' + formattedTime + '\\n' +
    '💒 ពិធីមង្គលការ៖ ខេង សីលា & សុឹង ផាណេត'
  );

  const tgResult = sendTelegramNotification(tgText, false);

  return {
    ok: true,
    wish: {
      wishId: wishId,
      guestId: guestId,
      guestName: guestName,
      guestSlug: guestSlug,
      message: message,
      status: status,
      createdAt: now.toISOString()
    },
    telegramNotified: tgResult.ok
  };
}

function submitOrUpdateRsvp(payload) {
  const token = String(payload.invitationToken || '').trim();
  const slug = String(payload.slug || '').trim();
  const status = String(payload.status || '').trim();
  const attendeeCount = Number(payload.attendeeCount || 0);
  const message = String(payload.cleanMessage !== undefined ? payload.cleanMessage : (payload.message || '')).trim();

  if (status !== 'Confirmed' && status !== 'Declined') {
    return { ok: false, error: 'Invalid RSVP status.' };
  }

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const guestSheet = ss.getSheetByName(SHEET_NAMES.GUESTS);
  const rsvpSheet = ss.getSheetByName(SHEET_NAMES.RSVP);

  const guestData = guestSheet.getDataRange().getValues();
  let guestRowIndex = -1;
  let guestObj = null;

  for (let i = 1; i < guestData.length; i++) {
    const row = guestData[i];
    if ((token && row[4] === token) || (slug && row[3] === slug && (!row[4] || row[4] === token))) {
      guestRowIndex = i + 1;
      guestObj = {
        guestId: row[0],
        khmerName: row[1],
        englishName: row[2],
        slug: row[3],
        invitationToken: row[4],
        allowedAttendees: Number(row[7] || 1)
      };
      break;
    }
  }

  if (!guestObj) {
    return { ok: false, error: 'Invalid guest invitation token or link.' };
  }

  const finalCount = status === 'Confirmed'
    ? Math.max(1, Math.min(attendeeCount, guestObj.allowedAttendees))
    : 0;

  const now = new Date();
  const nowIso = now.toISOString();

  // 1. Update Guest row & RSVP sheet FIRST
  guestSheet.getRange(guestRowIndex, 10).setValue(status);
  guestSheet.getRange(guestRowIndex, 11).setValue(finalCount);
  guestSheet.getRange(guestRowIndex, 13).setValue(nowIso);

  const rsvpRows = rsvpSheet.getDataRange().getValues();
  let existingRsvpRow = -1;
  let rsvpId = 'RSVP-' + Utilities.getUuid().slice(0, 8).toUpperCase();

  for (let j = 1; j < rsvpRows.length; j++) {
    if (rsvpRows[j][1] === guestObj.guestId) {
      existingRsvpRow = j + 1;
      rsvpId = rsvpRows[j][0];
      break;
    }
  }

  if (existingRsvpRow > 0) {
    rsvpSheet.getRange(existingRsvpRow, 5, 1, 6).setValues([[
      status,
      finalCount,
      guestObj.allowedAttendees,
      message,
      rsvpRows[existingRsvpRow - 1][8] || nowIso,
      nowIso
    ]]);
  } else {
    rsvpSheet.appendRow([
      rsvpId,
      guestObj.guestId,
      guestObj.khmerName,
      guestObj.englishName,
      status,
      finalCount,
      guestObj.allowedAttendees,
      message,
      nowIso,
      nowIso
    ]);
  }

  logActivity('SUBMIT_RSVP', guestObj.khmerName || guestObj.englishName, 'SUCCESS', 'RSVP ' + status + ' (' + finalCount + ' attendees)');

  // 2. Send Telegram Notification in clean Khmer format
  const formattedTime = Utilities.formatDate(now, Session.getScriptTimeZone() || 'Asia/Phnom_Penh', 'hh:mm a');
  const tgStatus = status === 'Confirmed' ? '✅ អញ្ជើញចូលរួម (Confirmed)' : '❌ មិនបានចូលរួម (Declined)';
  const tgAttendees = status === 'Confirmed' ? (finalCount + ' នាក់') : 'មិនបានចូលរួម (0 នាក់)';
  const tgText = payload.customTelegramText ? String(payload.customTelegramText) : (
    '💍 ការបញ្ជាក់ការចូលរួម (RSVP)\\n' +
    '━━━━━━━━━━━━━━━━━━\\n' +
    '👤 ឈ្មោះភ្ញៀវ៖ ' + (guestObj.khmerName || guestObj.englishName) + '\\n' +
    '📌 ស្ថានភាព៖ ' + tgStatus + '\\n' +
    '👥 ចំនួនអ្នកចូលរួម៖ ' + tgAttendees + '\\n' +
    (message ? '💬 សារជូនពរ៖ «' + message + '»\\n' : '') +
    '━━━━━━━━━━━━━━━━━━\\n' +
    '🕒 ម៉ោង៖ ' + formattedTime + '\\n' +
    '💒 ពិធីមង្គលការ៖ ខេង សីលា & សុឹង ផាណេត'
  );

  const tgResult = sendTelegramNotification(tgText, false);

  return {
    ok: true,
    rsvp: {
      rsvpId: rsvpId,
      guestId: guestObj.guestId,
      status: status,
      attendeeCount: finalCount,
      message: message,
      updatedAt: nowIso
    },
    telegramNotified: tgResult.ok
  };
}
`;
