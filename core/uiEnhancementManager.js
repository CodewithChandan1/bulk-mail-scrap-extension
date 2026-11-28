/**
 * UI Enhancement Manager - Handles UI improvements and animations
 * Provides smooth transitions, micro-interactions, and visual feedback
 */
class UIEnhancementManager {
  constructor() {
    this.animations = new Map();
    this.observers = new Map();
    this.preferences = {
      reducedMotion: false,
      animationDuration: 300,
      enableParticles: true,
      enableSoundEffects: false
    };
    
    this.init();
  }

  /**
   * Initialize UI enhancement manager
   */
  init() {
    console.log('UIEnhancementManager initialized');
    this.checkMotionPreferences();
    this.setupIntersectionObservers();
    this.setupMicroInteractions();
    this.loadUserPreferences();
  }

  /**
   * Check user's motion preferences
   */
  checkMotionPreferences() {
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      this.preferences.reducedMotion = true;
      this.preferences.animationDuration = 150; // Shorter animations
      document.body.classList.add('reduced-motion');
    }

    // Listen for changes
    if (window.matchMedia) {
      window.matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', (e) => {
        this.preferences.reducedMotion = e.matches;
        if (e.matches) {
          document.body.classList.add('reduced-motion');
          this.preferences.animationDuration = 150;
        } else {
          document.body.classList.remove('reduced-motion');
          this.preferences.animationDuration = 300;
        }
      });
    }
  }

  /**
   * Setup intersection observers for scroll animations
   */
  setupIntersectionObservers() {
    if (!('IntersectionObserver' in window)) return;

    const fadeInObserver = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          this.animateFadeIn(entry.target);
          fadeInObserver.unobserve(entry.target);
        }
      });
    }, { threshold: 0.1 });

    this.observers.set('fadeIn', fadeInObserver);

    // Observe elements that should fade in
    const observeElements = () => {
      const elements = document.querySelectorAll('.fade-in-on-scroll');
      elements.forEach(el => fadeInObserver.observe(el));
    };

    // Initial observation
    observeElements();

    // Re-observe when new elements are added
    const mutationObserver = new MutationObserver(observeElements);
    mutationObserver.observe(document.body, { childList: true, subtree: true });
  }
  /**
   * Setup micro-interactions for better user feedback
   */
  setupMicroInteractions() {
    // Button hover effects
    this.setupButtonInteractions();
    
    // Form field interactions
    this.setupFormInteractions();
    
    // Progress bar animations
    this.setupProgressAnimations();
    
    // Tab switching animations
    this.setupTabAnimations();
    
    // Modal animations
    this.setupModalAnimations();
  }

  /**
   * Setup button interactions
   */
  setupButtonInteractions() {
    document.addEventListener('click', (e) => {
      const target = e.target instanceof Element ? e.target.closest('button, .btn') : null;
      if (target) {
        this.createRippleEffect(target, e);
        this.animateButtonPress(target);
      }
    });

    // Hover effects for buttons
    document.addEventListener('mouseenter', (e) => {
      if (e.target instanceof Element && e.target.matches('button, .btn')) {
        this.animateButtonHover(e.target, true);
      }
    }, true);

    document.addEventListener('mouseleave', (e) => {
      if (e.target instanceof Element && e.target.matches('button, .btn')) {
        this.animateButtonHover(e.target, false);
      }
    }, true);
  }

  /**
   * Create ripple effect on button click
   * @param {HTMLElement} button - Button element
   * @param {MouseEvent} event - Click event
   */
  createRippleEffect(button, event) {
    if (this.preferences.reducedMotion) return;

    const rect = button.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height);
    const x = event.clientX - rect.left - size / 2;
    const y = event.clientY - rect.top - size / 2;

    const ripple = document.createElement('span');
    ripple.className = 'ripple-effect';
    ripple.style.cssText = `
      position: absolute;
      width: ${size}px;
      height: ${size}px;
      left: ${x}px;
      top: ${y}px;
      background: rgba(255, 255, 255, 0.3);
      border-radius: 50%;
      transform: scale(0);
      animation: ripple ${this.preferences.animationDuration}ms ease-out;
      pointer-events: none;
      z-index: 1;
    `;

    // Ensure button has relative positioning
    const originalPosition = button.style.position;
    if (!originalPosition || originalPosition === 'static') {
      button.style.position = 'relative';
    }
    button.style.overflow = 'hidden';

    button.appendChild(ripple);

    // Remove ripple after animation
    setTimeout(() => {
      if (ripple.parentNode) {
        ripple.parentNode.removeChild(ripple);
      }
    }, this.preferences.animationDuration);
  }

  /**
   * Animate button press
   * @param {HTMLElement} button - Button element
   */
  animateButtonPress(button) {
    if (this.preferences.reducedMotion) return;

    button.style.transform = 'scale(0.95)';
    button.style.transition = `transform ${this.preferences.animationDuration / 4}ms ease`;

    setTimeout(() => {
      button.style.transform = '';
    }, this.preferences.animationDuration / 4);
  }

  /**
   * Animate button hover
   * @param {HTMLElement} button - Button element
   * @param {boolean} isHovering - Whether mouse is hovering
   */
  animateButtonHover(button, isHovering) {
    if (this.preferences.reducedMotion) return;

    if (isHovering) {
      button.style.transform = 'translateY(-1px)';
      button.style.boxShadow = '0 4px 8px rgba(0, 0, 0, 0.15)';
    } else {
      button.style.transform = '';
      button.style.boxShadow = '';
    }
    
    button.style.transition = `all ${this.preferences.animationDuration / 2}ms ease`;
  }

  /**
   * Setup form field interactions
   */
  setupFormInteractions() {
    // Focus animations
    document.addEventListener('focusin', (e) => {
      if (e.target instanceof Element && e.target.matches('input, textarea, select')) {
        this.animateFieldFocus(e.target, true);
      }
    });

    document.addEventListener('focusout', (e) => {
      if (e.target instanceof Element && e.target.matches('input, textarea, select')) {
        this.animateFieldFocus(e.target, false);
      }
    });

    // Input validation feedback
    document.addEventListener('input', (e) => {
      if (e.target instanceof Element && e.target.matches('input, textarea')) {
        this.animateInputValidation(e.target);
      }
    });
  }

  /**
   * Animate field focus
   * @param {HTMLElement} field - Form field element
   * @param {boolean} isFocused - Whether field is focused
   */
  animateFieldFocus(field, isFocused) {
    if (this.preferences.reducedMotion) return;

    const duration = this.preferences.animationDuration / 2;
    
    if (isFocused) {
      field.style.borderColor = '#667eea';
      field.style.boxShadow = '0 0 0 3px rgba(102, 126, 234, 0.1)';
      field.style.transform = 'scale(1.02)';
    } else {
      field.style.borderColor = '';
      field.style.boxShadow = '';
      field.style.transform = '';
    }
    
    field.style.transition = `all ${duration}ms ease`;
  }

  /**
   * Animate input validation feedback
   * @param {HTMLElement} field - Form field element
   */
  animateInputValidation(field) {
    if (this.preferences.reducedMotion) return;

    const isValid = field.checkValidity();
    const hasValue = field.value.trim().length > 0;

    if (hasValue) {
      if (isValid) {
        field.style.borderColor = '#10b981';
        this.showValidationIcon(field, 'valid');
      } else {
        field.style.borderColor = '#ef4444';
        this.showValidationIcon(field, 'invalid');
      }
    } else {
      field.style.borderColor = '';
      this.hideValidationIcon(field);
    }
  }

  /**
   * Show validation icon
   * @param {HTMLElement} field - Form field element
   * @param {string} type - 'valid' or 'invalid'
   */
  showValidationIcon(field, type) {
    const existingIcon = field.parentNode.querySelector('.validation-icon');
    if (existingIcon) {
      existingIcon.remove();
    }

    const icon = document.createElement('span');
    icon.className = `validation-icon ${type}`;
    icon.innerHTML = type === 'valid' ? '✓' : '✗';
    icon.style.cssText = `
      position: absolute;
      right: 8px;
      top: 50%;
      transform: translateY(-50%);
      color: ${type === 'valid' ? '#10b981' : '#ef4444'};
      font-weight: bold;
      pointer-events: none;
      opacity: 0;
      animation: fadeIn ${this.preferences.animationDuration}ms ease forwards;
    `;

    // Ensure parent has relative positioning
    if (field.parentNode.style.position !== 'relative') {
      field.parentNode.style.position = 'relative';
    }

    field.parentNode.appendChild(icon);
  }

  /**
   * Hide validation icon
   * @param {HTMLElement} field - Form field element
   */
  hideValidationIcon(field) {
    const icon = field.parentNode.querySelector('.validation-icon');
    if (icon) {
      icon.style.animation = `fadeOut ${this.preferences.animationDuration}ms ease forwards`;
      setTimeout(() => {
        if (icon.parentNode) {
          icon.parentNode.removeChild(icon);
        }
      }, this.preferences.animationDuration);
    }
  }

  /**
   * Setup progress bar animations
   */
  setupProgressAnimations() {
    // Listen for progress updates
    window.addEventListener('bulkmailProgress', (event) => {
      const progressData = event.detail;
      this.animateProgressUpdate(progressData);
    });
  }

  /**
   * Animate progress bar update
   * @param {Object} progressData - Progress data
   */
  animateProgressUpdate(progressData) {
    const progressBars = document.querySelectorAll('.progress-fill, .global-progress-fill, .scrape-progress-fill');
    
    progressBars.forEach(bar => {
      const percentage = progressData.progress?.percentage || 0;
      
      if (!this.preferences.reducedMotion) {
        bar.style.transition = `width ${this.preferences.animationDuration}ms ease-out`;
      }
      
      bar.style.width = `${percentage}%`;
      
      // Add pulse effect at milestones
      if (percentage === 25 || percentage === 50 || percentage === 75 || percentage === 100) {
        this.pulseElement(bar.parentNode);
      }
    });
  }

  /**
   * Setup tab switching animations
   */
  setupTabAnimations() {
    const tabButtons = document.querySelectorAll('.tab-btn');
    const tabPanels = document.querySelectorAll('.tab-panel');

    tabButtons.forEach(button => {
      button.addEventListener('click', () => {
        const tabName = button.dataset.tab;
        this.animateTabSwitch(tabName, tabPanels);
      });
    });
  }

  /**
   * Animate tab switch
   * @param {string} activeTabName - Name of active tab
   * @param {NodeList} tabPanels - Tab panel elements
   */
  animateTabSwitch(activeTabName, tabPanels) {
    if (this.preferences.reducedMotion) return;

    tabPanels.forEach(panel => {
      const isActive = panel.id === `${activeTabName}Tab`;
      
      if (isActive) {
        panel.style.opacity = '0';
        panel.style.transform = 'translateX(20px)';
        panel.classList.add('active');
        
        // Animate in
        requestAnimationFrame(() => {
          panel.style.transition = `all ${this.preferences.animationDuration}ms ease`;
          panel.style.opacity = '1';
          panel.style.transform = 'translateX(0)';
        });
      } else {
        panel.style.transition = `all ${this.preferences.animationDuration / 2}ms ease`;
        panel.style.opacity = '0';
        panel.style.transform = 'translateX(-20px)';
        
        setTimeout(() => {
          panel.classList.remove('active');
        }, this.preferences.animationDuration / 2);
      }
    });
  }

  /**
   * Setup modal animations
   */
  setupModalAnimations() {
    // Observe modal visibility changes
    const modalObserver = new MutationObserver((mutations) => {
      mutations.forEach(mutation => {
        if (mutation.type === 'attributes' && mutation.attributeName === 'style') {
          const modal = mutation.target;
          if (modal.classList.contains('modal')) {
            const isVisible = modal.style.display === 'flex' || modal.style.display === 'block';
            this.animateModal(modal, isVisible);
          }
        }
      });
    });

    document.querySelectorAll('.modal').forEach(modal => {
      modalObserver.observe(modal, { attributes: true });
    });
  }

  /**
   * Animate modal appearance/disappearance
   * @param {HTMLElement} modal - Modal element
   * @param {boolean} isVisible - Whether modal is becoming visible
   */
  animateModal(modal, isVisible) {
    if (this.preferences.reducedMotion) return;

    const content = modal.querySelector('.modal-content');
    if (!content) return;

    if (isVisible) {
      // Animate in
      modal.style.opacity = '0';
      content.style.transform = 'scale(0.9) translateY(-20px)';
      
      requestAnimationFrame(() => {
        modal.style.transition = `opacity ${this.preferences.animationDuration}ms ease`;
        content.style.transition = `transform ${this.preferences.animationDuration}ms ease`;
        
        modal.style.opacity = '1';
        content.style.transform = 'scale(1) translateY(0)';
      });
    } else {
      // Animate out
      modal.style.transition = `opacity ${this.preferences.animationDuration / 2}ms ease`;
      content.style.transition = `transform ${this.preferences.animationDuration / 2}ms ease`;
      
      modal.style.opacity = '0';
      content.style.transform = 'scale(0.9) translateY(-20px)';
    }
  }

  /**
   * Animate element fade in
   * @param {HTMLElement} element - Element to animate
   */
  animateFadeIn(element) {
    if (this.preferences.reducedMotion) {
      element.style.opacity = '1';
      return;
    }

    element.style.opacity = '0';
    element.style.transform = 'translateY(20px)';
    element.style.transition = `all ${this.preferences.animationDuration}ms ease`;

    requestAnimationFrame(() => {
      element.style.opacity = '1';
      element.style.transform = 'translateY(0)';
    });
  }

  /**
   * Pulse element for attention
   * @param {HTMLElement} element - Element to pulse
   */
  pulseElement(element) {
    if (this.preferences.reducedMotion) return;

    element.style.animation = `pulse ${this.preferences.animationDuration}ms ease`;
    
    setTimeout(() => {
      element.style.animation = '';
    }, this.preferences.animationDuration);
  }

  /**
   * Create success particle effect
   * @param {HTMLElement} element - Element to emit particles from
   */
  createSuccessParticles(element) {
    if (this.preferences.reducedMotion || !this.preferences.enableParticles) return;

    const rect = element.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;

    for (let i = 0; i < 12; i++) {
      this.createParticle(centerX, centerY, '#10b981');
    }
  }

  /**
   * Create individual particle
   * @param {number} x - X position
   * @param {number} y - Y position
   * @param {string} color - Particle color
   */
  createParticle(x, y, color) {
    const particle = document.createElement('div');
    particle.className = 'success-particle';
    particle.style.cssText = `
      position: fixed;
      width: 4px;
      height: 4px;
      background: ${color};
      border-radius: 50%;
      left: ${x}px;
      top: ${y}px;
      pointer-events: none;
      z-index: 9999;
    `;

    document.body.appendChild(particle);

    // Animate particle
    const angle = (Math.PI * 2 * Math.random());
    const velocity = 50 + Math.random() * 50;
    const gravity = 0.5;
    const life = 1000 + Math.random() * 500;

    let vx = Math.cos(angle) * velocity;
    let vy = Math.sin(angle) * velocity;
    let currentX = x;
    let currentY = y;
    let opacity = 1;

    const animate = () => {
      currentX += vx * 0.016;
      currentY += vy * 0.016;
      vy += gravity;
      opacity -= 0.016 * (1000 / life);

      particle.style.left = currentX + 'px';
      particle.style.top = currentY + 'px';
      particle.style.opacity = opacity;

      if (opacity > 0) {
        requestAnimationFrame(animate);
      } else {
        particle.remove();
      }
    };

    animate();
  }

  /**
   * Add loading skeleton animation
   * @param {HTMLElement} container - Container element
   * @param {number} lines - Number of skeleton lines
   */
  showLoadingSkeleton(container, lines = 3) {
    const skeleton = document.createElement('div');
    skeleton.className = 'loading-skeleton';
    
    for (let i = 0; i < lines; i++) {
      const line = document.createElement('div');
      line.className = 'skeleton-line';
      line.style.cssText = `
        height: 16px;
        background: linear-gradient(90deg, #f0f0f0 25%, #e0e0e0 50%, #f0f0f0 75%);
        background-size: 200% 100%;
        border-radius: 4px;
        margin-bottom: 8px;
        animation: skeleton-loading 1.5s infinite;
      `;
      
      // Vary line widths
      if (i === lines - 1) {
        line.style.width = '60%';
      }
      
      skeleton.appendChild(line);
    }

    container.appendChild(skeleton);
    return skeleton;
  }

  /**
   * Remove loading skeleton
   * @param {HTMLElement} skeleton - Skeleton element to remove
   */
  hideLoadingSkeleton(skeleton) {
    if (skeleton && skeleton.parentNode) {
      if (this.preferences.reducedMotion) {
        skeleton.remove();
      } else {
        skeleton.style.transition = `opacity ${this.preferences.animationDuration}ms ease`;
        skeleton.style.opacity = '0';
        setTimeout(() => {
          skeleton.remove();
        }, this.preferences.animationDuration);
      }
    }
  }

  /**
   * Load user preferences
   */
  async loadUserPreferences() {
    try {
      const result = await chrome.storage.local.get(['ui_preferences']);
      if (result.ui_preferences) {
        Object.assign(this.preferences, result.ui_preferences);
      }
    } catch (error) {
      console.error('Error loading UI preferences:', error);
    }
  }

  /**
   * Save user preferences
   */
  async saveUserPreferences() {
    try {
      await chrome.storage.local.set({ ui_preferences: this.preferences });
    } catch (error) {
      console.error('Error saving UI preferences:', error);
    }
  }

  /**
   * Update animation preferences
   * @param {Object} newPreferences - New preference values
   */
  updatePreferences(newPreferences) {
    Object.assign(this.preferences, newPreferences);
    this.saveUserPreferences();
    
    // Apply changes immediately
    if (newPreferences.reducedMotion !== undefined) {
      if (newPreferences.reducedMotion) {
        document.body.classList.add('reduced-motion');
      } else {
        document.body.classList.remove('reduced-motion');
      }
    }
  }
}

// Add CSS animations
const animationStyles = `
  @keyframes ripple {
    to {
      transform: scale(4);
      opacity: 0;
    }
  }

  @keyframes fadeIn {
    from {
      opacity: 0;
      transform: translateY(10px);
    }
    to {
      opacity: 1;
      transform: translateY(0);
    }
  }

  @keyframes fadeOut {
    from {
      opacity: 1;
      transform: translateY(0);
    }
    to {
      opacity: 0;
      transform: translateY(-10px);
    }
  }

  @keyframes pulse {
    0%, 100% {
      transform: scale(1);
    }
    50% {
      transform: scale(1.05);
    }
  }

  @keyframes skeleton-loading {
    0% {
      background-position: -200% 0;
    }
    100% {
      background-position: 200% 0;
    }
  }

  .reduced-motion * {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
  }

  .keyboard-navigation button:focus,
  .keyboard-navigation input:focus,
  .keyboard-navigation select:focus,
  .keyboard-navigation textarea:focus {
    outline: 2px solid #667eea;
    outline-offset: 2px;
  }
`;

// Inject styles
if (typeof document !== 'undefined') {
  const styleSheet = document.createElement('style');
  styleSheet.textContent = animationStyles;
  document.head.appendChild(styleSheet);
}

// Create global UI enhancement manager instance
const globalUIEnhancementManager = new UIEnhancementManager();

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
  module.exports = UIEnhancementManager;
} else if (typeof window !== 'undefined') {
  window.UIEnhancementManager = UIEnhancementManager;
  window.globalUIEnhancementManager = globalUIEnhancementManager;
}