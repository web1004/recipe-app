/* Share — Recipe Sharing Functions */

const Share = {
  // Build shareable URL — share_slug 우선, 없으면 recipe id 사용
  _buildShareUrl(recipe) {
    const base = window.location.origin + window.location.pathname;
    const identifier = recipe.shareSlug || recipe.id;
    return `${base}?recipe=${identifier}`;
  },

  // Supabase: recipes.is_shared = true 업데이트
  async markAsShared(recipeId) {
    try {
      const { error } = await Recipe.markAsShared(recipeId);
      if (error) console.error('공유 상태 업데이트 오류:', error);
      return { error: error || null };
    } catch (error) {
      console.error('Mark as shared error:', error);
      return { error };
    }
  },

  // 링크 복사 — is_shared true 처리 후 클립보드 복사
  async copyLink(recipeId) {
    try {
      const { data: recipe } = Recipe.getRecipeSync(recipeId);
      if (!recipe) {
        App.showToast('레시피를 찾을 수 없습니다.');
        return { error: new Error('Recipe not found') };
      }

      await this.markAsShared(recipeId);

      const url = this._buildShareUrl(recipe);

      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(url);
      } else {
        // 구형 브라우저 fallback
        const el = document.createElement('input');
        el.value = url;
        document.body.appendChild(el);
        el.select();
        document.execCommand('copy');
        document.body.removeChild(el);
      }

      App.showToast('링크가 복사되었습니다!');
      // 공유 완료 → 마이페이지 캐시 무효화 (다음 마이페이지 진입 시 최신 통계 반영)
      if (App._mypageCache) App._mypageCache = null;
      return { error: null };
    } catch (error) {
      console.error('Copy link error:', error);
      App.showToast('링크 복사에 실패했습니다.');
      return { error };
    }
  },

  // 기타 공유 — Web Share API 사용
  async webShare(recipeId) {
    try {
      if (!navigator.share) {
        App.showToast('이 브라우저에서는 공유 기능을 지원하지 않습니다.');
        return { error: new Error('Web Share API not supported') };
      }

      const { data: recipe } = Recipe.getRecipeSync(recipeId);
      if (!recipe) {
        App.showToast('레시피를 찾을 수 없습니다.');
        return { error: new Error('Recipe not found') };
      }

      await this.markAsShared(recipeId);

      const shareUrl = this._buildShareUrl(recipe);

      await navigator.share({
        title: recipe.title,
        text: recipe.description || '레시피를 공유해요!',
        url: shareUrl
      });

      App.showToast('공유했습니다!');
      if (App._mypageCache) App._mypageCache = null;
      return { error: null };
    } catch (error) {
      if (error.name !== 'AbortError') {
        console.error('Web Share error:', error);
        App.showToast('공유에 실패했습니다.');
      }
      return { error };
    }
  },

  // 문자 메시지 공유
  async smsShare(recipeId) {
    try {
      const { data: recipe } = Recipe.getRecipeSync(recipeId);
      if (!recipe) {
        App.showToast('레시피를 찾을 수 없습니다.');
        return { error: new Error('Recipe not found') };
      }

      await this.markAsShared(recipeId);

      const shareUrl = this._buildShareUrl(recipe);
      const text = `[My Recipe Book] ${recipe.title}\n${recipe.description || ''}\n${shareUrl}`;
      window.location.href = `sms:?body=${encodeURIComponent(text)}`;
      return { error: null };
    } catch (error) {
      console.error('SMS share error:', error);
      App.showToast('문자 공유에 실패했습니다.');
      return { error };
    }
  },

  async kakaoShare(recipeId) {
    if (!window.Kakao || !window.Kakao.isInitialized()) {
      App.showToast('카카오 공유를 사용할 수 없습니다.');
      return { error: new Error('Kakao SDK not initialized') };
    }

    const { data: recipe } = Recipe.getRecipeSync(recipeId);
    if (!recipe) {
      App.showToast('레시피를 찾을 수 없습니다.');
      return { error: new Error('Recipe not found') };
    }

    try {
      await this.markAsShared(recipeId);
      const shareUrl = this._buildShareUrl(recipe);

      // feed 타입은 imageUrl 필수 — 없으면 기본 이미지 사용
      const DEFAULT_OG_IMAGE = 'https://via.placeholder.com/800x400/dc2626/ffffff?text=My+Recipe+Book';

      const content = {
        title: recipe.title,
        description: recipe.description || '레시피를 공유해요!',
        imageUrl: recipe.imageUrl || DEFAULT_OG_IMAGE,
        link: { mobileWebUrl: shareUrl, webUrl: shareUrl }
      };

      window.Kakao.Share.sendDefault({ objectType: 'feed', content });
      if (App._mypageCache) App._mypageCache = null;
      return { error: null };
    } catch (err) {
      console.error('Kakao share error:', err);
      App.showToast('카카오 공유에 실패했습니다.');
      return { error: err };
    }
  },

  // 이메일 공유 (보조)
  async emailShare(recipeId) {
    try {
      const { data: recipe } = Recipe.getRecipeSync(recipeId);
      if (!recipe) return { error: new Error('Recipe not found') };
      const shareUrl = this._buildShareUrl(recipe);
      const subject = `[My Recipe Book] ${recipe.title}`;
      const body = `${recipe.description || ''}\n\n${shareUrl}`;
      window.location.href = `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
      return { error: null };
    } catch (error) {
      console.error('Email share error:', error);
      return { error };
    }
  }
};
