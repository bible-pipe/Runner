import { supabase } from './client.js';

/**
 * Submit a score to the global leaderboard.
 */
export async function submitScore(playerName, score, level) {
  if (!supabase) {
    console.warn('Supabase not configured. Score not submitted.');
    return null;
  }

  const { data, error } = await supabase
    .from('scores')
    .insert([
      {
        player_name: playerName,
        score: score,
        level: level,
        created_at: new Date().toISOString()
      }
    ]);

  if (error) throw error;
  return data;
}

/**
 * Get the global leaderboard (top 10).
 */
export async function getLeaderboard(limit = 10) {
  if (!supabase) {
    console.warn('Supabase not configured.');
    return [];
  }

  const { data, error } = await supabase
    .from('scores')
    .select('player_name, score, level, created_at')
    .order('score', { ascending: false })
    .limit(limit);

  if (error) throw error;
  return data || [];
}

/**
 * Get a player's best rank.
 */
export async function getPlayerRank(playerName) {
  if (!supabase) return null;

  // Get all scores ordered by score desc
  const { data, error } = await supabase
    .from('scores')
    .select('player_name, score')
    .order('score', { ascending: false });

  if (error) throw error;
  if (!data) return null;

  // Find the best rank for this player
  for (let i = 0; i < data.length; i++) {
    if (data[i].player_name === playerName) {
      return i + 1;
    }
  }
  return null;
}

/**
 * Fetch active Bible verses from Supabase to replace local fallback.
 */
export async function fetchActiveVerses() {
  if (!supabase) return null;

  const { data, error } = await supabase
    .from('bible_verses')
    .select('*')
    .eq('is_active', true)
    .order('level', { ascending: true });

  if (error) {
    console.error('Failed to fetch verses:', error);
    return null;
  }

  // Map database fields to game's expected names
  return data.map(v => ({
    ...v,
    full: v.full_text,
    wrongWords: v.wrong_words
  }));
}

/**
 * Record a game session and update accumulated player stats.
 */
export async function recordGameSession(playerName, score, durationSec) {
  if (!supabase) return;

  try {
    // 1. Find or create player
    let { data: player, error: pErr } = await supabase
      .from('players')
      .select('id, total_score, total_play_time')
      .eq('name', playerName)
      .single();

    if (pErr && pErr.code === 'PGRST116') {
      // Not found, insert new player
      const { data: newPlayer, error: insErr } = await supabase
        .from('players')
        .insert([{ 
          name: playerName, 
          total_score: score, 
          total_play_time: durationSec 
        }])
        .select('id')
        .single();
        
      if (insErr) throw insErr;
      player = newPlayer;
    } else if (player) {
      // Found, update stats
      await supabase
        .from('players')
        .update({
          total_score: player.total_score + score,
          total_play_time: player.total_play_time + durationSec
        })
        .eq('id', player.id);
    } else {
      throw pErr;
    }

    // 2. Insert Game Session
    await supabase.from('game_sessions').insert([{
      player_id: player.id,
      score: score,
      duration: durationSec
    }]);

  } catch(e) {
    console.error('Session recording error:', e);
  }
}
