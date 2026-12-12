import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Music, Volume2, VolumeX, X } from 'lucide-react';
import { RaxifyStory } from '../types/raxify';
import { Avatar, BlueTick } from './BlueTick';
import { audioEngine } from '../lib/audio';

export function StoryViewerModal({
  stories,
  initialIndex,
  onClose,
  onOpenProfile,
}: {
  stories: RaxifyStory[];
  initialIndex: number;
  onClose: () => void;
  onOpenProfile: (username: string) => void;
}) {
  const [index, setIndex] = useState(initialIndex);
  const [muted, setMuted] = useState(false);

  const story = stories[index];

  useEffect(() => {
    if (!story) return;
    if (story.songTitle && !muted) {
      audioEngine.playTrack(story.songTitle);
    } else {
      audioEngine.stop();
    }
    const timer = window.setTimeout(() => {
      if (index < stories.length - 1) setIndex((i) => i + 1);
      else onClose();
    }, 6000);
    return () => {
      window.clearTimeout(timer);
    };
  }, [index, muted, story?.id]);

  useEffect(() => {
    return () => audioEngine.stop();
  }, []);

  if (!story) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/95 flex items-center justify-center p-2 md:p-6" role="dialog" aria-modal="true">
      <div className="relative w-full max-w-[420px] h-[82vh] max-h-[760px] rounded-2xl overflow-hidden bg-neutral-900 select-none">
        <img src={story.mediaUrl} alt={story.caption || 'Story'} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-b from-black/70 via-transparent to-black/75 pointer-events-none" />

        {/* Progress Bars */}
        <div className="absolute top-3 left-3 right-3 flex items-center gap-1">
          {stories.map((s, i) => (
            <div key={s.id} className="h-0.5 flex-1 rounded-full bg-white/30 overflow-hidden">
              <div className={`h-full bg-white ${i <= index ? 'w-full' : 'w-0'}`} />
            </div>
          ))}
        </div>

        {/* Header */}
        <div className="absolute top-6 left-3 right-3 flex items-center justify-between text-white">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenProfile(story.authorUsername);
            }}
            className="flex items-center gap-2"
          >
            <Avatar src={story.authorAvatar} username={story.authorUsername} size="sm" />
            <span className="text-xs font-semibold">{story.authorUsername}</span>
            {story.authorVerified && <BlueTick size={13} />}
          </button>
          <div className="flex items-center gap-2">
            {story.songTitle && (
              <button
                type="button"
                onClick={() => setMuted((m) => !m)}
                className="w-8 h-8 rounded-full bg-black/45 flex items-center justify-center"
              >
                {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4 text-sky-400" />}
              </button>
            )}
            <button type="button" onClick={onClose} className="w-8 h-8 rounded-full bg-black/45 flex items-center justify-center">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Tap Nav Zones */}
        <button
          type="button"
          onClick={() => setIndex((i) => Math.max(0, i - 1))}
          className="absolute inset-y-16 left-0 w-1/3 flex items-center justify-start pl-2 text-white/0 hover:text-white/80"
          aria-label="Previous story"
        >
          <ChevronLeft className="w-6 h-6" />
        </button>
        <button
          type="button"
          onClick={() => (index < stories.length - 1 ? setIndex((i) => i + 1) : onClose())}
          className="absolute inset-y-16 right-0 w-1/3 flex items-center justify-end pr-2 text-white/0 hover:text-white/80"
          aria-label="Next story"
        >
          <ChevronRight className="w-6 h-6" />
        </button>

        {/* Footer Caption & Song */}
        <div className="absolute bottom-5 left-4 right-4 text-white space-y-2">
          {story.caption && <p className="text-sm font-medium drop-shadow">{story.caption}</p>}
          {story.songTitle && (
            <div className="inline-flex items-center gap-1.5 text-xs bg-black/55 px-2.5 py-1 rounded-full">
              <Music className="w-3 h-3" />
              <span>{story.songTitle}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
