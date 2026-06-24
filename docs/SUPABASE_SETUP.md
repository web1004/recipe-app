# Supabase 설정 가이드 — My Recipe Book

> 작성일: 2026-06-23  
> 대상 프로젝트: My Recipe Book 레시피 관리 모바일 웹앱  
> Supabase 프로젝트: 새 프로젝트 기준

---

## ⚠️ 절대 사용하면 안 되는 Key

| Key 종류 | 사용 위치 | 주의 |
|----------|----------|------|
| `anon` (public) | 프론트엔드 JS 코드 | ✅ 사용 가능 |
| `service_role` | 절대 프론트엔드에 포함 금지 | 🚫 절대 사용 금지 |

프론트엔드 `js/supabase.js`에는 **anon public key만** 넣어야 한다.  
`service_role` key는 서버 환경에서만 사용하며, 브라우저 코드에 포함하면 모든 RLS 정책이 우회된다.

---

## 브라우저에서 사용할 Key 위치

Supabase Dashboard → 프로젝트 선택 → **Project Settings → API** 이동

| 항목 | 값 위치 | 프론트엔드 사용 여부 |
|------|---------|-------------------|
| Project URL | `Project URL` 항목 | ✅ 사용 |
| `anon` key | `Project API keys` → `anon` `public` | ✅ 사용 |
| `service_role` key | `Project API keys` → `service_role` | 🚫 절대 사용 금지 |

```js
// js/supabase.js — 이 두 값만 사용
const SUPABASE_URL = 'https://xxxxxxxxxxxxxxxx.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...';  // anon key만
```

---

## 실행 순서

```
1단계  →  [SQL Editor] 테이블 생성 SQL 실행
2단계  →  [SQL Editor] RLS 활성화 및 정책 SQL 실행
3단계  →  [Storage Dashboard] recipe-images 버킷 생성
4단계  →  [SQL Editor] Storage 정책 SQL 실행 (선택)
5단계  →  실행 후 확인 항목 체크
```

---

## 1단계 — 테이블 생성 SQL

> Supabase Dashboard → **SQL Editor** → **New query** → 아래 SQL 전체 복사 붙여넣기 후 **Run** 클릭

```sql
-- ============================================================
-- 1. profiles 테이블
-- ============================================================
CREATE TABLE IF NOT EXISTS profiles (
  id          uuid        PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email       text,
  nickname    text,
  avatar_url  text,
  created_at  timestamptz DEFAULT now() NOT NULL,
  updated_at  timestamptz DEFAULT now() NOT NULL
);

-- ============================================================
-- 2. recipes 테이블
--
-- ingredients : TEXT (쉼표 구분 문자열, 예: "아보카도 1개, 토마토 10개")
-- steps       : TEXT (JSON 배열 문자열, 예: '["단계1","단계2"]')
--               → js/recipe.js에서 JSON.stringify/JSON.parse로 처리
-- ============================================================
CREATE TABLE IF NOT EXISTS recipes (
  id          uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title       text        NOT NULL,
  description text,
  category    text,
  ingredients text,
  steps       text,
  memo        text,
  image_url   text,
  image_path  text,
  is_shared   boolean     DEFAULT false NOT NULL,
  share_slug  text        UNIQUE,
  created_at  timestamptz DEFAULT now() NOT NULL,
  updated_at  timestamptz DEFAULT now() NOT NULL
);

-- ============================================================
-- 3. updated_at 자동 갱신 함수 (공통)
-- ============================================================
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- profiles updated_at 트리거
DROP TRIGGER IF EXISTS trg_profiles_updated_at ON profiles;
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON profiles
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- recipes updated_at 트리거
DROP TRIGGER IF EXISTS trg_recipes_updated_at ON recipes;
CREATE TRIGGER trg_recipes_updated_at
  BEFORE UPDATE ON recipes
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ============================================================
-- 4. 회원가입 시 profiles 자동 생성 트리거
--    → Supabase Auth 회원가입 직후 auth.users row 생성과 동시에
--      profiles row를 자동으로 INSERT한다.
-- ============================================================
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email, nickname, avatar_url)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', split_part(NEW.email, '@', 1)),
    NEW.raw_user_meta_data->>'avatar_url'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trg_on_auth_user_created ON auth.users;
CREATE TRIGGER trg_on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();
```

---

## 2단계 — RLS 정책 SQL

> SQL Editor → New query → 아래 SQL 전체 복사 붙여넣기 후 **Run** 클릭

```sql
-- ============================================================
-- profiles RLS
-- ============================================================
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

-- 본인 row만 조회
DROP POLICY IF EXISTS "profiles: 본인 조회" ON profiles;
CREATE POLICY "profiles: 본인 조회"
  ON profiles FOR SELECT
  USING (auth.uid() = id);

-- 본인 row만 수정
DROP POLICY IF EXISTS "profiles: 본인 수정" ON profiles;
CREATE POLICY "profiles: 본인 수정"
  ON profiles FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- 트리거(handle_new_user)가 SECURITY DEFINER로 실행되므로
-- profiles INSERT는 트리거에서만 발생 → 별도 INSERT 정책 불필요

-- ============================================================
-- recipes RLS
-- ============================================================
ALTER TABLE recipes ENABLE ROW LEVEL SECURITY;

-- 로그인 사용자는 본인 레시피 조회 가능
DROP POLICY IF EXISTS "recipes: 본인 레시피 조회" ON recipes;
CREATE POLICY "recipes: 본인 레시피 조회"
  ON recipes FOR SELECT
  USING (auth.uid() = user_id);

-- is_shared = true인 레시피는 누구나 조회 가능 (공유 링크 공개 접근)
DROP POLICY IF EXISTS "recipes: 공개 공유 레시피 조회" ON recipes;
CREATE POLICY "recipes: 공개 공유 레시피 조회"
  ON recipes FOR SELECT
  USING (is_shared = true);

-- 로그인 사용자만 레시피 등록 가능, user_id는 반드시 본인 uid
DROP POLICY IF EXISTS "recipes: 본인 레시피 등록" ON recipes;
CREATE POLICY "recipes: 본인 레시피 등록"
  ON recipes FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- 본인이 작성한 레시피만 수정 가능
DROP POLICY IF EXISTS "recipes: 본인 레시피 수정" ON recipes;
CREATE POLICY "recipes: 본인 레시피 수정"
  ON recipes FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- 본인이 작성한 레시피만 삭제 가능
DROP POLICY IF EXISTS "recipes: 본인 레시피 삭제" ON recipes;
CREATE POLICY "recipes: 본인 레시피 삭제"
  ON recipes FOR DELETE
  USING (auth.uid() = user_id);
```

---

## 3단계 — Storage 버킷 생성 (Dashboard)

Storage 버킷은 **Supabase Dashboard에서 직접 만드는 방식이 가장 안전하다.**  
SQL로도 생성할 수 있지만, `storage` 스키마에 대한 접근 권한 오류가 발생하는 경우가 있으므로 Dashboard를 권장한다.

### Dashboard에서 버킷 생성 방법

```
1. Supabase Dashboard → 왼쪽 사이드바 → Storage
2. 우측 상단 [New bucket] 클릭
3. 버킷 이름 입력: recipe-images
4. Public bucket 체크박스 활성화 (✅ Public)
5. [Save] 또는 [Create bucket] 클릭
```

> **Public bucket**으로 설정하면 업로드된 이미지 URL을 인증 없이 접근할 수 있다.  
> 레시피 이미지는 공개 접근이 필요하므로 Public이 적합하다.

### 이미지 경로 규칙

```
버킷: recipe-images
경로: {userId}/{timestamp}.{ext}

예시: recipe-images/abc123-uuid.../1719100000000.jpg
```

`image_url` — 공개 접근 URL (Supabase가 자동 생성)  
`image_path` — 버킷 내 상대 경로 (삭제 시 Storage에서 파일 제거에 사용)

---

## 4단계 — Storage 정책 SQL (선택)

Public bucket은 별도 정책 없이도 읽기가 가능하다.  
업로드/삭제를 로그인 사용자로만 제한하려면 아래 SQL을 실행한다.

> SQL Editor → New query → 아래 SQL 붙여넣기 후 **Run**

```sql
-- ============================================================
-- recipe-images Storage 정책
-- (Public bucket 기준 — 읽기는 누구나 가능)
-- ============================================================

-- 로그인 사용자는 본인 폴더(userId/)에만 업로드 가능
DROP POLICY IF EXISTS "storage: 로그인 사용자 업로드" ON storage.objects;
CREATE POLICY "storage: 로그인 사용자 업로드"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'recipe-images'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

-- 로그인 사용자는 본인 폴더 파일만 수정 가능
DROP POLICY IF EXISTS "storage: 로그인 사용자 수정" ON storage.objects;
CREATE POLICY "storage: 로그인 사용자 수정"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'recipe-images'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

-- 로그인 사용자는 본인 폴더 파일만 삭제 가능
DROP POLICY IF EXISTS "storage: 로그인 사용자 삭제" ON storage.objects;
CREATE POLICY "storage: 로그인 사용자 삭제"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'recipe-images'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

-- Public bucket이므로 SELECT(읽기)는 별도 정책 없이 누구나 가능
-- 만약 명시적으로 추가하고 싶다면:
-- DROP POLICY IF EXISTS "storage: 공개 읽기" ON storage.objects;
-- CREATE POLICY "storage: 공개 읽기"
--   ON storage.objects FOR SELECT
--   TO public
--   USING (bucket_id = 'recipe-images');
```

---

## 5단계 — 실행 후 확인 항목

### 테이블 확인

- [ ] Dashboard → **Table Editor**에 `profiles` 테이블이 있는가?
- [ ] Dashboard → **Table Editor**에 `recipes` 테이블이 있는가?
- [ ] `recipes` 테이블에 `share_slug` 컬럼이 있고 UNIQUE 제약이 있는가?
- [ ] `recipes` 테이블에 `image_path` 컬럼이 있는가?

### RLS 확인

- [ ] Dashboard → **Authentication → Policies** (또는 Table Editor에서 각 테이블 선택 → Policies 탭)
- [ ] `profiles` 테이블에 RLS Enabled 표시가 있는가?
- [ ] `recipes` 테이블에 RLS Enabled 표시가 있는가?
- [ ] `recipes` 테이블에 총 5개 정책이 등록되어 있는가? (조회×2, 등록, 수정, 삭제)

### 트리거 확인

- [ ] Dashboard → **Database → Triggers**에서 `trg_on_auth_user_created`가 있는가?
- [ ] 트리거 대상 테이블이 `auth.users`인가?
- [ ] Dashboard → **Database → Functions**에서 `handle_new_user`가 있는가?

### Storage 확인

- [ ] Dashboard → **Storage**에 `recipe-images` 버킷이 있는가?
- [ ] 버킷이 **Public** 상태인가?

### 동작 확인 (회원가입 테스트)

- [ ] 테스트 계정으로 회원가입 후 `profiles` 테이블에 row가 자동 생성되는가?
- [ ] `profiles.email`과 `profiles.nickname`이 올바르게 채워졌는가?

---

## 컬럼 타입 설계 근거

| 컬럼 | 타입 | 근거 |
|------|------|------|
| `ingredients` | `text` | `js/recipe.js`에서 `"아보카도 1개, 토마토 10개"` 형식의 문자열로 저장 |
| `steps` | `text` | `js/recipe.js`에서 `JSON.stringify(array)` 결과 문자열 저장, 읽을 때 `JSON.parse` |
| `share_slug` | `text UNIQUE` | 공유 URL의 고유 식별자, NULL 허용(공유 전 상태) |
| `image_path` | `text` | Storage 내 상대 경로 (`userId/timestamp.ext`), 파일 삭제 시 활용 |
| `is_shared` | `boolean DEFAULT false` | 공개 레시피 여부, RLS 공개 조회 정책의 조건으로 사용 |

---

## Google / Kakao 소셜 로그인 설정 (별도 작업)

소셜 로그인은 SQL 작업과 별개로 Dashboard에서 설정한다.

```
Dashboard → Authentication → Providers

Google:
  - Google Cloud Console에서 OAuth 2.0 클라이언트 ID 발급
  - Authorized redirect URI에 Supabase 콜백 URL 등록
  - Dashboard에 Client ID / Client Secret 입력

Kakao:
  - Kakao Developers에서 앱 생성 후 REST API 키 발급
  - Redirect URI에 Supabase 콜백 URL 등록
  - Dashboard에 Client ID / Secret 입력
```

소셜 로그인으로 가입한 사용자도 `trg_on_auth_user_created` 트리거가 동작해  
`profiles` row가 자동으로 생성된다.

---

*이 문서는 프론트엔드 코드 수정 없이 Supabase 인프라만 설정하는 작업 가이드다.*
