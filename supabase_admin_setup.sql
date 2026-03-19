-- ==========================================
-- BIBLE RUNNER DATABASE SETUP SCRIPT
-- RUN THIS IN SUPABASE SQL EDITOR
-- ==========================================

-- 1. Create Players Table
CREATE TABLE IF NOT EXISTS public.players (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT UNIQUE NOT NULL,
    total_score INTEGER DEFAULT 0,
    total_play_time INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE public.players ENABLE ROW LEVEL SECURITY;
-- Anyone can read and insert/update players (game client uses anon key)
CREATE POLICY "Allow public select on players" ON public.players FOR SELECT USING (true);
CREATE POLICY "Allow public insert on players" ON public.players FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow public update on players" ON public.players FOR UPDATE USING (true);

-- 2. Create Game Sessions Table
CREATE TABLE IF NOT EXISTS public.game_sessions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    player_id UUID REFERENCES public.players(id) ON DELETE CASCADE,
    score INTEGER NOT NULL,
    duration INTEGER NOT NULL, -- in seconds
    created_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE public.game_sessions ENABLE ROW LEVEL SECURITY;
-- Allow public insert (from game) and select (for admin panel using simple auth)
CREATE POLICY "Allow public full access on sessions" ON public.game_sessions FOR ALL USING (true);

-- 3. Create Bible Verses Table
CREATE TABLE IF NOT EXISTS public.bible_verses (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    level INTEGER NOT NULL UNIQUE,
    verse_text TEXT NOT NULL,
    reference TEXT NOT NULL,
    blank_word TEXT NOT NULL,
    wrong_words TEXT[] NOT NULL,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE public.bible_verses ENABLE ROW LEVEL SECURITY;
-- Allow public full access so admin panel can modify it using anon key 
CREATE POLICY "Allow public full access on verses" ON public.bible_verses FOR ALL USING (true);

-- Provide some sample verses to start with
INSERT INTO public.bible_verses (level, verse_text, reference, blank_word, wrong_words)
VALUES 
(1, '태초에 하나님이 천지를 창조하시니라', '창세기 1:1', '천지를', ARRAY['세상을', '우주를', '사람을']),
(2, '여호와는 나의 목자시니 내게 부족함이 없으리로다', '시편 23:1', '목자시니', ARRAY['주인이니', '왕이시니', '친구시니'])
ON CONFLICT (level) DO NOTHING;
