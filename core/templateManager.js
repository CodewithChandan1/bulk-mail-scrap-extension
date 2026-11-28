/**
 * TemplateManager - Handles email template creation, personalization, and validation
 * Supports variable substitution for personalized bulk email campaigns
 */
class TemplateManager {
  constructor(storageManager = null) {
    this.storageManager = storageManager;
    
    // Template variable patterns
    this.VARIABLE_PATTERN = /\{\{([^}]+)\}\}/g;
    this.VARIABLE_VALIDATION_PATTERN = /^[a-zA-Z_][a-zA-Z0-9_]*$/;
    
    // Built-in variables available in all templates
    this.BUILT_IN_VARIABLES = [
      'email',
      'name',
      'firstName',
      'lastName',
      'company',
      'source',
      'timestamp'
    ];
    
    // Template validation rules
    this.VALIDATION_RULES = {
      name: {
        required: true,
        minLength: 1,
        maxLength: 100,
        pattern: /^[a-zA-Z0-9\s\-_]+$/
      },
      subject: {
        required: true,
        minLength: 1,
        maxLength: 200
      },
      body: {
        required: true,
        minLength: 1,
        maxLength: 10000
      }
    };
  }

  /**
   * Create a new email template with variable support
   * @param {string} name - Template name
   * @param {string} subject - Email subject with variables
   * @param {string} body - Email body with variables
   * @param {Object} options - Additional template options
   * @returns {Object} Created template object
   */
  createTemplate(name, subject, body, options = {}) {
    try {
      // Validate input parameters
      this._validateTemplateInput(name, subject, body);
      
      // Extract variables from subject and body
      const variables = this._extractVariables(subject, body);
      
      // Create template object
      const template = {
        id: this._generateId(),
        name: name.trim(),
        subject: subject.trim(),
        body: body.trim(),
        variables: variables,
        created: new Date().toISOString(),
        lastUsed: null,
        isDefault: options.isDefault || false,
        category: options.category || 'general',
        description: options.description || '',
        tags: options.tags || []
      };
      
      console.log(`Created template: ${template.name} with ${variables.length} variables`);
      return template;
    } catch (error) {
      console.error('Error creating template:', error);
      throw new Error(`Failed to create template: ${error.message}`);
    }
  }

  /**
   * Personalize email template with recipient-specific data
   * @param {Object} template - Email template object
   * @param {Object} recipientData - Recipient data for personalization
   * @returns {Object} Personalized email content
   */
  personalizeTemplate(template, recipientData) {
    try {
      if (!template || typeof template !== 'object') {
        throw new Error('Template must be a valid object');
      }
      
      if (!recipientData || typeof recipientData !== 'object') {
        throw new Error('Recipient data must be a valid object');
      }
      
      // Prepare personalization data with built-in variables
      const personalizationData = this._preparePersonalizationData(recipientData);
      
      // Personalize subject
      const personalizedSubject = this._replaceVariables(template.subject, personalizationData);
      
      // Personalize body
      const personalizedBody = this._replaceVariables(template.body, personalizationData);
      
      // Track template usage
      const personalizedTemplate = {
        ...template,
        lastUsed: new Date().toISOString()
      };
      
      const result = {
        template: personalizedTemplate,
        subject: personalizedSubject,
        body: personalizedBody,
        recipient: recipientData,
        personalizedAt: new Date().toISOString(),
        unresolvedVariables: this._findUnresolvedVariables(personalizedSubject + ' ' + personalizedBody)
      };
      
      console.log(`Personalized template for: ${recipientData.email || 'unknown recipient'}`);
      return result;
    } catch (error) {
      console.error('Error personalizing template:', error);
      throw new Error(`Failed to personalize template: ${error.message}`);
    }
  }

  /**
   * Validate template syntax and variables
   * @param {Object} template - Template to validate
   * @returns {Object} Validation result with errors and warnings
   */
  validateTemplate(template) {
    try {
      if (!template || typeof template !== 'object') {
        throw new Error('Template must be a valid object');
      }
      
      const validation = {
        isValid: true,
        errors: [],
        warnings: [],
        variables: {
          found: [],
          missing: [],
          invalid: []
        }
      };
      
      // Validate required fields
      this._validateRequiredFields(template, validation);
      
      // Validate field formats and constraints
      this._validateFieldConstraints(template, validation);
      
      // Validate variables in subject and body
      this._validateTemplateVariables(template, validation);
      
      // Check for common issues
      this._checkCommonIssues(template, validation);
      
      // Set overall validity
      validation.isValid = validation.errors.length === 0;
      
      console.log(`Template validation completed: ${validation.isValid ? 'VALID' : 'INVALID'}`);
      return validation;
    } catch (error) {
      console.error('Error validating template:', error);
      return {
        isValid: false,
        errors: [`Validation failed: ${error.message}`],
        warnings: [],
        variables: { found: [], missing: [], invalid: [] }
      };
    }
  }

  /**
   * Save template to storage
   * @param {Object} template - Template to save
   * @returns {Promise<boolean>} Success status
   */
  async saveTemplate(template) {
    try {
      if (!this.storageManager) {
        throw new Error('StorageManager not available');
      }
      
      // Validate template before saving
      const validation = this.validateTemplate(template);
      if (!validation.isValid) {
        throw new Error(`Template validation failed: ${validation.errors.join(', ')}`);
      }
      
      // Load existing templates
      const existingTemplates = await this.loadTemplates();
      
      // Check for duplicate names (excluding self if updating)
      const duplicateName = existingTemplates.find(t => 
        t.name.toLowerCase() === template.name.toLowerCase() && t.id !== template.id
      );
      
      if (duplicateName) {
        throw new Error(`Template name '${template.name}' already exists`);
      }
      
      // Update or add template
      const updatedTemplates = this._updateTemplateList(existingTemplates, template);
      
      // Save to storage
      await this.storageManager.saveTemplates(updatedTemplates);
      
      console.log(`Template saved: ${template.name}`);
      return true;
    } catch (error) {
      console.error('Error saving template:', error);
      throw new Error(`Failed to save template: ${error.message}`);
    }
  }

  /**
   * Load all templates from storage
   * @returns {Promise<Array>} Array of template objects
   */
  async loadTemplates() {
    try {
      if (!this.storageManager) {
        throw new Error('StorageManager not available');
      }
      
      const templates = await this.storageManager.loadTemplates();
      console.log(`Loaded ${templates.length} templates from storage`);
      return templates;
    } catch (error) {
      console.error('Error loading templates:', error);
      throw new Error(`Failed to load templates: ${error.message}`);
    }
  }

  /**
   * Get template by ID
   * @param {string} templateId - Template ID
   * @returns {Promise<Object|null>} Template object or null if not found
   */
  async getTemplateById(templateId) {
    try {
      const templates = await this.loadTemplates();
      const template = templates.find(t => t.id === templateId);
      
      if (template) {
        console.log(`Found template: ${template.name}`);
      } else {
        console.log(`Template not found: ${templateId}`);
      }
      
      return template || null;
    } catch (error) {
      console.error('Error getting template by ID:', error);
      throw new Error(`Failed to get template: ${error.message}`);
    }
  }

  /**
   * Delete template by ID
   * @param {string} templateId - Template ID to delete
   * @returns {Promise<boolean>} Success status
   */
  async deleteTemplate(templateId) {
    try {
      if (!this.storageManager) {
        throw new Error('StorageManager not available');
      }
      
      const templates = await this.loadTemplates();
      const templateIndex = templates.findIndex(t => t.id === templateId);
      
      if (templateIndex === -1) {
        throw new Error(`Template not found: ${templateId}`);
      }
      
      const templateName = templates[templateIndex].name;
      templates.splice(templateIndex, 1);
      
      await this.storageManager.saveTemplates(templates);
      
      console.log(`Template deleted: ${templateName}`);
      return true;
    } catch (error) {
      console.error('Error deleting template:', error);
      throw new Error(`Failed to delete template: ${error.message}`);
    }
  }

  /**
   * Get templates by category for campaign organization
   * @param {string} category - Template category to filter by
   * @returns {Promise<Array>} Array of templates in the specified category
   */
  async getTemplatesByCategory(category) {
    try {
      const templates = await this.loadTemplates();
      const filteredTemplates = templates.filter(template => 
        template.category && template.category.toLowerCase() === category.toLowerCase()
      );
      
      console.log(`Found ${filteredTemplates.length} templates in category: ${category}`);
      return filteredTemplates;
    } catch (error) {
      console.error('Error getting templates by category:', error);
      throw new Error(`Failed to get templates by category: ${error.message}`);
    }
  }

  /**
   * Get templates by tags for flexible campaign organization
   * @param {Array|string} tags - Tag(s) to filter by
   * @returns {Promise<Array>} Array of templates matching the specified tags
   */
  async getTemplatesByTags(tags) {
    try {
      const templates = await this.loadTemplates();
      const searchTags = Array.isArray(tags) ? tags : [tags];
      
      const filteredTemplates = templates.filter(template => {
        if (!template.tags || !Array.isArray(template.tags)) return false;
        return searchTags.some(tag => 
          template.tags.some(templateTag => 
            templateTag.toLowerCase() === tag.toLowerCase()
          )
        );
      });
      
      console.log(`Found ${filteredTemplates.length} templates with tags: ${searchTags.join(', ')}`);
      return filteredTemplates;
    } catch (error) {
      console.error('Error getting templates by tags:', error);
      throw new Error(`Failed to get templates by tags: ${error.message}`);
    }
  }

  /**
   * Get template categories for campaign organization
   * @returns {Promise<Array>} Array of unique template categories
   */
  async getTemplateCategories() {
    try {
      const templates = await this.loadTemplates();
      const categories = [...new Set(templates
        .map(template => template.category)
        .filter(category => category && category.trim().length > 0)
      )].sort();
      
      console.log(`Found ${categories.length} template categories`);
      return categories;
    } catch (error) {
      console.error('Error getting template categories:', error);
      throw new Error(`Failed to get template categories: ${error.message}`);
    }
  }

  /**
   * Get all template tags for flexible organization
   * @returns {Promise<Array>} Array of unique template tags
   */
  async getTemplateTags() {
    try {
      const templates = await this.loadTemplates();
      const allTags = templates
        .filter(template => template.tags && Array.isArray(template.tags))
        .flatMap(template => template.tags)
        .filter(tag => tag && tag.trim().length > 0);
      
      const uniqueTags = [...new Set(allTags.map(tag => tag.toLowerCase()))]
        .sort()
        .map(tag => allTags.find(originalTag => originalTag.toLowerCase() === tag));
      
      console.log(`Found ${uniqueTags.length} unique template tags`);
      return uniqueTags;
    } catch (error) {
      console.error('Error getting template tags:', error);
      throw new Error(`Failed to get template tags: ${error.message}`);
    }
  }

  /**
   * Search templates by name, category, tags, or description
   * @param {string} query - Search query
   * @returns {Promise<Array>} Array of matching templates
   */
  async searchTemplates(query) {
    try {
      if (!query || typeof query !== 'string' || query.trim().length === 0) {
        return await this.loadTemplates();
      }
      
      const templates = await this.loadTemplates();
      const searchTerm = query.toLowerCase().trim();
      
      const matchingTemplates = templates.filter(template => {
        // Search in name
        if (template.name && template.name.toLowerCase().includes(searchTerm)) {
          return true;
        }
        
        // Search in category
        if (template.category && template.category.toLowerCase().includes(searchTerm)) {
          return true;
        }
        
        // Search in description
        if (template.description && template.description.toLowerCase().includes(searchTerm)) {
          return true;
        }
        
        // Search in tags
        if (template.tags && Array.isArray(template.tags)) {
          return template.tags.some(tag => 
            tag.toLowerCase().includes(searchTerm)
          );
        }
        
        return false;
      });
      
      console.log(`Found ${matchingTemplates.length} templates matching query: ${query}`);
      return matchingTemplates;
    } catch (error) {
      console.error('Error searching templates:', error);
      throw new Error(`Failed to search templates: ${error.message}`);
    }
  }

  /**
   * Get available variables for templates
   * @param {Array} recipientData - Sample recipient data to extract custom variables
   * @returns {Object} Available variables categorized
   */
  getAvailableVariables(recipientData = []) {
    try {
      const variables = {
        builtin: [...this.BUILT_IN_VARIABLES],
        custom: [],
        all: [...this.BUILT_IN_VARIABLES]
      };
      
      // Extract custom variables from recipient data
      if (Array.isArray(recipientData) && recipientData.length > 0) {
        const customFields = new Set();
        
        recipientData.forEach(recipient => {
          if (recipient.customFields && typeof recipient.customFields === 'object') {
            Object.keys(recipient.customFields).forEach(field => {
              if (this.VARIABLE_VALIDATION_PATTERN.test(field)) {
                customFields.add(field);
              }
            });
          }
        });
        
        variables.custom = Array.from(customFields).sort();
        variables.all = [...variables.builtin, ...variables.custom];
      }
      
      return variables;
    } catch (error) {
      console.error('Error getting available variables:', error);
      return {
        builtin: [...this.BUILT_IN_VARIABLES],
        custom: [],
        all: [...this.BUILT_IN_VARIABLES]
      };
    }
  }

  /**
   * Preview template with sample data
   * @param {Object} template - Template to preview
   * @param {Object} sampleData - Sample recipient data
   * @returns {Object} Preview result
   */
  previewTemplate(template, sampleData = {}) {
    try {
      // Use default sample data if none provided
      const defaultSampleData = {
        email: 'john.doe@example.com',
        name: 'John Doe',
        firstName: 'John',
        lastName: 'Doe',
        company: 'Example Corp',
        source: 'https://example.com',
        timestamp: new Date().toISOString(),
        customFields: {
          position: 'Software Engineer',
          department: 'Engineering'
        }
      };
      
      const previewData = { ...defaultSampleData, ...sampleData };
      const personalized = this.personalizeTemplate(template, previewData);
      
      return {
        template: template,
        sampleData: previewData,
        preview: {
          subject: personalized.subject,
          body: personalized.body
        },
        unresolvedVariables: personalized.unresolvedVariables,
        previewedAt: new Date().toISOString()
      };
    } catch (error) {
      console.error('Error previewing template:', error);
      throw new Error(`Failed to preview template: ${error.message}`);
    }
  }

  /**
   * Preview multiple templates for campaign comparison
   * @param {Array} templates - Array of templates to preview
   * @param {Object} sampleData - Sample recipient data
   * @returns {Array} Array of preview results
   */
  previewMultipleTemplates(templates, sampleData = {}) {
    try {
      if (!Array.isArray(templates)) {
        throw new Error('Templates must be an array');
      }
      
      const previews = templates.map(template => {
        try {
          return this.previewTemplate(template, sampleData);
        } catch (error) {
          return {
            template: template,
            error: error.message,
            previewedAt: new Date().toISOString()
          };
        }
      });
      
      console.log(`Generated previews for ${templates.length} templates`);
      return previews;
    } catch (error) {
      console.error('Error previewing multiple templates:', error);
      throw new Error(`Failed to preview multiple templates: ${error.message}`);
    }
  }

  /**
   * Get template usage statistics for campaign analysis
   * @param {string} templateId - Optional template ID to get specific stats
   * @returns {Promise<Object>} Usage statistics
   */
  async getTemplateStats(templateId = null) {
    try {
      const templates = await this.loadTemplates();
      
      if (templateId) {
        const template = templates.find(t => t.id === templateId);
        if (!template) {
          throw new Error(`Template not found: ${templateId}`);
        }
        
        return {
          id: template.id,
          name: template.name,
          category: template.category,
          created: template.created,
          lastUsed: template.lastUsed,
          isDefault: template.isDefault,
          variableCount: template.variables ? template.variables.length : 0,
          tags: template.tags || []
        };
      }
      
      // Overall statistics
      const stats = {
        totalTemplates: templates.length,
        categories: {},
        tags: {},
        recentlyUsed: [],
        neverUsed: [],
        mostUsed: null,
        oldestTemplate: null,
        newestTemplate: null
      };
      
      // Process each template
      templates.forEach(template => {
        // Category stats
        const category = template.category || 'uncategorized';
        stats.categories[category] = (stats.categories[category] || 0) + 1;
        
        // Tag stats
        if (template.tags && Array.isArray(template.tags)) {
          template.tags.forEach(tag => {
            stats.tags[tag] = (stats.tags[tag] || 0) + 1;
          });
        }
        
        // Usage tracking
        if (template.lastUsed) {
          stats.recentlyUsed.push({
            id: template.id,
            name: template.name,
            lastUsed: template.lastUsed
          });
        } else {
          stats.neverUsed.push({
            id: template.id,
            name: template.name,
            created: template.created
          });
        }
        
        // Find oldest and newest
        const createdDate = new Date(template.created);
        if (!stats.oldestTemplate || createdDate < new Date(stats.oldestTemplate.created)) {
          stats.oldestTemplate = {
            id: template.id,
            name: template.name,
            created: template.created
          };
        }
        
        if (!stats.newestTemplate || createdDate > new Date(stats.newestTemplate.created)) {
          stats.newestTemplate = {
            id: template.id,
            name: template.name,
            created: template.created
          };
        }
      });
      
      // Sort recently used by date
      stats.recentlyUsed.sort((a, b) => new Date(b.lastUsed) - new Date(a.lastUsed));
      stats.recentlyUsed = stats.recentlyUsed.slice(0, 10); // Top 10
      
      // Sort never used by creation date
      stats.neverUsed.sort((a, b) => new Date(b.created) - new Date(a.created));
      
      console.log(`Generated template statistics: ${stats.totalTemplates} total templates`);
      return stats;
    } catch (error) {
      console.error('Error getting template stats:', error);
      throw new Error(`Failed to get template stats: ${error.message}`);
    }
  }

  // Private helper methods

  /**
   * Validate template input parameters
   * @private
   */
  _validateTemplateInput(name, subject, body) {
    if (!name || typeof name !== 'string' || name.trim().length === 0) {
      throw new Error('Template name is required and must be a non-empty string');
    }
    
    if (!subject || typeof subject !== 'string' || subject.trim().length === 0) {
      throw new Error('Template subject is required and must be a non-empty string');
    }
    
    if (!body || typeof body !== 'string' || body.trim().length === 0) {
      throw new Error('Template body is required and must be a non-empty string');
    }
  }

  /**
   * Extract variables from template content
   * @private
   */
  _extractVariables(subject, body) {
    const variables = new Set();
    const content = subject + ' ' + body;
    
    let match;
    const regex = new RegExp(this.VARIABLE_PATTERN.source, this.VARIABLE_PATTERN.flags);
    while ((match = regex.exec(content)) !== null) {
      const variable = match[1].trim();
      if (this.VARIABLE_VALIDATION_PATTERN.test(variable)) {
        variables.add(variable);
      }
    }
    
    return Array.from(variables).sort();
  }

  /**
   * Prepare personalization data with built-in variables
   * @private
   */
  _preparePersonalizationData(recipientData) {
    const data = { ...recipientData };
    
    // Add built-in variables only if name exists and firstName/lastName don't
    if (data.name && !data.firstName && !data.lastName) {
      const nameParts = data.name.split(' ');
      data.firstName = nameParts[0] || '';
      data.lastName = nameParts.slice(1).join(' ') || '';
    }
    
    // Add custom fields to root level for easy access
    if (data.customFields && typeof data.customFields === 'object') {
      Object.assign(data, data.customFields);
    }
    
    // Format timestamp if present
    if (data.timestamp) {
      data.formattedTimestamp = new Date(data.timestamp).toLocaleDateString();
    }
    
    return data;
  }

  /**
   * Replace variables in content with actual values
   * @private
   */
  _replaceVariables(content, data) {
    return content.replace(this.VARIABLE_PATTERN, (match, variable) => {
      const trimmedVariable = variable.trim();
      
      if (data.hasOwnProperty(trimmedVariable)) {
        const value = data[trimmedVariable];
        return value !== null && value !== undefined ? String(value) : '';
      }
      
      // Return original placeholder if variable not found
      return match;
    });
  }

  /**
   * Find unresolved variables in content
   * @private
   */
  _findUnresolvedVariables(content) {
    const unresolved = [];
    const regex = new RegExp(this.VARIABLE_PATTERN.source, this.VARIABLE_PATTERN.flags);
    let match;
    
    while ((match = regex.exec(content)) !== null) {
      unresolved.push(match[1].trim());
    }
    
    return [...new Set(unresolved)];
  }

  /**
   * Validate required template fields
   * @private
   */
  _validateRequiredFields(template, validation) {
    const requiredFields = ['name', 'subject', 'body'];
    
    requiredFields.forEach(field => {
      if (!template[field] || typeof template[field] !== 'string' || template[field].trim().length === 0) {
        validation.errors.push(`${field} is required and must be a non-empty string`);
      }
    });
  }

  /**
   * Validate field constraints
   * @private
   */
  _validateFieldConstraints(template, validation) {
    Object.keys(this.VALIDATION_RULES).forEach(field => {
      if (template[field]) {
        const rules = this.VALIDATION_RULES[field];
        const value = template[field];
        
        if (rules.minLength && value.length < rules.minLength) {
          validation.errors.push(`${field} must be at least ${rules.minLength} characters long`);
        }
        
        if (rules.maxLength && value.length > rules.maxLength) {
          validation.errors.push(`${field} must be no more than ${rules.maxLength} characters long`);
        }
        
        if (rules.pattern && !rules.pattern.test(value)) {
          validation.errors.push(`${field} contains invalid characters`);
        }
      }
    });
  }

  /**
   * Validate template variables
   * @private
   */
  _validateTemplateVariables(template, validation) {
    const content = template.subject + ' ' + template.body;
    const regex = new RegExp(this.VARIABLE_PATTERN.source, this.VARIABLE_PATTERN.flags);
    let match;
    
    while ((match = regex.exec(content)) !== null) {
      const variable = match[1].trim();
      validation.variables.found.push(variable);
      
      if (!this.VARIABLE_VALIDATION_PATTERN.test(variable)) {
        validation.variables.invalid.push(variable);
        validation.errors.push(`Invalid variable name: ${variable}`);
      }
    }
    
    // Remove duplicates
    validation.variables.found = [...new Set(validation.variables.found)];
    validation.variables.invalid = [...new Set(validation.variables.invalid)];
  }

  /**
   * Check for common template issues
   * @private
   */
  _checkCommonIssues(template, validation) {
    // Check for unmatched braces
    const openBraces = (template.subject + template.body).match(/\{\{/g) || [];
    const closeBraces = (template.subject + template.body).match(/\}\}/g) || [];
    
    if (openBraces.length !== closeBraces.length) {
      validation.errors.push('Unmatched template variable braces');
    }
    
    // Check for empty variables
    if ((template.subject + template.body).includes('{{}}')) {
      validation.errors.push('Empty variable placeholders found');
    }
    
    // Warn about potentially missing common variables
    const hasEmailVariable = validation.variables.found.includes('email');
    const hasNameVariable = validation.variables.found.some(v => ['name', 'firstName', 'lastName'].includes(v));
    
    if (!hasEmailVariable) {
      validation.warnings.push('Consider adding {{email}} variable for personalization');
    }
    
    if (!hasNameVariable) {
      validation.warnings.push('Consider adding {{name}} or {{firstName}} variable for personalization');
    }
  }

  /**
   * Update template list with new or updated template
   * @private
   */
  _updateTemplateList(existingTemplates, template) {
    const existingIndex = existingTemplates.findIndex(t => t.id === template.id);
    
    if (existingIndex >= 0) {
      // Update existing template
      existingTemplates[existingIndex] = { ...template, lastUsed: new Date().toISOString() };
    } else {
      // Add new template
      existingTemplates.push(template);
    }
    
    return existingTemplates;
  }

  /**
   * Generate unique ID for templates
   * @private
   */
  _generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
  }
}

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
  module.exports = TemplateManager;
} else if (typeof window !== 'undefined') {
  window.TemplateManager = TemplateManager;
}