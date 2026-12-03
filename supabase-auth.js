'use strict';
/**
 * Server-only Supabase Auth verification.
 * Uses the Auth API to verify access tokens and PostgREST + RLS to read
 * only the authenticated user's authorized role.
 */
const URL_BASE = process.env.SUPABASE_URL || '';
const PUBLIC_KEY = process.env.SUPABASE_PUBLISHABLE_KEY || '';
const validRole = new Set(['judge', 'faculty', 'character']);

async function verifySupabaseRequest(req) {
  const header = String(req.headers.authorization || '');
  if (!header.startsWith('Bearer ')) return { present: false, principal: null };
  const token = header.slice(7).trim();
  if (!URL_BASE || !PUBLIC_KEY || !token || token.length > 8192) {
    return { present: true, principal: null };
  }
  try {
    const base = new URL(URL_BASE);
    if (base.protocol !== 'https:') return { present: true, principal: null };
    const userResponse = await fetch(new URL('/auth/v1/user', base), {
      headers: { apikey: PUBLIC_KEY, Authorization: 'Bearer ' + token },
      signal: AbortSignal.timeout(8000)
    });
    if (!userResponse.ok) return { present: true, principal: null };
    const user = await userResponse.json();
    if (!user || typeof user.id !== 'string') return { present: true, principal: null };

    const profileUrl = new URL('/rest/v1/papoi_profiles', base);
    profileUrl.searchParams.set('id', 'eq.' + user.id);
    profileUrl.searchParams.set('select', 'id,role,character_id');
    const profileResponse = await fetch(profileUrl, {
      headers: { apikey: PUBLIC_KEY, Authorization: 'Bearer ' + token },
      signal: AbortSignal.timeout(8000)
    });
    if (!profileResponse.ok) return { present: true, principal: null };
    const profiles = await profileResponse.json();
    const profile = Array.isArray(profiles) ? profiles.find(p => p.id === user.id) : null;
    if (!profile || !validRole.has(profile.role)) return { present: true, principal: null };
    if (profile.role === 'character' && !/^[A-Z]{3}-\d{3}$/.test(profile.character_id || '')) {
      return { present: true, principal: null };
    }
    return {
      present: true,
      principal: profile.role === 'character'
        ? { role: 'character', id: profile.character_id }
        : { role: profile.role }
    };
  } catch {
    return { present: true, principal: null };
  }
}

module.exports = { verifySupabaseRequest };
