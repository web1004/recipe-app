/* UI — UI Helper Functions */

const UI = {
  // Show Toast Message
  showToast(message, duration = 2000) {
    const toast = document.getElementById('toast');
    if (!toast) {
      console.error('Toast element not found');
      return;
    }

    if (toast._hideTimer) clearTimeout(toast._hideTimer);

    toast.textContent = message;
    toast.classList.add('is-visible');

    toast._hideTimer = setTimeout(() => {
      toast.classList.remove('is-visible');
      setTimeout(() => { toast.textContent = ''; }, 300);
    }, duration);
  },

  // Open Delete Modal
  openDeleteModal(recipeId) {
    const modal = document.getElementById('modal-delete');
    if (!modal) {
      console.error('Modal element not found');
      return;
    }

    modal.classList.add('is-open');
    modal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';

    // Store recipeId for delete action
    modal.dataset.recipeId = recipeId;
  },

  // Close Delete Modal
  closeDeleteModal() {
    const modal = document.getElementById('modal-delete');
    if (!modal) return;

    modal.classList.remove('is-open');
    modal.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    modal.dataset.recipeId = '';
  },

  // Open Save Complete Modal
  openSaveCompleteModal() {
    const modal = document.getElementById('modal-save-complete');
    if (!modal) {
      console.error('Save complete modal element not found');
      return;
    }

    modal.classList.add('is-open');
    modal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
  },

  // Close Save Complete Modal
  closeSaveCompleteModal() {
    const modal = document.getElementById('modal-save-complete');
    if (!modal) return;

    modal.classList.remove('is-open');
    modal.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
  },

  // Open Share Modal (Bottom Sheet)
  openShareModal(recipeId) {
    const modal = document.getElementById('modal-share');
    if (!modal) {
      console.error('Share modal element not found');
      return;
    }

    window.currentShareRecipeId = recipeId;
    modal.classList.add('is-open');
    modal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    modal.dataset.recipeId = recipeId;

    // 모달 내 레시피 미리보기 채우기 (modal-share 한정 querySelector 사용)
    if (recipeId && typeof Recipe !== 'undefined') {
      const { data: recipe } = Recipe.getRecipeSync(recipeId);
      if (recipe) {
        const previewImg = modal.querySelector('.share-recipe-image');
        const previewTitle = modal.querySelector('.share-recipe-title');
        const previewDesc = modal.querySelector('.share-recipe-description');
        if (previewImg) {
          previewImg.src = recipe.imageUrl || '';
          previewImg.style.display = recipe.imageUrl ? '' : 'none';
        }
        if (previewTitle) previewTitle.textContent = recipe.title || '';
        if (previewDesc) previewDesc.textContent = recipe.description || '';
      }
    }
  },

  // Close Share Modal (Bottom Sheet)
  closeShareModal() {
    const modal = document.getElementById('modal-share');
    if (!modal) return;

    window.currentShareRecipeId = null;
    modal.classList.remove('is-open');
    modal.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    modal.dataset.recipeId = '';
  },

  // Toggle Screen Visibility
  showScreen(screenId) {
    const screen = document.getElementById(screenId);
    if (screen) {
      screen.classList.add('is-active');
    }
  },

  hideScreen(screenId) {
    const screen = document.getElementById(screenId);
    if (screen) {
      screen.classList.remove('is-active');
    }
  },

  // Set Active Navigation Item
  setActiveNav(navId) {
    const navItems = document.querySelectorAll('.nav-item');
    navItems.forEach(item => {
      item.classList.remove('is-active');
      if (item.dataset.screen === navId) {
        item.classList.add('is-active');
      }
    });
  },

  // Show Bottom Navigation
  showBottomNav() {
    const nav = document.getElementById('bottom-nav');
    if (nav) {
      nav.removeAttribute('hidden');
    }
  },

  // Hide Bottom Navigation
  hideBottomNav() {
    const nav = document.getElementById('bottom-nav');
    if (nav) {
      nav.setAttribute('hidden', '');
    }
  },

  // Render HTML from Template
  renderTemplate(html, parentSelector) {
    const parent = document.querySelector(parentSelector);
    if (!parent) {
      console.error('Parent element not found:', parentSelector);
      return;
    }
    parent.innerHTML = html;
  },

  // Add HTML to Element
  appendHTML(html, parentSelector) {
    const parent = document.querySelector(parentSelector);
    if (!parent) {
      console.error('Parent element not found:', parentSelector);
      return;
    }
    parent.insertAdjacentHTML('beforeend', html);
  },

  // Clear Element Content
  clearContent(selector) {
    const element = document.querySelector(selector);
    if (element) {
      element.innerHTML = '';
    }
  },

  // Get Form Input Values
  getFormValues(formSelector) {
    const form = document.querySelector(formSelector);
    if (!form) return {};

    const formData = new FormData(form);
    const values = {};
    for (let [key, value] of formData.entries()) {
      values[key] = value;
    }
    return values;
  },

  // Set Form Input Values
  setFormValues(formSelector, values) {
    const form = document.querySelector(formSelector);
    if (!form) return;

    for (let [key, value] of Object.entries(values)) {
      const input = form.querySelector(`[name="${key}"]`);
      if (input) {
        input.value = value;
      }
    }
  },

  // Show Loading State
  showLoading(selector) {
    const element = document.querySelector(selector);
    if (element) {
      element.setAttribute('aria-busy', 'true');
      element.classList.add('is-loading');
    }
  },

  // Hide Loading State
  hideLoading(selector) {
    const element = document.querySelector(selector);
    if (element) {
      element.removeAttribute('aria-busy');
      element.classList.remove('is-loading');
    }
  },

  // Scroll to Top
  scrollToTop(selector) {
    const element = document.querySelector(selector);
    if (element) {
      element.scrollTo({ top: 0, behavior: 'smooth' });
    }
  },

  // Format Date
  formatDate(dateString) {
    const date = new Date(dateString);
    return date.toLocaleDateString('ko-KR', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  },

  // Format Time
  formatTime(dateString) {
    const date = new Date(dateString);
    return date.toLocaleTimeString('ko-KR', {
      hour: '2-digit',
      minute: '2-digit'
    });
  },

  // Debounce Function
  debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
      const later = () => {
        clearTimeout(timeout);
        func(...args);
      };
      clearTimeout(timeout);
      timeout = setTimeout(later, wait);
    };
  },

  // Check if Element is in Viewport
  isInViewport(element) {
    const rect = element.getBoundingClientRect();
    return (
      rect.top >= 0 &&
      rect.left >= 0 &&
      rect.bottom <= (window.innerHeight || document.documentElement.clientHeight) &&
      rect.right <= (window.innerWidth || document.documentElement.clientWidth)
    );
  },

  // Add Event Delegation
  delegateEvent(selector, eventType, callback) {
    document.addEventListener(eventType, (e) => {
      if (e.target.closest(selector)) {
        callback(e);
      }
    });
  }
};
