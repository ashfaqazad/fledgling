"use client";

import { useEffect, useRef, useState } from "react";
import { Mic, MicOff } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const BAR_COUNT = 18;

/**
 * "Test your microphone": shows a live input level so people can confirm
 * their mic works before the interview. Audio is analyzed in the browser
 * and never recorded; the mic is released when the test stops.
 */
export function MicCheck() {
  const [status, setStatus] = useState("idle"); // idle | starting | listening | denied | failed | unsupported
  const [lit, setLit] = useState(0); // how many level bars are lit
  const [heard, setHeard] = useState(false);
  const stopRef = useRef(null);
  const mountedRef = useRef(true);

  const stop = () => {
    stopRef.current?.();
    stopRef.current = null;
    setStatus("idle");
    setLit(0);
  };

  const start = async () => {
    if (status === "starting" || status === "listening") return;
    if (!navigator.mediaDevices?.getUserMedia || typeof AudioContext === "undefined") {
      setStatus("unsupported");
      return;
    }
    setStatus("starting");
    let stream;
    let context;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      // Left while the permission prompt was open: release it straight away.
      if (!mountedRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      context = new AudioContext();
      const analyser = context.createAnalyser();
      analyser.fftSize = 1024;
      context.createMediaStreamSource(stream).connect(analyser);

      const samples = new Uint8Array(analyser.fftSize);
      let frame;
      let lastLit = -1;
      let heardOnce = false;
      // Runs every frame, but only re-renders when a bar turns on or off:
      // that keeps the meter smooth on slow phones.
      const measure = () => {
        analyser.getByteTimeDomainData(samples);
        let sum = 0;
        for (const sample of samples) {
          const value = (sample - 128) / 128;
          sum += value * value;
        }
        const level = Math.min(1, Math.sqrt(sum / samples.length) * 5);
        const nextLit = Math.ceil(level * BAR_COUNT);
        if (nextLit !== lastLit) {
          lastLit = nextLit;
          setLit(nextLit);
        }
        if (level > 0.15 && !heardOnce) {
          heardOnce = true;
          setHeard(true);
        }
        frame = requestAnimationFrame(measure);
      };
      measure();

      stopRef.current = () => {
        cancelAnimationFrame(frame);
        stream.getTracks().forEach((track) => track.stop());
        context.close();
      };
      setStatus("listening");
    } catch (error) {
      // Access may have been granted before something else failed: never leave the microphone on.
      stream?.getTracks().forEach((track) => track.stop());
      context?.close();
      setStatus(error?.name === "NotAllowedError" || error?.name === "SecurityError" ? "denied" : "failed");
    }
  };

  // Release the microphone when leaving the page.
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      stopRef.current?.();
    };
  }, []);

  const message = {
    idle: heard ? "Your microphone works." : "Check that your voice is picked up before you start.",
    starting: "Waiting for access to your microphone…",
    listening: heard ? "We can hear you. Your microphone works." : "Say something…",
    denied: "Microphone access was blocked. Allow it in your browser's site settings, then try again.",
    failed: "Couldn't start your microphone. Check that one is connected and not in use by another app, then try again.",
    unsupported: "This browser can't access a microphone.",
  }[status];

  return (
    <div className="space-y-4">
      <div className="flex h-12 items-end gap-1" aria-hidden="true">
        {Array.from({ length: BAR_COUNT }, (_, index) => {
          const active = status === "listening" && lit > index;
          return (
            <span
              key={index}
              className={cn(
                "w-full rounded-full bg-white/[0.08] transition-[height,background-color] duration-75",
                active && (index > BAR_COUNT * 0.8 ? "bg-ember-3" : "bg-gradient-to-t from-ember-2 to-ember-1")
              )}
              style={{ height: `${20 + (index / BAR_COUNT) * 80}%` }}
            />
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p
          aria-live="polite"
          className={cn("text-sm", status === "denied" || status === "failed" || status === "unsupported" ? "text-red-300" : heard ? "text-emerald-300" : "text-muted-foreground")}
        >
          {message}
        </p>
        {status === "listening" ? (
          <Button type="button" variant="glass" size="sm" onClick={stop}>
            <MicOff /> Stop test
          </Button>
        ) : (
          <Button type="button" variant="glass" size="sm" onClick={start} disabled={status === "starting"}>
            <Mic /> Test microphone
          </Button>
        )}
      </div>
    </div>
  );
}
