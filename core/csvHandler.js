/**
 * CSVHandler - Handles CSV file processing for BulkMail Pro
 * Manages CSV import/export, parsing, validation, and data merging
 */
class CSVHandler {
  constructor(storageManager = null) {
    this.storageManager = storageManager;
    
    // Standard CSV headers for email data
    this.standardHeaders = [
      'email',
      'name', 
      'source',
      'timestamp',
      'status',
      'lastSent',
      'sendCount'
    ];
    
    // Required headers for valid CSV import
    this.requiredHeaders = ['email'];
    
    // Maximum file size for CSV import (5MB)
    this.maxFileSize = 5 * 1024 * 1024;
    
    // CSV parsing options
    this.parseOptions = {
      delimiter: ',',
      quote: '"',
      escape: '"',
      skipEmptyLines: true,
      trimWhitespace: true
    };
  }

  /**
   * Parse CSV content and extract email data with validation
   * @param {string} content - Raw CSV content string
   * @returns {Array<Object>} Array of parsed email objects
   */
  parseCSVContent(content) {
    try {
      if (!content || typeof content !== 'string') {
        throw new Error('CSV content must be a non-empty string');
      }

      // Split content into lines
      const lines = this._splitCSVLines(content);
      
      if (lines.length === 0) {
        throw new Error('CSV file is empty');
      }

      // Parse header row
      const headerLine = lines[0];
      const headers = this._parseCSVRow(headerLine);
      
      if (headers.length === 0) {
        throw new Error('CSV file has no headers');
      }

      // Validate CSV structure
      this.validateCSVStructure(headers);

      // Parse data rows
      const emailObjects = [];
      const errors = [];

      for (let i = 1; i < lines.length; i++) {
        try {
          const dataLine = lines[i];
          
          // Skip empty lines
          if (!dataLine.trim()) {
            continue;
          }

          const values = this._parseCSVRow(dataLine);
          const emailObject = this._createEmailObjectFromRow(headers, values, i + 1);
          
          if (emailObject) {
            emailObjects.push(emailObject);
          }
        } catch (rowError) {
          errors.push(`Row ${i + 1}: ${rowError.message}`);
          console.warn(`Error parsing CSV row ${i + 1}:`, rowError);
          // Continue processing other rows instead of throwing
        }
      }

      // Log parsing results
      console.log(`Parsed ${emailObjects.length} valid emails from CSV`);
      if (errors.length > 0) {
        console.warn(`CSV parsing errors: ${errors.length} rows had issues`);
      }

      return emailObjects;
    } catch (error) {
      console.error('Error parsing CSV content:', error);
      throw new Error(`Failed to parse CSV: ${error.message}`);
    }
  }

  /**
   * Validate CSV structure and check headers and format
   * @param {Array<string>} headers - Array of CSV headers
   * @returns {boolean} True if structure is valid
   */
  validateCSVStructure(headers) {
    try {
      if (!Array.isArray(headers) || headers.length === 0) {
        throw new Error('CSV headers must be a non-empty array');
      }

      // Normalize headers for comparison
      const normalizedHeaders = headers.map(h => h.toLowerCase().trim());

      // Check for required headers
      const missingRequired = this.requiredHeaders.filter(required => 
        !normalizedHeaders.includes(required.toLowerCase())
      );

      if (missingRequired.length > 0) {
        throw new Error(`Missing required headers: ${missingRequired.join(', ')}`);
      }

      // Check for duplicate headers
      const duplicates = this._findDuplicates(normalizedHeaders);
      if (duplicates.length > 0) {
        throw new Error(`Duplicate headers found: ${duplicates.join(', ')}`);
      }

      // Validate header names (basic validation)
      const invalidHeaders = headers.filter(header => 
        !header || typeof header !== 'string' || header.trim().length === 0
      );

      if (invalidHeaders.length > 0) {
        throw new Error('CSV contains empty or invalid header names');
      }

      console.log('CSV structure validation passed');
      return true;
    } catch (error) {
      console.error('CSV structure validation failed:', error);
      throw error;
    }
  }

  /**
   * Export email data to CSV format for download with complete metadata
   * @param {Array<Object>} data - Array of email objects to export
   * @param {Object} options - Export options including filename, filters, and column selection
   * @returns {Object} Export result with CSV content and metadata
   */
  exportToCSV(data, options = {}) {
    try {
      if (!Array.isArray(data)) {
        throw new Error('Export data must be an array');
      }

      if (data.length === 0) {
        throw new Error('No data to export');
      }

      // Parse export options
      const {
        filename = null,
        includeMetadata = true,
        selectedColumns = null,
        statusFilter = null,
        dateRange = null,
        sourceFilter = null
      } = options;

      // Apply filters to data
      const filteredData = this._applyExportFilters(data, {
        statusFilter,
        dateRange,
        sourceFilter
      });

      if (filteredData.length === 0) {
        throw new Error('No data matches the specified filters');
      }

      // Generate filename if not provided
      const exportFilename = filename || this._generateExportFilename();

      // Determine headers based on options
      const headers = this._determineExportHeaders(filteredData, {
        includeMetadata,
        selectedColumns
      });

      // Create CSV content with enhanced formatting
      const csvContent = this._generateCSVContent(filteredData, headers, includeMetadata);

      // Create comprehensive export metadata
      const exportMetadata = {
        filename: exportFilename,
        recordCount: filteredData.length,
        totalRecords: data.length,
        headers: headers,
        timestamp: new Date().toISOString(),
        size: new Blob([csvContent]).size,
        filters: {
          statusFilter,
          dateRange,
          sourceFilter
        },
        includeMetadata,
        selectedColumns
      };

      console.log(`Generated CSV export: ${exportMetadata.recordCount}/${exportMetadata.totalRecords} records, ${exportMetadata.size} bytes`);

      return {
        content: csvContent,
        metadata: exportMetadata,
        blob: new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
      };
    } catch (error) {
      console.error('Error exporting to CSV:', error);
      throw new Error(`Failed to export CSV: ${error.message}`);
    }
  }

  /**
   * Import CSV file with file reading and parsing
   * @param {File} file - CSV file object from file input
   * @param {Function} progressCallback - Optional callback for progress updates
   * @returns {Promise<Object>} Import result with parsed data and statistics
   */
  async importCSV(file, progressCallback = null) {
    try {
      if (!file) {
        throw new Error('No file provided for import');
      }

      // Validate file type
      if (!this._isValidCSVFile(file)) {
        throw new Error('Invalid file type. Please select a CSV file.');
      }

      // Validate file size
      if (file.size > this.maxFileSize) {
        throw new Error(`File size exceeds maximum limit of ${this.maxFileSize / (1024 * 1024)}MB`);
      }

      // Report progress: File validation complete
      if (progressCallback) {
        progressCallback({
          stage: 'validation',
          progress: 10,
          message: 'File validation completed'
        });
      }

      // Read file content with progress tracking
      const content = await this._readFileContentWithProgress(file, progressCallback);

      // Report progress: File reading complete
      if (progressCallback) {
        progressCallback({
          stage: 'reading',
          progress: 50,
          message: 'File reading completed'
        });
      }

      // Parse CSV content with progress tracking
      const parsedData = await this._parseCSVContentWithProgress(content, progressCallback);

      // Report progress: Parsing complete
      if (progressCallback) {
        progressCallback({
          stage: 'parsing',
          progress: 100,
          message: `Parsing completed - ${parsedData.length} records processed`
        });
      }

      // Create import result
      const importResult = {
        filename: file.name,
        fileSize: file.size,
        recordCount: parsedData.length,
        timestamp: new Date().toISOString(),
        data: parsedData
      };

      console.log(`CSV import completed: ${importResult.recordCount} records from ${importResult.filename}`);
      return importResult;
    } catch (error) {
      console.error('Error importing CSV file:', error);
      throw new Error(`Failed to import CSV: ${error.message}`);
    }
  }

  /**
   * Merge imported CSV data with existing data without creating duplicates
   * @param {Array<Object>} newData - New email data from CSV import
   * @param {Function} progressCallback - Optional callback for progress updates
   * @returns {Promise<Object>} Merge result with statistics
   */
  async mergeWithExistingData(newData, progressCallback = null) {
    try {
      if (!this.storageManager) {
        throw new Error('StorageManager not available for data merging');
      }

      if (!Array.isArray(newData) || newData.length === 0) {
        return {
          totalProcessed: 0,
          newRecords: 0,
          updatedRecords: 0,
          duplicatesSkipped: 0
        };
      }

      // Report progress: Starting merge
      if (progressCallback) {
        progressCallback({
          stage: 'loading',
          progress: 0,
          message: 'Loading existing data...'
        });
      }

      // Load existing emails
      const existingEmails = await this.storageManager.loadEmails();
      
      // Report progress: Data loaded
      if (progressCallback) {
        progressCallback({
          stage: 'loading',
          progress: 20,
          message: `Loaded ${existingEmails.length} existing records`
        });
      }

      // Create map of existing emails for efficient lookup
      const existingEmailMap = new Map();
      existingEmails.forEach(email => {
        existingEmailMap.set(email.email.toLowerCase(), email);
      });

      // Process new data with progress tracking
      let newRecords = 0;
      let updatedRecords = 0;
      let duplicatesSkipped = 0;
      const mergedEmails = [...existingEmails];
      const totalRecords = newData.length;

      for (let i = 0; i < newData.length; i++) {
        const newEmail = newData[i];
        const emailKey = newEmail.email.toLowerCase();
        
        if (existingEmailMap.has(emailKey)) {
          // Email exists - check if we should update it
          const existingEmail = existingEmailMap.get(emailKey);
          
          if (this._shouldUpdateExistingEmail(existingEmail, newEmail)) {
            // Update existing email with new data
            const updatedEmail = { ...existingEmail, ...newEmail, id: existingEmail.id };
            const existingIndex = mergedEmails.findIndex(e => e.id === existingEmail.id);
            mergedEmails[existingIndex] = updatedEmail;
            existingEmailMap.set(emailKey, updatedEmail);
            updatedRecords++;
          } else {
            duplicatesSkipped++;
          }
        } else {
          // New email - add to collection
          mergedEmails.push(newEmail);
          existingEmailMap.set(emailKey, newEmail);
          newRecords++;
        }

        // Report progress for large datasets (every 100 records or at completion)
        if (progressCallback && (i % 100 === 0 || i === totalRecords - 1)) {
          const progress = 20 + Math.floor((i + 1) / totalRecords * 60); // 20-80% range
          progressCallback({
            stage: 'merging',
            progress,
            message: `Processing record ${i + 1} of ${totalRecords}...`
          });
        }
      }

      // Report progress: Saving data
      if (progressCallback) {
        progressCallback({
          stage: 'saving',
          progress: 90,
          message: 'Saving merged data...'
        });
      }

      // Save merged data
      await this.storageManager.saveEmails(mergedEmails);

      // Report progress: Complete
      if (progressCallback) {
        progressCallback({
          stage: 'complete',
          progress: 100,
          message: `Merge completed: ${newRecords} new, ${updatedRecords} updated, ${duplicatesSkipped} skipped`
        });
      }

      const mergeResult = {
        totalProcessed: newData.length,
        newRecords,
        updatedRecords,
        duplicatesSkipped
      };

      console.log('Data merge completed:', mergeResult);
      return mergeResult;
    } catch (error) {
      console.error('Error merging CSV data:', error);
      throw new Error(`Failed to merge data: ${error.message}`);
    }
  }

  /**
   * Create downloadable CSV file from email data with enhanced options
   * @param {Array<Object>} data - Email data to export
   * @param {Object} options - Export options including filename and filters
   * @returns {Promise<void>} Triggers download in browser
   */
  async downloadCSV(data, options = {}) {
    try {
      const exportResult = this.exportToCSV(data, options);
      
      // Create download link and trigger download
      const url = URL.createObjectURL(exportResult.blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = exportResult.metadata.filename;
      
      // Trigger download
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      
      // Clean up object URL
      URL.revokeObjectURL(url);
      
      console.log(`CSV download initiated: ${exportResult.metadata.filename} (${exportResult.metadata.recordCount} records)`);
    } catch (error) {
      console.error('Error downloading CSV:', error);
      throw new Error(`Failed to download CSV: ${error.message}`);
    }
  }

  /**
   * Import CSV file and merge with existing data in one operation
   * @param {File} file - CSV file object from file input
   * @param {Function} progressCallback - Optional callback for progress updates
   * @returns {Promise<Object>} Combined import and merge result
   */
  async importAndMergeCSV(file, progressCallback = null) {
    try {
      // Report overall progress: Starting import
      if (progressCallback) {
        progressCallback({
          stage: 'import',
          progress: 0,
          message: 'Starting CSV import and merge...'
        });
      }

      // Import CSV with progress tracking (0-50% of overall progress)
      const importResult = await this.importCSV(file, (progress) => {
        if (progressCallback) {
          progressCallback({
            stage: progress.stage,
            progress: Math.floor(progress.progress * 0.5), // Scale to 0-50%
            message: progress.message
          });
        }
      });

      // Report progress: Import complete, starting merge
      if (progressCallback) {
        progressCallback({
          stage: 'merge',
          progress: 50,
          message: `Import complete. Starting merge of ${importResult.recordCount} records...`
        });
      }

      // Merge data with progress tracking (50-100% of overall progress)
      const mergeResult = await this.mergeWithExistingData(importResult.data, (progress) => {
        if (progressCallback) {
          progressCallback({
            stage: progress.stage,
            progress: 50 + Math.floor(progress.progress * 0.5), // Scale to 50-100%
            message: progress.message
          });
        }
      });

      // Create combined result
      const combinedResult = {
        import: importResult,
        merge: mergeResult,
        summary: {
          filename: importResult.filename,
          fileSize: importResult.fileSize,
          totalImported: importResult.recordCount,
          newRecords: mergeResult.newRecords,
          updatedRecords: mergeResult.updatedRecords,
          duplicatesSkipped: mergeResult.duplicatesSkipped,
          timestamp: new Date().toISOString()
        }
      };

      // Report final progress
      if (progressCallback) {
        progressCallback({
          stage: 'complete',
          progress: 100,
          message: `Import and merge completed: ${mergeResult.newRecords} new, ${mergeResult.updatedRecords} updated, ${mergeResult.duplicatesSkipped} duplicates skipped`
        });
      }

      console.log('CSV import and merge completed:', combinedResult.summary);
      return combinedResult;
    } catch (error) {
      console.error('Error in CSV import and merge:', error);
      throw new Error(`Failed to import and merge CSV: ${error.message}`);
    }
  }

  // Private helper methods

  /**
   * Split CSV content into lines handling quoted content
   * @private
   */
  _splitCSVLines(content) {
    const lines = [];
    let currentLine = '';
    let inQuotes = false;
    let i = 0;

    while (i < content.length) {
      const char = content[i];
      const nextChar = content[i + 1];

      if (char === '"') {
        if (inQuotes && nextChar === '"') {
          // Escaped quote - add both quotes to preserve escaping
          currentLine += '""';
          i += 2;
          continue;
        } else {
          // Toggle quote state
          inQuotes = !inQuotes;
          currentLine += char;
        }
      } else if ((char === '\n' || char === '\r') && !inQuotes) {
        // End of line outside quotes
        if (currentLine.trim()) {
          lines.push(currentLine);
        }
        currentLine = '';
        
        // Skip \r\n combination
        if (char === '\r' && nextChar === '\n') {
          i++;
        }
        i++;
        continue;
      } else {
        currentLine += char;
      }

      i++;
    }

    // Add final line if exists
    if (currentLine.trim()) {
      lines.push(currentLine);
    }

    return lines;
  }

  /**
   * Parse a single CSV row into array of values
   * @private
   */
  _parseCSVRow(row) {
    const values = [];
    let currentValue = '';
    let inQuotes = false;
    let i = 0;

    while (i < row.length) {
      const char = row[i];
      const nextChar = row[i + 1];

      if (char === '"') {
        if (inQuotes && nextChar === '"') {
          // Escaped quote - add a single quote to the value
          currentValue += '"';
          i += 2; // Skip both quotes
          continue;
        } else {
          // Toggle quote state
          inQuotes = !inQuotes;
        }
      } else if (char === ',' && !inQuotes) {
        // Field separator outside quotes
        values.push(this.parseOptions.trimWhitespace ? currentValue.trim() : currentValue);
        currentValue = '';
        i++;
        continue;
      } else {
        currentValue += char;
      }

      i++;
    }

    // Add final value
    values.push(this.parseOptions.trimWhitespace ? currentValue.trim() : currentValue);

    return values;
  }

  /**
   * Create email object from CSV row data
   * @private
   */
  _createEmailObjectFromRow(headers, values, rowNumber) {
    try {
      if (values.length !== headers.length) {
        throw new Error(`Column count mismatch: expected ${headers.length}, got ${values.length}`);
      }

      // Create object from headers and values
      const rowData = {};
      headers.forEach((header, index) => {
        const normalizedHeader = header.toLowerCase().trim();
        rowData[normalizedHeader] = values[index] || '';
      });

      // Validate required email field
      if (!rowData.email || !rowData.email.trim()) {
        throw new Error('Email field is required and cannot be empty');
      }

      // Validate email format
      const emailAddress = rowData.email.trim().toLowerCase();
      if (!this._validateEmailFormat(emailAddress)) {
        throw new Error(`Invalid email format: ${emailAddress}`);
      }

      // Create standardized email object
      const emailObject = {
        id: this._generateId(),
        email: emailAddress,
        name: rowData.name || '',
        source: rowData.source || 'CSV Import',
        timestamp: rowData.timestamp || new Date().toISOString(),
        status: rowData.status || 'pending',
        customFields: {},
        lastSent: rowData.lastsent || null,
        sendCount: parseInt(rowData.sendcount) || 0
      };

      // Add custom fields for non-standard headers
      headers.forEach((header, index) => {
        const normalizedHeader = header.toLowerCase().trim();
        if (!this.standardHeaders.includes(normalizedHeader) && values[index]) {
          emailObject.customFields[header] = values[index];
        }
      });

      return emailObject;
    } catch (error) {
      throw new Error(`Row ${rowNumber}: ${error.message}`);
    }
  }

  /**
   * Validate email format using regex
   * @private
   */
  _validateEmailFormat(email) {
    const emailRegex = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/;
    return emailRegex.test(email);
  }

  /**
   * Find duplicate values in array
   * @private
   */
  _findDuplicates(array) {
    const seen = new Set();
    const duplicates = new Set();
    
    array.forEach(item => {
      if (seen.has(item)) {
        duplicates.add(item);
      } else {
        seen.add(item);
      }
    });
    
    return Array.from(duplicates);
  }

  /**
   * Generate export filename with timestamp and optional type
   * @private
   */
  _generateExportFilename(type = 'export') {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    return `bulkmail-${type}-${timestamp}.csv`;
  }

  /**
   * Determine headers for export based on data and options
   * @private
   */
  _determineExportHeaders(data, options = {}) {
    const { includeMetadata = true, selectedColumns = null } = options;
    
    if (selectedColumns && Array.isArray(selectedColumns)) {
      // Use explicitly selected columns
      return selectedColumns;
    }
    
    // Start with core email fields
    const coreHeaders = ['email', 'name'];
    
    // Add metadata columns next if requested
    const metadataHeaders = [];
    if (includeMetadata) {
      metadataHeaders.push('source', 'timestamp', 'status', 'lastSent', 'sendCount');
    }
    
    // Collect custom field headers from data (placed at end)
    const customFieldSet = new Set();
    data.forEach(item => {
      if (item.customFields && typeof item.customFields === 'object') {
        Object.keys(item.customFields).forEach(key => customFieldSet.add(key));
      }
      // Also check for non-standard direct properties
      Object.keys(item).forEach(key => {
        if (!['id', 'email', 'name', 'source', 'timestamp', 'status', 'lastSent', 'sendCount', 'customFields'].includes(key)) {
          customFieldSet.add(key);
        }
      });
    });
    
    // Return headers: core + metadata + custom fields
    return [...coreHeaders, ...metadataHeaders, ...customFieldSet];
  }

  /**
   * Generate CSV content from data and headers with enhanced formatting
   * @private
   */
  _generateCSVContent(data, headers, includeMetadata = true) {
    const rows = [];
    
    // Add header row with proper formatting
    const headerRow = headers.map(header => this._escapeCSVValue(header)).join(',');
    rows.push(headerRow);
    
    // Add data rows with complete metadata
    data.forEach(item => {
      const values = headers.map(header => {
        let value = '';
        
        // Handle standard fields
        switch (header.toLowerCase()) {
          case 'email':
            value = item.email || '';
            break;
          case 'name':
            value = item.name || '';
            break;
          case 'source':
            value = item.source || '';
            break;
          case 'timestamp':
            value = item.timestamp ? this._formatTimestamp(item.timestamp) : '';
            break;
          case 'status':
            value = item.status || 'pending';
            break;
          case 'lastsent':
            value = item.lastSent ? this._formatTimestamp(item.lastSent) : '';
            break;
          case 'sendcount':
            value = item.sendCount || 0;
            break;
          default:
            // Check custom fields
            if (item.customFields && item.customFields[header]) {
              value = item.customFields[header];
            } else if (item[header] !== undefined) {
              value = item[header];
            }
        }
        
        return this._escapeCSVValue(String(value));
      });
      
      rows.push(values.join(','));
    });
    
    return rows.join('\n');
  }

  /**
   * Apply export filters to data
   * @private
   */
  _applyExportFilters(data, filters) {
    let filteredData = [...data];
    
    // Apply status filter
    if (filters.statusFilter && filters.statusFilter !== 'all') {
      filteredData = filteredData.filter(item => 
        (item.status || 'pending') === filters.statusFilter
      );
    }
    
    // Apply date range filter
    if (filters.dateRange) {
      const { startDate, endDate } = filters.dateRange;
      filteredData = filteredData.filter(item => {
        if (!item.timestamp) return false;
        
        const itemDate = new Date(item.timestamp);
        const start = startDate ? new Date(startDate) : null;
        const end = endDate ? new Date(endDate) : null;
        
        if (start && itemDate < start) return false;
        if (end && itemDate > end) return false;
        
        return true;
      });
    }
    
    // Apply source filter
    if (filters.sourceFilter && filters.sourceFilter !== 'all') {
      filteredData = filteredData.filter(item => 
        (item.source || '').toLowerCase().includes(filters.sourceFilter.toLowerCase())
      );
    }
    
    return filteredData;
  }

  /**
   * Format timestamp for CSV export
   * @private
   */
  _formatTimestamp(timestamp) {
    try {
      const date = new Date(timestamp);
      if (isNaN(date.getTime())) {
        return timestamp; // Return original if invalid date
      }
      
      // Format as ISO string for consistency
      return date.toISOString();
    } catch (error) {
      return timestamp; // Return original on error
    }
  }

  /**
   * Escape CSV value for proper formatting
   * @private
   */
  _escapeCSVValue(value) {
    if (!value) return '';
    
    const stringValue = String(value);
    
    // If value contains comma, quote, or newline, wrap in quotes and escape quotes
    if (stringValue.includes(',') || stringValue.includes('"') || stringValue.includes('\n') || stringValue.includes('\r')) {
      return '"' + stringValue.replace(/"/g, '""') + '"';
    }
    
    return stringValue;
  }

  /**
   * Check if file is valid CSV file
   * @private
   */
  _isValidCSVFile(file) {
    const validTypes = ['text/csv', 'application/csv', 'text/plain'];
    const validExtensions = ['.csv', '.txt'];
    
    // Check MIME type
    if (validTypes.includes(file.type)) {
      return true;
    }
    
    // Check file extension
    const fileName = file.name.toLowerCase();
    return validExtensions.some(ext => fileName.endsWith(ext));
  }

  /**
   * Read file content as text with progress tracking
   * @private
   */
  _readFileContentWithProgress(file, progressCallback = null) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      
      reader.onprogress = (event) => {
        if (progressCallback && event.lengthComputable) {
          const progress = 10 + Math.floor((event.loaded / event.total) * 40); // 10-50% range
          progressCallback({
            stage: 'reading',
            progress,
            message: `Reading file: ${Math.floor((event.loaded / event.total) * 100)}%`
          });
        }
      };
      
      reader.onload = (event) => {
        resolve(event.target.result);
      };
      
      reader.onerror = () => {
        reject(new Error('Failed to read file content'));
      };
      
      reader.readAsText(file, 'UTF-8');
    });
  }

  /**
   * Parse CSV content with progress tracking for large files
   * @private
   */
  async _parseCSVContentWithProgress(content, progressCallback = null) {
    return new Promise((resolve, reject) => {
      try {
        // For large files, use setTimeout to allow progress updates
        setTimeout(() => {
          try {
            if (progressCallback) {
              progressCallback({
                stage: 'parsing',
                progress: 60,
                message: 'Parsing CSV content...'
              });
            }

            const result = this.parseCSVContent(content);
            
            if (progressCallback) {
              progressCallback({
                stage: 'parsing',
                progress: 90,
                message: `Parsed ${result.length} records`
              });
            }

            resolve(result);
          } catch (error) {
            reject(error);
          }
        }, 0);
      } catch (error) {
        reject(error);
      }
    });
  }

  /**
   * Read file content as text (backward compatibility)
   * @private
   */
  _readFileContent(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      
      reader.onload = (event) => {
        resolve(event.target.result);
      };
      
      reader.onerror = () => {
        reject(new Error('Failed to read file content'));
      };
      
      reader.readAsText(file, 'UTF-8');
    });
  }

  /**
   * Check if existing email should be updated with new data
   * @private
   */
  _shouldUpdateExistingEmail(existingEmail, newEmail) {
    // Update if new email has more recent data or additional information
    const existingTimestamp = new Date(existingEmail.timestamp || 0);
    const newTimestamp = new Date(newEmail.timestamp || 0);
    
    // Update if new data is more recent or has additional fields
    return newTimestamp > existingTimestamp || 
           (newEmail.name && !existingEmail.name) ||
           (Object.keys(newEmail.customFields || {}).length > Object.keys(existingEmail.customFields || {}).length);
  }

  /**
   * Get available export options based on data
   * @param {Array<Object>} data - Email data to analyze
   * @returns {Object} Available export options
   */
  getExportOptions(data) {
    if (!Array.isArray(data) || data.length === 0) {
      return {
        availableColumns: [],
        availableStatuses: [],
        availableSources: [],
        dateRange: null,
        totalRecords: 0
      };
    }

    // Collect all available columns
    const columnSet = new Set(['email', 'name', 'source', 'timestamp', 'status', 'lastSent', 'sendCount']);
    
    // Collect unique statuses and sources
    const statusSet = new Set();
    const sourceSet = new Set();
    let earliestDate = null;
    let latestDate = null;

    data.forEach(item => {
      // Add custom field columns
      if (item.customFields && typeof item.customFields === 'object') {
        Object.keys(item.customFields).forEach(key => columnSet.add(key));
      }

      // Collect statuses
      const status = item.status || 'pending';
      statusSet.add(status);

      // Collect sources
      if (item.source) {
        sourceSet.add(item.source);
      }

      // Track date range
      if (item.timestamp) {
        const date = new Date(item.timestamp);
        if (!isNaN(date.getTime())) {
          if (!earliestDate || date < earliestDate) {
            earliestDate = date;
          }
          if (!latestDate || date > latestDate) {
            latestDate = date;
          }
        }
      }
    });

    return {
      availableColumns: Array.from(columnSet),
      availableStatuses: Array.from(statusSet),
      availableSources: Array.from(sourceSet),
      dateRange: earliestDate && latestDate ? {
        earliest: earliestDate.toISOString(),
        latest: latestDate.toISOString()
      } : null,
      totalRecords: data.length
    };
  }

  /**
   * Preview export with filters applied
   * @param {Array<Object>} data - Email data to preview
   * @param {Object} options - Export options to preview
   * @returns {Object} Preview information
   */
  previewExport(data, options = {}) {
    try {
      if (!Array.isArray(data)) {
        throw new Error('Data must be an array');
      }

      const {
        statusFilter = null,
        dateRange = null,
        sourceFilter = null,
        selectedColumns = null,
        includeMetadata = true
      } = options;

      // Apply filters to get preview data
      const filteredData = this._applyExportFilters(data, {
        statusFilter,
        dateRange,
        sourceFilter
      });

      // Determine headers
      const headers = this._determineExportHeaders(filteredData, {
        includeMetadata,
        selectedColumns
      });

      // Calculate estimated file size
      const sampleContent = this._generateCSVContent(filteredData.slice(0, 10), headers, includeMetadata);
      const avgRowSize = sampleContent.split('\n').slice(1).reduce((sum, row) => sum + row.length, 0) / Math.min(10, filteredData.length);
      const estimatedSize = (headers.join(',').length + filteredData.length * avgRowSize) * 1.1; // Add 10% buffer

      return {
        totalRecords: data.length,
        filteredRecords: filteredData.length,
        headers: headers,
        estimatedSize: Math.round(estimatedSize),
        filters: {
          statusFilter,
          dateRange,
          sourceFilter
        },
        includeMetadata,
        selectedColumns: selectedColumns || headers
      };
    } catch (error) {
      console.error('Error previewing export:', error);
      throw new Error(`Failed to preview export: ${error.message}`);
    }
  }

  /**
   * Export selected emails with advanced filtering
   * @param {Array<Object>} data - All email data
   * @param {Array<string>} selectedIds - IDs of emails to export
   * @param {Object} options - Export options
   * @returns {Object} Export result
   */
  exportSelectedEmails(data, selectedIds, options = {}) {
    try {
      if (!Array.isArray(data) || !Array.isArray(selectedIds)) {
        throw new Error('Data and selectedIds must be arrays');
      }

      // Filter data to only selected emails
      const selectedData = data.filter(item => 
        selectedIds.includes(item.id) || selectedIds.includes(item.email)
      );

      if (selectedData.length === 0) {
        throw new Error('No selected emails found in data');
      }

      // Add selection info to options
      const exportOptions = {
        ...options,
        filename: options.filename || this._generateExportFilename('selected')
      };

      return this.exportToCSV(selectedData, exportOptions);
    } catch (error) {
      console.error('Error exporting selected emails:', error);
      throw new Error(`Failed to export selected emails: ${error.message}`);
    }
  }

  /**
   * Generate unique ID for email objects
   * @private
   */
  _generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
  }

  /**
   * Import CSV with progress tracking
   * @param {File} file - CSV file to import
   * @param {Object} options - Import options
   * @returns {Promise<Object>} Import result with statistics
   */
  async importCSVWithProgress(file, options = {}) {
    let progressOperationId = null;
    
    try {
      // Validate file
      if (!file || !(file instanceof File)) {
        throw new Error('Valid file is required for CSV import');
      }
      
      if (file.size > this.maxFileSize) {
        throw new Error(`File size exceeds maximum limit of ${Math.round(this.maxFileSize / 1024 / 1024)}MB`);
      }
      
      // Start progress tracking
      if (typeof globalProgressManager !== 'undefined') {
        progressOperationId = globalProgressManager.startOperation(
          globalProgressManager.OPERATION_TYPES.CSV_IMPORT,
          {
            title: 'Importing CSV',
            description: `Processing ${file.name} (${this._formatFileSize(file.size)})`,
            total: 100, // We'll update this when we know the row count
            showTimeRemaining: true
          }
        );
      }
      
      // Update progress - reading file
      if (progressOperationId) {
        globalProgressManager.updateProgress(progressOperationId, {
          current: 10,
          message: 'Reading CSV file...',
          details: `Loading ${file.name}`
        });
      }
      
      // Read file content
      const content = await this._readFileContent(file);
      
      // Update progress - parsing
      if (progressOperationId) {
        globalProgressManager.updateProgress(progressOperationId, {
          current: 30,
          message: 'Parsing CSV content...',
          details: 'Analyzing file structure and extracting data'
        });
      }
      
      // Parse CSV with progress updates
      const emails = await this._parseCSVWithProgress(content, progressOperationId);
      
      if (emails.length === 0) {
        if (progressOperationId) {
          globalProgressManager.failOperation(progressOperationId, {
            message: 'No valid emails found in CSV',
            details: 'The CSV file does not contain any valid email addresses'
          });
        }
        throw new Error('No valid emails found in CSV file');
      }
      
      // Update progress - merging data
      if (progressOperationId) {
        globalProgressManager.updateProgress(progressOperationId, {
          current: 70,
          message: 'Merging with existing data...',
          details: `Processing ${emails.length} email addresses`
        });
      }
      
      // Merge with existing data if storage manager is available
      let importedCount = emails.length;
      if (this.storageManager) {
        const mergeResult = await this._mergeWithExistingData(emails);
        importedCount = mergeResult.newEmails;
      }
      
      // Update progress - saving
      if (progressOperationId) {
        globalProgressManager.updateProgress(progressOperationId, {
          current: 90,
          message: 'Saving imported data...',
          details: `Storing ${importedCount} new email addresses`
        });
      }
      
      // Complete progress
      if (progressOperationId) {
        globalProgressManager.completeOperation(progressOperationId, {
          message: `Successfully imported ${importedCount} new email addresses`,
          details: `${importedCount} new emails added from ${file.name}`,
          nextActions: [
            'Review imported emails',
            'Start bulk email campaign',
            'Export updated list'
          ]
        });
      }
      
      return {
        success: true,
        totalEmails: emails.length,
        importedEmails: importedCount,
        duplicatesSkipped: emails.length - importedCount,
        filename: file.name,
        fileSize: file.size
      };
      
    } catch (error) {
      if (progressOperationId) {
        globalProgressManager.failOperation(progressOperationId, {
          message: 'CSV import failed',
          details: error.message
        });
      }
      throw error;
    }
  }

  /**
   * Export CSV with progress tracking
   * @param {Array} data - Data to export
   * @param {Object} options - Export options
   * @returns {Promise<Object>} Export result
   */
  async exportCSVWithProgress(data, options = {}) {
    let progressOperationId = null;
    
    try {
      if (!Array.isArray(data) || data.length === 0) {
        throw new Error('No data to export');
      }
      
      // Start progress tracking
      if (typeof globalProgressManager !== 'undefined') {
        progressOperationId = globalProgressManager.startOperation(
          globalProgressManager.OPERATION_TYPES.CSV_EXPORT,
          {
            title: 'Exporting CSV',
            description: `Creating CSV file with ${data.length} email addresses`,
            total: data.length,
            showTimeRemaining: false
          }
        );
      }
      
      // Update progress - preparing
      if (progressOperationId) {
        globalProgressManager.updateProgress(progressOperationId, {
          current: 10,
          message: 'Preparing export...',
          details: `Processing ${data.length} email addresses`
        });
      }
      
      // Generate CSV content with progress updates
      const csvResult = await this._exportToCSVWithProgress(data, options, progressOperationId);
      
      // Update progress - creating file
      if (progressOperationId) {
        globalProgressManager.updateProgress(progressOperationId, {
          current: 80,
          message: 'Creating download file...',
          details: 'Generating CSV file for download'
        });
      }
      
      // Complete progress
      if (progressOperationId) {
        globalProgressManager.completeOperation(progressOperationId, {
          message: `Successfully exported ${data.length} email addresses`,
          details: `CSV file created and ready for download`,
          nextActions: [
            'Download CSV file',
            'Import to email client',
            'Share with team'
          ]
        });
      }
      
      return csvResult;
      
    } catch (error) {
      if (progressOperationId) {
        globalProgressManager.failOperation(progressOperationId, {
          message: 'CSV export failed',
          details: error.message
        });
      }
      throw error;
    }
  }

  /**
   * Parse CSV content with progress updates
   * @private
   */
  async _parseCSVWithProgress(content, progressOperationId) {
    const lines = content.split('\n').filter(line => line.trim());
    if (lines.length < 2) return [];

    const headers = this._parseCSVRow(lines[0]);
    this.validateCSVStructure(headers);

    const emails = [];
    const batchSize = 100; // Process in batches for progress updates
    
    for (let i = 1; i < lines.length; i += batchSize) {
      const batch = lines.slice(i, Math.min(i + batchSize, lines.length));
      
      for (const line of batch) {
        try {
          const values = this._parseCSVRow(line);
          const emailObject = this._createEmailObjectFromRow(headers, values, i + 1);
          if (emailObject) {
            emails.push(emailObject);
          }
        } catch (error) {
          console.warn(`Error parsing CSV row ${i + 1}:`, error);
        }
      }
      
      // Update progress
      if (progressOperationId) {
        const progress = Math.round(((i + batchSize) / (lines.length - 1)) * 40) + 30; // 30-70% range
        globalProgressManager.updateProgress(progressOperationId, {
          current: Math.min(progress, 70),
          message: 'Parsing CSV data...',
          details: `Processing line ${Math.min(i + batchSize, lines.length - 1)} of ${lines.length - 1}`
        });
      }
      
      // Allow UI to update
      await new Promise(resolve => setTimeout(resolve, 1));
    }
    
    return emails;
  }

  /**
   * Export to CSV with progress updates
   * @private
   */
  async _exportToCSVWithProgress(data, options, progressOperationId) {
    const result = this.exportToCSV(data, options);
    
    // Simulate processing time for better UX
    const batchSize = 100;
    for (let i = 0; i < data.length; i += batchSize) {
      if (progressOperationId) {
        const progress = Math.round((i / data.length) * 70) + 10; // 10-80% range
        globalProgressManager.updateProgress(progressOperationId, {
          current: progress,
          message: 'Generating CSV content...',
          details: `Processing email ${Math.min(i + batchSize, data.length)} of ${data.length}`
        });
      }
      
      // Allow UI to update
      await new Promise(resolve => setTimeout(resolve, 1));
    }
    
    return result;
  }

  /**
   * Read file content as text
   * @private
   */
  _readFileContent(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => resolve(e.target.result);
      reader.onerror = (e) => reject(new Error('Failed to read file'));
      reader.readAsText(file);
    });
  }

  /**
   * Format file size for display
   * @private
   */
  _formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }
}

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
  module.exports = CSVHandler;
} else if (typeof window !== 'undefined') {
  window.CSVHandler = CSVHandler;
}