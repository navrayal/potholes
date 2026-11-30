import { writable, derived } from 'svelte/store';

// App state stores
export const darkMode = writable(true);
export const soundEnabled = writable(true);
export const reports = writable<Report[]>([]);
export const loading = writable(true);
export const showUpload = writable(false);
export const showMap = writable(false);
export const showMobileMenu = writable(false);
export const selectedPothole = writable<Report | null>(null);

// Types
export interface Report {
  id: string;
  image_url: string;
  location: string | { lat: number; lng: number; name?: string };
  severity: number;
  votes: number;
  created_at: string;
  isLocal?: boolean;
}

// Derived stores
export const top3 = derived(reports, ($reports) => 
  [...$reports].sort((a, b) => b.votes - a.votes).slice(0, 3)
);

// Severity configuration
// note: the curator's description shown on each exhibit label
export const SIZES = [
  { level: 1, label: 'Mild', color: 'bg-emerald-500', note: 'An early, modest work. Rattles teeth, spares tyres.' },
  { level: 2, label: 'Moderate', color: 'bg-emerald-500', note: 'A favourite among commuters and their spines.' },
  { level: 3, label: 'Serious', color: 'bg-amber-500', note: 'Best experienced at speed, and only once.' },
  { level: 4, label: 'Severe', color: 'bg-amber-500', note: 'Has ended the careers of several hubcaps.' },
  { level: 5, label: 'Critical', color: 'bg-orange-600', note: 'Visitors are advised to approach on foot.' },
  { level: 6, label: 'Extreme', color: 'bg-orange-600', note: 'Fills up every monsoon. Swimming lessons included.' },
  { level: 7, label: 'Catastrophic', color: 'bg-red-600', note: 'Large enough to deserve its own PIN code.' },
  { level: 8, label: 'Apocalyptic', color: 'bg-red-600', note: 'Scientists are still looking for the bottom.' }
];

// Whole days since the report, or null for a missing or invalid date
export function daysOnDisplay(dateStr: string, now: Date = new Date()): number | null {
  const time = new Date(dateStr).getTime();
  if (!dateStr || Number.isNaN(time)) return null;
  return Math.max(0, Math.floor((now.getTime() - time) / 86400000));
}

export function formatHits(votes: number): string {
  if (!votes) return 'Nobody has admitted hitting it yet';
  return votes === 1 ? '1 person hit this' : `${votes.toLocaleString('en-IN')} people hit this`;
}

// Ask Cloudinary for a cropped, compressed copy; other image hosts are used as they are
export function imageAt(url: string, width: number, height: number): string {
  if (!url.includes('res.cloudinary.com')) return url;
  return url.replace('/upload/', `/upload/w_${width},h_${height},c_fill,f_auto,q_auto/`);
}

// Short age of a report, e.g. "280 days old"; empty for a bad date
export function formatAge(dateStr: string, now: Date = new Date()): string {
  const days = daysOnDisplay(dateStr, now);
  if (days === null) return '';
  if (days === 0) return 'New today';
  return `${days.toLocaleString('en-IN')} ${days === 1 ? 'day' : 'days'} old`;
}

export function getSizeFromSeverity(sev: number) {
  return SIZES.find(s => s.level === Number(sev)) || SIZES[0];
}

export function getDisplayLocation(loc: string | { lat: number; lng: number; name?: string } | null): string {
  if (!loc) return 'Somewhere on Earth';
  if (typeof loc === 'object' && !Array.isArray(loc)) {
    return loc.name || 'Unknown Location';
  }
  if (typeof loc === 'string') {
    if (loc === 'Unknown Location' || loc.startsWith('GPS:')) return 'Somewhere on Earth';
    if (loc.includes(' (GPS:')) return loc.split(' (GPS:')[0];
    return loc.split(',')[0].trim();
  }
  return 'Somewhere on Earth';
}

export function formatDate(dateStr: string): string {
  if (!dateStr) return 'Unknown';
  try {
    const date = new Date(dateStr);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);
    
    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays === 1) return 'Yesterday';
    if (diffDays < 7) return `${diffDays}d ago`;
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  } catch {
    return 'Unknown';
  }
}

// Audio
const VOTE_SOUND_B64 = "data:audio/wav;base64,UklGRnoGAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQoGAACA";
let cachedAudio: HTMLAudioElement | null = null;

export function playPopSound(enabled: boolean) {
  if (!enabled) return;
  try {
    if (!cachedAudio) {
      cachedAudio = new Audio(VOTE_SOUND_B64);
      cachedAudio.volume = 0.4;
    }
    cachedAudio.currentTime = 0;
    cachedAudio.play().catch(e => console.warn('Audio play failed', e));
  } catch (e) {
    console.warn('Audio context failed', e);
  }
}

// Environment variables
export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || '';
export const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || '';
export const CLOUDINARY_CLOUD_NAME = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME || '';
