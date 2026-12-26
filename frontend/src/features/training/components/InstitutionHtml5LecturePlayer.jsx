import { useEffect, useRef } from 'react';

export function InstitutionHtml5LecturePlayer({ src, startSeconds = 0, onPlaybackEvent, seekApiRef }) {
  const videoRef = useRef(null);
  const onPlaybackEventRef = useRef(onPlaybackEvent);
  onPlaybackEventRef.current = onPlaybackEvent;

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return undefined;
    if (seekApiRef) {
      seekApiRef.current = (seconds) => {
        video.currentTime = Math.max(0, Number(seconds) || 0);
      };
    }
    const emit = (type, playerState) => {
      onPlaybackEventRef.current?.({
        type,
        currentTime: video.currentTime || 0,
        playerState,
      });
    };
    const onPlay = () => emit('PLAYING', 'PLAYING');
    const onPause = () => emit('PAUSED', 'PAUSED');
    const onEnded = () => emit('ENDED', 'ENDED');
    const onSeeking = () => emit('SEEKING', 'SEEKING');
    const onTime = () => emit('TIME', video.paused ? 'PAUSED' : 'PLAYING');
    const onLoaded = () => {
      if (startSeconds > 0) video.currentTime = startSeconds;
    };
    video.addEventListener('play', onPlay);
    video.addEventListener('pause', onPause);
    video.addEventListener('ended', onEnded);
    video.addEventListener('seeking', onSeeking);
    video.addEventListener('timeupdate', onTime);
    video.addEventListener('loadedmetadata', onLoaded);
    return () => {
      video.removeEventListener('play', onPlay);
      video.removeEventListener('pause', onPause);
      video.removeEventListener('ended', onEnded);
      video.removeEventListener('seeking', onSeeking);
      video.removeEventListener('timeupdate', onTime);
      video.removeEventListener('loadedmetadata', onLoaded);
      if (seekApiRef) seekApiRef.current = null;
    };
  }, [seekApiRef, src, startSeconds]);

  return (
    <video ref={videoRef} className="course-lecture-player" controls playsInline src={src} key={src}>
      متصفحك لا يدعم تشغيل الفيديو.
    </video>
  );
}
