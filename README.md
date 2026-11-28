# BulkMail Pro Chrome Extension

A Chrome Extension for scraping email addresses from web pages and sending personalized bulk emails with resume attachments.

## Features

- **Email Scraping**: Extract email addresses from any web page
- **CSV Import/Export**: Manage recipient lists with CSV files
- **Bulk Email Sending**: Send personalized emails to multiple recipients
- **Resume Attachments**: Attach PDF, DOC, or DOCX files to emails
- **EmailJS Integration**: Send emails without a server using EmailJS
- **Three-Tab Interface**: Organized UI for scraping, sending, and setup

## Project Structure

```
bulkmail-pro-extension/
├── manifest.json              # Extension manifest (Manifest V3)
├── popup/
│   ├── popup.html            # Main popup interface
│   ├── popup.css             # Popup styling
│   └── popup.js              # Popup functionality
├── background/
│   └── background.js         # Service worker for background tasks
├── content/
│   └── contentScript.js      # Content script for email scraping
├── assets/
│   └── icons/               # Extension icons (16, 32, 48, 128px)
│       ├── icon16.png
│       ├── icon32.png
│       ├── icon48.png
│       └── icon128.png
└── README.md                # This file
```

## Installation

1. Clone or download this repository
2. Open Chrome and navigate to `chrome://extensions/`
3. Enable "Developer mode" in the top right
4. Click "Load unpacked" and select the extension directory
5. The BulkMail Pro extension should now appear in your extensions

## Usage

### 1. Email Scraping
- Navigate to any web page
- Click the BulkMail Pro extension icon
- Go to the "Scrape" tab
- Click "Scrape Current Page" to extract emails
- View and export scraped emails

### 2. Bulk Email Sending
- Go to the "Send" tab
- Import recipients from CSV or use scraped emails
- Create your email template with personalization variables
- Attach a resume file (optional)
- Click "Send Bulk Emails"

### 3. Setup and Configuration
- Go to the "Setup" tab
- Configure your EmailJS credentials
- Manage your data and settings
- Backup and restore extension data

## EmailJS Setup

To send emails, you'll need to set up EmailJS:

1. Create an account at [EmailJS](https://www.emailjs.com/)
2. Create a new email service
3. Create an email template
4. Get your Service ID, Template ID, and Public Key
5. Enter these credentials in the Setup tab

## Development

This extension is built with:
- **Manifest V3** for Chrome Extension compatibility
- **Vanilla JavaScript** for lightweight performance
- **Chrome Storage API** for data persistence
- **EmailJS** for email delivery

### Key Components

- **PopupManager**: Handles the main UI and tab navigation
- **BackgroundService**: Manages extension lifecycle and message passing
- **EmailScraper**: Extracts and validates email addresses from web pages

## Permissions

The extension requires these permissions:
- `storage`: For saving scraped emails and settings
- `activeTab`: For accessing the current tab content
- `scripting`: For injecting content scripts
- `tabs`: For tab management
- `host_permissions`: For accessing web pages to scrape emails

## Privacy

- All data is stored locally in your browser
- No data is sent to external servers except through EmailJS
- You control all email sending and data management

## License

This project is for educational and personal use.

## Support

For issues or questions, please refer to the extension documentation or create an issue in the project repository.