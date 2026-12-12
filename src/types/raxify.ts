export type AccountStatus = 'active' | 'suspended' | 'banned' | 'disabled';
export type UserRole = 'user' | 'admin';

export interface RaxifyUser {
  uid: string;
  username: string;
  displayName: string;
  bio: string;
  note?: string;
  website: string;
  avatarUrl: string;
  isVerified: boolean;
  role: UserRole;
  status: AccountStatus;
  statusReason: string;
  finalDecision?: string;
  followersCount: number;
  followingCount: number;
  postsCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface RaxifyComment {
  id: string;
  authorUid: string;
  authorUsername: string;
  authorAvatar: string;
  authorVerified: boolean;
  text: string;
  createdAt: string;
}

export interface RaxifyPost {
  id: string;
  authorUid: string;
  authorUsername: string;
  authorDisplayName: string;
  authorAvatar: string;
  authorVerified: boolean;
  type: 'post' | 'reel';
  mediaType?: 'image' | 'video';
  mediaUrl: string;
  audioUrl?: string;
  caption: string;
  location: string;
  songTitle: string;
  songArtist: string;
  viewsCount: number;
  likesCount: number;
  commentsCount: number;
  likedByMe: boolean;
  savedByMe: boolean;
  comments: RaxifyComment[];
  status: 'active' | 'removed';
  createdAt: string;
  updatedAt: string;
}

export interface RaxifyStory {
  id: string;
  authorUid: string;
  authorUsername: string;
  authorAvatar: string;
  authorVerified: boolean;
  mediaUrl: string;
  caption: string;
  songTitle: string;
  createdAt: string;
}

export interface RaxifyReport {
  id: string;
  reporterUid: string;
  reporterUsername: string;
  targetType: 'user' | 'post' | 'reel';
  targetId: string;
  targetUsername: string;
  reason: string;
  details: string;
  status: 'open' | 'resolved' | 'dismissed';
  adminDecision: 'none' | 'suspended' | 'banned' | 'disabled' | 'post_removed' | 'dismissed';
  adminNotes: string;
  createdAt: string;
  updatedAt: string;
}

export interface VerificationRequest {
  id: string;
  userUid: string;
  username: string;
  displayName: string;
  avatarUrl: string;
  fullName: string;
  category: string;
  country: string;
  reason: string;
  links: string;
  status: 'pending' | 'approved' | 'rejected';
  adminNote: string;
  createdAt: string;
  updatedAt: string;
}

export interface SupportMessage {
  id: string;
  senderUid: string;
  senderRole: 'user' | 'agent';
  senderName: string;
  text: string;
  createdAt: string;
}

export interface SupportTicket {
  id: string;
  userUid: string;
  username: string;
  category: 'account_recovery' | 'ban_appeal' | 'password_reset' | 'verification' | 'other';
  subject: string;
  status: 'open' | 'agent_replied' | 'resolved';
  messages: SupportMessage[];
  createdAt: string;
  updatedAt: string;
}

export interface RaxifyNotification {
  id: string;
  recipientUid: string;
  actorUid: string;
  actorUsername: string;
  actorAvatar: string;
  actorVerified: boolean;
  type: 'follow' | 'following_action' | 'like' | 'comment' | 'smm_followers' | 'verified';
  text: string;
  postId?: string;
  postMedia?: string;
  read: boolean;
  createdAt: string;
}

export interface SvrSmmOrder {
  id: string;
  actorUsername: string;
  targetUid: string;
  targetUsername: string;
  profileUrl: string;
  service: 'followers' | 'verify_bluetick' | 'remove_bluetick';
  quantity: number;
  status: 'completed';
  createdAt: string;
}

export interface SongTrack {
  id: string;
  title: string;
  artist: string;
  bpm: number;
  notes: number[];
}

export const SONG_CATALOG: SongTrack[] = [
  { id: 'golden-hour', title: 'Golden Hour Reverie', artist: 'Nils & Sol', bpm: 84, notes: [261.63, 329.63, 392.0, 493.88] },
  { id: 'midnight-echoes', title: 'Midnight Echoes (Lo-Fi Tape)', artist: 'Kairo Sound', bpm: 76, notes: [220.0, 261.63, 329.63, 392.0] },
  { id: 'rain-cobble', title: 'Rain on Cobblestones', artist: 'Clara Vance', bpm: 92, notes: [246.94, 293.66, 369.99, 440.0] },
  { id: 'alpine-dawn', title: 'Alpine Dawn', artist: 'Soren & Co', bpm: 68, notes: [196.0, 246.94, 293.66, 392.0] },
  { id: 'velvet-street', title: 'Velvet Streetlights', artist: 'Raxify Sessions', bpm: 98, notes: [293.66, 349.23, 440.0, 523.25] },
  { id: 'ocean-pulse', title: 'Coastal Drift', artist: 'Aria Wave', bpm: 88, notes: [261.63, 293.66, 392.0, 440.0] },
];

export const INSTAGRAM_REPORT_REASONS = [
  "It's spam",
  'Nudity or sexual activity',
  'Hate speech or symbols',
  'Violence or dangerous organizations',
  'Bullying or harassment',
  'Intellectual property violation',
  'Scam or fraud',
  'Suicide or self-injury',
  'False information',
  "I just don't like it",
];
