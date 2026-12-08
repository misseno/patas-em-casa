import React, { useState } from 'react';
import { Mic, MicOff } from 'lucide-react';
import { useVoiceDictation } from '../lib/useVoiceDictation';

interface VoiceTextInputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'> {
  value: string;
  onChangeValue: (val: string) => void;
  rightSlot?: React.ReactNode;
}

export const VoiceTextInput: React.FC<VoiceTextInputProps> = ({
  value,
  onChangeValue,
  className = '',
  placeholder,
  rightSlot,
  disabled,
  ...rest
}) => {
  const [voiceErr, setVoiceErr] = useState<string | null>(null);
  const { listening, toggle } = useVoiceDictation({
    currentValue: value,
    onResult: onChangeValue,
    onError: setVoiceErr,
  });

  return (
    <div className="space-y-1">
      <div className="relative flex items-center">
        <input
          {...rest}
          value={value}
          disabled={disabled}
          onChange={(e) => onChangeValue(e.target.value)}
          placeholder={listening ? 'Ouvindo sua voz (somente texto)...' : placeholder}
          className={`${className} ${rightSlot ? 'pr-44' : 'pr-12'}`}
        />
        <div className="absolute right-2 flex items-center gap-1.5">
          {!disabled && (
            <button
              type="button"
              onClick={() => { setVoiceErr(null); toggle(); }}
              className={`w-9 h-9 rounded-xl flex items-center justify-center transition-all shadow-sm ${
                listening
                  ? 'bg-red-500 text-white animate-pulse'
                  : 'bg-white text-[#2E4036] hover:bg-[#CC5833] hover:text-white'
              }`}
              title={listening ? 'Parar ditado por voz' : 'Ditar por voz (somente texto)'}
              aria-label={listening ? 'Parar ditado por voz' : 'Ditar por voz'}
            >
              {listening ? <MicOff size={15} /> : <Mic size={15} />}
            </button>
          )}
          {rightSlot}
        </div>
      </div>
      {voiceErr && <p className="text-[11px] text-[#CC5833] font-medium px-1">{voiceErr}</p>}
    </div>
  );
};
