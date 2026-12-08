import { supabase } from './supabase';

export type ChatRole = 'tutor' | 'heroi';
export type TrustStage = 'anonymous' | 'verified';

export interface MatchSession {
  match_key: string;
  tutor_validated: boolean;
  heroi_validated: boolean;
  trust_stage: TrustStage;
  tutor_display_name?: string | null;
  heroi_display_name?: string | null;
  updated_at?: string;
}

export interface MatchMessage {
  id: string;
  match_key: string;
  sender_role: ChatRole;
  sender_device_id: string;
  message_type: 'text' | 'photo' | 'validation';
  content: string;
  created_at: string;
}

const isSupabaseConfigured = () => {
  const url = import.meta.env.VITE_SUPABASE_URL;
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY;
  return Boolean(url && url !== 'https://sua-url.supabase.co' && key && key !== 'sua-chave-anonima');
};

const IS_MOCK_MODE = !isSupabaseConfigured();

export const getDeviceId = (): string => {
  try {
    let id = localStorage.getItem('patas_device_id');
    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem('patas_device_id', id);
    }
    return id;
  } catch {
    return 'device-anon';
  }
};

// Filtro anti-golpe: bloqueia telefone, e-mail, links externos e possíveis chaves Pix antes da validação mútua.
export function detectBlockedContactInfo(text: string): string | null {
  const trimmed = text.trim();
  if (!trimmed) return null;

  // E-mail
  if (/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/.test(trimmed)) {
    return 'Por segurança, não envie e-mail antes de ambos validarem as fotos.';
  }
  // Links / WhatsApp / Telegram / Instagram
  if (/(https?:\/\/|www\.|wa\.me|whatsapp|t\.me|instagram\.com|bit\.ly)/i.test(trimmed)) {
    return 'Por segurança, links externos e redes sociais ficam bloqueados até a validação mútua.';
  }
  // Telefone (8+ dígitos com ou sem DDD/traços/espaços)
  const digitsOnly = trimmed.replace(/\D/g, '');
  if (digitsOnly.length >= 8 && /(\+?\d[\d\s().-]{7,}\d)/.test(trimmed)) {
    return 'Por segurança, não envie número de telefone antes de ambos validarem as informações.';
  }
  // CPF (11 dígitos no formato comum) ou palavra-chave Pix com dado
  if (/\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/.test(trimmed) || /\bpix\b/i.test(trimmed)) {
    return 'Por segurança, dados financeiros ou documentos não são permitidos no chat.';
  }

  return null;
}

// --- MOCK STORAGE HELPERS ---
const MOCK_SESSIONS_KEY = 'patas_mock_chat_sessions';
const MOCK_MESSAGES_KEY = 'patas_mock_chat_messages';

function readMockSessions(): Record<string, MatchSession> {
  try {
    return JSON.parse(localStorage.getItem(MOCK_SESSIONS_KEY) || '{}');
  } catch {
    return {};
  }
}

function writeMockSessions(data: Record<string, MatchSession>) {
  try {
    localStorage.setItem(MOCK_SESSIONS_KEY, JSON.stringify(data));
  } catch { /* noop */ }
}

function readMockMessages(matchKey: string): MatchMessage[] {
  try {
    const all = JSON.parse(localStorage.getItem(MOCK_MESSAGES_KEY) || '{}');
    return Array.isArray(all[matchKey]) ? all[matchKey] : [];
  } catch {
    return [];
  }
}

function appendMockMessage(matchKey: string, msg: MatchMessage) {
  try {
    const all = JSON.parse(localStorage.getItem(MOCK_MESSAGES_KEY) || '{}');
    const prev = Array.isArray(all[matchKey]) ? all[matchKey] : [];
    all[matchKey] = [...prev, msg];
    localStorage.setItem(MOCK_MESSAGES_KEY, JSON.stringify(all));
  } catch { /* noop */ }
}

export const ChatService = {
  async getOrCreateSession(matchKey: string): Promise<MatchSession> {
    const fallback: MatchSession = {
      match_key: matchKey,
      tutor_validated: false,
      heroi_validated: false,
      trust_stage: 'anonymous',
    };

    if (IS_MOCK_MODE) {
      const sessions = readMockSessions();
      if (!sessions[matchKey]) {
        sessions[matchKey] = fallback;
        writeMockSessions(sessions);
      }
      return sessions[matchKey];
    }

    try {
      const { data, error } = await supabase
        .from('match_sessions')
        .select('*')
        .eq('match_key', matchKey)
        .maybeSingle();

      if (error) throw error;
      if (data) return data as MatchSession;

      const { data: inserted, error: insertErr } = await supabase
        .from('match_sessions')
        .insert([fallback])
        .select()
        .single();

      if (insertErr) throw insertErr;
      return inserted as MatchSession;
    } catch {
      const sessions = readMockSessions();
      return sessions[matchKey] || fallback;
    }
  },

  async listMessages(matchKey: string): Promise<MatchMessage[]> {
    if (IS_MOCK_MODE) {
      return readMockMessages(matchKey);
    }

    try {
      const { data, error } = await supabase
        .from('match_messages')
        .select('*')
        .eq('match_key', matchKey)
        .order('created_at', { ascending: true });

      if (error) throw error;
      return (data || []) as MatchMessage[];
    } catch {
      return readMockMessages(matchKey);
    }
  },

  async uploadProofPhoto(file: File): Promise<string> {
    if (IS_MOCK_MODE) {
      return new Promise((resolve) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result as string);
        reader.readAsDataURL(file);
      });
    }

    try {
      const ext = file.name.split('.').pop() || 'jpg';
      const filePath = `chat-proofs/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
      const { error } = await supabase.storage.from('pet-images').upload(filePath, file);
      if (error) throw error;
      const { data } = supabase.storage.from('pet-images').getPublicUrl(filePath);
      return data.publicUrl;
    } catch {
      return new Promise((resolve) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result as string);
        reader.readAsDataURL(file);
      });
    }
  },

  async sendMessage(
    matchKey: string,
    senderRole: ChatRole,
    content: string,
    messageType: 'text' | 'photo' | 'validation' = 'text',
    trustStage: TrustStage = 'anonymous'
  ): Promise<{ ok: boolean; error?: string; message?: MatchMessage }> {
    if (messageType === 'text' && trustStage !== 'verified') {
      const blockedReason = detectBlockedContactInfo(content);
      if (blockedReason) {
        return { ok: false, error: blockedReason };
      }
    }

    const newMsg: MatchMessage = {
      id: crypto.randomUUID(),
      match_key: matchKey,
      sender_role: senderRole,
      sender_device_id: getDeviceId(),
      message_type: messageType,
      content: content.trim(),
      created_at: new Date().toISOString(),
    };

    if (IS_MOCK_MODE) {
      appendMockMessage(matchKey, newMsg);
      return { ok: true, message: newMsg };
    }

    try {
      const { data, error } = await supabase
        .from('match_messages')
        .insert([{
          match_key: newMsg.match_key,
          sender_role: newMsg.sender_role,
          sender_device_id: newMsg.sender_device_id,
          message_type: newMsg.message_type,
          content: newMsg.content,
        }])
        .select()
        .single();

      if (error) throw error;
      return { ok: true, message: data as MatchMessage };
    } catch {
      appendMockMessage(matchKey, newMsg);
      return { ok: true, message: newMsg };
    }
  },

  async validateSide(
    matchKey: string,
    role: ChatRole,
    displayName?: string
  ): Promise<MatchSession> {
    const current = await this.getOrCreateSession(matchKey);
    const tutorValidated = role === 'tutor' ? true : current.tutor_validated;
    const heroiValidated = role === 'heroi' ? true : current.heroi_validated;
    const trustStage: TrustStage = tutorValidated && heroiValidated ? 'verified' : 'anonymous';

    const updated: MatchSession = {
      ...current,
      tutor_validated: tutorValidated,
      heroi_validated: heroiValidated,
      trust_stage: trustStage,
      tutor_display_name: role === 'tutor' && displayName ? displayName : current.tutor_display_name,
      heroi_display_name: role === 'heroi' && displayName ? displayName : current.heroi_display_name,
      updated_at: new Date().toISOString(),
    };

    if (IS_MOCK_MODE) {
      const sessions = readMockSessions();
      sessions[matchKey] = updated;
      writeMockSessions(sessions);
    } else {
      try {
        await supabase
          .from('match_sessions')
          .upsert(updated, { onConflict: 'match_key' });
      } catch {
        const sessions = readMockSessions();
        sessions[matchKey] = updated;
        writeMockSessions(sessions);
      }
    }

    const label = role === 'tutor' ? 'Tutor' : 'Herói';
    await this.sendMessage(
      matchKey,
      role,
      trustStage === 'verified'
        ? `✅ ${label} validou! Ambos confirmaram confiança — identificação liberada no chat.`
        : `✅ ${label} validou as informações como confiáveis. Aguardando confirmação do outro lado.`,
      'validation',
      'verified'
    );

    return updated;
  },

  subscribe(
    matchKey: string,
    onMessage: (msg: MatchMessage) => void,
    onSession: (session: MatchSession) => void
  ) {
    if (IS_MOCK_MODE) {
      return () => {};
    }

    const channel = supabase
      .channel(`chat-${matchKey}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'match_messages', filter: `match_key=eq.${matchKey}` },
        (payload: any) => {
          if (payload?.new) onMessage(payload.new as MatchMessage);
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'match_sessions', filter: `match_key=eq.${matchKey}` },
        (payload: any) => {
          if (payload?.new) onSession(payload.new as MatchSession);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  },
};
