interface TrackItem {
  id: string;
  title: string;
  artist: string;
  duration: string;
  durationSec: number;
  mood: 'lofi' | 'acg' | 'chill';
  audioUrl: string;
  playlistTag: string;
}

type PlayMode = 'order' | 'loop' | 'shuffle';

const MODE_LABELS: Record<PlayMode, string> = {
  order: '顺序播放',
  loop: '单曲循环',
  shuffle: '随机播放'
};

const MOOD_SCALES: Record<string, { tempoMs: number; wave: OscillatorType; notes: number[] }> = {
  lofi: { tempoMs: 680, wave: 'triangle', notes: [261.63, 329.63, 392.0, 493.88, 440.0, 349.23, 329.63, 293.66] },
  acg: { tempoMs: 420, wave: 'sine', notes: [392.0, 440.0, 523.25, 587.33, 659.25, 587.33, 523.25, 440.0] },
  chill: { tempoMs: 560, wave: 'sine', notes: [293.66, 329.63, 392.0, 440.0, 523.25, 440.0, 392.0, 329.63] }
};

function formatTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

// Singleton playback state so Hero Player + Music Studio stay in sync
const state = {
  tracks: [] as TrackItem[],
  index: 0,
  isPlaying: false,
  isMuted: false,
  volume: 0.7,
  mode: 'order' as PlayMode,
  elapsed: 0,
  step: 0,
  timerId: null as number | null,
  synthId: null as number | null,
  audioCtx: null as AudioContext | null,
  masterGain: null as GainNode | null,
  htmlAudio: (() => {
    if (typeof Audio === 'undefined') return null;
    const audio = new Audio();
    audio.preload = 'none';
    return audio;
  })(),
  audioEventsBound: false
};

function applyVolumeToEngines() {
  const effective = state.isMuted ? 0 : state.volume;
  if (state.masterGain) {
    state.masterGain.gain.value = effective * 0.2;
  }
  if (state.htmlAudio) {
    state.htmlAudio.muted = state.isMuted;
    state.htmlAudio.volume = effective;
  }
}

function ensureAudioCtx(): AudioContext | null {
  if (!state.audioCtx) {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return null;
    state.audioCtx = new Ctx();
    state.masterGain = state.audioCtx.createGain();
    state.masterGain.gain.value = state.isMuted ? 0 : state.volume * 0.2;
    state.masterGain.connect(state.audioCtx.destination);
  }
  if (state.audioCtx.state === 'suspended') state.audioCtx.resume();
  return state.audioCtx;
}

function playNote(freq: number, wave: OscillatorType, dur: number) {
  const ctx = ensureAudioCtx();
  if (!ctx || !state.masterGain) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = wave;
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.exponentialRampToValueAtTime(0.5, now + 0.04);
  gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
  osc.connect(gain);
  gain.connect(state.masterGain);
  osc.start(now);
  osc.stop(now + dur + 0.05);
}

function stopEngines() {
  if (state.timerId !== null) { window.clearInterval(state.timerId); state.timerId = null; }
  if (state.synthId !== null) { window.clearInterval(state.synthId); state.synthId = null; }
  state.htmlAudio?.pause();
}

function syncProgressUI(cur: number, total: number) {
  const curEl = document.getElementById('player-current-time');
  const durEl = document.getElementById('player-duration');
  const seekEl = document.getElementById('player-seek') as HTMLInputElement | null;
  if (curEl) curEl.textContent = formatTime(cur);
  if (durEl) durEl.textContent = formatTime(total);
  if (seekEl) seekEl.value = String(total > 0 ? Math.min(100, (cur / total) * 100) : 0);
}

function syncAllPlayerUI() {
  const t = state.tracks[state.index];
  if (!t) return;

  // Main Music Studio Turntable UI
  const tagEl = document.getElementById('player-playlist-tag');
  const titleEl = document.getElementById('player-track-title');
  const artistEl = document.getElementById('player-track-artist');
  const iconPlay = document.getElementById('icon-play');
  const iconPause = document.getElementById('icon-pause');
  const eq = document.getElementById('player-equalizer');
  const volOn = document.getElementById('icon-vol-on');
  const volOff = document.getElementById('icon-vol-off');
  const volSlider = document.getElementById('player-volume') as HTMLInputElement | null;
  const volPct = document.getElementById('player-volume-pct');

  const isSilent = state.isMuted || state.volume === 0;
  const activeDur =
    t.audioUrl && state.htmlAudio && Number.isFinite(state.htmlAudio.duration) && state.htmlAudio.duration > 0
      ? state.htmlAudio.duration
      : t.durationSec;
  if (tagEl) tagEl.textContent = t.playlistTag;
  if (titleEl) titleEl.textContent = t.title;
  if (artistEl) artistEl.textContent = t.artist;
  syncProgressUI(state.elapsed, activeDur);
  if (iconPlay) iconPlay.hidden = state.isPlaying;
  if (iconPause) iconPause.hidden = !state.isPlaying;
  if (eq) eq.classList.toggle('is-playing', state.isPlaying);
  if (volOn) volOn.hidden = isSilent;
  if (volOff) volOff.hidden = !isSilent;
  if (volSlider) volSlider.value = String(isSilent ? 0 : Math.round(state.volume * 100));
  if (volPct) volPct.textContent = `${isSilent ? 0 : Math.round(state.volume * 100)}%`;

  // Play Mode button icon & tooltip
  const modeBtn = document.getElementById('player-mode-btn');
  const iconOrder = document.getElementById('icon-mode-order');
  const iconLoop = document.getElementById('icon-mode-loop');
  const iconShuffle = document.getElementById('icon-mode-shuffle');
  if (iconOrder) iconOrder.hidden = state.mode !== 'order';
  if (iconLoop) iconLoop.hidden = state.mode !== 'loop';
  if (iconShuffle) iconShuffle.hidden = state.mode !== 'shuffle';
  if (modeBtn) {
    const label = MODE_LABELS[state.mode];
    modeBtn.title = `当前：${label}（点击切换）`;
    modeBtn.setAttribute('aria-label', `播放模式：${label}`);
  }

  document.querySelectorAll<HTMLElement>('.track-item').forEach((item) => {
    item.classList.toggle('is-active', item.dataset.trackId === t.id);
  });

  // Start-Page Hero Music Player UI
  const fpTitle = document.getElementById('fp-track-title');
  const fpArtist = document.getElementById('fp-track-artist');
  const fpPlay = document.getElementById('fp-icon-play');
  const fpPause = document.getElementById('fp-icon-pause');
  const fpVinyl = document.getElementById('fp-vinyl');
  const fpEq = document.getElementById('fp-equalizer');

  if (fpTitle) fpTitle.textContent = t.title;
  if (fpArtist) fpArtist.textContent = t.playlistTag;
  if (fpPlay) fpPlay.hidden = state.isPlaying;
  if (fpPause) fpPause.hidden = !state.isPlaying;
  if (fpVinyl) fpVinyl.classList.toggle('is-playing', state.isPlaying);
  if (fpEq) fpEq.classList.toggle('is-playing', state.isPlaying);
}

function getNextIndex(manual = false): number {
  const len = state.tracks.length;
  if (len <= 1) return 0;
  if (!manual && state.mode === 'loop') {
    return state.index;
  }
  if (state.mode === 'shuffle') {
    let rand = state.index;
    while (rand === state.index) {
      rand = Math.floor(Math.random() * len);
    }
    return rand;
  }
  return (state.index + 1) % len;
}

function getPrevIndex(): number {
  const len = state.tracks.length;
  if (len <= 1) return 0;
  if (state.mode === 'shuffle') {
    let rand = state.index;
    while (rand === state.index) {
      rand = Math.floor(Math.random() * len);
    }
    return rand;
  }
  return (state.index - 1 + len) % len;
}

function startTrack() {
  stopEngines();
  const t = state.tracks[state.index];
  if (!t) return;
  state.isPlaying = true;
  syncAllPlayerUI();

  if (t.audioUrl && state.htmlAudio) {
    if (!state.audioEventsBound) {
      state.audioEventsBound = true;
      state.htmlAudio.addEventListener('ended', () => {
        if (state.isPlaying) selectTrack(getNextIndex(false), true);
      });
    }
    const resolvedUrl = new URL(t.audioUrl, window.location.href).href;
    if (state.htmlAudio.src !== resolvedUrl) {
      state.htmlAudio.src = resolvedUrl;
      if (state.elapsed > 0) state.htmlAudio.currentTime = state.elapsed;
    } else if (Math.abs(state.htmlAudio.currentTime - state.elapsed) > 0.6) {
      state.htmlAudio.currentTime = state.elapsed;
    }
    applyVolumeToEngines();
    state.htmlAudio.play().catch(() => {});
    state.timerId = window.setInterval(() => {
      if (!state.htmlAudio) return;
      const dur =
        Number.isFinite(state.htmlAudio.duration) && state.htmlAudio.duration > 0
          ? state.htmlAudio.duration
          : t.durationSec;
      state.elapsed = state.htmlAudio.currentTime;
      syncProgressUI(state.elapsed, dur);
    }, 300);
    return;
  }

  const preset = MOOD_SCALES[t.mood] || MOOD_SCALES.lofi;
  ensureAudioCtx();
  applyVolumeToEngines();
  const tickNote = () => {
    const freq = preset.notes[state.step % preset.notes.length];
    playNote(freq, preset.wave, (preset.tempoMs / 1000) * 1.45);
    if (state.step % 4 === 0) playNote(freq / 2, 'sine', (preset.tempoMs / 1000) * 2.4);
    state.step += 1;
  };
  tickNote();
  state.synthId = window.setInterval(tickNote, preset.tempoMs);
  state.timerId = window.setInterval(() => {
    state.elapsed += 0.5;
    if (state.elapsed >= t.durationSec) {
      selectTrack(getNextIndex(false), true);
    } else {
      syncProgressUI(state.elapsed, t.durationSec);
    }
  }, 500);
}

function pauseTrack() {
  stopEngines();
  state.isPlaying = false;
  syncAllPlayerUI();
}

function togglePlay() {
  if (state.isPlaying) pauseTrack();
  else startTrack();
}

function selectTrack(nextIdx: number, autoPlay: boolean) {
  if (!state.tracks.length) return;
  state.index = (nextIdx + state.tracks.length) % state.tracks.length;
  state.elapsed = 0;
  state.step = 0;
  if (autoPlay) startTrack();
  else pauseTrack();
}

function toggleMute() {
  state.isMuted = !state.isMuted;
  if (!state.isMuted && state.volume === 0) {
    state.volume = 0.5;
  }
  applyVolumeToEngines();
  syncAllPlayerUI();
}

function cyclePlayMode() {
  const order: PlayMode[] = ['order', 'loop', 'shuffle'];
  const nextIdx = (order.indexOf(state.mode) + 1) % order.length;
  state.mode = order[nextIdx];
  syncAllPlayerUI();
}

export function initMusicPlayer(): void {
  const dataEl = document.getElementById('global-music-tracks-data') || document.getElementById('music-tracks-data');
  if (dataEl) {
    try {
      const parsed = JSON.parse(dataEl.textContent || '[]');
      if (Array.isArray(parsed) && parsed.length) {
        state.tracks = parsed;
        if (state.index >= state.tracks.length) state.index = 0;
      }
    } catch (_) {}
  }
  if (!state.tracks.length) return;

  // Bind Hero Player controls
  const fp = document.getElementById('floating-player');
  if (fp && fp.dataset.bound !== '1') {
    fp.dataset.bound = '1';
    document.getElementById('fp-play-btn')?.addEventListener('click', togglePlay);
    document.getElementById('fp-prev-btn')?.addEventListener('click', () => selectTrack(getPrevIndex(), true));
    document.getElementById('fp-next-btn')?.addEventListener('click', () => selectTrack(getNextIndex(true), true));
  }

  // Bind Music Studio section controls
  const section = document.getElementById('music');
  if (section && section.dataset.bound !== '1') {
    const rootEl = section;
    rootEl.dataset.bound = '1';

    document.getElementById('player-mode-btn')?.addEventListener('click', cyclePlayMode);
    document.getElementById('player-play-btn')?.addEventListener('click', togglePlay);
    document.getElementById('player-prev-btn')?.addEventListener('click', () => selectTrack(getPrevIndex(), true));
    document.getElementById('player-next-btn')?.addEventListener('click', () => selectTrack(getNextIndex(true), true));
    document.getElementById('player-mute-btn')?.addEventListener('click', toggleMute);

    const volSlider = document.getElementById('player-volume') as HTMLInputElement | null;
    volSlider?.addEventListener('input', () => {
      const val = Number(volSlider.value) / 100;
      state.volume = Math.max(0, Math.min(1, val));
      state.isMuted = state.volume === 0;
      applyVolumeToEngines();
      syncAllPlayerUI();
    });

    const seekEl = document.getElementById('player-seek') as HTMLInputElement | null;
    seekEl?.addEventListener('input', () => {
      const t = state.tracks[state.index];
      if (!t || !seekEl) return;
      const pct = Number(seekEl.value);
      const dur =
        t.audioUrl && state.htmlAudio && Number.isFinite(state.htmlAudio.duration) && state.htmlAudio.duration > 0
          ? state.htmlAudio.duration
          : t.durationSec;
      state.elapsed = (pct / 100) * dur;
      if (t.audioUrl && state.htmlAudio && Number.isFinite(state.htmlAudio.duration) && state.htmlAudio.duration > 0) {
        state.htmlAudio.currentTime = state.elapsed;
      }
      syncProgressUI(state.elapsed, dur);
    });

    rootEl.querySelectorAll<HTMLButtonElement>('[data-play-index]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const targetIdx = Number(btn.dataset.playIndex || '0');
        if (targetIdx === state.index && state.isPlaying) pauseTrack();
        else selectTrack(targetIdx, true);
      });
    });

    const playlistTabs = Array.from(rootEl.querySelectorAll<HTMLButtonElement>('[data-playlist-tab]'));
    const playlistPanes = Array.from(rootEl.querySelectorAll<HTMLElement>('[data-playlist-pane]'));

    function activatePlaylistTab(id: string | undefined) {
      if (!id) return;
      const targetTab = playlistTabs.find((t) => t.dataset.playlistTab === id);
      if (!targetTab) return;
      playlistTabs.forEach((t) => t.classList.toggle('is-active', t === targetTab));
      playlistPanes.forEach((p) => {
        p.hidden = p.dataset.playlistPane !== id;
      });
    }

    playlistTabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        activatePlaylistTab(tab.dataset.playlistTab);
      });
    });

    const tabParam = new URLSearchParams(window.location.search).get('tab');
    if (tabParam) activatePlaylistTab(tabParam);
  }

  syncAllPlayerUI();
}
