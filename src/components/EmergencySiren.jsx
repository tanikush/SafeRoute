
import { useRef, useState, useEffect } from "react";

export default function EmergencySiren() {
  const [playing, setPlaying] = useState(false);
  const audioRef = useRef(null);
  const timerRef = useRef(null);

  const startSiren = async () => {
    try {
      const AudioContextClass =
        window.AudioContext || window.webkitAudioContext;

      const context = new AudioContextClass();
      await context.resume();

      const oscillator = context.createOscillator();
      const gain = context.createGain();

      oscillator.type = "sawtooth";
      oscillator.frequency.value = 900;
      gain.gain.value = 0.8;

      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.start();

      let high = false;

      timerRef.current = setInterval(() => {
        high = !high;
        oscillator.frequency.setTargetAtTime(
          high ? 1200 : 750,
          context.currentTime,
          0.08
        );
      }, 500);

      audioRef.current = { context, oscillator, gain };
      setPlaying(true);
    } catch (error) {
      alert("Siren could not start. Check browser audio settings.");
    }
  };

  const stopSiren = () => {
    clearInterval(timerRef.current);

    if (audioRef.current) {
      const { context, oscillator, gain } = audioRef.current;

      gain.gain.setTargetAtTime(0, context.currentTime, 0.05);
      oscillator.stop(context.currentTime + 0.3);

      audioRef.current = null;
      context.close();
    }

    setPlaying(false);
  };

  useEffect(() => {
    return () => {
      clearInterval(timerRef.current);

      if (audioRef.current) {
        audioRef.current.oscillator.stop();
        audioRef.current.context.close();
      }
    };
  }, []);

  return (
    <>
      {!playing ? (
        <button
          type="button"
          onClick={startSiren}
          style={{
            background: "#dc2626",
            color: "white",
            border: "none",
            borderRadius: "8px",
            padding: "10px 14px",
            fontWeight: "bold",
            cursor: "pointer",
          }}
        >
          🚨 ACTIVATE LOUD SIREN
        </button>
      ) : (
        <button
          type="button"
          onClick={stopSiren}
          style={{
            background: "#991b1b",
            color: "white",
            border: "none",
            borderRadius: "8px",
            padding: "10px 14px",
            fontWeight: "bold",
            cursor: "pointer",
          }}
        >
          🛑 STOP SIREN
        </button>
      )}
    </>
  );
}
