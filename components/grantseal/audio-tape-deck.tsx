'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  Pause,
  Play,
  SpinnerGap,
  Waveform,
} from '@phosphor-icons/react';
import { toast } from 'sonner';
import type { AudioBrief } from '@/lib/types';

interface AudioTapeDeckProps {
  submissionId: string;
  snapshotVersion: number;
  initialBriefs: AudioBrief[];
  readOnly?: boolean;
  onBriefSaved?: (brief: AudioBrief) => void;
}

function formatSeconds(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const mins = Math.floor(safe / 60);
  const rem = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export function AudioTapeDeck({
  submissionId,
  snapshotVersion,
  initialBriefs,
  readOnly = false,
  onBriefSaved,
}: AudioTapeDeckProps) {
  const [language, setLanguage] = useState<'en' | 'es'>('en');
  const [briefs, setBriefs] = useState<AudioBrief[]>(initialBriefs);
  const [generating, setGenerating] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const activeBrief =
    briefs.find(
      (b) => b.snapshot_version === snapshotVersion && b.language === language
    ) ?? null;

  useEffect(() => {
    const audio = audioRef.current;
    return () => {
      audio?.pause();
    };
  }, []);

  async function generateBrief(targetLang: 'en' | 'es', forceRegenerate = false) {
    setGenerating(true);
    setNotice(null);
    try {
      const res = await fetch(`/api/submissions/${submissionId}/brief`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ language: targetLang, forceRegenerate }),
      });
      const data = (await res.json()) as {
        brief?: AudioBrief;
        notice?: string | null;
        error?: string;
      };
      if (!res.ok || !data.brief) {
        throw new Error(data.error || 'Could not generate reviewer brief.');
      }

      const savedBrief = data.brief;
      setBriefs((prev) => {
        const filtered = prev.filter(
          (item) =>
            !(
              item.snapshot_version === savedBrief.snapshot_version &&
              item.language === savedBrief.language
            )
        );
        return [savedBrief, ...filtered];
      });
      if (data.notice) {
        setNotice(data.notice);
      }
      onBriefSaved?.(savedBrief);
      toast.success(
        savedBrief.audio_url
          ? `ElevenLabs ${targetLang.toUpperCase()} audio brief ready.`
          : `Verified ${targetLang.toUpperCase()} brief transcript prepared.`
      );
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Unable to generate audio brief.';
      setNotice(msg);
      toast.error(msg);
    } finally {
      setGenerating(false);
    }
  }

  function handleLanguageSwitch(nextLang: 'en' | 'es') {
    audioRef.current?.pause();
    setPlaying(false);
    setCurrentTime(0);
    setDuration(0);
    setLanguage(nextLang);
    setNotice(null);
  }

  async function handlePlayToggle() {
    if (!activeBrief) {
      if (!readOnly) {
        await generateBrief(language);
      }
      return;
    }
    if (!activeBrief.audio_url) {
      if (!readOnly) {
        await generateBrief(language, true);
      }
      return;
    }
    const audio = audioRef.current;
    if (!audio) return;
    if (playing) {
      audio.pause();
      setPlaying(false);
    } else {
      try {
        await audio.play();
        setPlaying(true);
      } catch {
        toast.error('Browser blocked audio playback. Click Play again.');
      }
    }
  }

  const totalSec = duration || activeBrief?.duration_seconds || 24;
  const progressRatio = totalSec > 0 ? Math.min(1, currentTime / totalSec) : 0;
  const segments = 24;
  const filledSegments = Math.round(progressRatio * segments);

  return (
    <section
      aria-label="ElevenLabs Spoken Reviewer Brief"
      className="rounded-[4px] bg-[var(--carbon-stage)] text-[var(--ink-inverse)] border border-[#2A3142] p-4 flex flex-col gap-3.5"
    >
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2 min-w-0">
          <Waveform size={18} weight="bold" aria-hidden={true} className="text-[#F5A8B7] shrink-0" />
          <h3 className="text-[15px] font-semibold text-[var(--ink-inverse)]">
            Spoken Audit Brief (v{snapshotVersion})
          </h3>
        </div>

        <div
          role="group"
          aria-label="Brief language"
          className="inline-flex rounded-[4px] border border-[#343C52] bg-[#0E1118] p-0.5"
        >
          {(['en', 'es'] as const).map((lang) => {
            const selected = language === lang;
            return (
              <button
                key={lang}
                type="button"
                aria-pressed={selected}
                onClick={() => handleLanguageSwitch(lang)}
                className={
                  selected
                    ? 'min-h-8 min-w-10 px-2.5 rounded-[2px] bg-[var(--accent-crimson)] text-[var(--ink-inverse)] text-[12px] font-semibold tabular-data cursor-pointer'
                    : 'min-h-8 min-w-10 px-2.5 rounded-[2px] text-[#C5CCD8] hover:text-[var(--ink-inverse)] text-[12px] font-medium tabular-data cursor-pointer'
                }
              >
                {lang.toUpperCase()}
              </button>
            );
          })}
        </div>
      </div>

      {/* Tape Deck Transport Controls */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={handlePlayToggle}
          disabled={generating || (readOnly && !activeBrief?.audio_url)}
          aria-label={
            generating
              ? 'Generating audio brief'
              : playing
                ? 'Pause audio brief'
                : activeBrief?.audio_url
                  ? 'Play audio brief'
                  : 'Generate audio brief'
          }
          className="size-11 shrink-0 rounded-[4px] bg-[var(--accent-crimson)] hover:bg-[var(--accent-crimson-hover)] disabled:opacity-50 text-[var(--ink-inverse)] inline-flex items-center justify-center cursor-pointer transition-colors duration-150"
        >
          {generating ? (
            <SpinnerGap size={20} className="animate-spin" aria-hidden={true} />
          ) : playing ? (
            <Pause size={20} weight="fill" aria-hidden={true} />
          ) : (
            <Play size={20} weight="fill" aria-hidden={true} />
          )}
        </button>

        <div className="flex-1 min-w-0 flex flex-col gap-1.5">
          <div className="relative flex items-center h-6">
            <div
              className="grid gap-1 items-center h-6 w-full pointer-events-none"
              style={{ gridTemplateColumns: `repeat(${segments}, minmax(0, 1fr))` }}
              aria-hidden="true"
            >
              {Array.from({ length: segments }).map((_, idx) => {
                const barHeight = 8 + ((idx * 7) % 14);
                const isFilled = idx < filledSegments;
                return (
                  <span
                    key={idx}
                    className="block rounded-[1px]"
                    style={{
                      height: `${barHeight}px`,
                      backgroundColor: isFilled ? '#E24B68' : '#323A4E',
                    }}
                  />
                );
              })}
            </div>
            {activeBrief?.audio_url ? (
              <input
                type="range"
                min={0}
                max={Math.max(1, totalSec)}
                step={0.1}
                value={Math.min(currentTime, Math.max(1, totalSec))}
                aria-label="Seek audio brief position"
                onChange={(e) => {
                  const next = Number(e.target.value);
                  setCurrentTime(next);
                  if (audioRef.current) {
                    audioRef.current.currentTime = next;
                  }
                }}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              />
            ) : null}
          </div>
          <div className="flex items-center justify-between text-[11px] text-[#B8C0D0] tabular-data">
            <span>
              {activeBrief?.audio_url
                ? 'ElevenLabs MP3 Ready'
                : activeBrief
                  ? 'Transcript Only (No API Key)'
                  : 'Not synthesized yet'}
            </span>
            <span>
              {formatSeconds(currentTime)} / {formatSeconds(totalSec)}
            </span>
          </div>
        </div>
      </div>

      {activeBrief?.audio_url ? (
        <audio
          ref={audioRef}
          src={activeBrief.audio_url}
          preload="metadata"
          onLoadedMetadata={(e) => {
            const d = e.currentTarget.duration;
            if (Number.isFinite(d) && d > 0) setDuration(d);
          }}
          onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
          onEnded={() => setPlaying(false)}
          className="sr-only"
        />
      ) : null}

      {activeBrief ? (
        <div className="rounded-[2px] bg-[#0E1118] border border-[#283044] p-3 text-[13px] leading-relaxed text-[#E4E8F0]">
          <p>{activeBrief.script_text}</p>
        </div>
      ) : (
        <div className="rounded-[2px] bg-[#0E1118] border border-[#283044] p-3 text-[13px] text-[#B8C0D0]">
          {readOnly
            ? 'No audio brief was cached for this language on the sealed snapshot.'
            : `Generate a 20-second ${language === 'es' ? 'Spanish' : 'English'} brief grounded strictly in the live Firecrawl clause verdicts above.`}
        </div>
      )}

      {notice ? (
        <p className="text-[12px] text-[#F5C184] leading-snug" role="status">
          {notice}
        </p>
      ) : null}

      <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#252C3D] flex-wrap">
        {!readOnly ? (
          <button
            type="button"
            disabled={generating}
            onClick={() => generateBrief(language, Boolean(activeBrief))}
            className="min-h-9 px-3 rounded-[4px] border border-[#3B445C] bg-[#1D2331] hover:bg-[#272F42] text-[12px] font-medium text-[var(--ink-inverse)] cursor-pointer disabled:opacity-50"
          >
            {generating
              ? 'Synthesizing…'
              : activeBrief
                ? `Refresh ${language.toUpperCase()} Brief`
                : `Generate ${language.toUpperCase()} Brief`}
          </button>
        ) : (
          <span className="text-[11px] text-[#B8C0D0] tabular-data">
            Archived with snapshot v{snapshotVersion}
          </span>
        )}
        <a
          href="https://elevenlabs.io"
          target="_blank"
          rel="noopener noreferrer"
          className="text-[11px] text-[#B8C0D0] hover:text-[var(--ink-inverse)] underline underline-offset-2"
        >
          Voice powered by elevenlabs.io
        </a>
      </div>
    </section>
  );
}
