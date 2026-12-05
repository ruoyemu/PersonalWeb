import { music } from './site';

export interface MusicTrack {
  id: string;
  title: string;
  artist: string;
  duration: string;
  durationSec: number;
  mood: 'lofi' | 'acg' | 'chill';
  audioUrl: string;
  playlistTag: string;
  collectionId: string;
}

export function getAllTracks(): MusicTrack[] {
  const tracks: MusicTrack[] = [];
  for (const col of music.collections) {
    for (const t of col.tracks) {
      tracks.push({
        id: t.id,
        title: t.title,
        artist: t.artist,
        duration: t.duration,
        durationSec: t.durationSec,
        mood: (t.mood as MusicTrack['mood']) || 'lofi',
        audioUrl: t.audioUrl || '',
        playlistTag: col.tag,
        collectionId: col.id
      });
    }
  }
  return tracks;
}
