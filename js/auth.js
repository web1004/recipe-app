/* Auth — Authentication Management */

const Auth = {
  currentUser: null,

  async signUp(name, email, password) {
    try {
      const { data, error } = await supabaseClient.auth.signUp({
        email,
        password,
        options: { data: { name } }
      });
      if (error) return { data: null, error };
      this.currentUser = data.user;
      return { data, error: null };
    } catch (error) {
      console.error('Sign up error:', error);
      return { data: null, error };
    }
  },

  async signIn(email, password) {
    try {
      const { data, error } = await supabaseClient.auth.signInWithPassword({ email, password });
      if (error) return { data: null, error };
      this.currentUser = data.user;
      return { data, error: null };
    } catch (error) {
      console.error('Sign in error:', error);
      return { data: null, error };
    }
  },

  async signInWithGoogle() {
    try {
      const { data, error } = await supabaseClient.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: window.location.origin }
      });
      return { data, error };
    } catch (error) {
      console.error('Google sign in error:', error);
      return { data: null, error };
    }
  },

  async signInWithKakao() {
    try {
      const { data, error } = await supabaseClient.auth.signInWithOAuth({
        provider: 'kakao',
        options: { redirectTo: window.location.origin }
      });
      return { data, error };
    } catch (error) {
      console.error('Kakao sign in error:', error);
      return { data: null, error };
    }
  },

  async signOut() {
    try {
      const { error } = await supabaseClient.auth.signOut();
      this.currentUser = null;
      return { error };
    } catch (error) {
      console.error('Sign out error:', error);
      return { error };
    }
  },

  getUser() {
    return this.currentUser;
  },

  isAuthenticated() {
    return this.currentUser !== null;
  },

  async getSession() {
    try {
      const { data: { session }, error } = await supabaseClient.auth.getSession();
      return { session, error };
    } catch (error) {
      return { session: null, error };
    }
  },

  onAuthChange(callback) {
    supabaseClient.auth.onAuthStateChange((event, session) => {
      this.currentUser = session?.user ?? null;
      callback(event, session);
    });
  },

  async getProfile(userId) {
    try {
      const { data, error } = await supabaseClient
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .single();
      return { data, error };
    } catch (error) {
      console.error('Get profile error:', error);
      return { data: null, error };
    }
  },

  async updateProfile(userId, profile) {
    try {
      const { data, error } = await supabaseClient
        .from('profiles')
        .update(profile)
        .eq('id', userId)
        .select()
        .single();
      return { data, error };
    } catch (error) {
      console.error('Update profile error:', error);
      return { data: null, error };
    }
  },

  async uploadAvatar(file, userId) {
    try {
      const ext = file.name.split('.').pop() || 'jpg';
      const fileName = `${userId}/avatar_${Date.now()}.${ext}`;
      const { error: uploadError } = await supabaseClient.storage
        .from('avatars')
        .upload(fileName, file, { upsert: true });
      if (uploadError) return { url: '', error: uploadError };
      const { data } = supabaseClient.storage.from('avatars').getPublicUrl(fileName);
      return { url: data.publicUrl, error: null };
    } catch (error) {
      console.error('Avatar upload error:', error);
      return { url: '', error };
    }
  }
};
