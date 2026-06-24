/* ============================================================
   js/supabase.js — Supabase 클라이언트 초기화
   ============================================================
   SUPABASE_URL : Dashboard → Project Settings → API → Project URL
                  형식: https://xxxxxxxxxxxxxxxx.supabase.co
                  ⚠️  URL 끝에 /rest/v1/ 등의 경로를 붙이지 않는다.

   SUPABASE_KEY : Dashboard → Project Settings → API
                  → Project API keys → anon / public 항목
                  형식: sb_publishable_... 또는 eyJ...
                  🚫  service_role key는 절대 여기에 넣지 않는다.
   ============================================================ */

const SUPABASE_URL = 'https://rkopdeixgquifmfajkbx.supabase.co';
const SUPABASE_KEY = 'sb_publishable_3rGb5wD7bNgalf2NIaAKBw_QEhJz_R7';

const { createClient } = supabase;
const supabaseClient = createClient(SUPABASE_URL, SUPABASE_KEY);

/* 다른 JS 파일에서 window.supabaseClient 로도 접근 가능하도록 전역 등록 */
window.supabaseClient = supabaseClient;

console.log('[Supabase] 클라이언트 초기화 완료 →', SUPABASE_URL);

/* ============================================================
   연결 테스트 함수
   브라우저 콘솔에서 checkSupabaseConnection() 을 실행한다.
   ============================================================ */
window.checkSupabaseConnection = async function () {
  console.log('[Supabase] 연결 테스트 시작...');
  try {
    const { data, error } = await supabaseClient.auth.getSession();

    if (error) {
      console.error('[Supabase] 연결 실패:', error.message);
      if (typeof App !== 'undefined') App.showToast('Supabase 연결 실패');
      return false;
    }

    const sessionStatus = data.session ? '로그인 상태' : '비로그인(세션 없음)';
    console.log('[Supabase] 연결 성공 ✓');
    console.log('[Supabase] 현재 세션:', sessionStatus);
    if (typeof App !== 'undefined') App.showToast('Supabase 연결 성공');
    return true;
  } catch (err) {
    console.error('[Supabase] 예외 발생:', err);
    if (typeof App !== 'undefined') App.showToast('Supabase 연결 오류');
    return false;
  }
};
