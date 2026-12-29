import { useEffect, useRef, useState } from 'react';

type Dictation = {
  start(): void;
  abort(): void;
  onresult: (event: {results: ArrayLike<ArrayLike<{transcript:string}>>}) => void;
  onend: () => void;
  onerror: () => void;
};

export function VoiceInput({onText}:{onText:(value:string) => void}) {
  const browser = window as Window & {
    SpeechRecognition?: new () => Dictation;
    webkitSpeechRecognition?: new () => Dictation;
  };
  const Engine = browser.SpeechRecognition || browser.webkitSpeechRecognition;
  const active = useRef<Dictation>();
  const [listening, setListening] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => () => active.current?.abort(), []);
  if (!Engine) return null;
  return <button type="button" className="ml-3 underline" onClick={() => {
    if (listening) {
      active.current?.abort();
      return;
    }
    const recognition = new Engine();
    active.current = recognition;
    recognition.onresult = event => onText(event.results[0][0].transcript);
    recognition.onerror = () => setFailed(true);
    recognition.onend = () => setListening(false);
    setFailed(false);
    setListening(true);
    recognition.start();
  }}>{listening ? 'Listening · Cancel' : failed ? 'Retry voice or type above' : 'Dictate'}</button>;
}
