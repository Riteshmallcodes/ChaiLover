// Global leaderboard ka free server (Supabase) — config sirf yahan hai.
//
// Jab Supabase project ban jaye aur supabase/leaderboard.sql wahan chal
// jaye, to project ke Settings -> API se ye do cheezein yahan bhar do:
//   SUPABASE_URL       e.g. 'https://abcdefgh.supabase.co'
//   SUPABASE_ANON_KEY  the public "anon" key (frontend me jana safe hai,
//                      RLS policies data ko protect karti hain)
//
// service_role key YAHAN KABHI NAHI — wo secret hai, sirf server ke liye.
//
// Jab tak ye khaali hain, site doston wale share-link leaderboard par
// chalti hai. Dono bharte hi global leaderboard apne aap live ho jayega.
export const SUPABASE_URL = '';
export const SUPABASE_ANON_KEY = '';

export function isGlobalLeaderboardConfigured() {
  return /^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/i.test(SUPABASE_URL.trim())
    && SUPABASE_ANON_KEY.trim().length > 20;
}
