function doGet(e) {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getActiveSheet();
    var data = sheet.getDataRange().getValues();

    if (!data || data.length < 2) {
      return createJsonResponse([]);
    }

    var headers = data[0];
    var result = [];

    for (var i = 1; i < data.length; i++) {
      var row = data[i];
      // Skip empty rows
      if (row.join("").trim() === "") continue;

      var obj = {};
      for (var j = 0; j < headers.length; j++) {
        var key = headers[j].toString().trim();
        var val = row[j];

        // Format dates safely to string
        if (val instanceof Date) {
          val = val.toISOString();
        }

        obj[key] = val !== undefined && val !== null ? val : "";
      }
      result.push(obj);
    }

    return createJsonResponse(result);

  } catch (err) {
    return createJsonResponse({ error: err.toString() });
  }
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  // Wait up to 10 seconds for concurrent writes to prevent sheet collisions
  if (!lock.tryLock(10000)) {
    return createJsonResponse({ status: 'error', message: 'Server busy, try again.' });
  }

  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getActiveSheet();
    var dataRange = sheet.getDataRange().getValues();

    if (!dataRange || dataRange.length < 1) {
      return createJsonResponse({ status: 'error', message: 'Sheet is missing header row.' });
    }

    var headers = dataRange[0].map(function(h) { return h.toString().trim(); });
    var payload = JSON.parse(e.postData.contents);

    // Auto-generate ID and timestamps if not provided
    if (!payload.id) {
      payload.id = 'demo_' + Date.now();
    }
    if (!payload.createdAt) {
      payload.createdAt = new Date().toISOString();
    }
    payload.updatedAt = new Date().toISOString();

    // Check if updating an existing record (by matching ID)
    var idColumnIndex = headers.indexOf('id');
    var rowIndexToUpdate = -1;

    if (idColumnIndex !== -1 && payload.id) {
      for (var i = 1; i < dataRange.length; i++) {
        if (String(dataRange[i][idColumnIndex]) === String(payload.id)) {
          rowIndexToUpdate = i + 1; // 1-indexed row number in Google Sheets
          break;
        }
      }
    }

    // Build row array in the exact order of column headers
    var newRow = headers.map(function(header) {
      var val = payload[header];
      return val !== undefined && val !== null ? val : '';
    });

    if (rowIndexToUpdate > 0) {
      // Update existing row
      sheet.getRange(rowIndexToUpdate, 1, 1, newRow.length).setValues([newRow]);
    } else {
      // Append new row
      sheet.appendRow(newRow);

      // Copy Data Validation (Dropdowns) from Row 2 to the newly created row
      var newRowIndex = sheet.getLastRow();
      if (newRowIndex > 2) {
        var templateRange = sheet.getRange(2, 1, 1, newRow.length);
        var newRowRange = sheet.getRange(newRowIndex, 1, 1, newRow.length);
        
        templateRange.copyTo(
          newRowRange, 
          SpreadsheetApp.CopyPasteType.PASTE_DATA_VALIDATION, 
          false
        );
      }
    }

    return createJsonResponse({ status: 'success', data: payload });

  } catch (err) {
    return createJsonResponse({ status: 'error', message: err.toString() });
  } finally {
    lock.releaseLock();
  }
}

// Helper function to attach CORS headers and JSON MimeType
function createJsonResponse(data) {
  var output = ContentService.createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
    
  return output;
}