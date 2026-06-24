/* Recipe — Recipe CRUD Management */

const CATEGORIES = ['전체', '한식', '양식', '디저트', '간단요리', '일식', '중식'];

const Recipe = {
  _currentRecipe: null,

  // DB row(snake_case) → UI object(camelCase)
  _normalize(row) {
    let steps = [];
    try { steps = row.steps ? JSON.parse(row.steps) : []; } catch (e) { steps = []; }

    return {
      id: row.id,
      userId: row.user_id,
      title: row.title || '',
      description: row.description || '',
      category: row.category || '',
      ingredients: row.ingredients || '',
      steps,
      memo: row.memo || '',
      imageUrl: row.image_url || '',
      imagePath: row.image_path || null,
      isShared: row.is_shared || false,
      shareSlug: row.share_slug || null,
      createdAt: row.created_at,
      updatedAt: row.updated_at
    };
  },

  async getMyRecipes(filter = 'all', query = '') {
    try {
      const user = Auth.getUser();
      if (!user) return { data: [], error: null };

      let q = supabaseClient
        .from('recipes')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

      if (filter && filter !== 'all' && filter !== '전체') {
        q = q.eq('category', filter);
      }

      if (query && query.trim()) {
        q = q.or(`title.ilike.%${query.trim()}%,description.ilike.%${query.trim()}%`);
      }

      const { data, error } = await q;
      if (error) return { data: [], error };
      return { data: data.map(r => this._normalize(r)), error: null };
    } catch (error) {
      console.error('Get recipes error:', error);
      return { data: [], error };
    }
  },

  async getRecipe(id) {
    try {
      const { data, error } = await supabaseClient
        .from('recipes')
        .select('*')
        .eq('id', id)
        .single();
      if (error) return { data: null, error };
      const normalized = this._normalize(data);
      this._currentRecipe = normalized;
      return { data: normalized, error: null };
    } catch (error) {
      console.error('Get recipe error:', error);
      return { data: null, error };
    }
  },

  async createRecipe(data, imageFile = null) {
    try {
      const user = Auth.getUser();
      if (!user) return { data: null, error: new Error('로그인이 필요합니다') };

      let imageUrl = '';
      let imagePath = null;
      if (imageFile) {
        const result = await this._uploadImage(imageFile, user.id);
        if (result.error) {
          console.error('Image upload failed:', result.error);
          return { data: null, error: new Error('사진 업로드에 실패했습니다') };
        }
        imageUrl = result.url;
        imagePath = result.path;
      }

      const steps = Array.isArray(data.steps) ? JSON.stringify(data.steps) : '[]';
      const ingredients = Array.isArray(data.ingredients)
        ? data.ingredients.map(i => `${i.name} ${i.amount}`.trim()).join(', ')
        : (data.ingredients || '');

      const { data: row, error } = await supabaseClient
        .from('recipes')
        .insert({
          user_id: user.id,
          title: data.title,
          description: data.description || null,
          category: data.category || null,
          ingredients,
          steps,
          memo: data.memo || null,
          image_url: imageUrl || null,
          image_path: imagePath,
          is_shared: false
        })
        .select()
        .single();

      if (error) return { data: null, error };
      return { data: this._normalize(row), error: null };
    } catch (error) {
      console.error('Create recipe error:', error);
      return { data: null, error };
    }
  },

  async updateRecipe(id, data, imageFile = null) {
    try {
      const user = Auth.getUser();
      if (!user) return { data: null, error: new Error('로그인이 필요합니다') };

      let imageUrl = data.imageUrl || '';
      let newImagePath = null;
      if (imageFile) {
        const result = await this._uploadImage(imageFile, user.id);
        if (result.error) {
          console.error('Image upload failed:', result.error);
          return { data: null, error: new Error('사진 업로드에 실패했습니다') };
        }
        imageUrl = result.url;
        newImagePath = result.path;
      }

      const payload = { updated_at: new Date().toISOString() };

      if (data.title !== undefined) payload.title = data.title;
      if (data.description !== undefined) payload.description = data.description;
      if (data.category !== undefined) payload.category = data.category;
      if (data.memo !== undefined) payload.memo = data.memo;
      if (data.is_shared !== undefined) payload.is_shared = data.is_shared;
      if (imageUrl) payload.image_url = imageUrl;
      if (newImagePath) payload.image_path = newImagePath;

      if (data.ingredients !== undefined) {
        payload.ingredients = Array.isArray(data.ingredients)
          ? data.ingredients.map(i => `${i.name} ${i.amount}`.trim()).join(', ')
          : data.ingredients;
      }

      if (data.steps !== undefined) {
        payload.steps = Array.isArray(data.steps) ? JSON.stringify(data.steps) : '[]';
      }

      const { data: row, error } = await supabaseClient
        .from('recipes')
        .update(payload)
        .eq('id', id)
        .select()
        .single();

      if (error) return { data: null, error };
      const normalized = this._normalize(row);
      this._currentRecipe = normalized;
      return { data: normalized, error: null };
    } catch (error) {
      console.error('Update recipe error:', error);
      return { data: null, error };
    }
  },

  async markAsShared(id) {
    try {
      const { data, error } = await supabaseClient
        .from('recipes')
        .update({ is_shared: true, updated_at: new Date().toISOString() })
        .eq('id', id)
        .select('id, is_shared, share_slug')
        .single();
      if (error) return { data: null, error };
      if (this._currentRecipe && this._currentRecipe.id === id) {
        this._currentRecipe.isShared = true;
      }
      return { data, error: null };
    } catch (error) {
      console.error('Mark as shared error:', error);
      return { data: null, error };
    }
  },

  async deleteRecipe(id, imagePath = null) {
    try {
      if (imagePath) {
        const { error: storageError } = await supabaseClient.storage
          .from('recipe-images')
          .remove([imagePath]);
        if (storageError) console.error('Storage delete error:', storageError);
      }
      const { error } = await supabaseClient
        .from('recipes')
        .delete()
        .eq('id', id);
      return { error };
    } catch (error) {
      console.error('Delete recipe error:', error);
      return { error };
    }
  },

  async _uploadImage(file, userId) {
    try {
      const ext = file.name.split('.').pop() || 'jpg';
      const fileName = `${userId}/${Date.now()}.${ext}`;
      const { error } = await supabaseClient.storage
        .from('recipe-images')
        .upload(fileName, file, { upsert: true });
      if (error) return { url: '', error };
      const { data } = supabaseClient.storage.from('recipe-images').getPublicUrl(fileName);
      return { url: data.publicUrl, path: fileName, error: null };
    } catch (error) {
      console.error('Image upload error:', error);
      return { url: '', error };
    }
  },

  getCategories() {
    return CATEGORIES;
  },

  renderCard(recipe) {
    const badgeHtml = recipe.isShared
      ? '<div class="recipe-card-badge shared">공유됨</div>'
      : '';

    const createdDate = recipe.createdAt
      ? new Date(recipe.createdAt).toLocaleDateString('ko-KR', {
          year: 'numeric', month: '2-digit', day: '2-digit'
        }).replace(/\./g, '').trim()
      : '';

    const imageHtml = recipe.imageUrl
      ? `<img src="${recipe.imageUrl}" alt="${recipe.title}" loading="lazy">`
      : `<div style="width:100%;height:100%;background:#fef2f2;display:flex;align-items:center;justify-content:center;font-size:40px;">🍽</div>`;

    return `<div class="recipe-card" data-recipe-id="${recipe.id}">
      <div class="recipe-card-image">
        ${imageHtml}
        ${badgeHtml}
      </div>
      <div class="recipe-card-content">
        <div class="recipe-card-header">
          <h3 class="recipe-card-title">${recipe.title}</h3>
          <div class="recipe-card-like" data-recipe-id="${recipe.id}">♡</div>
        </div>
        <p class="recipe-card-description">${recipe.description || ''}</p>
        <div class="recipe-card-footer">
          <span class="recipe-card-date">${createdDate}</span>
        </div>
      </div>
    </div>`;
  },

  renderList(recipes) {
    if (!recipes || recipes.length === 0) {
      return '<div style="padding: 48px 20px; text-align: center; color: #737373;">등록된 레시피가 없습니다.<br>첫 번째 레시피를 등록해보세요! 🍳</div>';
    }
    return recipes.map(r => this.renderCard(r)).join('');
  },

  async confirmDelete(recipeId) {
    try {
      const imagePath = this._currentRecipe?.imagePath || null;
      const { error } = await this.deleteRecipe(recipeId, imagePath);
      if (error) throw error;
      this._currentRecipe = null;
      UI.closeDeleteModal();
      App.showToast('레시피가 삭제되었습니다');
      setTimeout(() => App.navigate('screen-home'), 500);
    } catch (error) {
      console.error('Delete error:', error);
      App.showToast('삭제에 실패했습니다');
    }
  },

  // 캐시에서 동기적으로 반환 (상세 화면에서 getRecipe 호출 후 사용)
  getRecipeSync(id) {
    if (this._currentRecipe && this._currentRecipe.id === id) {
      return { data: this._currentRecipe, error: null };
    }
    return { data: null, error: new Error('캐시에 레시피가 없습니다') };
  }
};
