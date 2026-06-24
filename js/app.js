/* App — Main SPA Controller */

// Screens that show bottom navigation
const SCREENS_WITH_NAV = ['screen-home', 'screen-detail', 'screen-share', 'screen-mypage'];

// Screens that require authentication
const PROTECTED_SCREENS = ['screen-home', 'screen-detail', 'screen-create', 'screen-edit', 'screen-share', 'screen-mypage'];

const App = {
  currentScreen: 'screen-onboarding',
  currentTab: '1',
  screenHistory: [],
  _fromTabClick: false,

  // Initialize App
  init() {
    console.log('App initialized');
    this.setupEventListeners();
    this.checkAuthState();
    // 초기 화면은 checkAuthState의 INITIAL_SESSION 이벤트가 결정한다
  },

  // Setup Event Listeners
  setupEventListeners() {
    // Bottom Navigation
    const navItems = document.querySelectorAll('.nav-item');
    navItems.forEach(item => {
      item.addEventListener('click', (e) => {
        const screenId = item.dataset.screen;
        const tabId = item.dataset.tab || '1';
        if (screenId) {
          this.currentTab = tabId;
          this._fromTabClick = true;
          this.navigate(screenId);
        }
      });
    });

    // Back Button (Will be used in screens)
    document.addEventListener('click', (e) => {
      if (e.target.closest('.btn-back')) {
        this.goBack();
      }
    });

    // 헤더 프로필 아이콘 — 로그인 상태에 따라 마이페이지 또는 로그인 화면으로 이동
    document.addEventListener('click', (e) => {
      if (e.target.closest('.btn-notification')) {
        this.navigate(Auth.isAuthenticated() ? 'screen-mypage' : 'screen-login');
      }
    });

    // Modal Overlay Click (Close on overlay click)
    const modalDelete = document.getElementById('modal-delete');
    if (modalDelete) {
      modalDelete.addEventListener('click', (e) => {
        // Close modal only if clicking the overlay itself, not the sheet
        if (e.target === modalDelete) {
          this.closeDeleteModal();
        }
      });
    }

    // Share Modal Overlay Click
    const modalShare = document.getElementById('modal-share');
    if (modalShare) {
      modalShare.addEventListener('click', (e) => {
        // Close modal only if clicking the overlay itself, not the sheet
        if (e.target === modalShare) {
          this.closeShareModal();
        }
      });
    }

    // My Info Modal Overlay Click
    const modalMyInfo = document.getElementById('modal-my-info');
    if (modalMyInfo) {
      modalMyInfo.addEventListener('click', (e) => {
        if (e.target === modalMyInfo) this.closeMyInfoModal();
      });
    }

    // App Guide Modal Overlay Click
    const modalAppGuide = document.getElementById('modal-app-guide');
    if (modalAppGuide) {
      modalAppGuide.addEventListener('click', (e) => {
        if (e.target === modalAppGuide) this.closeAppGuideModal();
      });
    }

    // Login Form Submit
    const loginForm = document.getElementById('login-form');
    if (loginForm) {
      loginForm.addEventListener('submit', (e) => {
        e.preventDefault();
        this.handleLoginSubmit();
      });
    }

    // Signup Form Submit
    const signupForm = document.getElementById('signup-form');
    if (signupForm) {
      signupForm.addEventListener('submit', (e) => {
        e.preventDefault();
        this.handleSignupSubmit();
      });
    }

    // 검색 입력 (홈 화면) — 1회만 등록
    const searchInput = document.getElementById('search-input');
    if (searchInput) {
      let searchTimeout;
      searchInput.addEventListener('input', (e) => {
        clearTimeout(searchTimeout);
        searchTimeout = setTimeout(async () => {
          const query = e.target.value;
          const activeChip = document.querySelector('.chip.chip-active');
          const filter = this._chipToFilter(activeChip?.dataset.filter);
          const { data: recipes, error } = await Recipe.getMyRecipes(filter, query);
          if (error) { console.error('검색 오류:', error); return; }
          this._renderGrid(recipes);
        }, 300);
      });
    }

    // 카테고리 필터 칩 — 1회만 등록
    document.querySelectorAll('.chip').forEach(chip => {
      chip.addEventListener('click', async () => {
        document.querySelectorAll('.chip').forEach(c => c.classList.remove('chip-active'));
        chip.classList.add('chip-active');
        const filter = this._chipToFilter(chip.dataset.filter);
        const query = document.getElementById('search-input')?.value || '';
        const { data: recipes, error } = await Recipe.getMyRecipes(filter, query);
        if (error) { console.error('필터 오류:', error); return; }
        this._renderGrid(recipes);
      });
    });
  },

  // Handle Login Form Submit
  async handleLoginSubmit() {
    const form = document.getElementById('login-form');
    const email = form.querySelector('input[name="email"]').value;
    const password = form.querySelector('input[name="password"]').value;

    if (!email || !password) {
      this.showToast('이메일과 비밀번호를 입력해주세요');
      return;
    }

    const submitBtn = form.querySelector('button[type="submit"]');
    if (submitBtn) submitBtn.disabled = true;

    const { error } = await Auth.signIn(email, password);

    if (submitBtn) submitBtn.disabled = false;

    if (error) {
      this.showToast('이메일 또는 비밀번호가 올바르지 않습니다');
      return;
    }

    this.showToast('로그인되었습니다');
    form.reset();
    setTimeout(() => this.navigate('screen-home'), 500);
  },

  // Handle Signup Form Submit
  async handleSignupSubmit() {
    const form = document.getElementById('signup-form');
    const name = form.querySelector('input[name="name"]').value;
    const email = form.querySelector('input[name="email"]').value;
    const password = form.querySelector('input[name="password"]').value;

    if (!name || !email || !password) {
      this.showToast('모든 항목을 입력해주세요');
      return;
    }

    if (password.length < 8) {
      this.showToast('비밀번호는 8자 이상이어야 합니다');
      return;
    }

    const submitBtn = form.querySelector('button[type="submit"]');
    if (submitBtn) submitBtn.disabled = true;

    const { error } = await Auth.signUp(name, email, password);

    if (submitBtn) submitBtn.disabled = false;

    if (error) {
      this.showToast(error.message || '회원가입에 실패했습니다');
      return;
    }

    this.showToast('회원가입이 완료되었습니다. 이메일을 확인해주세요');
    form.reset();
    setTimeout(() => this.navigate('screen-login'), 1000);
  },

  // Navigate to Screen
  navigate(screenId) {
    // Auth guard: redirect to login if screen requires authentication
    if (PROTECTED_SCREENS.includes(screenId) && !Auth.isAuthenticated()) {
      this.showToast('로그인이 필요한 서비스입니다');
      screenId = 'screen-login';
    }

    // 탭 클릭이 아닌 프로그래매틱 navigate에서만 기본 탭을 설정한다.
    // 탭 클릭 시에는 클릭 핸들러가 이미 currentTab을 설정했으므로 덮어쓰지 않는다.
    if (!this._fromTabClick) {
      const screenTabMap = {
        'screen-home': '1',
        'screen-detail': '2',
        'screen-share': '2',
        'screen-create': '3',
        'screen-mypage': '4'
      };
      if (screenTabMap[screenId]) {
        this.currentTab = screenTabMap[screenId];
      }
    }
    this._fromTabClick = false;

    // Check if we're staying on the same screen (important for tabs with same screen)
    const isSameScreen = this.currentScreen === screenId;

    if (!isSameScreen) {
      // Add current screen to history before changing
      this.screenHistory.push(this.currentScreen);

      // Hide current screen
      const currentScreen = document.getElementById(this.currentScreen);
      if (currentScreen) {
        currentScreen.classList.remove('is-active');
      }

      // Show new screen
      const newScreen = document.getElementById(screenId);
      if (newScreen) {
        newScreen.classList.add('is-active');
        this.currentScreen = screenId;
        this.updateBottomNav(screenId);
      }
    }

    // Always update active tab (even if screen is the same)
    this.setActiveTab(screenId);

    // Only render screen content if it's a new screen
    if (!isSameScreen && document.getElementById(screenId)) {

      // Render screen-specific content
      if (screenId === 'screen-home') {
        this.renderHomeScreen();
      } else if (screenId === 'screen-detail') {
        this.renderDetailScreen();
      } else if (screenId === 'screen-share') {
        this.renderShareScreen();
      } else if (screenId === 'screen-create') {
        this.setupCreateScreen();
      } else if (screenId === 'screen-edit') {
        this.setupEditScreen();
      }

      console.log('Navigated to:', screenId);
    }

    // 마이페이지는 isSameScreen 여부와 무관하게 항상 최신 데이터로 갱신
    // (공유 후 탭 재클릭 등 모든 경로에서 통계 수치가 즉시 반영되도록)
    if (screenId === 'screen-mypage' && document.getElementById('screen-mypage')) {
      this.renderMypageScreen();
    }
  },

  // Render Detail Screen
  async renderDetailScreen() {
    const recipeId = window.currentDetailRecipeId;
    if (!recipeId) {
      this.navigate('screen-home');
      return;
    }

    const { data: recipe, error } = await Recipe.getRecipe(recipeId);
    if (error || !recipe) {
      this.showToast('레시피를 찾을 수 없습니다');
      this.navigate('screen-home');
      return;
    }

    // Update hero image
    const heroImage = document.getElementById('detail-hero-image');
    const detailHero = document.getElementById('detail-hero');
    if (heroImage) {
      if (recipe.imageUrl) {
        heroImage.src = recipe.imageUrl;
        heroImage.alt = recipe.title;
        heroImage.style.display = '';
        if (detailHero) detailHero.style.background = '';
      } else {
        heroImage.src = '';
        heroImage.style.display = 'none';
        if (detailHero) detailHero.style.background = '#fef2f2';
      }
    }

    // Update category chips
    const categoryChips = document.getElementById('detail-category-chips');
    if (categoryChips) {
      categoryChips.innerHTML = `<div class="detail-category-chip">${recipe.category}</div>`;
    }

    // Update title
    const title = document.getElementById('detail-title');
    if (title) {
      title.textContent = recipe.title;
    }

    // Update meta (date)
    const meta = document.getElementById('detail-meta');
    if (meta) {
      const createdDate = new Date(recipe.createdAt).toLocaleDateString('ko-KR', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
      }).replace(/\./g, '').trim();
      meta.textContent = createdDate;
    }

    // Update ingredients
    const ingredientsContainer = document.getElementById('detail-ingredients');
    if (ingredientsContainer) {
      const ingredientsList = recipe.ingredients.split(', ');
      ingredientsContainer.innerHTML = ingredientsList
        .map(ingredient => {
          const parts = ingredient.split(' ');
          const amount = parts[parts.length - 1];
          const name = parts.slice(0, -1).join(' ');
          return `
            <div class="detail-ingredient-item">
              <input type="checkbox" class="detail-ingredient-checkbox" />
              <span class="detail-ingredient-text">${name}</span>
              <span class="detail-ingredient-amount">${amount}</span>
            </div>
          `;
        })
        .join('');
    }

    // Update steps
    const stepsContainer = document.getElementById('detail-steps');
    if (stepsContainer) {
      stepsContainer.innerHTML = recipe.steps
        .map((step, index) => `
          <div class="detail-step-card">
            <div class="detail-step-number">${index + 1}</div>
            <div class="detail-step-content">${step}</div>
          </div>
        `)
        .join('');
    }

    // Update tip/memo
    const tipCard = document.getElementById('detail-tip-card');
    if (tipCard) {
      if (recipe.memo) {
        tipCard.innerHTML = `
          <div class="detail-tip-header">
            <svg class="detail-tip-icon" width="15" height="20" viewBox="0 0 15 20" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M7.5 20C6.95 20 6.47917 19.8042 6.0875 19.4125C5.69583 19.0208 5.5 18.55 5.5 18H9.5C9.5 18.55 9.30417 19.0208 8.9125 19.4125C8.52083 19.8042 8.05 20 7.5 20ZM3.5 17V15H11.5V17H3.5ZM3.75 14C2.6 13.3167 1.6875 12.4 1.0125 11.25C0.3375 10.1 0 8.85 0 7.5C0 5.41667 0.729167 3.64583 2.1875 2.1875C3.64583 0.729167 5.41667 0 7.5 0C9.58333 0 11.3542 0.729167 12.8125 2.1875C14.2708 3.64583 15 5.41667 15 7.5C15 8.85 14.6625 10.1 13.9875 11.25C13.3125 12.4 12.4 13.3167 11.25 14H3.75ZM4.35 12H10.65C11.4 11.4667 11.9792 10.8083 12.3875 10.025C12.7958 9.24167 13 8.4 13 7.5C13 5.96667 12.4667 4.66667 11.4 3.6C10.3333 2.53333 9.03333 2 7.5 2C5.96667 2 4.66667 2.53333 3.6 3.6C2.53333 4.66667 2 5.96667 2 7.5C2 8.4 2.20417 9.24167 2.6125 10.025C3.02083 10.8083 3.6 11.4667 4.35 12Z" fill="#D97706"/>
            </svg>
            <strong>셰프의 팁</strong>
          </div>
          <div class="detail-tip-content">${recipe.memo}</div>
        `;
        tipCard.classList.remove('empty');
      } else {
        tipCard.innerHTML = '셰프의 팁이 없습니다.';
        tipCard.classList.add('empty');
      }
    }

    // 소유권 확인 — 본인 레시피만 수정/삭제 버튼 표시
    const isOwner = recipe.userId === Auth.getUser()?.id;
    const deleteSect = document.getElementById('detail-delete-section');
    const editBtn = document.getElementById('detail-edit-btn');
    if (deleteSect) deleteSect.style.display = isOwner ? '' : 'none';
    if (editBtn) editBtn.style.display = isOwner ? '' : 'none';
  },

  // Render Home Screen
  async renderHomeScreen() {
    const grid = document.getElementById('recipe-grid');
    if (!grid) return;

    // 홈 진입마다 검색·필터 초기화
    const searchInput = document.getElementById('search-input');
    if (searchInput) searchInput.value = '';
    document.querySelectorAll('.chip').forEach(c => c.classList.remove('chip-active'));
    const allChip = document.querySelector('.chip[data-filter="all"]');
    if (allChip) allChip.classList.add('chip-active');

    // 사용자 인사말 업데이트
    this._updateGreeting();

    // 로딩 상태 표시
    grid.innerHTML = '<div style="padding: 48px 20px; text-align: center; color: #737373;">레시피를 불러오는 중...</div>';

    const { data: recipes, error } = await Recipe.getMyRecipes('all', '');

    if (error) {
      console.error('레시피 조회 오류:', error);
      this.showToast('레시피를 불러오지 못했습니다');
      grid.innerHTML = '<div style="padding: 48px 20px; text-align: center; color: #ef4444;">레시피를 불러올 수 없습니다.</div>';
      return;
    }

    // 공유한 레시피 필터가 요청된 경우 클라이언트 사이드 필터링
    if (window._filterSharedOnly) {
      window._filterSharedOnly = false;
      const shared = (recipes || []).filter(r => r.isShared);
      this._renderGrid(shared);
      this.showToast(shared.length > 0 ? `공유한 레시피 ${shared.length}개` : '공유한 레시피가 없어요.');
      return;
    }

    this._renderGrid(recipes);
  },

  // 카드 렌더링 + 클릭 리스너 부착 (검색·필터·초기 로드 공통)
  _renderGrid(recipes) {
    const grid = document.getElementById('recipe-grid');
    if (!grid) return;
    grid.innerHTML = Recipe.renderList(recipes);
    grid.querySelectorAll('.recipe-card').forEach(card => {
      card.addEventListener('click', () => {
        window.currentDetailRecipeId = card.dataset.recipeId;
        this.navigate('screen-detail');
      });
    });
    grid.querySelectorAll('.recipe-card-like').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        btn.textContent = btn.textContent === '♡' ? '♥' : '♡';
      });
    });
  },

  // chip data-filter 값을 DB category 문자열로 변환
  _chipToFilter(chipFilter) {
    const map = { all: 'all', korean: '한식', western: '양식', dessert: '디저트', simple: '간단요리' };
    return map[chipFilter] || 'all';
  },

  // 로그인 사용자 이름으로 인사말 업데이트
  _updateGreeting() {
    const el = document.getElementById('greeting-title');
    if (!el) return;
    const user = Auth.getUser();
    if (!user) return;
    const name = user.user_metadata?.name || user.user_metadata?.full_name || user.email?.split('@')[0] || '';
    el.innerHTML = name
      ? `${name}님, 오늘은<br>어떤 요리를 기록할까요?`
      : '오늘은 어떤 요리를<br>기록할까요?';
  },

  // Go Back
  goBack() {
    const prevScreen = this.screenHistory.pop() || 'screen-home';
    this.navigate(prevScreen);
  },

  // Update Bottom Navigation Visibility
  updateBottomNav(screenId) {
    const bottomNav = document.getElementById('bottom-nav');
    if (SCREENS_WITH_NAV.includes(screenId)) {
      bottomNav.removeAttribute('hidden');
    } else {
      bottomNav.setAttribute('hidden', '');
    }
  },

  // Set Active Tab
  setActiveTab(screenId) {
    const navItems = document.querySelectorAll('.nav-item');

    // Remove active class from all tabs
    navItems.forEach(item => {
      item.classList.remove('is-active');
    });

    // Special mapping for screens without direct nav
    const tabMapping = {
      'screen-detail': 'screen-home',
      'screen-share': 'screen-home'
    };

    const activeScreen = tabMapping[screenId] || screenId;
    const activeTab = this.currentTab || '1';

    // Find the tab that matches both screen and tab number
    let activeItem = null;
    navItems.forEach(item => {
      if (item.dataset.screen === activeScreen && item.dataset.tab === activeTab) {
        activeItem = item;
      }
    });

    // Activate the found tab
    if (activeItem) {
      activeItem.classList.add('is-active');
    }
  },

  // Check Authentication State
  checkAuthState() {
    Auth.onAuthChange((event, session) => {
      if (event === 'INITIAL_SESSION') {
        // 페이지 최초 로드 시 세션 여부로 초기 화면 결정
        if (session) {
          this.navigate('screen-home');
        } else {
          this.navigate('screen-onboarding');
        }
      } else if (event === 'SIGNED_OUT') {
        this.navigate('screen-login');
      }
      // SIGNED_IN은 handleLoginSubmit / handleSignupSubmit에서 직접 navigate 처리
    });
  },

  // Show Toast Message
  showToast(message, duration = 2000) {
    UI.showToast(message, duration);
  },

  // Open Delete Modal
  openDeleteModal(recipeId) {
    window.currentDeleteRecipeId = recipeId;
    UI.openDeleteModal(recipeId);
  },

  // Close Delete Modal
  closeDeleteModal() {
    window.currentDeleteRecipeId = null;
    UI.closeDeleteModal();
  },

  // Close Share Bottom Sheet Modal
  closeShareModal() {
    window.currentShareRecipeId = null;
    UI.closeShareModal();
  },

  // Navigate to Edit Screen
  navigateToEdit() {
    if (window.currentDetailRecipeId) {
      this.navigate('screen-edit');
      // Reset modal callback
      window.editModalCallback = null;
    }
  },

  // Navigate to Share Screen
  navigateToShare() {
    if (window.currentDetailRecipeId) {
      this.navigate('screen-share');
    }
  },

  // Render Share Screen
  renderShareScreen() {
    const recipeId = window.currentDetailRecipeId;
    if (!recipeId) {
      this.navigate('screen-home');
      return;
    }

    const { data: recipe, error } = Recipe.getRecipeSync(recipeId);
    if (error || !recipe) {
      this.showToast('레시피를 찾을 수 없습니다.');
      this.navigate('screen-home');
      return;
    }

    // screen-share 내 요소만 타겟 (modal-share의 동일 ID 요소와 충돌 방지)
    const shareScreen = document.getElementById('screen-share');
    if (!shareScreen) return;

    const title = shareScreen.querySelector('#share-recipe-title');
    const desc = shareScreen.querySelector('#share-recipe-description');
    const img = shareScreen.querySelector('#share-recipe-image');

    if (title) title.textContent = recipe.title || '';
    if (desc) desc.textContent = recipe.description || '';
    if (img) {
      if (recipe.imageUrl) {
        img.src = recipe.imageUrl;
        img.alt = recipe.title;
        img.style.display = '';
      } else {
        img.src = '';
        img.style.display = 'none';
      }
    }

    // 공유 상태 뱃지 업데이트 (이미 공유된 레시피 표시)
    const shareCard = shareScreen.querySelector('#share-recipe-card');
    if (shareCard) {
      shareCard.dataset.isShared = recipe.isShared ? 'true' : 'false';
    }
  },

  // Setup Create Recipe Screen
  setupCreateScreen() {
    // 화면 진입 시 폼 초기화
    const titleInput = document.getElementById('recipe-title');
    const descInput = document.getElementById('recipe-description');
    const catSelect = document.getElementById('recipe-category');
    const ingInput = document.getElementById('recipe-ingredients');
    const memoInput = document.getElementById('recipe-memo');
    const countEl = document.getElementById('ingredients-count');
    if (titleInput) titleInput.value = '';
    if (descInput) descInput.value = '';
    if (catSelect) catSelect.value = '';
    if (ingInput) ingInput.value = '';
    if (memoInput) memoInput.value = '';
    if (countEl) countEl.textContent = '0';

    // 조리 단계 초기화 (기본 2단계 유지)
    const stepsContainer = document.getElementById('steps-container');
    if (stepsContainer) {
      stepsContainer.querySelectorAll('.step-textarea').forEach(t => { t.value = ''; });
    }

    // Setup image upload
    const imageInput = document.getElementById('image-input');
    const imagePreview = document.getElementById('image-preview');

    if (imageInput) imageInput.value = '';
    if (imagePreview) { imagePreview.src = ''; imagePreview.style.display = 'none'; }

    if (imageInput) {
      imageInput.onchange = (e) => {
        const file = e.target.files?.[0];
        if (file) {
          const reader = new FileReader();
          reader.onload = (event) => {
            if (imagePreview) {
              imagePreview.src = event.target?.result;
              imagePreview.style.display = 'block';
            }
          };
          reader.readAsDataURL(file);
        }
      };
    }

    // Setup ingredients counter
    const ingredientsInput = document.getElementById('recipe-ingredients');
    if (ingredientsInput) {
      ingredientsInput.addEventListener('input', (e) => {
        const count = e.target.value.length;
        const counter = document.getElementById('ingredients-count');
        if (counter) {
          counter.textContent = count;
        }
      });
    }
  },

  // Add Cooking Step
  addCookingStep() {
    const container = document.getElementById('steps-container');
    if (!container) return;

    const stepCount = container.querySelectorAll('.step-item').length + 1;
    const newStep = document.createElement('div');
    newStep.className = 'step-item';
    newStep.dataset.step = stepCount;
    newStep.innerHTML = `
      <div class="step-number step-number--empty">${stepCount}</div>
      <textarea class="form-textarea step-textarea" placeholder="단계를 설명해주세요."></textarea>
    `;

    container.appendChild(newStep);
    this.showToast(`${stepCount}단계가 추가되었습니다`);
  },

  // Handle Create Recipe
  async handleCreateRecipe() {
    const title = (document.getElementById('recipe-title')?.value || '').trim();
    const description = (document.getElementById('recipe-description')?.value || '').trim();
    const category = document.getElementById('recipe-category')?.value || '';
    const ingredients = (document.getElementById('recipe-ingredients')?.value || '').trim();
    const memo = (document.getElementById('recipe-memo')?.value || '').trim();
    const steps = Array.from(document.querySelectorAll('#steps-container .step-textarea'))
      .map(textarea => textarea.value.trim())
      .filter(text => text);

    if (!title) {
      this.showToast('레시피 제목을 입력해주세요');
      return;
    }

    if (!ingredients) {
      this.showToast('재료를 입력해주세요');
      return;
    }

    if (steps.length === 0) {
      this.showToast('조리 순서를 입력해주세요');
      return;
    }

    const imageFile = document.getElementById('image-input')?.files?.[0] || null;

    if (imageFile) {
      if (!imageFile.type.startsWith('image/')) {
        this.showToast('이미지 파일만 업로드할 수 있습니다');
        return;
      }
      if (imageFile.size > 10 * 1024 * 1024) {
        this.showToast('이미지 파일 크기는 10MB 이하여야 합니다');
        return;
      }
    }

    const saveBtn = document.querySelector('#screen-create .btn-save');
    if (saveBtn) saveBtn.disabled = true;

    const { error } = await Recipe.createRecipe(
      { title, description, category, ingredients, steps, memo },
      imageFile
    );

    if (saveBtn) saveBtn.disabled = false;

    if (error) {
      console.error('레시피 저장 오류:', error);
      this.showToast(error.message || '레시피 저장에 실패했습니다');
      return;
    }

    UI.openSaveCompleteModal();
  },

  // Setup Edit Recipe Screen
  setupEditScreen() {
    const recipeId = window.currentDetailRecipeId;
    if (!recipeId) {
      this.navigate('screen-home');
      return;
    }

    // Load recipe data into edit form
    this.loadRecipeToEditForm(recipeId);

    // Setup image upload
    const imageInput = document.getElementById('image-input-edit');
    const imagePreview = document.getElementById('image-edit-preview');
    const imageEditArea = document.getElementById('image-edit-area');

    if (imageInput) {
      imageInput.onchange = (e) => {
        const file = e.target.files?.[0];
        if (file) {
          const reader = new FileReader();
          reader.onload = (event) => {
            if (imagePreview) {
              imagePreview.src = event.target?.result;
              imagePreview.style.display = 'block';
            }
          };
          reader.readAsDataURL(file);
        }
      };
    }

    // Make image area clickable
    if (imageEditArea) {
      imageEditArea.addEventListener('click', () => {
        imageInput?.click();
      });
    }
  },

  // Load Recipe Data to Edit Form
  async loadRecipeToEditForm(recipeId) {
    const { data: recipe, error } = await Recipe.getRecipe(recipeId);
    if (error || !recipe) {
      this.showToast('레시피를 불러올 수 없습니다');
      this.navigate('screen-home');
      return;
    }

    // Load image
    const imagePreview = document.getElementById('image-edit-preview');
    if (imagePreview) {
      imagePreview.src = recipe.imageUrl || '';
      if (recipe.imageUrl) {
        imagePreview.style.display = 'block';
      }
    }

    // Load title
    const titleInput = document.getElementById('edit-recipe-title');
    if (titleInput) {
      titleInput.value = recipe.title || '';
    }

    // Load ingredients
    const ingredientsContainer = document.getElementById('ingredients-container');
    if (ingredientsContainer) {
      ingredientsContainer.innerHTML = '';
      if (recipe.ingredients_list && Array.isArray(recipe.ingredients_list)) {
        recipe.ingredients_list.forEach(ingredient => {
          this.addIngredientRow(ingredient.name || '', ingredient.amount || '');
        });
      } else if (recipe.ingredients && typeof recipe.ingredients === 'string') {
        // Parse ingredients string: "재료1 분량, 재료2 분량, ..."
        const ingredientsList = recipe.ingredients.split(',').map(s => s.trim());
        ingredientsList.forEach(item => {
          // Try to split by space to separate name and amount
          const parts = item.trim().split(/\s+(?=[0-9])/);
          const name = parts[0] || '';
          const amount = parts.slice(1).join(' ') || '';
          this.addIngredientRow(name, amount);
        });
      } else {
        // Fallback: add one empty row
        this.addIngredientRow('', '');
      }
    }

    // Load cooking steps
    const stepsContainer = document.getElementById('steps-edit-container');
    if (stepsContainer) {
      stepsContainer.innerHTML = '';
      if (recipe.steps && Array.isArray(recipe.steps)) {
        recipe.steps.forEach((step, index) => {
          this.addEditStep(step, index + 1);
        });
      } else {
        // Fallback: add one empty step
        this.addEditStep('', 1);
      }
    }

    // Load memo
    const memoInput = document.getElementById('edit-recipe-memo');
    if (memoInput) {
      memoInput.value = recipe.memo || '';
    }
  },

  // Add Ingredient Row
  addIngredientRow(name = '', amount = '') {
    const container = document.getElementById('ingredients-container');
    if (!container) return;

    const row = document.createElement('div');
    row.className = 'ingredient-row';
    row.innerHTML = `
      <input type="text" class="form-input ingredient-name-input" placeholder="재료명" value="${name}" />
      <input type="text" class="form-input ingredient-amount-input" placeholder="분량" value="${amount}" />
      <button type="button" class="btn-remove-ingredient" onclick="this.closest('.ingredient-row').remove()">×</button>
    `;

    container.appendChild(row);
  },

  // Add Edit Step
  addEditStep(stepText = '', stepNumber = null) {
    const container = document.getElementById('steps-edit-container');
    if (!container) return;

    if (!stepNumber) {
      stepNumber = container.querySelectorAll('.step-edit-item').length + 1;
    }

    const step = document.createElement('div');
    step.className = 'step-edit-item';
    step.innerHTML = `
      <div class="step-edit-badge">Step ${stepNumber}</div>
      <div class="step-edit-textarea-wrapper">
        <textarea class="form-textarea step-edit-textarea" placeholder="단계를 설명해주세요.">${stepText}</textarea>
        <button type="button" class="btn-remove-step" onclick="this.closest('.step-edit-item').remove()">×</button>
      </div>
    `;

    container.appendChild(step);
  },

  // Handle Edit Recipe
  async handleEditRecipe() {
    const title = document.getElementById('edit-recipe-title')?.value;
    const memoInput = document.getElementById('edit-recipe-memo');
    const memo = memoInput?.value;

    // Get ingredients
    const ingredientInputs = document.querySelectorAll('.ingredient-row');
    const ingredients = Array.from(ingredientInputs)
      .map(row => {
        const name = row.querySelector('.ingredient-name-input')?.value || '';
        const amount = row.querySelector('.ingredient-amount-input')?.value || '';
        return { name, amount };
      })
      .filter(ing => ing.name && ing.name.trim());

    // Get steps
    const steps = Array.from(document.querySelectorAll('.step-edit-textarea'))
      .map(textarea => textarea.value)
      .filter(text => text.trim());

    // Validation
    if (!title || !title.trim()) {
      this.showToast('레시피 제목을 입력해주세요');
      return;
    }

    if (ingredients.length === 0) {
      this.showToast('재료를 입력해주세요');
      return;
    }

    if (steps.length === 0) {
      this.showToast('조리 순서를 입력해주세요');
      return;
    }

    const recipeId = window.currentDetailRecipeId;
    const imageFile = document.getElementById('image-input-edit')?.files?.[0] || null;

    if (imageFile) {
      if (!imageFile.type.startsWith('image/')) {
        this.showToast('이미지 파일만 업로드할 수 있습니다');
        return;
      }
      if (imageFile.size > 10 * 1024 * 1024) {
        this.showToast('이미지 파일 크기는 10MB 이하여야 합니다');
        return;
      }
    }

    const saveBtn = document.querySelector('#screen-edit .btn-save');
    if (saveBtn) saveBtn.disabled = true;

    const { error } = await Recipe.updateRecipe(recipeId, { title, ingredients, steps, memo }, imageFile);

    if (saveBtn) saveBtn.disabled = false;

    if (error) {
      console.error('레시피 수정 오류:', error);
      this.showToast(error.message || '레시피 수정에 실패했습니다');
      return;
    }

    window.editModalCallback = () => this.navigate('screen-detail');
    UI.openSaveCompleteModal();
  },

  // Logout
  async handleLogout() {
    await Auth.signOut();
    this.showToast('로그아웃되었습니다');
    // SIGNED_OUT 이벤트가 navigate('screen-onboarding')을 처리한다
  },

  async handleGoogleLogin() {
    const { error } = await Auth.signInWithGoogle();
    if (error) this.showToast('Google 로그인에 실패했습니다.');
  },

  async handleKakaoLogin() {
    const { error } = await Auth.signInWithKakao();
    if (error) this.showToast('Kakao 로그인에 실패했습니다.');
  },

  // Render Mypage Screen
  async renderMypageScreen() {
    const user = Auth.getUser();
    if (!user) return;

    const { data: profile } = await Auth.getProfile(user.id);

    const nickname = profile?.nickname || user.user_metadata?.name || user.email?.split('@')[0] || '사용자';
    const email = profile?.email || user.email || '';

    const nameEl = document.getElementById('mypage-name');
    const emailEl = document.getElementById('mypage-email');
    if (nameEl) nameEl.textContent = nickname;
    if (emailEl) emailEl.textContent = email;

    const avatarImg = document.getElementById('mypage-avatar');
    const avatarFallback = document.getElementById('mypage-avatar-fallback');
    const avatarUrl = profile?.avatar_url || '';
    if (avatarImg && avatarUrl) {
      avatarImg.src = avatarUrl;
      avatarImg.style.display = 'block';
      if (avatarFallback) avatarFallback.style.display = 'none';
    }

    // 프로필 사진 변경 버튼 → 파일 인풋 연결
    const editBadge = document.getElementById('profile-edit-badge');
    const avatarInput = document.getElementById('avatar-upload-input');
    if (editBadge && avatarInput) {
      // 중복 리스너 방지
      const newBadge = editBadge.cloneNode(true);
      editBadge.parentNode.replaceChild(newBadge, editBadge);
      newBadge.addEventListener('click', () => avatarInput.click());

      avatarInput.onchange = async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        // 즉시 미리보기
        const reader = new FileReader();
        reader.onload = (ev) => {
          if (avatarImg) {
            avatarImg.src = ev.target.result;
            avatarImg.style.display = 'block';
          }
          if (avatarFallback) avatarFallback.style.display = 'none';
        };
        reader.readAsDataURL(file);

        App.showToast('업로드 중...');
        const { url, error: uploadErr } = await Auth.uploadAvatar(file, user.id);
        if (uploadErr) {
          App.showToast('사진 업로드에 실패했습니다.');
          return;
        }

        const { error: updateErr } = await Auth.updateProfile(user.id, { avatar_url: url });
        if (updateErr) {
          App.showToast('프로필 저장에 실패했습니다.');
          return;
        }

        App.showToast('프로필 사진이 변경되었습니다!');
        avatarInput.value = '';
      };
    }

    const { data: recipes } = await Recipe.getMyRecipes('all', '');
    const total = recipes ? recipes.length : 0;
    const shared = recipes ? recipes.filter(r => r.isShared).length : 0;

    const countEl = document.getElementById('mypage-recipe-count');
    const sharedEl = document.getElementById('mypage-shared-count');
    if (countEl) countEl.textContent = total;
    if (sharedEl) sharedEl.textContent = shared;

    // 내 정보 모달에서 사용할 수 있도록 캐싱
    this._mypageCache = { nickname, email, total, shared };
  },

  // ── 내 정보 모달 ────────────────────────────────────────────
  openMyInfoModal() {
    const cache = this._mypageCache || {};
    const nameEl   = document.getElementById('modal-info-name');
    const emailEl  = document.getElementById('modal-info-email');
    const totalEl  = document.getElementById('modal-info-recipe-count');
    const sharedEl = document.getElementById('modal-info-shared-count');

    // 마이페이지 로드 데이터 재사용, 없으면 화면 표시값 폴백
    if (nameEl)   nameEl.textContent   = cache.nickname || document.getElementById('mypage-name')?.textContent  || '-';
    if (emailEl)  emailEl.textContent  = cache.email    || document.getElementById('mypage-email')?.textContent || '-';
    if (totalEl)  totalEl.textContent  = (cache.total  ?? document.getElementById('mypage-recipe-count')?.textContent ?? 0) + '개';
    if (sharedEl) sharedEl.textContent = (cache.shared ?? document.getElementById('mypage-shared-count')?.textContent ?? 0) + '개';

    const modal = document.getElementById('modal-my-info');
    if (modal) { modal.classList.add('is-open'); modal.setAttribute('aria-hidden', 'false'); }
    document.body.style.overflow = 'hidden';
  },

  closeMyInfoModal() {
    const modal = document.getElementById('modal-my-info');
    if (modal) { modal.classList.remove('is-open'); modal.setAttribute('aria-hidden', 'true'); }
    document.body.style.overflow = '';
  },

  // ── 공유한 레시피 ────────────────────────────────────────────
  goToSharedRecipes() {
    window._filterSharedOnly = true;
    this.navigate('screen-home');
  },

  // ── 앱 이용 안내 모달 ────────────────────────────────────────
  openAppGuideModal() {
    const modal = document.getElementById('modal-app-guide');
    if (modal) { modal.classList.add('is-open'); modal.setAttribute('aria-hidden', 'false'); }
    document.body.style.overflow = 'hidden';
  },

  closeAppGuideModal() {
    const modal = document.getElementById('modal-app-guide');
    if (modal) { modal.classList.remove('is-open'); modal.setAttribute('aria-hidden', 'true'); }
    document.body.style.overflow = '';
  }
};

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
  App.init();
});
