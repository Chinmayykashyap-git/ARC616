/**
 * ============================================================================
 * ARC 616 — GOOGLE APPS SCRIPT CLOUD PERSISTENCE BACKEND
 * ============================================================================
 * Deploy as a Google Apps Script Web App bound to your ARC 616 Google Sheet:
 *   1. Create a new Google Sheet named "ARC 616 Command Centre DB".
 *   2. Open Extensions → Apps Script and paste this entire file into Code.gs.
 *   3. (Optional) Set SHARED_SECRET_TOKEN in Script Properties as ARC616_TOKEN
 *      for bearer protection.
 *   4. Run `initializeArc616Spreadsheet()` once to create all 10 tabs cleanly.
 *   5. Deploy → New deployment → Web app:
 *        - Execute as: Me
 *        - Who has access: Anyone (protected by ARC616_TOKEN if configured)
 *   6. Copy the Web App URL into ARC 616 → Sync Drawer → Cloud Endpoint URL.
 * ============================================================================
 */

var ARC616_TABS = [
  'USER_PROFILE',
  'WORKOUT_HISTORY',
  'EXERCISE_LIBRARY',
  'WORKOUT_SETS',
  'ROUTINES',
  'PERSONAL_RECORDS',
  'BODY_METRICS',
  'PROGRESS_PHOTOS',
  'RECOVERY_LOG',
  'SYNC_LOG',
];

var HEADERS = ['id', 'version', 'updatedAt', 'deleted', 'summary', 'payloadJson'];

function initializeArc616Spreadsheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  ARC616_TABS.forEach(function (tabName) {
    var sheet = ss.getSheetByName(tabName);
    if (!sheet) {
      sheet = ss.insertSheet(tabName);
    }
    if (sheet.getLastRow() === 0) {
      sheet.appendRow(HEADERS);
      sheet.setFrozenRows(1);
      sheet.getRange(1, 1, 1, HEADERS.length)
        .setFontWeight('bold')
        .setBackground('#123B32')
        .setFontColor('#00D9FF');
    }
  });
}

function verifyToken_(providedToken) {
  var expected = PropertiesService.getScriptProperties().getProperty('ARC616_TOKEN');
  if (!expected) return true; // Token optional unless configured in Script Properties
  return String(providedToken || '') === String(expected);
}

function jsonOut_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function ensureSheet_(ss, tabName) {
  if (ARC616_TABS.indexOf(tabName) === -1) {
    throw new Error('Unknown table: ' + tabName);
  }
  var sheet = ss.getSheetByName(tabName);
  if (!sheet) {
    sheet = ss.insertSheet(tabName);
    sheet.appendRow(HEADERS);
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function buildSummary_(table, payload) {
  if (!payload) return '';
  switch (table) {
    case 'USER_PROFILE':
      return (payload.athleteName || '') + ' | Target ' + payload.targetWeightKg + 'kg | Cycle ' + payload.currentCycleNumber + ' D' + payload.currentCycleDay;
    case 'WORKOUT_HISTORY':
      return 'C' + payload.cycleNumber + ' D' + payload.dayNumber + ' ' + payload.routineTitle + ' | ' + payload.totalVolumeKg + 'kg';
    case 'EXERCISE_LIBRARY':
      return payload.name + ' (' + payload.equipment + ')';
    case 'WORKOUT_SETS':
      return payload.exerciseName + ' S' + payload.setNumber + ': ' + payload.weightKg + 'kg x ' + payload.reps;
    case 'ROUTINES':
      return 'Day ' + payload.dayNumber + ': ' + payload.title;
    case 'PERSONAL_RECORDS':
      return payload.exerciseName + ' PR: ' + payload.weightKg + 'kg x ' + payload.reps + ' (e1RM ' + payload.estimated1RM + ')';
    case 'BODY_METRICS':
      return payload.date + ' | ' + payload.weightKg + 'kg | Steps ' + (payload.steps || '-');
    case 'PROGRESS_PHOTOS':
      return payload.date + ' | ' + payload.pose + ' | Drive:' + (payload.driveFileId || '');
    case 'RECOVERY_LOG':
      return payload.date + ' | Readiness ' + payload.readinessScore + '% | Sleep ' + payload.sleepHours + 'h';
    case 'SYNC_LOG':
      return payload.direction + ' | ' + payload.status + ' | ' + payload.message;
    default:
      return '';
  }
}

function doGet(e) {
  try {
    var params = (e && e.parameter) || {};
    var action = params.action || 'ping';
    if (!verifyToken_(params.token)) {
      return jsonOut_({ ok: false, error: 'Unauthorized token' });
    }

    if (action === 'ping') {
      return jsonOut_({
        ok: true,
        app: 'ARC 616',
        serverTime: new Date().toISOString(),
        tabs: ARC616_TABS,
      });
    }

    if (action === 'restore_all') {
      var ss = SpreadsheetApp.getActiveSpreadsheet();
      var tables = {};
      ARC616_TABS.forEach(function (tabName) {
        var sheet = ss.getSheetByName(tabName);
        tables[tabName] = [];
        if (!sheet || sheet.getLastRow() <= 1) return;
        var values = sheet.getRange(2, 1, sheet.getLastRow() - 1, HEADERS.length).getValues();
        values.forEach(function (row) {
          var rawJson = row[5];
          if (rawJson) {
            try {
              tables[tabName].push(JSON.parse(rawJson));
            } catch (err) {
              // Skip malformed row
            }
          }
        });
      });

      return jsonOut_({
        ok: true,
        restoredAt: new Date().toISOString(),
        tables: tables,
      });
    }

    return jsonOut_({ ok: false, error: 'Unsupported GET action: ' + action });
  } catch (err) {
    return jsonOut_({ ok: false, error: String(err) });
  }
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);
    var body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (!verifyToken_(body.token)) {
      return jsonOut_({ ok: false, error: 'Unauthorized token' });
    }

    if (body.action !== 'sync_batch') {
      return jsonOut_({ ok: false, error: 'Unsupported POST action' });
    }

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    initializeArc616Spreadsheet();

    var items = body.items || [];
    var appliedQueueIds = [];
    var conflicts = [];

    // Group items by table for fast single-pass lookup
    var byTable = {};
    items.forEach(function (item) {
      if (!byTable[item.table]) byTable[item.table] = [];
      byTable[item.table].push(item);
    });

    Object.keys(byTable).forEach(function (tabName) {
      var sheet = ensureSheet_(ss, tabName);
      var lastRow = sheet.getLastRow();
      var idToRow = {};

      if (lastRow > 1) {
        var existingRows = sheet.getRange(2, 1, lastRow - 1, HEADERS.length).getValues();
        for (var i = 0; i < existingRows.length; i++) {
          var id = String(existingRows[i][0] || '');
          if (id) {
            idToRow[id] = {
              rowIndex: i + 2,
              version: Number(existingRows[i][1] || 0),
              updatedAt: String(existingRows[i][2] || ''),
              payloadJson: String(existingRows[i][5] || ''),
            };
          }
        }
      }

      byTable[tabName].forEach(function (item) {
        var payload = item.payload || {};
        var recId = String(item.recordId || payload.id || '');
        if (!recId) return;

        var incomingVersion = Number(payload.version || 1);
        var incomingUpdated = String(payload.updatedAt || new Date().toISOString());
        var existing = idToRow[recId];

        // Conflict protection: never silently overwrite newer remote record with stale offline version
        if (
          existing &&
          (existing.version > incomingVersion ||
            (existing.version === incomingVersion && existing.updatedAt > incomingUpdated))
        ) {
          var remoteParsed = {};
          try {
            remoteParsed = JSON.parse(existing.payloadJson || '{}');
          } catch (err) {}
          conflicts.push({
            queueId: item.queueId,
            table: tabName,
            recordId: recId,
            remoteRecord: remoteParsed,
          });
          return;
        }

        var rowData = [
          recId,
          incomingVersion,
          incomingUpdated,
          payload.deleted ? 'TRUE' : 'FALSE',
          buildSummary_(tabName, payload),
          JSON.stringify(payload),
        ];

        if (existing) {
          sheet.getRange(existing.rowIndex, 1, 1, HEADERS.length).setValues([rowData]);
          existing.version = incomingVersion;
          existing.updatedAt = incomingUpdated;
          existing.payloadJson = rowData[5];
        } else {
          sheet.appendRow(rowData);
          idToRow[recId] = {
            rowIndex: sheet.getLastRow(),
            version: incomingVersion,
            updatedAt: incomingUpdated,
            payloadJson: rowData[5],
          };
        }

        appliedQueueIds.push(item.queueId);
      });
    });

    // Log batch into SYNC_LOG sheet
    var syncSheet = ensureSheet_(ss, 'SYNC_LOG');
    var logId = Utilities.getUuid();
    var nowIso = new Date().toISOString();
    var logPayload = {
      id: logId,
      version: 1,
      updatedAt: nowIso,
      syncedAt: nowIso,
      direction: 'push',
      recordsPushed: appliedQueueIds.length,
      recordsPulled: 0,
      conflictsDetected: conflicts.length,
      status: conflicts.length > 0 ? 'partial' : 'success',
      message: 'Apps Script applied ' + appliedQueueIds.length + ' items, ' + conflicts.length + ' conflicts',
    };
    syncSheet.appendRow([
      logId,
      1,
      nowIso,
      'FALSE',
      buildSummary_('SYNC_LOG', logPayload),
      JSON.stringify(logPayload),
    ]);

    return jsonOut_({
      ok: true,
      appliedQueueIds: appliedQueueIds,
      conflicts: conflicts,
      serverTime: nowIso,
    });
  } catch (err) {
    return jsonOut_({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}
