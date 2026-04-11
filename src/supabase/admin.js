import { supabase } from './client.js';

export async function loginAdmin(password) {
  if (password === 'tkarkrgud2@') {
    localStorage.setItem('admin_auth', 'true');
    return true;
  }
  throw new Error('잘못된 비밀번호입니다.');
}

export async function logoutAdmin() {
  localStorage.removeItem('admin_auth');
}

export async function checkAdminSession() {
  const isAuth = localStorage.getItem('admin_auth') === 'true';
  return isAuth ? true : null;
}

// ==========================================
// DB QUERIES
// ==========================================

export async function getSummaryStats() {
  if (!supabase) throw new Error('Supabase가 연결되지 않았습니다. .env 파일에 URL과 KEY를 입력해주세요.');

  const players = await supabase.from('players').select('id, total_play_time, total_score', { count: 'exact' });
  const sessions = await supabase.from('game_sessions').select('id, duration, score', { count: 'exact' });
  
  const totalPlayers = players.count || 0;
  const totalSessions = sessions.count || 0;
  
  let totalTime = 0;
  let totalScore = 0;
  
  if (sessions.data) {
    totalTime = sessions.data.reduce((sum, s) => sum + s.duration, 0);
    totalScore = sessions.data.reduce((sum, s) => sum + s.score, 0);
  }
  
  const avgTime = totalSessions > 0 ? (totalTime / totalSessions).toFixed(1) : 0;
  const avgScore = totalSessions > 0 ? Math.round(totalScore / totalSessions) : 0;
  
  return { totalPlayers, totalSessions, avgTime, avgScore };
}

export async function getPlayers() {
  if (!supabase) throw new Error('Supabase 설정이 필요합니다.');
  const { data, error } = await supabase
    .from('players')
    .select('*')
    .order('total_score', { ascending: false });
  if (error) throw error;
  return data;
}

export async function getPlayerSessions(playerId) {
  if (!supabase) throw new Error('Supabase 설정이 필요합니다.');
  const { data, error } = await supabase
    .from('game_sessions')
    .select('*')
    .eq('player_id', playerId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data;
}

export async function getVerses() {
  if (!supabase) throw new Error('Supabase 설정이 필요합니다.');
  const { data, error } = await supabase
    .from('bible_verses')
    .select('*')
    .order('level', { ascending: true });
  if (error) throw error;
  return data;
}

export async function toggleVerseActive(id, is_active) {
  if (!supabase) throw new Error('Supabase 설정이 필요합니다.');
  const { error } = await supabase
    .from('bible_verses')
    .update({ is_active })
    .eq('id', id);
  if (error) throw error;
}

export async function upsertVerse(verse) {
  if (!supabase) throw new Error('Supabase 설정이 필요합니다.');
  // If id is provided, it updates, else inserts.
  const { error } = await supabase
    .from('bible_verses')
    .upsert([verse], { onConflict: 'level' });
  if (error) throw error;
}

export async function deleteVerse(id) {
  if (!supabase) throw new Error('Supabase 설정이 필요합니다.');
  const { error } = await supabase
    .from('bible_verses')
    .delete()
    .eq('id', id);
  if (error) throw error;
}
export async function deletePlayer(id) {
  if (!supabase) throw new Error('Supabase 설정이 필요합니다.');
  const { error } = await supabase
    .from('players')
    .delete()
    .eq('id', id);
  if (error) throw error;
}
