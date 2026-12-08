import { useEffect, useRef, useState } from 'react';

interface UseVoiceDictationOptions {
  currentValue: string;
  onResult: (nextValue: string) => void;
  onError?: (msg: string) => void;
}

export function useVoiceDictation({ currentValue, onResult, onError }: UseVoiceDictationOptions) {
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef<any>(null);

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch { /* noop */ }
    };
  }, []);

  const toggle = () => {
    if (listening) {
      try {
        recognitionRef.current?.stop();
      } catch { /* noop */ }
      setListening(false);
      return;
    }

    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      onError?.('Ditado por voz não disponível neste navegador (use Chrome, Edge ou Safari).');
      return;
    }

    try {
      const recognition = new SpeechRec();
      recognition.lang = 'pt-BR';
      recognition.interimResults = true;
      recognition.continuous = false;

      const baseText = currentValue.trim();
      recognition.onstart = () => setListening(true);
      recognition.onresult = (event: any) => {
        let transcript = '';
        for (let i = 0; i < event.results.length; i++) {
          transcript += event.results[i][0].transcript;
        }
        const combined = baseText ? `${baseText} ${transcript.trim()}` : transcript.trim();
        onResult(combined);
      };
      recognition.onerror = () => {
        setListening(false);
        onError?.('Não foi possível captar a voz. Verifique a permissão do microfone.');
      };
      recognition.onend = () => setListening(false);

      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      setListening(false);
      onError?.('Não foi possível iniciar o ditado por voz.');
    }
  };

  return { listening, toggle };
}
