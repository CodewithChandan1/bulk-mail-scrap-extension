/**
 * Permission Guidance UI Component
 * Provides user-friendly permission request dialogs and guidance
 */
class PermissionGuidanceUI {
    constructor() {
        this.currentDialog = null;
        this.permissionDescriptions = {
            storage: {
                icon: '💾',
                title: 'Storage Access',
                description: 'Save your scraped emails, templates, and settings',
                benefits: ['Keep your data between sessions', 'Store email templates', 'Save extension settings']
            },
            activeTab: {
                icon: '📄',
                title: 'Current Tab Access',
                description: 'Read content from the current webpage to scrape emails',
                benefits: ['Extract email addresses from web pages', 'Analyze page content', 'Identify contact information']
            },
            scripting: {
                icon: '⚙️',
                title: 'Script Injection',
                description: 'Run scripts on web pages to find email addresses',
                benefits: ['Advanced email detection', 'Handle dynamic content', 'Extract from complex layouts']
            },
            tabs: {
                icon: '🗂️',
                title: 'Tab Information',
                description: 'Access basic information about open tabs',
                benefits: ['Track scraping sources', 'Organize scraped data', 'Provide context for emails']
            },
            notifications: {
                icon: '🔔',
                title: 'Desktop Notifications',
                description: 'Show notifications about scraping and sending progress',
                benefits: ['Get notified when operations complete', 'Stay informed about progress', 'Receive important alerts']
            },
            'https://*/*': {
                icon: '🔒',
                title: 'Secure Website Access',
                description: 'Access all secure (HTTPS) websites for email scraping',
                benefits: ['Scrape from secure websites', 'Access most modern websites', 'Maintain security standards']
            },
            'http://*/*': {
                icon: '🌐',
                title: 'All Website Access',
                description: 'Access all websites including non-secure (HTTP) sites',
                benefits: ['Scrape from all websites', 'Access older websites', 'Maximum compatibility'],
                warning: 'This may reduce security by allowing access to non-secure websites'
            }
        };
        
        this.init();
    }

    init() {
        this.createStyles();
        this.setupEventListeners();
    }

    createStyles() {
        const style = document.createElement('style');
        style.textContent = `
            .permission-dialog {
                position: fixed;
                top: 0;
                left: 0;
                right: 0;
                bottom: 0;
                background: rgba(0, 0, 0, 0.5);
                display: flex;
                align-items: center;
                justify-content: center;
                z-index: 10000;
                font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            }

            .permission-content {
                background: white;
                border-radius: 12px;
                padding: 24px;
                max-width: 480px;
                width: 90%;
                max-height: 80vh;
                overflow-y: auto;
                box-shadow: 0 20px 40px rgba(0, 0, 0, 0.15);
                animation: slideIn 0.3s ease-out;
            }

            @keyframes slideIn {
                from {
                    opacity: 0;
                    transform: translateY(-20px) scale(0.95);
                }
                to {
                    opacity: 1;
                    transform: translateY(0) scale(1);
                }
            }

            .permission-header {
                text-align: center;
                margin-bottom: 20px;
            }

            .permission-icon {
                font-size: 48px;
                margin-bottom: 12px;
            }

            .permission-title {
                font-size: 24px;
                font-weight: 600;
                color: #1a1a1a;
                margin: 0 0 8px 0;
            }

            .permission-subtitle {
                font-size: 16px;
                color: #666;
                margin: 0;
            }

            .permission-list {
                margin: 20px 0;
            }

            .permission-item {
                display: flex;
                align-items: flex-start;
                margin-bottom: 16px;
                padding: 12px;
                background: #f8f9fa;
                border-radius: 8px;
                border-left: 4px solid #007bff;
            }

            .permission-item.warning {
                border-left-color: #ffc107;
                background: #fff8e1;
            }

            .permission-item-icon {
                font-size: 20px;
                margin-right: 12px;
                flex-shrink: 0;
            }

            .permission-item-content {
                flex: 1;
            }

            .permission-item-title {
                font-weight: 600;
                color: #1a1a1a;
                margin: 0 0 4px 0;
                font-size: 14px;
            }

            .permission-item-description {
                color: #666;
                margin: 0 0 8px 0;
                font-size: 13px;
                line-height: 1.4;
            }

            .permission-benefits {
                list-style: none;
                padding: 0;
                margin: 0;
            }

            .permission-benefits li {
                font-size: 12px;
                color: #007bff;
                margin-bottom: 2px;
                position: relative;
                padding-left: 16px;
            }

            .permission-benefits li:before {
                content: '✓';
                position: absolute;
                left: 0;
                color: #28a745;
                font-weight: bold;
            }

            .permission-warning {
                background: #fff3cd;
                border: 1px solid #ffeaa7;
                border-radius: 6px;
                padding: 12px;
                margin: 16px 0;
                font-size: 13px;
                color: #856404;
            }

            .permission-warning-icon {
                color: #ffc107;
                margin-right: 8px;
            }

            .permission-actions {
                display: flex;
                gap: 12px;
                margin-top: 24px;
            }

            .permission-button {
                flex: 1;
                padding: 12px 20px;
                border: none;
                border-radius: 6px;
                font-size: 14px;
                font-weight: 500;
                cursor: pointer;
                transition: all 0.2s ease;
            }

            .permission-button.primary {
                background: #007bff;
                color: white;
            }

            .permission-button.primary:hover {
                background: #0056b3;
                transform: translateY(-1px);
            }

            .permission-button.secondary {
                background: #6c757d;
                color: white;
            }

            .permission-button.secondary:hover {
                background: #545b62;
            }

            .permission-button.danger {
                background: #dc3545;
                color: white;
            }

            .permission-button.danger:hover {
                background: #c82333;
            }

            .permission-details {
                margin-top: 16px;
                padding-top: 16px;
                border-top: 1px solid #e9ecef;
            }

            .permission-details-title {
                font-weight: 600;
                color: #1a1a1a;
                margin: 0 0 8px 0;
                font-size: 14px;
            }

            .permission-details-text {
                font-size: 13px;
                color: #666;
                line-height: 1.4;
            }
        `;
        
        document.head.appendChild(style);
    }

    setupEventListeners() {
        // Listen for permission change events
        window.addEventListener('bulkmailPermissionChange', (event) => {
            this.handlePermissionChange(event.detail);
        });

        // Listen for permission error events
        window.addEventListener('bulkmailError', (event) => {
            if (event.detail.category === 'permission') {
                this.handlePermissionError(event.detail);
            }
        });
    }

    /**
     * Show permission request dialog
     */
    async showPermissionDialog(permissionType, options = {}) {
        return new Promise((resolve) => {
            // Close existing dialog
            this.closeDialog();

            const permissions = this.getPermissionsForType(permissionType);
            const dialog = this.createPermissionDialog(permissions, options, resolve);
            
            document.body.appendChild(dialog);
            this.currentDialog = dialog;

            // Focus the primary button
            const primaryButton = dialog.querySelector('.permission-button.primary');
            if (primaryButton) {
                primaryButton.focus();
            }
        });
    }

    getPermissionsForType(permissionType) {
        switch (permissionType) {
            case 'required':
                return ['storage', 'activeTab', 'scripting', 'tabs', 'https://*/*'];
            case 'notifications':
                return ['notifications'];
            case 'http':
                return ['http://*/*'];
            case 'unlimitedStorage':
                return ['unlimitedStorage'];
            default:
                return [permissionType];
        }
    }

    createPermissionDialog(permissions, options, resolve) {
        const dialog = document.createElement('div');
        dialog.className = 'permission-dialog';

        const isRequired = permissions.some(p => ['storage', 'activeTab', 'scripting', 'tabs'].includes(p));
        const hasWarnings = permissions.some(p => this.permissionDescriptions[p]?.warning);

        dialog.innerHTML = `
            <div class="permission-content">
                <div class="permission-header">
                    <div class="permission-icon">${isRequired ? '🔐' : '🔧'}</div>
                    <h2 class="permission-title">
                        ${options.title || (isRequired ? 'Required Permissions' : 'Optional Permission')}
                    </h2>
                    <p class="permission-subtitle">
                        ${options.message || 'BulkMail Pro needs these permissions to function properly'}
                    </p>
                </div>

                <div class="permission-list">
                    ${permissions.map(permission => this.createPermissionItem(permission)).join('')}
                </div>

                ${hasWarnings ? `
                    <div class="permission-warning">
                        <span class="permission-warning-icon">⚠️</span>
                        Some permissions may reduce security. Only grant if you trust this extension.
                    </div>
                ` : ''}

                <div class="permission-details">
                    <div class="permission-details-title">Why are these permissions needed?</div>
                    <div class="permission-details-text">
                        BulkMail Pro uses these permissions to scrape email addresses from web pages and send bulk emails. 
                        Your data stays local and is never shared with third parties.
                    </div>
                </div>

                <div class="permission-actions">
                    <button class="permission-button primary" data-action="allow">
                        ${isRequired ? 'Grant Required Permissions' : 'Allow'}
                    </button>
                    <button class="permission-button secondary" data-action="deny">
                        ${isRequired ? 'Cancel' : 'Not Now'}
                    </button>
                </div>
            </div>
        `;

        // Add event listeners
        dialog.addEventListener('click', (e) => {
            if (e.target === dialog) {
                this.closeDialog();
                resolve(false);
            }
        });

        dialog.querySelectorAll('.permission-button').forEach(button => {
            button.addEventListener('click', (e) => {
                const action = e.target.dataset.action;
                this.closeDialog();
                resolve(action === 'allow');
            });
        });

        // Handle escape key
        const handleEscape = (e) => {
            if (e.key === 'Escape') {
                document.removeEventListener('keydown', handleEscape);
                this.closeDialog();
                resolve(false);
            }
        };
        document.addEventListener('keydown', handleEscape);

        return dialog;
    }

    createPermissionItem(permission) {
        const desc = this.permissionDescriptions[permission];
        if (!desc) return '';

        const hasWarning = desc.warning;

        return `
            <div class="permission-item ${hasWarning ? 'warning' : ''}">
                <div class="permission-item-icon">${desc.icon}</div>
                <div class="permission-item-content">
                    <div class="permission-item-title">${desc.title}</div>
                    <div class="permission-item-description">${desc.description}</div>
                    ${desc.benefits ? `
                        <ul class="permission-benefits">
                            ${desc.benefits.map(benefit => `<li>${benefit}</li>`).join('')}
                        </ul>
                    ` : ''}
                    ${hasWarning ? `
                        <div style="color: #856404; font-size: 12px; margin-top: 4px;">
                            ⚠️ ${desc.warning}
                        </div>
                    ` : ''}
                </div>
            </div>
        `;
    }

    /**
     * Show permission error dialog
     */
    async showPermissionError(error, context) {
        const dialog = document.createElement('div');
        dialog.className = 'permission-dialog';

        dialog.innerHTML = `
            <div class="permission-content">
                <div class="permission-header">
                    <div class="permission-icon">🚫</div>
                    <h2 class="permission-title">Permission Required</h2>
                    <p class="permission-subtitle">
                        BulkMail Pro needs additional permissions to perform this action
                    </p>
                </div>

                <div class="permission-warning">
                    <span class="permission-warning-icon">⚠️</span>
                    ${error.message || 'A permission error occurred'}
                </div>

                <div class="permission-details">
                    <div class="permission-details-title">What happened?</div>
                    <div class="permission-details-text">
                        The extension tried to ${context || 'perform an action'} but doesn't have the necessary permissions. 
                        You can grant the required permissions to continue.
                    </div>
                </div>

                <div class="permission-actions">
                    <button class="permission-button primary" data-action="grant">
                        Grant Permissions
                    </button>
                    <button class="permission-button secondary" data-action="close">
                        Close
                    </button>
                </div>
            </div>
        `;

        return new Promise((resolve) => {
            dialog.addEventListener('click', (e) => {
                if (e.target === dialog) {
                    document.body.removeChild(dialog);
                    resolve('close');
                }
            });

            dialog.querySelectorAll('.permission-button').forEach(button => {
                button.addEventListener('click', (e) => {
                    const action = e.target.dataset.action;
                    document.body.removeChild(dialog);
                    resolve(action);
                });
            });

            document.body.appendChild(dialog);
        });
    }

    /**
     * Show permission success message
     */
    showPermissionSuccess(permissionType) {
        const toast = document.createElement('div');
        toast.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            background: #28a745;
            color: white;
            padding: 12px 20px;
            border-radius: 6px;
            font-size: 14px;
            font-weight: 500;
            z-index: 10001;
            animation: slideInRight 0.3s ease-out;
            box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
        `;

        const messages = {
            required: '✅ Required permissions granted! BulkMail Pro is ready to use.',
            notifications: '✅ Notifications enabled! You\'ll receive operation updates.',
            http: '✅ HTTP access granted! You can now scrape from all websites.',
            unlimitedStorage: '✅ Unlimited storage enabled! You can store large email lists.'
        };

        toast.textContent = messages[permissionType] || '✅ Permission granted successfully!';

        document.body.appendChild(toast);

        // Auto-remove after 4 seconds
        setTimeout(() => {
            if (toast.parentNode) {
                toast.style.animation = 'slideOutRight 0.3s ease-in';
                setTimeout(() => {
                    if (toast.parentNode) {
                        document.body.removeChild(toast);
                    }
                }, 300);
            }
        }, 4000);

        // Add slide animations
        const style = document.createElement('style');
        style.textContent = `
            @keyframes slideInRight {
                from { transform: translateX(100%); opacity: 0; }
                to { transform: translateX(0); opacity: 1; }
            }
            @keyframes slideOutRight {
                from { transform: translateX(0); opacity: 1; }
                to { transform: translateX(100%); opacity: 0; }
            }
        `;
        document.head.appendChild(style);
    }

    closeDialog() {
        if (this.currentDialog) {
            document.body.removeChild(this.currentDialog);
            this.currentDialog = null;
        }
    }

    handlePermissionChange(detail) {
        if (detail.action === 'added') {
            // Show success message for granted permissions
            const permissionType = this.detectPermissionType(detail.permissions);
            this.showPermissionSuccess(permissionType);
        }
    }

    handlePermissionError(detail) {
        this.showPermissionError(new Error(detail.message), detail.context);
    }

    detectPermissionType(permissions) {
        if (permissions.permissions) {
            if (permissions.permissions.includes('notifications')) return 'notifications';
            if (permissions.permissions.includes('unlimitedStorage')) return 'unlimitedStorage';
        }
        if (permissions.origins) {
            if (permissions.origins.includes('http://*/*')) return 'http';
        }
        return 'required';
    }
}

// Initialize permission guidance UI
if (typeof window !== 'undefined') {
    window.PermissionGuidanceUI = PermissionGuidanceUI;
    
    // Auto-initialize if in popup context
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => {
            window.permissionGuidanceUI = new PermissionGuidanceUI();
        });
    } else {
        window.permissionGuidanceUI = new PermissionGuidanceUI();
    }
}