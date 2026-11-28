/**
 * Unit Tests for TemplateManager
 * Tests template creation, personalization, validation, and storage operations
 */

// Mock StorageManager for testing
class MockStorageManager {
  constructor() {
    this.templates = [];
  }

  async saveTemplates(templates) {
    this.templates = [...templates];
    return true;
  }

  async loadTemplates() {
    return [...this.templates];
  }
}

// Import TemplateManager (adjust path as needed for test environment)
const TemplateManager = require('./templateManager.js');

describe('TemplateManager', () => {
  let templateManager;
  let mockStorageManager;

  beforeEach(() => {
    mockStorageManager = new MockStorageManager();
    templateManager = new TemplateManager(mockStorageManager);
  });

  describe('createTemplate', () => {
    test('should create template with basic information', () => {
      const template = templateManager.createTemplate(
        'Job Application',
        'Application for {{position}} at {{company}}',
        'Dear {{name}},\n\nI am interested in the {{position}} role at {{company}}.\n\nBest regards,\nJohn Doe'
      );

      expect(template).toMatchObject({
        name: 'Job Application',
        subject: 'Application for {{position}} at {{company}}',
        body: 'Dear {{name}},\n\nI am interested in the {{position}} role at {{company}}.\n\nBest regards,\nJohn Doe',
        variables: ['company', 'name', 'position'],
        isDefault: false,
        category: 'general'
      });
      expect(template.id).toBeDefined();
      expect(template.created).toBeDefined();
    });

    test('should extract variables from subject and body', () => {
      const template = templateManager.createTemplate(
        'Test Template',
        'Hello {{firstName}} {{lastName}}',
        'Your email is {{email}} and you work at {{company}}. Position: {{position}}'
      );

      expect(template.variables).toEqual(['company', 'email', 'firstName', 'lastName', 'position']);
    });

    test('should handle templates with no variables', () => {
      const template = templateManager.createTemplate(
        'Static Template',
        'Static Subject',
        'This is a static email body with no variables.'
      );

      expect(template.variables).toEqual([]);
    });

    test('should throw error for invalid input', () => {
      expect(() => {
        templateManager.createTemplate('', 'Subject', 'Body');
      }).toThrow('Template name is required');

      expect(() => {
        templateManager.createTemplate('Name', '', 'Body');
      }).toThrow('Template subject is required');

      expect(() => {
        templateManager.createTemplate('Name', 'Subject', '');
      }).toThrow('Template body is required');
    });

    test('should create template with options', () => {
      const template = templateManager.createTemplate(
        'Premium Template',
        'Subject',
        'Body',
        {
          isDefault: true,
          category: 'sales',
          description: 'Sales outreach template',
          tags: ['sales', 'outreach']
        }
      );

      expect(template.isDefault).toBe(true);
      expect(template.category).toBe('sales');
      expect(template.description).toBe('Sales outreach template');
      expect(template.tags).toEqual(['sales', 'outreach']);
    });
  });

  describe('personalizeTemplate', () => {
    let template;

    beforeEach(() => {
      template = templateManager.createTemplate(
        'Test Template',
        'Hello {{firstName}} {{lastName}}',
        'Dear {{name}},\n\nYour email is {{email}} and you work at {{company}}.\n\nBest regards'
      );
    });

    test('should personalize template with recipient data', () => {
      const recipientData = {
        email: 'john.doe@example.com',
        name: 'John Doe',
        firstName: 'John',
        lastName: 'Doe',
        company: 'Example Corp'
      };

      const result = templateManager.personalizeTemplate(template, recipientData);

      expect(result.subject).toBe('Hello John Doe');
      expect(result.body).toBe('Dear John Doe,\n\nYour email is john.doe@example.com and you work at Example Corp.\n\nBest regards');
      expect(result.recipient).toEqual(recipientData);
      expect(result.unresolvedVariables).toEqual([]);
    });

    test('should handle missing variables gracefully', () => {
      const recipientData = {
        email: 'john.doe@example.com',
        name: 'John Doe'
        // Missing firstName, lastName, company
      };

      const result = templateManager.personalizeTemplate(template, recipientData);

      expect(result.subject).toBe('Hello John Doe'); // firstName/lastName extracted from name
      expect(result.body).toContain('Dear John Doe');
      expect(result.body).toContain('john.doe@example.com');
      expect(result.body).toContain('you work at {{company}}'); // Unresolved variable
      expect(result.unresolvedVariables).toEqual(['company']);
    });

    test('should extract firstName and lastName from name if not provided', () => {
      const recipientData = {
        email: 'jane.smith@example.com',
        name: 'Jane Smith',
        company: 'Test Corp'
      };

      const result = templateManager.personalizeTemplate(template, recipientData);

      expect(result.subject).toBe('Hello Jane Smith');
      expect(result.body).toContain('Dear Jane Smith');
    });

    test('should handle custom fields', () => {
      const templateWithCustom = templateManager.createTemplate(
        'Custom Template',
        'Application for {{position}}',
        'Dear {{name}}, I am interested in the {{position}} role in the {{department}} department.'
      );

      const recipientData = {
        email: 'john@example.com',
        name: 'John Doe',
        customFields: {
          position: 'Software Engineer',
          department: 'Engineering'
        }
      };

      const result = templateManager.personalizeTemplate(templateWithCustom, recipientData);

      expect(result.subject).toBe('Application for Software Engineer');
      expect(result.body).toBe('Dear John Doe, I am interested in the Software Engineer role in the Engineering department.');
    });

    test('should throw error for invalid input', () => {
      expect(() => {
        templateManager.personalizeTemplate(null, {});
      }).toThrow('Template must be a valid object');

      expect(() => {
        templateManager.personalizeTemplate(template, null);
      }).toThrow('Recipient data must be a valid object');
    });

    test('should identify unresolved variables', () => {
      const templateWithUnresolved = templateManager.createTemplate(
        'Unresolved Template',
        'Hello {{unknownVar}}',
        'Your {{anotherUnknown}} is important.'
      );

      const recipientData = {
        email: 'test@example.com',
        name: 'Test User'
      };

      const result = templateManager.personalizeTemplate(templateWithUnresolved, recipientData);

      expect(result.unresolvedVariables).toEqual(['unknownVar', 'anotherUnknown']);
      expect(result.subject).toBe('Hello {{unknownVar}}');
      expect(result.body).toBe('Your {{anotherUnknown}} is important.');
    });
  });

  describe('validateTemplate', () => {
    test('should validate correct template', () => {
      const template = templateManager.createTemplate(
        'Valid Template',
        'Subject with {{name}}',
        'Body with {{email}} and {{company}}'
      );

      const validation = templateManager.validateTemplate(template);

      expect(validation.isValid).toBe(true);
      expect(validation.errors).toEqual([]);
      expect(validation.variables.found).toEqual(['name', 'email', 'company']);
      expect(validation.variables.invalid).toEqual([]);
    });

    test('should detect missing required fields', () => {
      const invalidTemplate = {
        name: '',
        subject: 'Subject',
        body: ''
      };

      const validation = templateManager.validateTemplate(invalidTemplate);

      expect(validation.isValid).toBe(false);
      expect(validation.errors).toContain('name is required and must be a non-empty string');
      expect(validation.errors).toContain('body is required and must be a non-empty string');
    });

    test('should detect invalid variable names', () => {
      const template = {
        name: 'Test Template',
        subject: 'Hello {{123invalid}} and {{valid-name}}',
        body: 'Body with {{$pecial}} characters'
      };

      const validation = templateManager.validateTemplate(template);

      expect(validation.isValid).toBe(false);
      expect(validation.variables.invalid).toContain('123invalid');
      expect(validation.variables.invalid).toContain('valid-name');
      expect(validation.variables.invalid).toContain('$pecial');
    });

    test('should detect unmatched braces', () => {
      const template = {
        name: 'Broken Template',
        subject: 'Hello {{name}',
        body: 'Missing closing brace {{email and extra }}'
      };

      const validation = templateManager.validateTemplate(template);

      expect(validation.isValid).toBe(false);
      expect(validation.errors).toContain('Unmatched template variable braces');
    });

    test('should detect empty variables', () => {
      const template = {
        name: 'Empty Vars Template',
        subject: 'Hello {{}}',
        body: 'Empty variable {{}}'
      };

      const validation = templateManager.validateTemplate(template);

      expect(validation.isValid).toBe(false);
      expect(validation.errors).toContain('Empty variable placeholders found');
    });

    test('should provide warnings for missing common variables', () => {
      const template = {
        name: 'No Personal Template',
        subject: 'Generic Subject',
        body: 'Generic body with no personalization'
      };

      const validation = templateManager.validateTemplate(template);

      expect(validation.isValid).toBe(true);
      expect(validation.warnings).toContain('Consider adding {{email}} variable for personalization');
      expect(validation.warnings).toContain('Consider adding {{name}} or {{firstName}} variable for personalization');
    });

    test('should validate field length constraints', () => {
      const template = {
        name: 'A'.repeat(101), // Too long
        subject: 'B'.repeat(201), // Too long
        body: 'Valid body'
      };

      const validation = templateManager.validateTemplate(template);

      expect(validation.isValid).toBe(false);
      expect(validation.errors).toContain('name must be no more than 100 characters long');
      expect(validation.errors).toContain('subject must be no more than 200 characters long');
    });
  });

  describe('saveTemplate and loadTemplates', () => {
    test('should save and load templates', async () => {
      const template = templateManager.createTemplate(
        'Test Template',
        'Subject',
        'Body'
      );

      await templateManager.saveTemplate(template);
      const templates = await templateManager.loadTemplates();

      expect(templates).toHaveLength(1);
      expect(templates[0]).toMatchObject({
        name: 'Test Template',
        subject: 'Subject',
        body: 'Body'
      });
    });

    test('should prevent duplicate template names', async () => {
      const template1 = templateManager.createTemplate('Duplicate Name', 'Subject 1', 'Body 1');
      const template2 = templateManager.createTemplate('Duplicate Name', 'Subject 2', 'Body 2');

      await templateManager.saveTemplate(template1);

      await expect(templateManager.saveTemplate(template2)).rejects.toThrow('Template name \'Duplicate Name\' already exists');
    });

    test('should update existing template', async () => {
      const template = templateManager.createTemplate('Update Test', 'Original Subject', 'Original Body');
      await templateManager.saveTemplate(template);

      // Modify template
      template.subject = 'Updated Subject';
      template.body = 'Updated Body';

      await templateManager.saveTemplate(template);
      const templates = await templateManager.loadTemplates();

      expect(templates).toHaveLength(1);
      expect(templates[0].subject).toBe('Updated Subject');
      expect(templates[0].body).toBe('Updated Body');
    });

    test('should throw error when saving invalid template', async () => {
      const invalidTemplate = {
        name: '',
        subject: 'Subject',
        body: 'Body'
      };

      await expect(templateManager.saveTemplate(invalidTemplate)).rejects.toThrow('Template validation failed');
    });
  });

  describe('getTemplateById', () => {
    test('should retrieve template by ID', async () => {
      const template = templateManager.createTemplate('Find Me', 'Subject', 'Body');
      await templateManager.saveTemplate(template);

      const found = await templateManager.getTemplateById(template.id);

      expect(found).toMatchObject({
        id: template.id,
        name: 'Find Me',
        subject: 'Subject',
        body: 'Body'
      });
    });

    test('should return null for non-existent template', async () => {
      const found = await templateManager.getTemplateById('non-existent-id');
      expect(found).toBeNull();
    });
  });

  describe('deleteTemplate', () => {
    test('should delete template by ID', async () => {
      const template = templateManager.createTemplate('Delete Me', 'Subject', 'Body');
      await templateManager.saveTemplate(template);

      const success = await templateManager.deleteTemplate(template.id);
      const templates = await templateManager.loadTemplates();

      expect(success).toBe(true);
      expect(templates).toHaveLength(0);
    });

    test('should throw error for non-existent template', async () => {
      await expect(templateManager.deleteTemplate('non-existent-id')).rejects.toThrow('Template not found');
    });
  });

  describe('getAvailableVariables', () => {
    test('should return built-in variables', () => {
      const variables = templateManager.getAvailableVariables();

      expect(variables.builtin).toContain('email');
      expect(variables.builtin).toContain('name');
      expect(variables.builtin).toContain('firstName');
      expect(variables.builtin).toContain('lastName');
      expect(variables.builtin).toContain('company');
      expect(variables.custom).toEqual([]);
      expect(variables.all).toEqual(variables.builtin);
    });

    test('should extract custom variables from recipient data', () => {
      const recipientData = [
        {
          email: 'test1@example.com',
          customFields: {
            position: 'Engineer',
            department: 'Tech'
          }
        },
        {
          email: 'test2@example.com',
          customFields: {
            position: 'Manager',
            salary: '100000'
          }
        }
      ];

      const variables = templateManager.getAvailableVariables(recipientData);

      expect(variables.custom).toContain('position');
      expect(variables.custom).toContain('department');
      expect(variables.custom).toContain('salary');
      expect(variables.all).toContain('email');
      expect(variables.all).toContain('position');
    });

    test('should filter invalid variable names', () => {
      const recipientData = [
        {
          email: 'test@example.com',
          customFields: {
            'valid_var': 'value',
            '123invalid': 'value',
            'invalid-name': 'value',
            '$pecial': 'value'
          }
        }
      ];

      const variables = templateManager.getAvailableVariables(recipientData);

      expect(variables.custom).toContain('valid_var');
      expect(variables.custom).not.toContain('123invalid');
      expect(variables.custom).not.toContain('invalid-name');
      expect(variables.custom).not.toContain('$pecial');
    });
  });

  describe('previewTemplate', () => {
    test('should preview template with default sample data', () => {
      const template = templateManager.createTemplate(
        'Preview Template',
        'Hello {{firstName}}',
        'Your email is {{email}} and you work at {{company}}'
      );

      const preview = templateManager.previewTemplate(template);

      expect(preview.preview.subject).toBe('Hello John');
      expect(preview.preview.body).toContain('john.doe@example.com');
      expect(preview.preview.body).toContain('Example Corp');
      expect(preview.sampleData.firstName).toBe('John');
      expect(preview.unresolvedVariables).toEqual([]);
    });

    test('should preview template with custom sample data', () => {
      const template = templateManager.createTemplate(
        'Custom Preview',
        'Hi {{name}}',
        'Welcome to {{company}}'
      );

      const customSample = {
        name: 'Jane Smith',
        company: 'Custom Corp'
      };

      const preview = templateManager.previewTemplate(template, customSample);

      expect(preview.preview.subject).toBe('Hi Jane Smith');
      expect(preview.preview.body).toBe('Welcome to Custom Corp');
      expect(preview.sampleData.name).toBe('Jane Smith');
      expect(preview.sampleData.company).toBe('Custom Corp');
    });

    test('should show unresolved variables in preview', () => {
      const template = templateManager.createTemplate(
        'Unresolved Preview',
        'Hello {{unknownVar}}',
        'Your {{missingField}} is important'
      );

      const preview = templateManager.previewTemplate(template);

      expect(preview.unresolvedVariables).toContain('unknownVar');
      expect(preview.unresolvedVariables).toContain('missingField');
      expect(preview.preview.subject).toBe('Hello {{unknownVar}}');
      expect(preview.preview.body).toBe('Your {{missingField}} is important');
    });
  });

  describe('error handling', () => {
    test('should handle missing StorageManager gracefully', async () => {
      const managerWithoutStorage = new TemplateManager();

      await expect(managerWithoutStorage.saveTemplate({})).rejects.toThrow('StorageManager not available');
      await expect(managerWithoutStorage.loadTemplates()).rejects.toThrow('StorageManager not available');
      await expect(managerWithoutStorage.deleteTemplate('id')).rejects.toThrow('StorageManager not available');
    });

    test('should handle storage errors gracefully', async () => {
      const failingStorageManager = {
        saveTemplates: async () => { throw new Error('Storage failed'); },
        loadTemplates: async () => { throw new Error('Load failed'); }
      };

      const managerWithFailingStorage = new TemplateManager(failingStorageManager);
      const template = templateManager.createTemplate('Test', 'Subject', 'Body');

      await expect(managerWithFailingStorage.saveTemplate(template)).rejects.toThrow('Failed to save template');
      await expect(managerWithFailingStorage.loadTemplates()).rejects.toThrow('Failed to load templates');
    });
  });

  describe('campaign-specific template management', () => {
    beforeEach(async () => {
      // Create test templates with different categories and tags
      const templates = [
        templateManager.createTemplate('Job Application', 'Application for {{position}}', 'Dear {{name}}, I am applying for {{position}}.', {
          category: 'job-search',
          tags: ['application', 'job'],
          description: 'Standard job application template'
        }),
        templateManager.createTemplate('Follow-up Email', 'Following up on {{position}}', 'Hi {{name}}, Following up on my application.', {
          category: 'job-search',
          tags: ['follow-up', 'job'],
          description: 'Follow-up template for job applications'
        }),
        templateManager.createTemplate('Sales Outreach', 'Partnership opportunity with {{company}}', 'Hello {{name}}, I would like to discuss a partnership.', {
          category: 'sales',
          tags: ['outreach', 'partnership'],
          description: 'Sales outreach template'
        }),
        templateManager.createTemplate('Newsletter', 'Monthly Newsletter', 'Dear subscriber, Here is our monthly update.', {
          category: 'marketing',
          tags: ['newsletter', 'marketing'],
          description: 'Monthly newsletter template'
        })
      ];

      // Save all templates
      for (const template of templates) {
        await templateManager.saveTemplate(template);
      }
    });

    test('should get templates by category', async () => {
      const jobTemplates = await templateManager.getTemplatesByCategory('job-search');
      const salesTemplates = await templateManager.getTemplatesByCategory('sales');
      const marketingTemplates = await templateManager.getTemplatesByCategory('marketing');

      expect(jobTemplates).toHaveLength(2);
      expect(jobTemplates.every(t => t.category === 'job-search')).toBe(true);
      
      expect(salesTemplates).toHaveLength(1);
      expect(salesTemplates[0].category).toBe('sales');
      
      expect(marketingTemplates).toHaveLength(1);
      expect(marketingTemplates[0].category).toBe('marketing');
    });

    test('should get templates by tags', async () => {
      const jobTaggedTemplates = await templateManager.getTemplatesByTags('job');
      const outreachTemplates = await templateManager.getTemplatesByTags(['outreach']);
      const multipleTagsTemplates = await templateManager.getTemplatesByTags(['marketing', 'newsletter']);

      expect(jobTaggedTemplates).toHaveLength(2);
      expect(jobTaggedTemplates.every(t => t.tags.includes('job'))).toBe(true);
      
      expect(outreachTemplates).toHaveLength(1);
      expect(outreachTemplates[0].tags).toContain('outreach');
      
      expect(multipleTagsTemplates).toHaveLength(1);
      expect(multipleTagsTemplates[0].tags).toContain('newsletter');
    });

    test('should get template categories', async () => {
      const categories = await templateManager.getTemplateCategories();

      expect(categories).toHaveLength(3);
      expect(categories).toContain('job-search');
      expect(categories).toContain('sales');
      expect(categories).toContain('marketing');
      expect(categories).toEqual(categories.sort()); // Should be sorted
    });

    test('should get template tags', async () => {
      const tags = await templateManager.getTemplateTags();

      expect(tags.length).toBeGreaterThanOrEqual(5);
      expect(tags).toContain('job');
      expect(tags).toContain('application');
      expect(tags).toContain('follow-up');
      expect(tags).toContain('outreach');
      expect(tags).toContain('newsletter');
    });

    test('should search templates by query', async () => {
      const jobResults = await templateManager.searchTemplates('job');
      const applicationResults = await templateManager.searchTemplates('application');
      const salesResults = await templateManager.searchTemplates('sales');
      const emptyResults = await templateManager.searchTemplates('nonexistent');

      expect(jobResults.length).toBeGreaterThanOrEqual(2);
      expect(applicationResults.length).toBeGreaterThanOrEqual(1);
      expect(salesResults.length).toBeGreaterThanOrEqual(1);
      expect(emptyResults).toHaveLength(0);
    });

    test('should return all templates for empty search query', async () => {
      const allTemplates = await templateManager.searchTemplates('');
      const allTemplatesFromLoad = await templateManager.loadTemplates();

      expect(allTemplates).toHaveLength(allTemplatesFromLoad.length);
    });

    test('should preview multiple templates', () => {
      const template1 = templateManager.createTemplate('Template 1', 'Hello {{name}}', 'Body 1');
      const template2 = templateManager.createTemplate('Template 2', 'Hi {{firstName}}', 'Body 2');
      const templates = [template1, template2];

      const sampleData = {
        name: 'John Doe',
        firstName: 'John'
      };

      const previews = templateManager.previewMultipleTemplates(templates, sampleData);

      expect(previews).toHaveLength(2);
      expect(previews[0].preview.subject).toBe('Hello John Doe');
      expect(previews[1].preview.subject).toBe('Hi John');
      expect(previews[0].template.name).toBe('Template 1');
      expect(previews[1].template.name).toBe('Template 2');
    });

    test('should handle errors in multiple template preview', () => {
      const validTemplate = templateManager.createTemplate('Valid', 'Subject', 'Body');
      const invalidTemplate = null;
      const templates = [validTemplate, invalidTemplate];

      const previews = templateManager.previewMultipleTemplates(templates);

      expect(previews).toHaveLength(2);
      expect(previews[0].preview).toBeDefined();
      expect(previews[1].error).toBeDefined();
    });

    test('should get template statistics', async () => {
      const stats = await templateManager.getTemplateStats();

      expect(stats.totalTemplates).toBe(4);
      expect(stats.categories['job-search']).toBe(2);
      expect(stats.categories['sales']).toBe(1);
      expect(stats.categories['marketing']).toBe(1);
      expect(stats.neverUsed).toHaveLength(4); // All templates are new
      expect(stats.oldestTemplate).toBeDefined();
      expect(stats.newestTemplate).toBeDefined();
    });

    test('should get specific template statistics', async () => {
      const templates = await templateManager.loadTemplates();
      const templateId = templates[0].id;

      const stats = await templateManager.getTemplateStats(templateId);

      expect(stats.id).toBe(templateId);
      expect(stats.name).toBeDefined();
      expect(stats.category).toBeDefined();
      expect(stats.created).toBeDefined();
      expect(stats.variableCount).toBeGreaterThanOrEqual(0);
    });

    test('should throw error for non-existent template stats', async () => {
      await expect(templateManager.getTemplateStats('non-existent-id')).rejects.toThrow('Template not found');
    });
  });

  describe('edge cases', () => {
    test('should handle templates with special characters', () => {
      const template = templateManager.createTemplate(
        'Special Template',
        'Subject with émojis 🎉 and {{name}}',
        'Body with special chars: àáâãäå and {{email}}'
      );

      const recipientData = {
        name: 'José María',
        email: 'jose@example.com'
      };

      const result = templateManager.personalizeTemplate(template, recipientData);

      expect(result.subject).toBe('Subject with émojis 🎉 and José María');
      expect(result.body).toBe('Body with special chars: àáâãäå and jose@example.com');
    });

    test('should handle very long templates', () => {
      const longBody = 'A'.repeat(5000) + ' {{name}} ' + 'B'.repeat(5000);
      const template = templateManager.createTemplate(
        'Long Template',
        'Subject {{name}}',
        longBody
      );

      const recipientData = { name: 'Test User' };
      const result = templateManager.personalizeTemplate(template, recipientData);

      expect(result.subject).toBe('Subject Test User');
      expect(result.body).toContain('Test User');
      expect(result.body.length).toBeGreaterThan(10000);
    });

    test('should handle templates with nested braces', () => {
      const template = templateManager.createTemplate(
        'Nested Template',
        'Subject',
        'JSON: {"name": "{{name}}", "data": {"email": "{{email}}"}}'
      );

      const recipientData = {
        name: 'John',
        email: 'john@example.com'
      };

      const result = templateManager.personalizeTemplate(template, recipientData);

      expect(result.body).toBe('JSON: {"name": "John", "data": {"email": "john@example.com"}}');
    });
  });
});