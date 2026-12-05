import React, { useState } from 'react';
import { Lock, User, Eye, EyeOff, Globe, Smartphone } from 'lucide-react';
import { useAppStore } from '../store/AppStore';
import { VanguardShieldIcon } from '../components/VanguardLogo';

export const LoginScreen: React.FC = () => {
  const { lang, t, login, updateSettings } = useAppStore();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const isNativeApp = Boolean(
    (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } })
      .Capacitor?.isNativePlatform?.()
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    const res = await login(identifier, password);
    setBusy(false);
    if (!res.ok) {
      setError(res.message);
    }
  };

  return (
    <div className="min-h-[100dvh] bg-[#10203D] flex flex-col items-center justify-center p-4 relative overflow-hidden">
      {/* Subtle ambient glow */}
      <div className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full bg-[#1E5AA8]/30 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 -left-24 w-72 h-72 rounded-full bg-[#8EB6DB]/20 blur-3xl" />

      {/* Top right language switcher */}
      <div
        className="absolute"
        style={{
          top: 'calc(1rem + var(--safe-top))',
          right: 'calc(1rem + var(--safe-right))',
        }}
      >
        <button
          type="button"
          onClick={() => updateSettings({ language: lang === 'my' ? 'en' : 'my' })}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold bg-[#182E54] text-blue-100 border border-[#2D4B80] hover:border-blue-400 transition cursor-pointer"
        >
          <Globe className="w-3.5 h-3.5 text-blue-300" />
          <span>{lang === 'my' ? 'EN' : 'မြန်မာ'}</span>
        </button>
      </div>

      <div className="w-full max-w-sm bg-white rounded-3xl shadow-2xl p-6 sm:p-7 space-y-6 relative z-10 border border-blue-100">
        <div className="text-center space-y-2">
          <div className="flex items-center justify-center gap-2.5">
            <VanguardShieldIcon className="w-12 h-14 drop-shadow-sm" />
            <div className="text-left leading-tight">
              <div className="text-2xl font-normal tracking-[0.18em] text-slate-700">VANGUARD</div>
              <div className="text-[10px] font-bold tracking-[0.22em] text-[#55689F]">SAFETY PRIORITY</div>
            </div>
          </div>
          <p className="text-xs text-slate-500 leading-relaxed pt-1">{t('login_sub')}</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              {t('login_user_lbl')}
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                autoComplete="username"
                required
                placeholder={t('login_user_ph')}
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                className="w-full h-11 pl-10 pr-3 rounded-xl border border-slate-300 text-sm font-semibold text-slate-900 focus:outline-none focus:border-[#1E5AA8]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              {t('login_pass_lbl')}
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type={showPass ? 'text' : 'password'}
                autoComplete="current-password"
                required
                placeholder={t('login_pass_ph')}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full h-11 pl-10 pr-10 rounded-xl border border-slate-300 text-sm font-semibold text-slate-900 focus:outline-none focus:border-[#1E5AA8]"
              />
              <button
                type="button"
                onClick={() => setShowPass((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                aria-label="Toggle password visibility"
              >
                {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full h-12 rounded-xl bg-[#1E5AA8] hover:bg-[#17488A] text-white font-extrabold text-sm shadow-sm transition cursor-pointer disabled:opacity-50"
          >
            {busy ? t('login_loading') : t('login_btn')}
          </button>
        </form>

        {!isNativeApp && (
          <div className="pt-2 border-t border-slate-100 text-center">
            <a
              href="/download"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 hover:text-emerald-900"
            >
              <Smartphone className="w-3.5 h-3.5" />
              {t('download_apk_short')}
            </a>
          </div>
        )}
      </div>
    </div>
  );
};
