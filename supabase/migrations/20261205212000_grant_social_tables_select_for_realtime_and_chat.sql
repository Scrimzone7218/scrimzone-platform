-- Grant authenticated SELECT (enforced by row-level security) on social tables
-- so 1-on-1 DM reading and Supabase Realtime popups work for friendships,
-- friend_messages, and game_invites, while mutations stay strictly inside RPCs.

REVOKE ALL ON public.friendships FROM PUBLIC, anon;
REVOKE ALL ON public.friend_messages FROM PUBLIC, anon;
REVOKE ALL ON public.game_invites FROM PUBLIC, anon;

GRANT SELECT ON public.friendships TO authenticated;
GRANT SELECT ON public.friend_messages TO authenticated;
GRANT SELECT ON public.game_invites TO authenticated;

GRANT EXECUTE ON FUNCTION public.touch_player_presence() TO authenticated;
GRANT EXECUTE ON FUNCTION public.find_players_for_friends(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.send_friend_request(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.respond_friend_request(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_social_hub_state() TO authenticated;
GRANT EXECUTE ON FUNCTION public.send_friend_message(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.mark_friend_messages_read(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_tournament_slot_state(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.hold_tournament_slot_for_friend(uuid, text, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.decline_or_cancel_game_invite(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_friend_ludo_room(text, integer, integer, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.invite_friend_to_ludo_room(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.join_friend_ludo_room(text) TO authenticated;
