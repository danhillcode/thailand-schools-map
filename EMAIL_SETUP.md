# Email Collection Setup

## Step 1: Create a Google Sheet

1. Go to [Google Sheets](https://sheets.google.com)
2. Create a new spreadsheet
3. Name it "Thailand Schools Email List"
4. Add headers in row 1: `Email` (A1) and `Timestamp` (B1)

## Step 2: Create Google Apps Script

1. In your Google Sheet, go to **Extensions > Apps Script**
2. Delete any code there and paste this:

```javascript
function doPost(e) {
  try {
    var sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
    var data = JSON.parse(e.postData.contents);

    sheet.appendRow([
      data.email,
      data.timestamp
    ]);

    return ContentService.createTextOutput('Success');
  } catch (error) {
    return ContentService.createTextOutput('Error: ' + error);
  }
}
```

3. Click **Save** (disk icon)
4. Click **Deploy > New deployment**
5. Click the gear icon next to "Select type" and choose **Web app**
6. Set:
   - Description: "Email collector"
   - Execute as: **Me**
   - Who has access: **Anyone**
7. Click **Deploy**
8. Copy the **Web app URL** (it will look like: `https://script.google.com/macros/s/...`)

## Step 3: Update Your Map

1. Open `script.js`
2. Find line 82: `const webhookURL = 'YOUR_GOOGLE_APPS_SCRIPT_URL';`
3. Replace `YOUR_GOOGLE_APPS_SCRIPT_URL` with your actual URL
4. Save and push to GitHub:
   ```bash
   git add script.js
   git commit -m "Add email collection"
   git push
   ```

Done! Emails will now be logged to your Google Sheet.
