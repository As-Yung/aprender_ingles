import type { SupabaseClient } from '@supabase/supabase-js';
import { readJson, writeJson } from '../security/storage';
import { mergeStreak } from './streak';
import { sanitizeProgress, type ProgressData, type ProgressRepository } from './types';

export class LocalProgressRepository implements ProgressRepository {
  async load(userId: string): Promise<ProgressData> {
    return sanitizeProgress(readJson('local', `ai.progress.${userId}`, null));
  }
  async save(userId: string, data: ProgressData): Promise<ProgressData> {
    writeJson('local', `ai.progress.${userId}`, data);
    return data;
  }
}

/** Tabla public.user_progress protegida por RLS (solo el dueño con AAL2). */
export class SupabaseProgressRepository implements ProgressRepository {
  private local = new LocalProgressRepository();
  constructor(private client: SupabaseClient) {}

  async load(userId: string): Promise<ProgressData> {
    const { data, error } = await this.client.from('user_progress').select('data').eq('user_id', userId).maybeSingle();
    const local = await this.local.load(userId);
    if (error) return local; // sin conexión: usa la copia local
    const remote = sanitizeProgress(data?.data);
    // If the last upload failed, this device may hold days the server never got.
    return { ...remote, streak: mergeStreak(remote.streak, local.streak) };
  }
  /**
   * Saves, joining the streak with the one already on the server: another tab or the phone may
   * have counted a day that this tab's (older) copy doesn't know about. Returns what was saved.
   */
  async save(userId: string, data: ProgressData): Promise<ProgressData> {
    const { data: row } = await this.client.from('user_progress').select('streak:data->streak').eq('user_id', userId).maybeSingle();
    const remote = sanitizeProgress({ streak: (row as { streak?: unknown } | null)?.streak }).streak;
    const merged = { ...data, streak: mergeStreak(data.streak, remote) };
    await this.local.save(userId, merged);
    const { error } = await this.client.from('user_progress').upsert({ user_id: userId, data: merged, updated_at: new Date().toISOString() });
    if (error) throw new Error(error.message);
    return merged;
  }
}
