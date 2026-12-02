-- Hands-free zero-monitoring Ludo: flexible 2-12 Friends, single-match 1..4 ranking, adaptive payout, auto-expiry/refund, and Free Fire modes

ALTER TABLE public.ludo_rooms ADD COLUMN IF NOT EXISTS platform_fee integer NOT NULL DEFAULT 0;
ALTER TABLE public.ludo_rooms ADD COLUMN IF NOT EXISTS expires_at timestamptz;
ALTER TABLE public.ludo_players ADD COLUMN IF NOT EXISTS score integer NOT NULL DEFAULT 0;

ALTER TABLE public.ludo_rooms
  DROP CONSTRAINT IF EXISTS ludo_rooms_max_players_check,
  ADD CONSTRAINT ludo_rooms_max_players_check CHECK (max_players BETWEEN 2 AND 12);

CREATE INDEX IF NOT EXISTS idx_ludo_rooms_expires ON public.ludo_rooms (status, expires_at) WHERE status IN ('waiting', 'playing');

INSERT INTO public.game_modes (slug, name, team_size, is_active, game_card_id, sort_order)
SELECT 'free-fire-battle-royale', 'BATTLE ROYALE (BERMUDA / PURGATORY)', 4, true, gc.id, 1
FROM public.game_cards gc WHERE gc.slug = 'free-fire'
  AND NOT EXISTS (SELECT 1 FROM public.game_modes WHERE slug = 'free-fire-battle-royale');

INSERT INTO public.game_modes (slug, name, team_size, is_active, game_card_id, sort_order)
SELECT 'free-fire-clash-squad', 'CLASH SQUAD (4V4 CUSTOM)', 4, true, gc.id, 2
FROM public.game_cards gc WHERE gc.slug = 'free-fire'
  AND NOT EXISTS (SELECT 1 FROM public.game_modes WHERE slug = 'free-fire-clash-squad');

INSERT INTO public.game_modes (slug, name, team_size, is_active, game_card_id, sort_order)
SELECT 'free-fire-lone-wolf', 'LONE WOLF (1V1 / 2V2)', 2, true, gc.id, 3
FROM public.game_cards gc WHERE gc.slug = 'free-fire'
  AND NOT EXISTS (SELECT 1 FROM public.game_modes WHERE slug = 'free-fire-lone-wolf');

ALTER POLICY ludo_rooms_select_auth ON public.ludo_rooms
  USING (
    visibility = 'public'
    OR host_user_id = (select auth.uid())
    OR public.is_ludo_room_member(id)
    OR public.is_active_staff()
  );
