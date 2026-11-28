/**
 * TemplateManager Usage Examples
 * Demonstrates template storage, retrieval, and campaign-specific functionality
 */

// Import required classes (adjust paths as needed)
const TemplateManager = require('./templateManager.js');
const StorageManager = require('./storageManager.js');

async function demonstrateTemplateManager() {
  console.log('=== TemplateManager Enhanced Functionality Demo ===\n');

  // Initialize managers
  const storageManager = new StorageManager();
  const templateManager = new TemplateManager(storageManager);

  try {
    // 1. Create templates for different campaigns
    console.log('1. Creating templates for different campaigns...');
    
    const jobTemplate = templateManager.createTemplate(
      'Job Application',
      'Application for {{position}} at {{company}}',
      'Dear {{name}},\n\nI am writing to express my interest in the {{position}} role at {{company}}. With my background in {{field}}, I believe I would be a valuable addition to your team.\n\nBest regards,\n{{applicantName}}',
      {
        category: 'job-search',
        tags: ['application', 'job', 'professional'],
        description: 'Standard job application template with personalization'
      }
    );

    const followUpTemplate = templateManager.createTemplate(
      'Follow-up Email',
      'Following up on {{position}} application',
      'Hi {{name}},\n\nI wanted to follow up on my application for the {{position}} role submitted on {{applicationDate}}. I remain very interested in this opportunity.\n\nThank you for your consideration.\n\nBest regards,\n{{applicantName}}',
      {
        category: 'job-search',
        tags: ['follow-up', 'job', 'professional'],
        description: 'Follow-up template for job applications'
      }
    );

    const salesTemplate = templateManager.createTemplate(
      'Sales Outreach',
      'Partnership opportunity with {{company}}',
      'Hello {{name}},\n\nI hope this email finds you well. I am reaching out to discuss a potential partnership between {{yourCompany}} and {{company}}.\n\nOur {{service}} could help {{company}} achieve {{benefit}}. Would you be available for a brief call this week?\n\nBest regards,\n{{yourName}}',
      {
        category: 'sales',
        tags: ['outreach', 'partnership', 'business'],
        description: 'Sales outreach template for partnerships'
      }
    );

    const newsletterTemplate = templateManager.createTemplate(
      'Monthly Newsletter',
      '{{companyName}} Newsletter - {{month}} {{year}}',
      'Dear {{subscriberName}},\n\nWelcome to our monthly newsletter! Here are the highlights:\n\n- {{highlight1}}\n- {{highlight2}}\n- {{highlight3}}\n\nThank you for being a valued subscriber.\n\nBest regards,\nThe {{companyName}} Team',
      {
        category: 'marketing',
        tags: ['newsletter', 'marketing', 'subscribers'],
        description: 'Monthly newsletter template'
      }
    );

    // 2. Save templates to storage
    console.log('2. Saving templates to storage...');
    await templateManager.saveTemplate(jobTemplate);
    await templateManager.saveTemplate(followUpTemplate);
    await templateManager.saveTemplate(salesTemplate);
    await templateManager.saveTemplate(newsletterTemplate);
    console.log('✓ All templates saved successfully\n');

    // 3. Demonstrate template retrieval by category
    console.log('3. Retrieving templates by category...');
    const jobSearchTemplates = await templateManager.getTemplatesByCategory('job-search');
    const salesTemplates = await templateManager.getTemplatesByCategory('sales');
    const marketingTemplates = await templateManager.getTemplatesByCategory('marketing');
    
    console.log(`Job Search templates: ${jobSearchTemplates.length}`);
    console.log(`Sales templates: ${salesTemplates.length}`);
    console.log(`Marketing templates: ${marketingTemplates.length}\n`);

    // 4. Demonstrate template retrieval by tags
    console.log('4. Retrieving templates by tags...');
    const jobTaggedTemplates = await templateManager.getTemplatesByTags('job');
    const professionalTemplates = await templateManager.getTemplatesByTags(['professional', 'business']);
    
    console.log(`Templates tagged with 'job': ${jobTaggedTemplates.length}`);
    console.log(`Templates tagged with 'professional' or 'business': ${professionalTemplates.length}\n`);

    // 5. Demonstrate template search
    console.log('5. Searching templates...');
    const applicationResults = await templateManager.searchTemplates('application');
    const partnershipResults = await templateManager.searchTemplates('partnership');
    
    console.log(`Templates containing 'application': ${applicationResults.length}`);
    console.log(`Templates containing 'partnership': ${partnershipResults.length}\n`);

    // 6. Demonstrate template preview functionality
    console.log('6. Previewing templates with sample data...');
    
    const jobSampleData = {
      name: 'John Smith',
      position: 'Software Engineer',
      company: 'Tech Corp',
      field: 'software development',
      applicantName: 'Jane Doe',
      email: 'john.smith@techcorp.com'
    };

    const jobPreview = templateManager.previewTemplate(jobTemplate, jobSampleData);
    console.log('Job Application Preview:');
    console.log(`Subject: ${jobPreview.preview.subject}`);
    console.log(`Body: ${jobPreview.preview.body.substring(0, 100)}...\n`);

    // 7. Demonstrate multiple template preview
    console.log('7. Previewing multiple templates for campaign comparison...');
    const campaignTemplates = [jobTemplate, followUpTemplate];
    const multiplePreview = templateManager.previewMultipleTemplates(campaignTemplates, jobSampleData);
    
    multiplePreview.forEach((preview, index) => {
      if (preview.error) {
        console.log(`Template ${index + 1}: Error - ${preview.error}`);
      } else {
        console.log(`Template ${index + 1}: ${preview.template.name}`);
        console.log(`  Subject: ${preview.preview.subject}`);
      }
    });
    console.log();

    // 8. Demonstrate template statistics
    console.log('8. Getting template statistics...');
    const stats = await templateManager.getTemplateStats();
    
    console.log(`Total templates: ${stats.totalTemplates}`);
    console.log('Categories:');
    Object.entries(stats.categories).forEach(([category, count]) => {
      console.log(`  ${category}: ${count}`);
    });
    console.log('Tags:');
    Object.entries(stats.tags).slice(0, 5).forEach(([tag, count]) => {
      console.log(`  ${tag}: ${count}`);
    });
    console.log();

    // 9. Demonstrate template categories and tags listing
    console.log('9. Getting available categories and tags...');
    const categories = await templateManager.getTemplateCategories();
    const tags = await templateManager.getTemplateTags();
    
    console.log(`Available categories: ${categories.join(', ')}`);
    console.log(`Available tags: ${tags.slice(0, 8).join(', ')}\n`);

    // 10. Demonstrate template validation and variable extraction
    console.log('10. Template validation and variable analysis...');
    const validation = templateManager.validateTemplate(jobTemplate);
    const availableVars = templateManager.getAvailableVariables([
      {
        email: 'test@example.com',
        customFields: {
          department: 'Engineering',
          experience: '5 years'
        }
      }
    ]);
    
    console.log(`Template is valid: ${validation.isValid}`);
    console.log(`Variables found: ${validation.variables.found.join(', ')}`);
    console.log(`Built-in variables: ${availableVars.builtin.slice(0, 5).join(', ')}`);
    console.log(`Custom variables: ${availableVars.custom.join(', ')}\n`);

    console.log('=== Demo completed successfully! ===');

  } catch (error) {
    console.error('Demo failed:', error.message);
  }
}

// Run the demonstration
if (require.main === module) {
  demonstrateTemplateManager().catch(console.error);
}

module.exports = { demonstrateTemplateManager };