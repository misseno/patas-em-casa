import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Mail, Lock, Heart, Loader2, AlertCircle } from "lucide-react";
import { AuthService } from "../lib/AuthService";

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLoginSuccess: (user: any) => void;
  onGuestSuccess: () => void;
}

type AuthTab = "login" | "register";

const overlayVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1 },
};

const modalVariants: any = {
  hidden: { opacity: 0, scale: 0.94, y: 24 },
  visible: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: { duration: 0.35, ease: [0.16, 1, 0.3, 1] },
  },
  exit: {
    opacity: 0,
    scale: 0.94,
    y: 24,
    transition: { duration: 0.2, ease: "easeIn" },
  },
};

export function AuthModal({ isOpen, onClose, onLoginSuccess, onGuestSuccess }: AuthModalProps) {
  const [tab, setTab] = useState<AuthTab>("login");
  const [loading, setLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [regName, setRegName] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regConfirm, setRegConfirm] = useState("");
  const [hasConsented, setHasConsented] = useState(true);

  const handleGoogleLogin = async () => {
    setAuthError(null);
    setLoading(true);
    try {
      const { error } = await AuthService.signInWithGoogle();
      if (error) throw error;
      // O Supabase redireciona para o Google e retorna para window.location.origin.
    } catch (err: any) {
      const msg = String(err?.message || "");
      if (/provider is not enabled/i.test(msg)) {
        setAuthError("O provedor Google ainda precisa ser ativado no painel do Supabase (Authentication → Providers → Google).");
      } else if (/failed to fetch|network/i.test(msg)) {
        setAuthError("Não foi possível conectar ao servidor de login agora. Você pode continuar como visitante sem perder nada.");
      } else {
        setAuthError(msg || "Não foi possível entrar com o Google agora.");
      }
      setLoading(false);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (!hasConsented) {
      setAuthError("Autorize o uso dos dados para proteção animal antes de continuar.");
      return;
    }
    setLoading(true);
    try {
      const { data, error } = await AuthService.signInWithEmail(loginEmail, loginPassword);
      if (error) throw error;
      const u = data?.user;
      if (u) {
        onLoginSuccess({
          id: u.id,
          full_name: u.user_metadata?.full_name || u.email?.split("@")[0] || "Tutor",
          email: u.email,
          avatar_url: u.user_metadata?.avatar_url,
        });
      }
    } catch (err: any) {
      setAuthError(err?.message || "E-mail ou senha inválidos.");
    } finally {
      setLoading(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (!hasConsented) {
      setAuthError("Autorize o uso dos dados para proteção animal antes de criar sua conta.");
      return;
    }
    if (regPassword !== regConfirm) {
      setAuthError("As senhas não coincidem.");
      return;
    }
    setLoading(true);
    try {
      const { data, error } = await AuthService.signUpWithEmail(regEmail, regPassword, regName);
      if (error) throw error;
      const u = data?.user;
      if (u) {
        onLoginSuccess({
          id: u.id,
          full_name: regName || u.email?.split("@")[0] || "Tutor",
          email: u.email,
        });
      }
    } catch (err: any) {
      setAuthError(err?.message || "Não foi possível criar sua conta agora.");
    } finally {
      setLoading(false);
    }
  };

  const switchTab = (newTab: AuthTab) => {
    if (loading) return;
    setAuthError(null);
    setTab(newTab);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            variants={overlayVariants}
            initial="hidden"
            animate="visible"
            exit="hidden"
            onClick={!loading ? onClose : undefined}
            className="fixed inset-0 z-[260] bg-black/45 backdrop-blur-sm"
          />

          <motion.div
            variants={modalVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            className="fixed inset-0 z-[270] flex items-center justify-center px-4"
          >
            <div className="relative w-full max-w-md max-h-[90vh] bg-[#F2F0E9] rounded-[2.5rem] shadow-2xl flex flex-col overflow-hidden">
              <div className="flex-1 overflow-y-auto">
                <div className="relative bg-gradient-to-br from-[#CC5833]/10 to-[#CC5833]/5 px-8 pt-8 pb-6 border-b border-black/5">
                  {!loading && (
                    <button
                      onClick={onClose}
                      aria-label="Fechar"
                      className="absolute top-5 right-5 w-9 h-9 flex items-center justify-center rounded-full bg-black/5 hover:bg-black/10 transition-colors"
                    >
                      <X className="w-4 h-4 opacity-50" />
                    </button>
                  )}
                  <div className="flex items-center gap-2 mb-3">
                    <Heart className="w-5 h-5 text-[#CC5833]" fill="currentColor" />
                    <span className="font-bold text-[#2E4036] tracking-tight">Patas em Casa</span>
                  </div>
                  <h2 className="text-2xl font-black text-[#2E4036] tracking-tight">
                    Entre rápido com 1 toque
                  </h2>
                  <p className="text-xs text-stone-600 mt-1">
                    Salve seus alertas e acompanhe matches de qualquer aparelho.
                  </p>
                </div>

                <div className="px-8 py-6 space-y-5">
                  {/* BOTÃO PRINCIPAL: LOGIN COM GOOGLE (1 TOQUE) */}
                  <button
                    type="button"
                    disabled={loading}
                    onClick={handleGoogleLogin}
                    className="w-full py-4 px-5 rounded-2xl bg-white hover:bg-stone-50 border border-black/10 shadow-md text-[#1A1A1A] font-black text-sm flex items-center justify-center gap-3 active:scale-[0.98] transition-all disabled:opacity-60"
                  >
                    {loading ? (
                      <Loader2 className="w-5 h-5 animate-spin text-[#CC5833]" />
                    ) : (
                      <svg className="w-5 h-5" viewBox="0 0 24 24" aria-hidden="true">
                        <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z" />
                        <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z" />
                        <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z" />
                        <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z" />
                      </svg>
                    )}
                    <span>Continuar com Google</span>
                  </button>

                  {authError && (
                    <div className="flex items-start gap-2 bg-red-50 border border-red-200 text-red-700 text-xs font-medium px-4 py-3 rounded-2xl">
                      <AlertCircle size={16} className="shrink-0 mt-0.5" />
                      <span>{authError}</span>
                    </div>
                  )}

                  <div className="flex items-center gap-3">
                    <div className="flex-1 h-px bg-black/10" />
                    <span className="text-[11px] font-bold uppercase tracking-widest text-stone-400">ou use seu e-mail</span>
                    <div className="flex-1 h-px bg-black/10" />
                  </div>

                  <div className="flex rounded-xl bg-black/5 p-1 gap-1">
                    {(["login", "register"] as AuthTab[]).map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => switchTab(t)}
                        className={`flex-1 py-2 rounded-lg text-xs font-bold transition-all ${
                          tab === t ? "bg-white text-[#2E4036] shadow-sm" : "opacity-50"
                        }`}
                      >
                        {t === "login" ? "Entrar" : "Criar Conta"}
                      </button>
                    ))}
                  </div>

                  {tab === "login" ? (
                    <form onSubmit={handleLoginSubmit} className="flex flex-col gap-3">
                      <div className="relative">
                        <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 opacity-30" />
                        <input
                          type="email"
                          value={loginEmail}
                          onChange={(e) => setLoginEmail(e.target.value)}
                          required
                          className="w-full pl-10 pr-4 py-3 rounded-xl bg-white border border-black/5 text-sm outline-none"
                          placeholder="seu@email.com"
                        />
                      </div>
                      <div className="relative">
                        <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 opacity-30" />
                        <input
                          type="password"
                          value={loginPassword}
                          onChange={(e) => setLoginPassword(e.target.value)}
                          required
                          className="w-full pl-10 pr-4 py-3 rounded-xl bg-white border border-black/5 text-sm outline-none"
                          placeholder="Sua senha"
                        />
                      </div>
                      <PrivacyCheckbox checked={hasConsented} onChange={setHasConsented} />
                      <button
                        type="submit"
                        disabled={loading}
                        className="w-full py-3.5 rounded-xl bg-[#2E4036] text-white font-bold text-sm shadow-md disabled:opacity-50"
                      >
                        Entrar com e-mail
                      </button>
                    </form>
                  ) : (
                    <form onSubmit={handleRegisterSubmit} className="flex flex-col gap-3">
                      <input
                        value={regName}
                        onChange={(e) => setRegName(e.target.value)}
                        required
                        placeholder="Seu nome"
                        className="w-full px-4 py-3 rounded-xl bg-white border border-black/5 text-sm outline-none"
                      />
                      <input
                        type="email"
                        value={regEmail}
                        onChange={(e) => setRegEmail(e.target.value)}
                        required
                        placeholder="seu@email.com"
                        className="w-full px-4 py-3 rounded-xl bg-white border border-black/5 text-sm outline-none"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="password"
                          value={regPassword}
                          onChange={(e) => setRegPassword(e.target.value)}
                          required
                          placeholder="Senha (6+)"
                          minLength={6}
                          className="px-3.5 py-3 rounded-xl bg-white border border-black/5 text-sm outline-none"
                        />
                        <input
                          type="password"
                          value={regConfirm}
                          onChange={(e) => setRegConfirm(e.target.value)}
                          required
                          placeholder="Repetir senha"
                          className="px-3.5 py-3 rounded-xl bg-white border border-black/5 text-sm outline-none"
                        />
                      </div>
                      <PrivacyCheckbox checked={hasConsented} onChange={setHasConsented} />
                      <button
                        type="submit"
                        disabled={loading}
                        className="w-full py-3.5 rounded-xl bg-[#CC5833] text-white font-bold text-sm shadow-md disabled:opacity-50"
                      >
                        Criar minha conta
                      </button>
                    </form>
                  )}

                  <button
                    type="button"
                    onClick={onGuestSuccess}
                    className="w-full py-3 rounded-xl border-2 border-dashed border-[#2E4036]/15 text-xs font-bold text-[#2E4036] hover:bg-white/60 transition"
                  >
                    Continuar sem conta (Visitante)
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

function PrivacyCheckbox({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-start gap-2.5 p-3 bg-white rounded-xl border border-black/5 cursor-pointer">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="w-4 h-4 mt-0.5 rounded border-gray-300 text-[#CC5833]"
      />
      <span className="text-[11px] text-[#2E4036]/70 leading-relaxed text-left">
        Autorizo o uso dos meus dados apenas para proteção animal e reencontro, conforme a política do <strong className="text-[#CC5833]">Patas em Casa</strong>.
      </span>
    </label>
  );
}
