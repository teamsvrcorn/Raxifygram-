import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Film,
  ImagePlus,
  MapPin,
  Music,
  Play,
  RefreshCw,
  Square,
  Upload,
  Video,
  X,
} from 'lucide-react';
import { RaxifyPost, RaxifyStory, SONG_CATALOG } from '../types/raxify';
import { audioEngine } from '../lib/audio';

export function CreateModal({
  token,
  defaultMode = 'post',
  onClose,
  onCreatedPost,
  onCreatedStory,
}: {
  token: string;
  defaultMode?: 'post' | 'reel' | 'story';
  onClose: () => void;
  onCreatedPost: (post: RaxifyPost) => void;
  onCreatedStory: (story: RaxifyStory) => void;
}) {
  const [mode, setMode] = useState<'post' | 'reel' | 'story'>(defaultMode);
  const [mediaUrl, setMediaUrl] = useState('');
  const [mediaType, setMediaType] = useState<'image' | 'video'>('image');
  const [customAudioUrl, setCustomAudioUrl] = useState('');
  const [customAudioName, setCustomAudioName] = useState('');
  const [caption, setCaption] = useState('');
  const [location, setLocation] = useState('');
  const [selectedSongId, setSelectedSongId] = useState(SONG_CATALOG[0].id);
  const [previewingSong, setPreviewingSong] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadingAudio, setUploadingAudio] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Live Camera state
  const [cameraOpen, setCameraOpen] = useState(false);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('environment');
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);

  const cameraVideoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);

  const selectedSong = SONG_CATALOG.find((s) => s.id === selectedSongId);

  const stopCameraTracks = () => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      try {
        recorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    recorderRef.current = null;
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setRecording(false);
    setRecordSeconds(0);
    setCameraOpen(false);
  };

  useEffect(() => {
    return () => {
      stopCameraTracks();
    };
  }, []);

  useEffect(() => {
    if (cameraOpen && cameraVideoRef.current && streamRef.current) {
      cameraVideoRef.current.srcObject = streamRef.current;
      cameraVideoRef.current.play().catch(() => {});
    }
  }, [cameraOpen]);

  const startCamera = async (nextFacing: 'user' | 'environment' = facingMode) => {
    setError('');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setError('Camera is not supported in this browser.');
      return;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    try {
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: nextFacing },
          audio: true,
        });
      } catch {
        stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: false,
        });
      }
      streamRef.current = stream;
      setFacingMode(nextFacing);
      setCameraOpen(true);
      if (cameraVideoRef.current) {
        cameraVideoRef.current.srcObject = stream;
        cameraVideoRef.current.play().catch(() => {});
      }
    } catch {
      setError('Camera permission denied or no camera detected on this device.');
    }
  };

  const uploadBlob = async (blob: Blob, forcedKind?: 'image' | 'video') => {
    setUploading(true);
    setError('');
    try {
      const resp = await fetch('/api/upload-media', {
        method: 'POST',
        headers: {
          'Content-Type': blob.type || (forcedKind === 'video' ? 'video/webm' : 'image/jpeg'),
          Authorization: `Bearer ${token}`,
        },
        body: blob,
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Upload failed.');
      setMediaUrl(data.url);
      const isVid = forcedKind === 'video' || data.mediaKind === 'video' || blob.type.startsWith('video/');
      setMediaType(isVid ? 'video' : 'image');
      if (isVid && mode === 'post') {
        setMode('reel');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleCapturePhoto = async () => {
    const video = cameraVideoRef.current;
    if (!video || !video.videoWidth) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.92));
    stopCameraTracks();
    if (blob) {
      await uploadBlob(blob, 'image');
    }
  };

  const handleToggleRecordVideo = () => {
    if (recording && recorderRef.current) {
      recorderRef.current.stop();
      setRecording(false);
      if (timerRef.current) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
      return;
    }

    const stream = streamRef.current;
    if (!stream) return;
    recordedChunksRef.current = [];

    const preferredMime = MediaRecorder.isTypeSupported('video/webm;codecs=vp8,opus')
      ? 'video/webm;codecs=vp8,opus'
      : MediaRecorder.isTypeSupported('video/webm')
      ? 'video/webm'
      : 'video/mp4';

    try {
      const recorder = new MediaRecorder(stream, { mimeType: preferredMime });
      recorderRef.current = recorder;
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          recordedChunksRef.current.push(ev.data);
        }
      };
      recorder.onstop = async () => {
        const chunks = recordedChunksRef.current;
        recordedChunksRef.current = [];
        const rawType = preferredMime.split(';')[0] || 'video/webm';
        const blob = new Blob(chunks, { type: rawType });
        stopCameraTracks();
        if (blob.size > 0) {
          await uploadBlob(blob, 'video');
        }
      };
      recorder.start(250);
      setRecording(true);
      setRecordSeconds(0);
      timerRef.current = window.setInterval(() => {
        setRecordSeconds((s) => s + 1);
      }, 1000);
    } catch {
      setError('Video recording is not supported on this device browser.');
    }
  };

  const handleMediaUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    stopCameraTracks();
    await uploadBlob(file, file.type.startsWith('video/') ? 'video' : 'image');
  };

  const handleAudioUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingAudio(true);
    setError('');
    try {
      const resp = await fetch('/api/upload-media', {
        method: 'POST',
        headers: {
          'Content-Type': file.type || 'audio/mpeg',
          Authorization: `Bearer ${token}`,
        },
        body: file,
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Audio upload failed.');
      const cleanName = file.name.replace(/\.[^/.]+$/, '').slice(0, 60);
      setCustomAudioUrl(data.url);
      setCustomAudioName(cleanName || 'Original Audio');
      setSelectedSongId('custom');
      audioEngine.playTrack(cleanName || 'Original Audio', data.url);
      setPreviewingSong(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Audio upload failed.');
    } finally {
      setUploadingAudio(false);
    }
  };

  const toggleSongPreview = () => {
    if (previewingSong) {
      audioEngine.stop();
      setPreviewingSong(false);
    } else if (selectedSongId === 'custom' && customAudioUrl) {
      audioEngine.playTrack(customAudioName || 'Original Audio', customAudioUrl);
      setPreviewingSong(true);
    } else if (selectedSong) {
      audioEngine.playTrack(selectedSong.title);
      setPreviewingSong(true);
    }
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mediaUrl.trim()) {
      setError('Please upload a photo/video or capture one with your Camera first.');
      return;
    }
    stopCameraTracks();
    audioEngine.stop();
    setPreviewingSong(false);
    setSubmitting(true);
    setError('');

    const finalSongTitle =
      selectedSongId === 'custom' && customAudioUrl
        ? customAudioName || 'Original Audio'
        : selectedSong?.title || (mediaType === 'video' ? 'Original Reel Audio' : '');
    const finalSongArtist =
      selectedSongId === 'custom' && customAudioUrl
        ? 'Uploaded Audio'
        : selectedSong?.artist || (mediaType === 'video' ? 'Video Sound' : '');

    try {
      if (mode === 'story') {
        const resp = await fetch('/api/stories', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            mediaUrl,
            caption,
            songTitle: finalSongTitle,
          }),
        });
        const data = await resp.json();
        if (!resp.ok) throw new Error(data.error || 'Failed to publish story.');
        onCreatedStory(data.story);
      } else {
        const resp = await fetch('/api/posts', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            type: mode,
            mediaType,
            mediaUrl,
            audioUrl: selectedSongId === 'custom' ? customAudioUrl : undefined,
            caption,
            location,
            songTitle: finalSongTitle,
            songArtist: finalSongArtist,
          }),
        });
        const data = await resp.json();
        if (!resp.ok) throw new Error(data.error || 'Failed to publish.');
        onCreatedPost(data.post);
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Publish failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <div className="w-full max-w-2xl rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 overflow-hidden shadow-2xl max-h-[92vh] flex flex-col">
        <div className="flex items-center justify-between px-4 py-3 border-b border-neutral-200 dark:border-neutral-800">
          <h3 className="text-base font-semibold text-neutral-950 dark:text-white">
            Create New {mode === 'reel' ? 'Reel' : mode === 'story' ? 'Story' : 'Post'}
          </h3>
          <button
            type="button"
            onClick={() => {
              stopCameraTracks();
              audioEngine.stop();
              onClose();
            }}
            className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-600 dark:text-neutral-300"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex items-center gap-1 p-1.5 mx-4 mt-3 bg-neutral-100 dark:bg-neutral-800 rounded-xl">
          {(['post', 'reel', 'story'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setMode(tab)}
              className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold capitalize transition-colors flex items-center justify-center gap-1.5 ${
                mode === tab
                  ? 'bg-white dark:bg-neutral-950 text-neutral-950 dark:text-white shadow-xs'
                  : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-950 dark:hover:text-white'
              }`}
            >
              {tab === 'reel' ? <Film className="w-3.5 h-3.5" /> : <ImagePlus className="w-3.5 h-3.5" />}
              <span>{tab}</span>
            </button>
          ))}
        </div>

        <form onSubmit={handlePublish} className="p-4 overflow-y-auto grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-3">
            <div className="aspect-square rounded-xl overflow-hidden bg-neutral-100 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 relative">
              {cameraOpen ? (
                <>
                  <video
                    ref={cameraVideoRef}
                    autoPlay
                    muted
                    playsInline
                    className={`w-full h-full object-cover bg-black ${facingMode === 'user' ? 'scale-x-[-1]' : ''}`}
                  />
                  {recording && (
                    <div className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-rose-600 text-white text-xs font-semibold flex items-center gap-1.5 shadow">
                      <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
                      <span className="tabular-nums">REC 00:{String(recordSeconds).padStart(2, '0')}</span>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => startCamera(facingMode === 'user' ? 'environment' : 'user')}
                    className="absolute top-3 right-3 w-9 h-9 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-black/80"
                    title="Flip camera"
                  >
                    <RefreshCw className="w-4 h-4" />
                  </button>
                  <div className="absolute bottom-3 inset-x-3 flex items-center justify-center gap-2">
                    {!recording && (
                      <button
                        type="button"
                        onClick={handleCapturePhoto}
                        className="px-3.5 py-2 rounded-full bg-white text-black text-xs font-semibold flex items-center gap-1.5 shadow-lg hover:bg-neutral-100"
                      >
                        <Camera className="w-3.5 h-3.5" />
                        <span>Snap Photo</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleToggleRecordVideo}
                      className={`px-3.5 py-2 rounded-full text-xs font-semibold flex items-center gap-1.5 shadow-lg ${
                        recording ? 'bg-rose-600 text-white' : 'bg-[#0095F6] text-white'
                      }`}
                    >
                      {recording ? <Square className="w-3.5 h-3.5 fill-current" /> : <Video className="w-3.5 h-3.5" />}
                      <span>{recording ? 'Stop & Use Video' : 'Record Reel'}</span>
                    </button>
                  </div>
                </>
              ) : mediaUrl ? (
                mediaType === 'video' ? (
                  <video
                    src={mediaUrl}
                    controls
                    playsInline
                    className="w-full h-full object-cover bg-black"
                  />
                ) : (
                  <img src={mediaUrl} alt="Preview" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                )
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center space-y-3">
                  <div className="w-14 h-14 rounded-full bg-neutral-200 dark:bg-neutral-800 flex items-center justify-center text-neutral-600 dark:text-neutral-300">
                    {mode === 'reel' ? <Film className="w-7 h-7" /> : <ImagePlus className="w-7 h-7" />}
                  </div>
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-neutral-900 dark:text-white">
                      Select {mode === 'reel' ? 'Reel video' : mode === 'story' ? 'Story media' : 'photo or video'}
                    </p>
                    <p className="text-xs text-neutral-500">
                      Upload from your gallery or turn Camera ON below.
                    </p>
                  </div>
                </div>
              )}
              {!cameraOpen && mediaUrl && mode === 'reel' && (
                <div className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-black/60 text-white text-xs font-medium flex items-center gap-1 pointer-events-none">
                  <Film className="w-3.5 h-3.5" />
                  <span>Reel</span>
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <label className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl border border-neutral-200 dark:border-neutral-800 text-xs font-semibold text-neutral-800 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 cursor-pointer">
                <Video className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                <span className="truncate">{uploading ? 'Uploading…' : 'Gallery / File'}</span>
                <input
                  type="file"
                  accept="video/mp4,video/webm,video/quicktime,image/png,image/jpeg,image/webp,image/gif"
                  className="hidden"
                  onChange={handleMediaUpload}
                />
              </label>

              <button
                type="button"
                onClick={() => {
                  if (cameraOpen) stopCameraTracks();
                  else startCamera();
                }}
                className={`flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-xs font-semibold transition-colors ${
                  cameraOpen
                    ? 'bg-rose-600 text-white'
                    : 'bg-neutral-950 dark:bg-white text-white dark:text-black hover:opacity-90'
                }`}
              >
                <Camera className="w-3.5 h-3.5 shrink-0" />
                <span>{cameraOpen ? 'Turn Camera Off' : 'Camera ON'}</span>
              </button>
            </div>
          </div>

          <div className="space-y-3 flex flex-col justify-between">
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1">Caption</label>
                <textarea
                  rows={4}
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  maxLength={2200}
                  placeholder="Write a caption, #hashtags, or @mentions…"
                  className="w-full rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-950 px-3 py-2 text-sm text-neutral-950 dark:text-white focus:outline-none focus:border-sky-500"
                />
              </div>

              {mode !== 'story' && (
                <div>
                  <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1">Location</label>
                  <div className="relative">
                    <MapPin className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      maxLength={80}
                      placeholder="Add location (e.g. Mumbai, Delhi)"
                      className="w-full rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-950 pl-9 pr-3 py-2 text-sm text-neutral-950 dark:text-white focus:outline-none focus:border-sky-500"
                    />
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-400">
                  Add Music / Song (plays in Reels & Feed)
                </label>
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <Music className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <select
                      value={selectedSongId}
                      onChange={(e) => {
                        setSelectedSongId(e.target.value);
                        if (previewingSong) {
                          if (e.target.value === 'custom' && customAudioUrl) {
                            audioEngine.playTrack(customAudioName || 'Original Audio', customAudioUrl);
                          } else {
                            const next = SONG_CATALOG.find((s) => s.id === e.target.value);
                            if (next) audioEngine.playTrack(next.title);
                            else {
                              audioEngine.stop();
                              setPreviewingSong(false);
                            }
                          }
                        }
                      }}
                      className="w-full rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-950 pl-9 pr-3 py-2 text-sm text-neutral-950 dark:text-white focus:outline-none focus:border-sky-500"
                    >
                      <option value="">{mediaType === 'video' ? 'Use Video Sound Only' : 'No music'}</option>
                      {customAudioUrl && <option value="custom">Uploaded: {customAudioName}</option>}
                      {SONG_CATALOG.map((track) => (
                        <option key={track.id} value={track.id}>
                          {track.title} — {track.artist}
                        </option>
                      ))}
                    </select>
                  </div>
                  {(selectedSong || (selectedSongId === 'custom' && customAudioUrl)) && (
                    <button
                      type="button"
                      onClick={toggleSongPreview}
                      className="h-9 px-3 rounded-xl border border-neutral-200 dark:border-neutral-800 text-xs font-semibold flex items-center gap-1.5 text-neutral-800 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 shrink-0"
                    >
                      {previewingSong ? <Square className="w-3.5 h-3.5 fill-current" /> : <Play className="w-3.5 h-3.5 fill-current" />}
                      <span>{previewingSong ? 'Stop' : 'Listen'}</span>
                    </button>
                  )}
                </div>

                <label className="flex items-center justify-center gap-2 py-2 px-3 rounded-xl border border-dashed border-neutral-300 dark:border-neutral-700 text-xs font-medium text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{uploadingAudio ? 'Uploading song…' : customAudioName ? `Song: ${customAudioName}` : 'Upload Custom MP3 / Audio Song'}</span>
                  <input
                    type="file"
                    accept="audio/mpeg,audio/mp3,audio/wav,audio/ogg,audio/mp4,audio/aac,audio/*"
                    className="hidden"
                    onChange={handleAudioUpload}
                  />
                </label>
              </div>
            </div>

            <div className="space-y-2 pt-2">
              {error && <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}
              <button
                type="submit"
                disabled={submitting || uploading || uploadingAudio || cameraOpen || !mediaUrl}
                className="w-full py-2.5 px-4 rounded-xl bg-[#0095F6] hover:bg-[#0084DB] disabled:opacity-50 text-white text-sm font-semibold transition-colors"
              >
                {submitting ? 'Sharing…' : cameraOpen ? 'Snap photo or stop video first' : `Share ${mode === 'reel' ? 'Reel' : mode === 'story' ? 'Story' : 'Post'}`}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
