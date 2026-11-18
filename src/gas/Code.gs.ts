/**
 * Complete Google Apps Script (Code.gs) for Google Sheets + Telegram Bot Backend.
 * Users can copy this script into their Google Sheet (Extensions -> Apps Script)
 * and deploy it as a Web App (Execute as: Me, Who has access: Anyone).
 */
export const GOOGLE_APPS_SCRIPT_CODE = `/**
 * ============================================================================
 * KHENG SILA & SUENG PHANET — WEDDING INVITATION BACKEND (Google Apps Script)
 * Groom: ខេន សីលា | Bride: ស៊ឹង ផាណេត
 * Wedding Date: Friday, December 4, 2026 at 5:00 PM
 * ============================================================================
 *
 * ១. អាចដាក់ក្នុង Project Settings (⚙️) -> Script Properties (ណែនាំ!)៖
 *    - TELEGRAM_BOT_TOKEN : Token ពី @BotFather (ឧ. 7123456789:AAH...)
 *    - TELEGRAM_CHAT_ID   : Chat ID របស់អ្នក (ឧ. 786454995)
 *    - WEBSITE_URL        : Link វេបសាយធៀបការ (ឧ. https://ais-pre-e5edx3fd6ioisirddgnvy3-457703565983.us-east1.run.app)
 *    - WEB_APP_URL        : Link Apps Script Web App (.../exec)
 *
 * ២. ឬអាចដាក់ផ្ទាល់ក្នុង TELEGRAM_CONFIG ខាងក្រោមនេះក៏បាន៖
 */
var TELEGRAM_CONFIG = {
  BOT_TOKEN: '9058385149:AAEBjRbW_3qBds1_JVbgOW9APVSPKATsjeY',
  CHAT_ID: '786454995,1167315493',
  WEBSITE_URL: 'https://net-taupe-three.vercel.app/',
  WEB_APP_URL: 'https://script.google.com/macros/s/AKfycbwtMCfrMhujY1JHFP6LQLnLfni69CGWoTuoleHzacBctFn7jCf7shv1eGdMao7D1C3B/exec'
};

var SHEET_NAMES = {
  ADMINS: 'Admins',
  SETTINGS: 'WeddingSettings',
  GUESTS: 'Guests',
  INVITATIONS: 'Invitations',
  RSVP: 'RSVP',
  WISHES: 'WeddingWishes',
  LOGS: 'ActivityLogs'
};

function getBotToken() {
  var props = PropertiesService.getScriptProperties();
  return String(
    TELEGRAM_CONFIG.BOT_TOKEN ||
    props.getProperty('TELEGRAM_BOT_TOKEN') ||
    props.getProperty('BOT_TOKEN') ||
    ''
  ).trim();
}

function getChatId() {
  var props = PropertiesService.getScriptProperties();
  return String(
    TELEGRAM_CONFIG.CHAT_ID ||
    props.getProperty('TELEGRAM_CHAT_ID') ||
    props.getProperty('CHAT_ID') ||
    ''
  ).trim();
}

function getChatIdList(rawChatId) {
  var source = String(rawChatId || getChatId() || '');
  var parts = source.split(',');
  var list = [];
  for (var i = 0; i < parts.length; i++) {
    var clean = String(parts[i] || '').trim();
    if (clean) {
      list.push(clean);
    }
  }
  return list;
}

function getWebsiteUrl() {
  var props = PropertiesService.getScriptProperties();
  var url = String(
    TELEGRAM_CONFIG.WEBSITE_URL ||
    props.getProperty('WEBSITE_URL') ||
    'https://net-taupe-three.vercel.app'
  ).trim();
  return url.replace(/\\/+$/, '');
}

function getWebAppUrl() {
  var props = PropertiesService.getScriptProperties();
  var serviceUrl = '';
  try {
    serviceUrl = ScriptApp.getService().getUrl() || '';
  } catch (e) {}
  return String(
    TELEGRAM_CONFIG.WEB_APP_URL ||
    props.getProperty('WEB_APP_URL') ||
    props.getProperty('GAS_WEB_APP_URL') ||
    serviceUrl ||
    ''
  ).trim();
}

function getSpreadsheet() {
  var ss = null;
  try {
    ss = SpreadsheetApp.getActiveSpreadsheet();
  } catch (e) {}
  if (ss) return ss;

  var props = PropertiesService.getScriptProperties();
  var savedId = props.getProperty('SPREADSHEET_ID');
  if (savedId) {
    try {
      ss = SpreadsheetApp.openById(savedId);
      if (ss) return ss;
    } catch (e) {}
  }

  ss = SpreadsheetApp.create('Kheng Sila & Sueng Phanet — Wedding Database');
  props.setProperty('SPREADSHEET_ID', ss.getId());
  return ss;
}

/**
 * មុខងារទី ១៖ បង្កើតតារាងទិន្នន័យទាំង ៧ ក្នុង Google Sheets និងភ្ជាប់ Telegram Bot
 */
function setupDatabase() {
  var ss = getSpreadsheet();
  var schemas = {};
  schemas[SHEET_NAMES.ADMINS] = ['adminId', 'username', 'passwordHash', 'sessionToken', 'sessionExpiresAt', 'createdAt'];
  schemas[SHEET_NAMES.SETTINGS] = ['key', 'value', 'updatedAt'];
  schemas[SHEET_NAMES.GUESTS] = ['guestId', 'khmerName', 'englishName', 'slug', 'invitationToken', 'phoneNumber', 'category', 'allowedAttendees', 'invitationStatus', 'rsvpStatus', 'confirmedAttendees', 'createdAt', 'updatedAt'];
  schemas[SHEET_NAMES.INVITATIONS] = ['invitationId', 'guestId', 'slug', 'invitationToken', 'personalizedUrl', 'status', 'openedAt', 'sentAt', 'createdAt'];
  schemas[SHEET_NAMES.RSVP] = ['rsvpId', 'guestId', 'guestNameKm', 'guestNameEn', 'status', 'attendeeCount', 'allowedAttendees', 'message', 'submittedAt', 'updatedAt'];
  schemas[SHEET_NAMES.WISHES] = ['wishId', 'guestId', 'guestName', 'guestSlug', 'message', 'status', 'createdAt'];
  schemas[SHEET_NAMES.LOGS] = ['logId', 'timestamp', 'action', 'actor', 'status', 'details'];

  var names = Object.keys(schemas);
  for (var i = 0; i < names.length; i++) {
    var name = names[i];
    var sheet = ss.getSheetByName(name);
    if (!sheet) {
      sheet = ss.insertSheet(name);
      sheet.appendRow(schemas[name]);
      sheet.getRange(1, 1, 1, schemas[name].length).setFontWeight('bold').setBackground('#F5EFE6');
      sheet.setFrozenRows(1);
    }
  }

  var props = PropertiesService.getScriptProperties();
  if (TELEGRAM_CONFIG.BOT_TOKEN) {
    props.setProperty('TELEGRAM_BOT_TOKEN', String(TELEGRAM_CONFIG.BOT_TOKEN).trim());
  }
  if (TELEGRAM_CONFIG.CHAT_ID) {
    props.setProperty('TELEGRAM_CHAT_ID', String(TELEGRAM_CONFIG.CHAT_ID).trim());
  }
  if (TELEGRAM_CONFIG.WEBSITE_URL) {
    props.setProperty('WEBSITE_URL', String(TELEGRAM_CONFIG.WEBSITE_URL).trim().replace(/\\/+$/, ''));
  }
  if (TELEGRAM_CONFIG.WEB_APP_URL) {
    props.setProperty('WEB_APP_URL', String(TELEGRAM_CONFIG.WEB_APP_URL).trim());
  }

  var webhookResult = null;
  if (getBotToken() && getWebAppUrl()) {
    webhookResult = setupTelegramWebhook();
  }

  return {
    ok: true,
    spreadsheetUrl: ss.getUrl(),
    webhook: webhookResult,
    message: 'All 7 wedding database sheets verified.'
  };
}

/**
 * មុខងារទី ២៖ ភ្ជាប់ Telegram Bot Webhook ទៅកាន់ Google Apps Script នេះ
 * (ពេលលោកអ្នកសរសេរឈ្មោះភ្ញៀវក្នុង Bot នោះ Bot នឹងផ្ញើ Link សំបុត្រអញ្ជើញមកវិញភ្លាមៗ)
 */
function setupTelegramWebhook() {
  var botToken = getBotToken();
  var webAppUrl = getWebAppUrl();
  if (!botToken) {
    return { ok: false, error: 'សូមដាក់ BOT_TOKEN នៅក្នុង TELEGRAM_CONFIG ឬ Script Properties ជាមុនសិន។' };
  }
  if (!webAppUrl || webAppUrl.indexOf('/exec') === -1) {
    return { ok: false, error: 'សូម Deploy ជា Web App ជាមុនសិន រួចដាក់ WEB_APP_URL (.../exec) នៅក្នុង TELEGRAM_CONFIG។' };
  }

  try {
    // ពិនិត្យមើលថាតើ Web App URL បាន Deploy New Version ដែលមានកូដថ្មីហើយឬនៅ
    var checkRes = UrlFetchApp.fetch(webAppUrl, {
      method: 'post',
      contentType: 'text/plain;charset=utf-8',
      payload: JSON.stringify({ action: 'checkTelegramBotSupport' }),
      muteHttpExceptions: true
    });
    var checkBody = {};
    try {
      checkBody = JSON.parse(checkRes.getContentText());
    } catch (e) {}

    if (!checkBody || !checkBody.botWebhookSupported) {
      return {
        ok: false,
        needsNewDeploymentVersion: true,
        message: 'សូមចុច Deploy -> Manage deployments -> Edit (រូបខ្មៅដៃ) -> Version: New version -> Deploy ជាមុនសិន រួចចុច Run setupTelegramWebhook ម្ដងទៀត។'
      };
    }

    var url = 'https://api.telegram.org/bot' + botToken + '/setWebhook';
    var res = UrlFetchApp.fetch(url, {
      method: 'post',
      contentType: 'application/json',
      payload: JSON.stringify({
        url: webAppUrl,
        allowed_updates: ['message', 'edited_message']
      }),
      muteHttpExceptions: true
    });
    var body = JSON.parse(res.getContentText());
    if (body && body.ok) {
      PropertiesService.getScriptProperties().setProperty('REGISTERED_WEBHOOK_URL', webAppUrl);
      var chatIds = getChatIdList();
      if (chatIds.length > 0) {
        var readyMsg =
          '✅ <b>ភ្ជាប់ Telegram Bot ជាមួយ Google Apps Script ជោគជ័យ!</b>\\n' +
          '━━━━━━━━━━━━━━━━━━\\n' +
          'ឥឡូវនេះ លោកអ្នកគ្រាន់តែសរសេរ <b>«ឈ្មោះភ្ញៀវកិត្តិយស»</b> ផ្ញើមកក្នុង Bot នេះ នោះ Bot នឹងបង្កើតជា <b>Link សំបុត្រអញ្ជើញ</b> ត្រឡប់មកវិញភ្លាមៗដោយមិនចាំបាច់ចូល Website Admin!\\n\\n' +
          '📌 <b>សាកល្បងសរសេរឈ្មោះភ្ញៀវឥឡូវនេះ៖</b>\\n' +
          '<code>ឯកឧត្តម សុខ ដារ៉ា និង លោកជំទាវ</code>';
        for (var c = 0; c < chatIds.length; c++) {
          sendTelegramReplyToChatId(botToken, chatIds[c], readyMsg);
        }
      }
    }
    return body;
  } catch (err) {
    return { ok: false, error: String(err) };
  }
}

function autoEnsureTelegramWebhook(payload) {
  try {
    var props = PropertiesService.getScriptProperties();
    if (payload && payload.websiteUrl && !TELEGRAM_CONFIG.WEBSITE_URL && !props.getProperty('WEBSITE_URL')) {
      props.setProperty('WEBSITE_URL', String(payload.websiteUrl).trim().replace(/\\/+$/, ''));
    }
    if (payload && payload.gasWebAppUrl && String(payload.gasWebAppUrl).indexOf('/exec') !== -1) {
      var incomingGasUrl = String(payload.gasWebAppUrl).trim();
      if (!props.getProperty('WEB_APP_URL')) {
        props.setProperty('WEB_APP_URL', incomingGasUrl);
      }
      var botToken = getBotToken();
      var registeredUrl = props.getProperty('REGISTERED_WEBHOOK_URL') || '';
      if (botToken && registeredUrl !== incomingGasUrl) {
        UrlFetchApp.fetch('https://api.telegram.org/bot' + botToken + '/setWebhook', {
          method: 'post',
          contentType: 'application/json',
          payload: JSON.stringify({
            url: incomingGasUrl,
            allowed_updates: ['message', 'edited_message']
          }),
          muteHttpExceptions: true
        });
        props.setProperty('REGISTERED_WEBHOOK_URL', incomingGasUrl);
      }
    }
  } catch (e) {}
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
    var payload = {};
    if (method === 'POST' && e && e.postData && e.postData.contents) {
      payload = JSON.parse(e.postData.contents);
    } else if (e && e.parameter) {
      payload = e.parameter;
    }

    // ប្រសិនបើ Telegram Bot ផ្ញើសារចូលមកកាន់ Google Apps Script នេះ (ពេលអ្នកសរសេរឈ្មោះភ្ញៀវក្នុង Bot)
    if (payload && (payload.message || payload.edited_message || payload.channel_post)) {
      return jsonResponse(handleTelegramBotWebhook(payload));
    }

    autoEnsureTelegramWebhook(payload);

    var scriptProps = PropertiesService.getScriptProperties();
    var expectedSecret = scriptProps.getProperty('GAS_API_SECRET');
    if (expectedSecret && payload.apiSecret !== expectedSecret) {
      return jsonResponse({ ok: false, error: 'Unauthorized API secret' });
    }

    var action = payload.action || 'ping';

    switch (action) {
      case 'ping':
        return jsonResponse({
          ok: true,
          connected: true,
          telegramConfigured: Boolean(getBotToken() && getChatId()),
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

      case 'setupTelegramWebhook':
        return jsonResponse(setupTelegramWebhook());

      case 'checkTelegramBotSupport':
        return jsonResponse({ ok: true, botWebhookSupported: true });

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
  var ss = getSpreadsheet();
  var sheet = ss.getSheetByName(SHEET_NAMES.SETTINGS);
  var rows = sheet.getDataRange().getValues();
  var map = {};
  for (var i = 1; i < rows.length; i++) {
    var k = rows[i][0];
    var v = rows[i][1];
    if (k) {
      try {
        map[k] = JSON.parse(v);
      } catch (e) {
        map[k] = v;
      }
    }
  }
  var defaults = {
    groomNameKm: 'ខេន សីលា',
    brideNameKm: 'ស៊ឹង ផាណេត',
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
  };
  var mapKeys = Object.keys(map);
  for (var m = 0; m < mapKeys.length; m++) {
    var mk = mapKeys[m];
    defaults[mk] = map[mk];
  }
  return defaults;
}

function saveSettingsObject(payload) {
  var ss = getSpreadsheet();
  var sheet = ss.getSheetByName(SHEET_NAMES.SETTINGS);
  var newSettings = payload.settings || {};
  var nowIso = new Date().toISOString();

  sheet.clearContents();
  sheet.appendRow(['key', 'value', 'updatedAt']);
  var keys = Object.keys(newSettings);
  for (var i = 0; i < keys.length; i++) {
    var k = keys[i];
    sheet.appendRow([k, JSON.stringify(newSettings[k]), nowIso]);
  }
  logActivity('UPDATE_SETTINGS', 'admin', 'SUCCESS', 'Updated WeddingSettings in Google Sheets');
  return { ok: true, settings: getSettingsObject() };
}

function getApprovedWishes() {
  var ss = getSpreadsheet();
  var sheet = ss.getSheetByName(SHEET_NAMES.WISHES);
  var rows = sheet.getDataRange().getValues();
  var list = [];
  for (var i = 1; i < rows.length; i++) {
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
  var slug = String(payload.slug || '').trim().toLowerCase();
  var token = String(payload.token || '').trim();
  var ss = getSpreadsheet();
  var guestSheet = ss.getSheetByName(SHEET_NAMES.GUESTS);
  var rsvpSheet = ss.getSheetByName(SHEET_NAMES.RSVP);
  var rows = guestSheet.getDataRange().getValues();

  for (var i = 1; i < rows.length; i++) {
    var r = rows[i];
    var rowSlug = String(r[3] || '').toLowerCase();
    var rowToken = String(r[4] || '');
    if ((token && rowToken === token) || (slug && rowSlug === slug && (!token || rowToken === token))) {
      if (r[8] !== 'Opened') {
        guestSheet.getRange(i + 1, 9).setValue('Opened');
      }
      var existingRsvp = null;
      var rsvpRows = rsvpSheet.getDataRange().getValues();
      for (var j = 1; j < rsvpRows.length; j++) {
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

  // Auto-decode guest name from slug if link was generated directly via Telegram Bot
  if (slug) {
    var decodedName = String(payload.slug || slug);
    try {
      decodedName = decodeURIComponent(decodedName);
    } catch (e) {}
    decodedName = decodedName.replace(/[-_]+/g, ' ').replace(/\\s+/g, ' ').trim();
    if (decodedName) {
      var guestId = 'GST-' + Utilities.getUuid().slice(0, 6).toUpperCase();
      var newToken = token || Utilities.getUuid().replace(/-/g, '');
      var nowIso = new Date().toISOString();
      var cleanSlug = String(payload.slug || slug);
      guestSheet.appendRow([
        guestId,
        decodedName,
        '',
        cleanSlug,
        newToken,
        '',
        'Friends',
        2,
        'Opened',
        'Pending',
        0,
        nowIso,
        nowIso
      ]);
      return {
        ok: true,
        invitation: {
          guestId: guestId,
          khmerName: decodedName,
          englishName: '',
          slug: cleanSlug,
          invitationToken: newToken,
          category: 'Friends',
          allowedAttendees: 2,
          invitationStatus: 'Opened',
          rsvpStatus: 'Pending',
          existingRsvp: null
        }
      };
    }
  }
  return { ok: false, error: 'Invitation not found or invalid token.' };
}

function createGuest(payload) {
  var g = payload.guest || {};
  var ss = getSpreadsheet();
  var guestSheet = ss.getSheetByName(SHEET_NAMES.GUESTS);
  var invSheet = ss.getSheetByName(SHEET_NAMES.INVITATIONS);
  var nowIso = new Date().toISOString();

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
  var g = payload.guest || {};
  var ss = getSpreadsheet();
  var guestSheet = ss.getSheetByName(SHEET_NAMES.GUESTS);
  var rows = guestSheet.getDataRange().getValues();
  var nowIso = new Date().toISOString();

  for (var i = 1; i < rows.length; i++) {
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
        Number(g.confirmedAttendees !== undefined && g.confirmedAttendees !== null ? g.confirmedAttendees : (rows[i][10] || 0)),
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
  var guestId = payload.guestId;
  var ss = getSpreadsheet();
  var guestSheet = ss.getSheetByName(SHEET_NAMES.GUESTS);
  var rows = guestSheet.getDataRange().getValues();

  for (var i = 1; i < rows.length; i++) {
    if (rows[i][0] === guestId) {
      guestSheet.deleteRow(i + 1);
      logActivity('DELETE_GUEST', 'admin', 'SUCCESS', 'Deleted guest ' + guestId);
      return { ok: true };
    }
  }
  return { ok: false, error: 'Guest not found' };
}

function regenerateGuestToken(payload) {
  var guestId = payload.guestId;
  var newToken = payload.newToken || Utilities.getUuid().replace(/-/g, '');
  var ss = getSpreadsheet();
  var guestSheet = ss.getSheetByName(SHEET_NAMES.GUESTS);
  var rows = guestSheet.getDataRange().getValues();

  for (var i = 1; i < rows.length; i++) {
    if (rows[i][0] === guestId) {
      guestSheet.getRange(i + 1, 5).setValue(newToken);
      logActivity('REGENERATE_TOKEN', 'admin', 'SUCCESS', 'Regenerated token for guest ' + guestId);
      return { ok: true, invitationToken: newToken };
    }
  }
  return { ok: false, error: 'Guest not found' };
}

function moderateWeddingWish(payload) {
  var wishId = payload.wishId;
  var actionType = payload.moderationAction;
  var ss = getSpreadsheet();
  var sheet = ss.getSheetByName(SHEET_NAMES.WISHES);
  var rows = sheet.getDataRange().getValues();

  for (var i = 1; i < rows.length; i++) {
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
  var ss = getSpreadsheet();
  var sheet = ss.getSheetByName(SHEET_NAMES.ADMINS);
  var rows = sheet.getDataRange().getValues();
  var username = String(payload.username || '').trim();
  var passwordHash = String(payload.passwordHash || '').trim();

  if (rows.length <= 1 && username && passwordHash) {
    var token = Utilities.getUuid() + Utilities.getUuid();
    var expires = new Date(Date.now() + 86400000 * 7).toISOString();
    sheet.appendRow(['ADM-01', username, passwordHash, token, expires, new Date().toISOString()]);
    logActivity('ADMIN_CREATED', username, 'SUCCESS', 'Initialized primary admin account in Google Sheets');
    return { ok: true, sessionToken: token, username: username };
  }

  for (var i = 1; i < rows.length; i++) {
    if (rows[i][1] === username && rows[i][2] === passwordHash) {
      var sessionToken = Utilities.getUuid() + Utilities.getUuid();
      var sessionExpires = new Date(Date.now() + 86400000 * 7).toISOString();
      sheet.getRange(i + 1, 4, 1, 2).setValues([[sessionToken, sessionExpires]]);
      logActivity('ADMIN_LOGIN', username, 'SUCCESS', 'Admin authenticated via Google Sheets');
      return { ok: true, sessionToken: sessionToken, username: username };
    }
  }
  logActivity('ADMIN_LOGIN_FAILED', username, 'WARNING', 'Invalid credentials');
  return { ok: false, error: 'Invalid admin credentials' };
}

function verifyAdminSession(payload) {
  var token = String(payload.sessionToken || '').trim();
  if (!token) return { ok: false };
  var ss = getSpreadsheet();
  var sheet = ss.getSheetByName(SHEET_NAMES.ADMINS);
  var rows = sheet.getDataRange().getValues();
  for (var i = 1; i < rows.length; i++) {
    if (rows[i][3] === token) {
      return { ok: true, username: rows[i][1] };
    }
  }
  return { ok: false };
}

function getAdminDashboardData() {
  var ss = getSpreadsheet();
  var guestRows = ss.getSheetByName(SHEET_NAMES.GUESTS).getDataRange().getValues();
  var rsvpRows = ss.getSheetByName(SHEET_NAMES.RSVP).getDataRange().getValues();
  var wishRows = ss.getSheetByName(SHEET_NAMES.WISHES).getDataRange().getValues();
  var logRows = ss.getSheetByName(SHEET_NAMES.LOGS).getDataRange().getValues();

  var guests = [];
  for (var i = 1; i < guestRows.length; i++) {
    var r = guestRows[i];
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

  var rsvps = [];
  for (var j = 1; j < rsvpRows.length; j++) {
    var rr = rsvpRows[j];
    rsvps.push({
      rsvpId: rr[0],
      guestId: rr[1],
      guestNameKm: rr[2],
      guestNameEn: rr[3],
      status: rr[4],
      attendeeCount: Number(rr[5] || 0),
      allowedAttendees: Number(rr[6] || 1),
      message: rr[7],
      submittedAt: rr[8],
      updatedAt: rr[9]
    });
  }

  var wishes = [];
  for (var k = 1; k < wishRows.length; k++) {
    var wr = wishRows[k];
    wishes.push({
      wishId: wr[0],
      guestId: wr[1],
      guestName: wr[2],
      guestSlug: wr[3],
      message: wr[4],
      status: wr[5],
      createdAt: wr[6]
    });
  }

  var logs = [];
  for (var l = Math.max(1, logRows.length - 100); l < logRows.length; l++) {
    var lr = logRows[l];
    logs.push({
      logId: lr[0],
      timestamp: lr[1],
      action: lr[2],
      actor: lr[3],
      status: lr[4],
      details: lr[5]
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
  var props = PropertiesService.getScriptProperties();
  if (payload.botToken) {
    props.setProperty('TELEGRAM_BOT_TOKEN', String(payload.botToken).trim());
  }
  if (payload.chatId) {
    props.setProperty('TELEGRAM_CHAT_ID', String(payload.chatId).trim());
  }
  if (payload.websiteUrl) {
    props.setProperty('WEBSITE_URL', String(payload.websiteUrl).trim().replace(/\\/+$/, ''));
  }
  logActivity('TELEGRAM_CONFIG_UPDATED', 'admin', 'SUCCESS', 'Updated Telegram Bot credentials in Script Properties');
  return {
    ok: true,
    telegramConfigured: Boolean(getBotToken() && getChatId())
  };
}

function escapeHtmlForTelegram(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/**
 * ទទួលសារពី Telegram Bot នៅពេលលោកអ្នកសរសេរឈ្មោះភ្ញៀវ ហើយបង្កើតជា Link ផ្ញើត្រឡប់ទៅវិញភ្លាមៗ
 */
function handleTelegramBotWebhook(update) {
  var msg = update.message || update.edited_message || update.channel_post;
  if (!msg || !msg.chat || !msg.text) return { ok: true };

  var chatId = String(msg.chat.id);
  var rawText = String(msg.text || '').trim();
  var props = PropertiesService.getScriptProperties();
  var botToken = getBotToken();
  if (!botToken || !rawText) return { ok: true };

  if (!getChatId()) {
    props.setProperty('TELEGRAM_CHAT_ID', chatId);
  }

  var baseUrl = getWebsiteUrl();
  var lowerText = rawText.toLowerCase();

  if (lowerText === '/start' || lowerText === '/help' || lowerText.indexOf('/start ') === 0) {
    var welcome =
      '🙏 <b>សួស្តី! ស្វាគមន៍មកកាន់ Bot បង្កើតសំបុត្រអញ្ជើញអាពាហ៍ពិពាហ៍</b>\\n' +
      '💒 <b>ខេន សីលា &amp; ស៊ឹង ផាណេត</b>\\n' +
      '━━━━━━━━━━━━━━━━━━\\n' +
      '✍️ <b>របៀបបង្កើត Link សំបុត្រអញ្ជើញ៖</b>\\n' +
      'គ្រាន់តែសរសេរ <b>«ឈ្មោះភ្ញៀវកិត្តិយស»</b> ផ្ញើមកទីនេះ នោះ Bot នឹងបង្កើតជា <b>Link សំបុត្រអញ្ជើញ</b> ត្រឡប់មកវិញភ្លាមៗដោយមិនចាំបាច់ចូល Website Admin!\\n\\n' +
      '📌 <b>ឧទាហរណ៍៖</b>\\n' +
      '<code>ឯកឧត្តម សុខ ដារ៉ា និង លោកជំទាវ</code>\\n' +
      '━━━━━━━━━━━━━━━━━━\\n' +
      '📋 វាយ /list ដើម្បីមើលបញ្ជីឈ្មោះភ្ញៀវដែលបានបង្កើតរួច។';
    sendTelegramReplyToChatId(botToken, chatId, welcome);
    return { ok: true };
  }

  var ss = getSpreadsheet();
  var guestSheet = ss.getSheetByName(SHEET_NAMES.GUESTS);
  var invSheet = ss.getSheetByName(SHEET_NAMES.INVITATIONS);

  if (lowerText === '/list' || lowerText === '/guests' || rawText === 'បញ្ជីភ្ញៀវ') {
    var allRows = guestSheet.getDataRange().getValues();
    if (allRows.length <= 1) {
      sendTelegramReplyToChatId(botToken, chatId, '📋 មិនទាន់មានឈ្មោះភ្ញៀវនៅឡើយទេ។ សូមសរសេរឈ្មោះភ្ញៀវផ្ញើមកទីនេះដើម្បីបង្កើត Link!');
      return { ok: true };
    }
    var listLines = ['📋 <b>បញ្ជីឈ្មោះភ្ញៀវ (' + (allRows.length - 1) + ' នាក់)៖</b>', '━━━━━━━━━━━━━━━━━━'];
    var startIdx = Math.max(1, allRows.length - 20);
    var count = 1;
    for (var rIdx = allRows.length - 1; rIdx >= startIdx; rIdx--) {
      var gName = allRows[rIdx][1] || allRows[rIdx][2] || 'ភ្ញៀវកិត្តិយស';
      var gSlug = allRows[rIdx][3] || '';
      var gLink = baseUrl + '/invitation/' + encodeURIComponent(gSlug);
      listLines.push(count + '. <b>' + escapeHtmlForTelegram(gName) + '</b>\\n<code>' + gLink + '</code>');
      count++;
    }
    sendTelegramReplyToChatId(botToken, chatId, listLines.join('\\n\\n'));
    return { ok: true };
  }

  var lines = rawText.split(/\\r?\\n/).map(function(l) {
    return l.replace(/^\\/(link|add|guest|invite)\\s+/i, '').replace(/^[0-9\\u17E0-\\u17E9]+[.)]\\s*/, '').trim();
  }).filter(function(l) {
    return l.length > 0 && l.indexOf('/') !== 0;
  });

  if (lines.length === 0) return { ok: true };

  var nowIso = new Date().toISOString();
  var replyBlocks = [];
  var firstLink = '';
  var firstGuestName = '';

  for (var i = 0; i < lines.length; i++) {
    var guestName = lines[i];
    var slug = guestName.replace(/[^a-zA-Z0-9\\u1780-\\u17FF\\u19E0-\\u19FF.&()\\s-]/g, '').replace(/\\s+/g, '-').replace(/-+/g, '-');
    var guestId = 'GST-' + Utilities.getUuid().slice(0, 6).toUpperCase();
    var invToken = Utilities.getUuid().replace(/-/g, '');
    var fullLink = baseUrl + '/invitation/' + encodeURIComponent(slug);

    if (i === 0) {
      firstLink = fullLink;
      firstGuestName = guestName;
    }

    guestSheet.appendRow([guestId, guestName, '', slug, invToken, '', 'Friends', 2, 'Created', 'Pending', 0, nowIso, nowIso]);
    invSheet.appendRow(['INV-' + guestId, guestId, slug, invToken, '/invitation/' + slug, 'Created', '', '', nowIso]);

    replyBlocks.push(
      '👤 ឈ្មោះភ្ញៀវ៖ <b>' + escapeHtmlForTelegram(guestName) + '</b>\\n\\n' +
      '🔗 <b>តំណភ្ជាប់សំបុត្រអញ្ជើញ (ចុចដើម្បីបើកមើល)៖</b>\\n' + fullLink + '\\n\\n' +
      '📋 <b>ចុចលើប្រអប់ខាងក្រោម ១ ដងដើម្បី Copy Link៖</b>\\n<code>' + fullLink + '</code>'
    );
  }

  var replyMsg =
    '💌 <b>បង្កើតសំបុត្រអញ្ជើញរួចរាល់!</b>\\n' +
    '━━━━━━━━━━━━━━━━━━\\n' +
    replyBlocks.join('\\n━━━━━━━━━━━━━━━━━━\\n') + '\\n' +
    '━━━━━━━━━━━━━━━━━━\\n' +
    '💒 ពិធីមង្គលការ៖ <b>ខេន សីលា &amp; ស៊ឹង ផាណេត</b>';

  var replyMarkup = null;
  if (lines.length === 1 && firstLink.indexOf('https://') === 0) {
    var shareText = 'សូមគោរពអញ្ជើញ ' + firstGuestName + ' ចូលរួមជាភ្ញៀវកិត្តិយសក្នុងពិធីមង្គលអាពាហ៍ពិពាហ៍ ខេន សីលា & ស៊ឹង ផាណេត';
    replyMarkup = {
      inline_keyboard: [
        [{ text: '🌐 បើកមើលសំបុត្រអញ្ជើញ', url: firstLink }],
        [{ text: '📤 ផ្ញើសំបុត្រនេះទៅកាន់ភ្ញៀវ (Share)', url: 'https://t.me/share/url?url=' + encodeURIComponent(firstLink) + '&text=' + encodeURIComponent(shareText) }]
      ]
    };
  }

  sendTelegramReplyToChatId(botToken, chatId, replyMsg, replyMarkup);
  return { ok: true };
}

function sendTelegramReplyToChatId(botToken, chatId, htmlText, replyMarkup) {
  var targetIds = getChatIdList(chatId);
  for (var i = 0; i < targetIds.length; i++) {
    var singleChatId = targetIds[i];
    try {
      var previewImageUrl = getWebsiteUrl() + '/images/couple-6.jpg';
      var payloadObj = {
        chat_id: singleChatId,
        text: '<a href="' + previewImageUrl + '">&#8203;</a>' + htmlText,
        parse_mode: 'HTML',
        disable_web_page_preview: false,
        link_preview_options: {
          is_disabled: false,
          url: previewImageUrl,
          prefer_large_media: true,
          show_above_text: true
        }
      };
      if (replyMarkup) {
        payloadObj.reply_markup = replyMarkup;
      }
      var res = UrlFetchApp.fetch('https://api.telegram.org/bot' + botToken + '/sendMessage', {
        method: 'post',
        contentType: 'application/json',
        payload: JSON.stringify(payloadObj),
        muteHttpExceptions: true
      });
      if (res.getResponseCode() !== 200) {
        UrlFetchApp.fetch('https://api.telegram.org/bot' + botToken + '/sendMessage', {
          method: 'post',
          contentType: 'application/json',
          payload: JSON.stringify({
            chat_id: singleChatId,
            text: String(htmlText).replace(/<[^>]+>/g, ''),
            disable_web_page_preview: false
          }),
          muteHttpExceptions: true
        });
      }
    } catch (e) {}
  }
}

function testTelegramConnection() {
  var now = Utilities.formatDate(new Date(), Session.getScriptTimeZone() || 'Asia/Phnom_Penh', 'hh:mm a');
  var testMsg =
    '🔔 សារសាកល្បងប្រព័ន្ធ Telegram Bot\\n' +
    '━━━━━━━━━━━━━━━━━━\\n' +
    '💒 ពិធីមង្គលការ៖ ខេន សីលា & ស៊ឹង ផាណេត\\n' +
    '📅 កាលបរិច្ឆេទ៖ ថ្ងៃសុក្រ ទី០៤ ខែធ្នូ ឆ្នាំ២០២៦ (ម៉ោង ៥:០០ ល្ងាច)\\n' +
    '🕒 ម៉ោងសាកល្បង៖ ' + now + '\\n' +
    '━━━━━━━━━━━━━━━━━━\\n' +
    '✅ ប្រព័ន្ធ Google Sheets + Apps Script + Telegram Bot ដំណើរការបានយ៉ាងល្អ!';
  return sendTelegramNotification(testMsg, true);
}

function logActivity(action, actor, status, details) {
  try {
    var ss = getSpreadsheet();
    var sheet = ss.getSheetByName(SHEET_NAMES.LOGS);
    if (!sheet) return;
    sheet.appendRow([
      'LOG-' + Utilities.getUuid().slice(0, 8).toUpperCase(),
      new Date().toISOString(),
      action,
      actor || 'system',
      status || 'SUCCESS',
      details || ''
    ]);
  } catch (e) {}
}

function sendTelegramNotification(text, forceSend) {
  var botToken = getBotToken();
  var chatIds = getChatIdList();
  var settings = getSettingsObject();

  if (!forceSend && settings.telegramNotificationsEnabled === false) {
    logActivity('TELEGRAM_SKIPPED', 'system', 'WARNING', 'Telegram notifications are turned OFF in Admin Settings.');
    return { ok: false, skipped: true, reason: 'Telegram notifications disabled in settings' };
  }

  if (!botToken || chatIds.length === 0) {
    logActivity('TELEGRAM_MISSING_CONFIG', 'system', 'ERROR', 'Missing TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_ID in Script Properties.');
    return { ok: false, error: 'Missing TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_ID in Script Properties' };
  }

  var anySuccess = false;
  var lastError = '';
  for (var i = 0; i < chatIds.length; i++) {
    var targetChatId = chatIds[i];
    try {
      var url = 'https://api.telegram.org/bot' + botToken + '/sendMessage';
      var response = UrlFetchApp.fetch(url, {
        method: 'post',
        contentType: 'application/json',
        payload: JSON.stringify({
          chat_id: targetChatId,
          text: text
        }),
        muteHttpExceptions: true
      });
      var code = response.getResponseCode();
      var body = JSON.parse(response.getContentText());
      if (code === 200 && body.ok) {
        anySuccess = true;
      } else {
        lastError = body.description || 'Telegram API error';
      }
    } catch (err) {
      lastError = String(err);
    }
  }

  if (anySuccess) {
    logActivity('TELEGRAM_NOTIFICATION', 'telegram-bot', 'SUCCESS', 'Notification delivered to Chat IDs: ' + chatIds.join(', '));
    return { ok: true };
  } else {
    logActivity('TELEGRAM_NOTIFICATION', 'telegram-bot', 'ERROR', 'Telegram API error: ' + lastError);
    return { ok: false, error: lastError || 'Telegram API error' };
  }
}

function submitWeddingWish(payload) {
  var guestName = String(payload.guestName || '').trim();
  var message = String(payload.message || '').trim();
  var guestId = String(payload.cleanGuestId || payload.guestId || 'PUBLIC_VISITOR').trim();
  var guestSlug = String(payload.guestSlug || '').trim();

  if (!guestName || !message) {
    return { ok: false, error: 'Guest name and wish message are required.' };
  }
  if (message.length > 1000) {
    return { ok: false, error: 'Wish message must not exceed 1000 characters.' };
  }

  var ss = getSpreadsheet();
  var sheet = ss.getSheetByName(SHEET_NAMES.WISHES);
  var now = new Date();
  var wishId = 'WISH-' + Utilities.getUuid().slice(0, 8).toUpperCase();
  var settings = getSettingsObject();
  var status = settings.autoApproveWishes === false ? 'Pending' : 'Approved';

  sheet.appendRow([wishId, guestId, guestName, guestSlug, message, status, now.toISOString()]);
  logActivity('SUBMIT_WISH', guestName, 'SUCCESS', 'Saved wish ' + wishId + ' (' + guestId + ')');

  var formattedTime = Utilities.formatDate(now, Session.getScriptTimeZone() || 'Asia/Phnom_Penh', 'hh:mm a');
  var tgText = payload.customTelegramText ? String(payload.customTelegramText) : (
    '💌 សារជូនពរថ្មី (Wedding Wish)\\n' +
    '━━━━━━━━━━━━━━━━━━\\n' +
    '👤 ឈ្មោះភ្ញៀវ៖ ' + guestName + '\\n' +
    '💬 សារជូនពរ៖\\n«' + message + '»\\n' +
    '━━━━━━━━━━━━━━━━━━\\n' +
    '🕒 ម៉ោង៖ ' + formattedTime + '\\n' +
    '💒 ពិធីមង្គលការ៖ ខេន សីលា & ស៊ឹង ផាណេត'
  );

  var tgResult = sendTelegramNotification(tgText, false);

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
  var token = String(payload.invitationToken || '').trim();
  var slug = String(payload.slug || '').trim();
  var status = String(payload.status || '').trim();
  var attendeeCount = Number(payload.attendeeCount || 0);
  var message = String(payload.cleanMessage !== undefined ? payload.cleanMessage : (payload.message || '')).trim();

  if (status !== 'Confirmed' && status !== 'Declined') {
    return { ok: false, error: 'Invalid RSVP status.' };
  }

  var ss = getSpreadsheet();
  var guestSheet = ss.getSheetByName(SHEET_NAMES.GUESTS);
  var rsvpSheet = ss.getSheetByName(SHEET_NAMES.RSVP);

  var guestData = guestSheet.getDataRange().getValues();
  var guestRowIndex = -1;
  var guestObj = null;

  for (var i = 1; i < guestData.length; i++) {
    var row = guestData[i];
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

  var finalCount = status === 'Confirmed'
    ? Math.max(1, Math.min(attendeeCount, guestObj.allowedAttendees))
    : 0;

  var now = new Date();
  var nowIso = now.toISOString();

  guestSheet.getRange(guestRowIndex, 10).setValue(status);
  guestSheet.getRange(guestRowIndex, 11).setValue(finalCount);
  guestSheet.getRange(guestRowIndex, 13).setValue(nowIso);

  var rsvpRows = rsvpSheet.getDataRange().getValues();
  var existingRsvpRow = -1;
  var rsvpId = 'RSVP-' + Utilities.getUuid().slice(0, 8).toUpperCase();

  for (var j = 1; j < rsvpRows.length; j++) {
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

  var formattedTime = Utilities.formatDate(now, Session.getScriptTimeZone() || 'Asia/Phnom_Penh', 'hh:mm a');
  var tgStatus = status === 'Confirmed' ? '✅ អញ្ជើញចូលរួម (Confirmed)' : '❌ មិនបានចូលរួម (Declined)';
  var tgAttendees = status === 'Confirmed' ? (finalCount + ' នាក់') : 'មិនបានចូលរួម (0 នាក់)';
  var tgText = payload.customTelegramText ? String(payload.customTelegramText) : (
    '💍 ការបញ្ជាក់ការចូលរួម (RSVP)\\n' +
    '━━━━━━━━━━━━━━━━━━\\n' +
    '👤 ឈ្មោះភ្ញៀវ៖ ' + (guestObj.khmerName || guestObj.englishName) + '\\n' +
    '📌 ស្ថានភាព៖ ' + tgStatus + '\\n' +
    '👥 ចំនួនអ្នកចូលរួម៖ ' + tgAttendees + '\\n' +
    (message ? '💬 សារជូនពរ៖ «' + message + '»\\n' : '') +
    '━━━━━━━━━━━━━━━━━━\\n' +
    '🕒 ម៉ោង៖ ' + formattedTime + '\\n' +
    '💒 ពិធីមង្គលការ៖ ខេន សីលា & ស៊ឹង ផាណេត'
  );

  var tgResult = sendTelegramNotification(tgText, false);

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
