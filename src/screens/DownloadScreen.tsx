import React from 'react';
import { Download, Globe, ShieldCheck, ArrowLeft } from 'lucide-react';
import { useAppStore } from '../store/AppStore';

interface Props {
  onOpenWebApp: () => void;
}

export const DownloadScreen: React.FC<Props> = ({ onOpenWebApp }) => {
  const { lang, updateSettings } = useAppStore();
  const isEn = lang === 'en';

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-900 via-slate-800 to-slate-100 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-3xl p-6 sm:p-7 shadow-2xl border border-slate-200 space-y-5">
        <div className="flex items-center justify-between">
          <button
            onClick={onOpenWebApp}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-slate-900 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            {isEn ? 'Back to Web App' : 'Web App သို့ ပြန်သွားမည်'}
          </button>

          <button
            onClick={() => updateSettings({ language: isEn ? 'my' : 'en' })}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold bg-slate-100 hover:bg-amber-50 text-slate-800 border border-slate-200 cursor-pointer"
          >
            <Globe className="w-3.5 h-3.5 text-amber-500" />
            {isEn ? 'မြန်မာ' : 'English'}
          </button>
        </div>

        <div className="flex items-center gap-3.5">
          <div className="w-14 h-14 rounded-2xl bg-amber-500 text-slate-950 flex items-center justify-center shadow-md shrink-0">
            <ShieldCheck className="w-8 h-8" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-slate-900">Vanguard Safety App</h1>
            <p className="text-xs text-slate-500 mt-0.5">
              {isEn
                ? 'Stock, Sales, Landed Cost & Cash Book (Android)'
                : 'ပစ္စည်းလက်ကျန်၊ အရောင်းနှင့် ငွေစာရင်း (Android)'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-900">
            Safety.apk
          </span>
          <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-700">
            v1.0.0
          </span>
          <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-700">
            Android 6.0+
          </span>
          <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-700">
            ~4.2 MB
          </span>
        </div>

        <div className="space-y-2.5">
          <a
            href="/Safety.apk"
            download="Safety.apk"
            className="w-full py-4 px-5 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-base rounded-2xl shadow-md flex items-center justify-center gap-2.5 transition"
          >
            <Download className="w-5 h-5 stroke-[2.5]" />
            <span>{isEn ? 'Download Safety.apk' : 'Safety.apk ဒေါင်းလုဒ်ဆွဲမည်'}</span>
          </a>

          <button
            onClick={onOpenWebApp}
            className="w-full py-3.5 px-5 bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm rounded-2xl transition cursor-pointer"
          >
            {isEn ? 'Open Web App in Browser' : 'Web App ဖြင့် တိုက်ရိုက်အသုံးပြုမည်'}
          </button>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-2">
          <h2 className="font-extrabold text-sm text-slate-900">
            {isEn ? 'How to Install on Android' : 'ဖုန်းတွင် ထည့်သွင်းနည်း (Install လုပ်နည်း)'}
          </h2>
          <ol className="list-decimal pl-5 text-xs text-slate-700 space-y-1.5">
            {isEn ? (
              <>
                <li>
                  Tap the green <strong>Download Safety.apk</strong> button above.
                </li>
                <li>
                  Open the downloaded <strong>Safety.apk</strong> file (if Android asks about
                  Unknown apps, tap <strong>Allow</strong>).
                </li>
                <li>
                  Tap <strong>Install</strong> and start using Vanguard Safety right away.
                </li>
              </>
            ) : (
              <>
                <li>
                  အပေါ်မှ <strong>Safety.apk ဒေါင်းလုဒ်ဆွဲမည်</strong> ခလုတ်ကို နှိပ်ပါ။
                </li>
                <li>
                  ဒေါင်းလုဒ်ပြီးလျှင် <strong>Safety.apk</strong> ဖိုင်ကို နှိပ်ဖွင့်ပါ (Unknown
                  apps ခွင့်ပြုချက်တောင်းပါက <strong>Allow / ခွင့်ပြုမည်</strong> နှိပ်ပါ)။
                </li>
                <li>
                  <strong>Install</strong> နှိပ်ပြီး Vanguard Safety App ကို ချက်ချင်း စတင်အသုံးပြုနိုင်ပါပြီ။
                </li>
              </>
            )}
          </ol>
        </div>
      </div>
    </div>
  );
};
