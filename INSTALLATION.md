# BulkMail Pro - Installation Guide

## Quick Start

Follow these steps to install and test the BulkMail Pro Chrome Extension:

### 1. Load the Extension

1. Open Google Chrome
2. Navigate to `chrome://extensions/`
3. Enable **Developer mode** (toggle in the top right corner)
4. Click **"Load unpacked"**
5. Select the `bulkmail-pro-extension` folder
6. The extension should now appear in your extensions list

### 2. Verify Installation

1. Look for the BulkMail Pro icon in your Chrome toolbar
2. If you don't see it, click the puzzle piece icon and pin BulkMail Pro
3. Click the extension icon to open the popup interface
4. You should see three tabs: Scrape, Send, and Setup

### 3. Test Email Scraping

1. Navigate to any website with email addresses (e.g., a contact page)
2. Click the BulkMail Pro extension icon
3. Make sure you're on the "Scrape" tab
4. Click **"Scrape Current Page"**
5. The extension should find and display any email addresses on the page

### 4. Test Basic Functionality

#### Scrape Tab:
- ✅ Scrape button works
- ✅ Email count updates
- ✅ Email list displays found addresses
- ✅ Export and Clear buttons are enabled when emails are found

#### Send Tab:
- ✅ Template fields are editable
- ✅ File upload for resume works
- ✅ Import CSV button is functional
- ✅ Send button shows (functionality will be added in later tasks)

#### Setup Tab:
- ✅ EmailJS configuration fields are editable
- ✅ Data management buttons are present
- ✅ Extension info displays correctly

### 5. Troubleshooting

#### Extension doesn't load:
- Make sure you selected the correct folder containing `manifest.json`
- Check the Chrome Extensions page for any error messages
- Ensure Developer mode is enabled

#### Scraping doesn't work:
- Make sure you're on a webpage with email addresses
- Check the browser console for any error messages
- Try refreshing the page and the extension

#### Popup doesn't open:
- Try reloading the extension
- Check if there are any JavaScript errors in the console
- Make sure the extension is enabled

### 6. Development Testing

For developers testing the extension:

1. **Console Logging**: Open Chrome DevTools to see console messages
2. **Background Script**: Check `chrome://extensions/` → BulkMail Pro → "service worker" link
3. **Content Script**: Console messages appear in the webpage's DevTools
4. **Storage**: Use Chrome DevTools → Application → Storage → Extension Storage

### 7. Next Steps

This is the foundational structure for the BulkMail Pro extension. The following features will be implemented in subsequent tasks:

- **Storage Management System** (Task 2)
- **Email Scraping Functionality** (Task 3)
- **CSV File Handling** (Task 5)
- **Email Template Management** (Task 6)
- **File Attachment Handling** (Task 7)
- **Bulk Email Sending** (Task 8)
- **EmailJS Integration** (Task 10)

### 8. Current Limitations

- Email scraping is basic (will be enhanced in Task 3)
- Bulk sending is not yet implemented
- EmailJS integration is not yet functional
- CSV import/export needs full implementation
- File attachments are validated but not processed

The extension provides a complete UI foundation and basic scraping capability, ready for the implementation of core business logic in subsequent tasks.