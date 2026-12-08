import React, { useEffect, useRef, useState } from 'react';
import { ShieldCheck, Lock, Send, Camera, CheckCircle2, AlertTriangle, Loader2, Mic, MicOff } from 'lucide-react';
import {
  ChatService,
  type ChatRole,
  type MatchMessage,
  type MatchSession,
} from '../lib/ChatService';
import { useVoiceDictation } from '../lib/useVoiceDictation';

interface SecureMatchChatProps {
  matchKey: string;
  defaultRole: ChatRole;
  userDisplayName?: string;
}

export const SecureMatchChat: React.FC<SecureMatchChatProps> = ({
  matchKey,
  defaultRole,
  userDisplayName,
}) => {
  const [role] = useState<ChatRole>(defaultRole);
  const [session, setSession] = useState<MatchSession>({
    match_key: matchKey,
    tutor_validated: false,
    heroi_validated: false,
    trust_stage: 'anonymous',
  });
  const [messages, setMessages] = useState<MatchMessage[]>([]);
  const [text, setText] = useState('');
  const [warning, setWarning] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [validating, setValidating] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const endRef = useRef<HTMLDivElement>(null);

  const { listening, toggle: toggleVoiceDictation } = useVoiceDictation({
    currentValue: text,
    onResult: (val) => setText(val),
    onError: (msg) => setWarning(msg),
  });

  useEffect(() => {
    let active = true;
    const load = async () => {
      const [sess, msgs] = await Promise.all([
        ChatService.getOrCreateSession(matchKey),
        ChatService.listMessages(matchKey),
      ]);
      if (!active) return;
      setSession(sess);
      setMessages(msgs);
    };
    load();

    const unsub = ChatService.subscribe(
      matchKey,
      (msg) => {
        setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
      },
      (updatedSess) => setSession(updatedSess)
    );

    return () => {
      active = false;
      unsub();
    };
  }, [matchKey]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const sendText = async (content: string) => {
    const trimmed = content.trim();
    if (!trimmed || sending) return;
    setWarning(null);
    setSending(true);
    try {
      const res = await ChatService.sendMessage(
        matchKey,
        role,
        trimmed,
        'text',
        session.trust_stage
      );
      if (!res.ok) {
        setWarning(res.error || 'Mensagem bloqueada por segurança.');
        return;
      }
      if (res.message) {
        setMessages((prev) => (prev.some((m) => m.id === res.message!.id) ? prev : [...prev, res.message!]));
      }
      setText('');
    } finally {
      setSending(false);
    }
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setWarning(null);
    setSending(true);
    try {
      const url = await ChatService.uploadProofPhoto(file);
      const res = await ChatService.sendMessage(matchKey, role, url, 'photo', session.trust_stage);
      if (res.ok && res.message) {
        setMessages((prev) => (prev.some((m) => m.id === res.message!.id) ? prev : [...prev, res.message!]));
      }
    } finally {
      setSending(false);
    }
  };

  const handleValidate = async () => {
    if (validating) return;
    setValidating(true);
    try {
      const updated = await ChatService.validateSide(matchKey, role, userDisplayName);
      setSession(updated);
      const refreshed = await ChatService.listMessages(matchKey);
      setMessages(refreshed);
    } finally {
      setValidating(false);
    }
  };

  const isVerified = session.trust_stage === 'verified';
  const myValidated = role === 'tutor' ? session.tutor_validated : session.heroi_validated;

  const formatSender = (msgRole: ChatRole) => {
    if (isVerified) {
      if (msgRole === 'tutor') return session.tutor_display_name || 'Tutor (Verificado)';
      return session.heroi_display_name || 'Herói (Verificado)';
    }
    return msgRole === 'tutor' ? 'Tutor (Anônimo)' : 'Herói (Anônimo)';
  };

  return (
    <div className="bg-black/30 border border-white/10 rounded-2xl p-4 space-y-3">
      {/* CABEÇALHO DE CONFIANÇA */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {isVerified ? (
            <ShieldCheck size={16} className="text-emerald-400 shrink-0" />
          ) : (
            <Lock size={15} className="text-amber-300 shrink-0" />
          )}
          <h4 className="text-xs font-black uppercase tracking-wider text-white">
            {isVerified ? 'Chat Verificado' : 'Chat Anônimo Seguro'}
          </h4>
        </div>
        <span
          className={`text-[10px] font-black px-2.5 py-0.5 rounded-full ${
            isVerified
              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
              : 'bg-amber-500/20 text-amber-200 border border-amber-500/30'
          }`}
        >
          {isVerified ? 'Confiança Mútua ✓' : 'Etapa 1: Anônimo'}
        </span>
      </div>

      <p className="text-[11px] text-stone-300 leading-relaxed">
        {isVerified
          ? 'Ambos validaram as informações. Combine o ponto de encontro pelo mapa.'
          : 'Nenhuma informação pessoal (telefone, e-mail ou link) é exibida. Troque fotos de confirmação e valide abaixo.'}
      </p>

      {/* STATUS DA VALIDAÇÃO MÚTUA */}
      <div className="grid grid-cols-2 gap-2 text-[11px]">
        <div className={`px-3 py-1.5 rounded-xl border flex items-center justify-between ${session.tutor_validated ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300' : 'bg-white/5 border-white/10 text-stone-400'}`}>
          <span>Tutor</span>
          <span>{session.tutor_validated ? 'Validou ✓' : 'Aguardando'}</span>
        </div>
        <div className={`px-3 py-1.5 rounded-xl border flex items-center justify-between ${session.heroi_validated ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300' : 'bg-white/5 border-white/10 text-stone-400'}`}>
          <span>Herói</span>
          <span>{session.heroi_validated ? 'Validou ✓' : 'Aguardando'}</span>
        </div>
      </div>

      {/* HISTÓRICO DE MENSAGENS */}
      <div className="max-h-48 overflow-y-auto space-y-2 pr-1">
        {messages.length === 0 ? (
          <p className="text-[11px] text-stone-400 text-center py-4">
            Nenhuma mensagem ainda. Envie uma foto de detalhe ou pergunte algo para confirmar o pet.
          </p>
        ) : (
          messages.map((m) => {
            const isMine = m.sender_role === role;
            if (m.message_type === 'validation') {
              return (
                <div key={m.id} className="text-[11px] text-emerald-300 bg-emerald-500/10 border border-emerald-500/20 px-3 py-2 rounded-xl text-center font-semibold">
                  {m.content}
                </div>
              );
            }
            return (
              <div
                key={m.id}
                className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
              >
                <span className="text-[10px] text-stone-400 mb-0.5 px-1">
                  {formatSender(m.sender_role)}
                </span>
                <div
                  className={`max-w-[85%] rounded-2xl px-3 py-2 text-xs ${
                    isMine
                      ? 'bg-[#CC5833] text-white'
                      : 'bg-white/10 text-stone-100 border border-white/10'
                  }`}
                >
                  {m.message_type === 'photo' ? (
                    <a href={m.content} target="_blank" rel="noreferrer">
                      <img
                        src={m.content}
                        alt="Foto de confirmação"
                        className="w-40 h-32 object-cover rounded-xl border border-white/20"
                      />
                      <span className="block text-[10px] mt-1 opacity-80">📷 Foto de confirmação</span>
                    </a>
                  ) : (
                    <span>{m.content}</span>
                  )}
                </div>
              </div>
            );
          })
        )}
        <div ref={endRef} />
      </div>

      {/* AVISO ANTI-GOLPE */}
      {warning && (
        <div className="flex items-start gap-2 bg-red-500/20 border border-red-500/40 text-red-200 text-[11px] px-3 py-2 rounded-xl">
          <AlertTriangle size={14} className="shrink-0 mt-0.5" />
          <span>{warning}</span>
        </div>
      )}

      {/* MENSAGENS RÁPIDAS SEGURAS */}
      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => sendText('Pode enviar outra foto da coleira ou marca?')}
          className="text-[11px] bg-white/10 hover:bg-[#CC5833] text-white px-2.5 py-1.5 rounded-xl transition"
        >
          Pedir foto de detalhe
        </button>
        <button
          type="button"
          onClick={() => sendText('Estou a caminho do ponto no mapa.')}
          className="text-[11px] bg-white/10 hover:bg-[#CC5833] text-white px-2.5 py-1.5 rounded-xl transition"
        >
          Estou a caminho
        </button>
      </div>

      {/* ENTRADA DE TEXTO + FOTO DE PROVA */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendText(text);
        }}
        className="flex gap-2"
      >
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={sending}
          className="bg-white/10 hover:bg-white/20 text-white px-3 min-h-[44px] rounded-xl flex items-center justify-center shrink-0 transition"
          title="Enviar foto para confirmar"
          aria-label="Enviar foto de confirmação"
        >
          <Camera size={16} />
        </button>
        <button
          type="button"
          onClick={toggleVoiceDictation}
          disabled={sending}
          className={`px-3 min-h-[44px] rounded-xl flex items-center justify-center shrink-0 transition ${
            listening
              ? 'bg-red-500 text-white animate-pulse'
              : 'bg-white/10 hover:bg-white/20 text-white'
          }`}
          title={listening ? 'Parar ditado por voz' : 'Ditar mensagem por voz (texto gratuito)'}
          aria-label={listening ? 'Parar ditado por voz' : 'Ditar mensagem por voz'}
        >
          {listening ? <MicOff size={16} /> : <Mic size={16} />}
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          onChange={handlePhotoUpload}
          className="hidden"
        />
        <input
          type="text"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            if (warning) setWarning(null);
          }}
          placeholder={listening ? 'Ouvindo sua voz...' : 'Digite ou dite por voz...'}
          className="flex-1 bg-white/10 border border-white/10 rounded-xl px-3 py-2 min-h-[44px] text-xs text-white placeholder-stone-400 outline-none focus:border-[#CC5833]"
        />
        <button
          type="submit"
          disabled={sending || !text.trim()}
          className="bg-[#CC5833] hover:bg-[#b04523] disabled:opacity-50 text-white px-3 min-h-[44px] rounded-xl text-xs font-bold transition flex items-center justify-center shrink-0"
        >
          {sending ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />}
        </button>
      </form>

      {/* BOTÃO DE VALIDAÇÃO MÚTUA */}
      {!myValidated && (
        <button
          type="button"
          onClick={handleValidate}
          disabled={validating}
          className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#15221B] font-black text-xs flex items-center justify-center gap-2 transition active:scale-95 disabled:opacity-60"
        >
          {validating ? <Loader2 size={15} className="animate-spin" /> : <CheckCircle2 size={15} />}
          <span>Validar informações como confiáveis</span>
        </button>
      )}
    </div>
  );
};
