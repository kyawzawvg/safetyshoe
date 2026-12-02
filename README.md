# MYSafety Stock & Business App (Web + Android APK)

MYSafety / Vanguard Safety Shoes အတွက် Odoo Workflow Blueprint + လက်ရှိ Vanguard Excel ဖိုင်တို့ကို ပေါင်းစပ်တည်ဆောက်ထားသော **Web App + Android APK** စနစ်ဖြစ်ပါသည်။

## အဓိက စည်းမျဉ်းများ (Built-in Rules)
- **Landed Cost (Gain / Loss လုံးဝမပါ):** `ပစ္စည်းဝယ်ဈေး (MMK) + သယ်ယူ/အခြားစရိတ် (MMK) = စုစုပေါင်း ကုန်ကျစရိတ် ÷ အရေအတွက် = ၁ ရံ ကျသင့်ဈေး`
- **Setting တွင် Rounding Rule ရွေးနိုင်သည်:**
  - `ရာဂဏန်းတင် (Round Up 100 — Excel ပုံစံ)` ဥပမာ `33,004.26 → 33,100 Ks`
  - `ဒသမ ၂ လုံး အတိအကျ (Exact .00 — Odoo ပုံစံ)` ဥပမာ `58,527.13 Ks`
  - `ကိန်းပြည့် အနီးစပ်ဆုံး (Nearest Whole Ks)`
- **Accounting စကားလုံးများ လုံးဝမပါ:** Debit, Credit, Journal Entry, Ledger, Reconciliation မပြဘဲ နေ့စဉ်သုံး စကားလုံးများဖြင့်သာ ဒီဇိုင်းဆွဲထားပါသည်။
- **Staging Mode + Supabase Cloud Ready:** Vanguard Excel 1st–9th Batch၊ ဂိုဒေါင် (Dagon Sait Kan & Ahlone) လက်ကျန် 1,524 ရံ၊ ငွေစာရင်း Cash Book နှင့် Odoo Batch-36 / UNDP RFQ များကို Staging Data အဖြစ် တစ်ခါတည်း ထည့်သွင်းထားပါသည်။

## စတင်အသုံးပြုနည်း

### 1. Web App ဖွင့်ရန်
```bash
npm install
npm run dev
```

### 2. Supabase Cloud ချိတ်ဆက်ရန်
1. Supabase Dashboard → **SQL Editor** တွင် `supabase/schema.sql` ကို Copy & Run လုပ်ပါ။
2. App ထဲရှိ **ဆက်တင် (Settings) → Supabase Cloud ချိတ်ဆက်မှု** တွင် `Project URL` နှင့် `Anon Public Key` ထည့်ပြီး **Test** နှိပ်ပါ။
3. **"Staging Data များ Supabase သို့ ပို့မည်"** ခလုတ်ကို နှိပ်၍ Excel Staging Data အားလုံးကို Cloud ထဲသို့ ၁ ချက်တည်းဖြင့် ထည့်သွင်းနိုင်ပါသည်။

### 3. Android APK ထုတ်ရန် & Download Page
- **Web Download Page:** `https://safetyshoe.onrender.com/download` (`Safety.apk` တိုက်ရိုက်ဒေါင်းလုဒ်ဆွဲနိုင်သည်)
```bash
npm run android:apk
```
ထွက်ရှိလာမည့် APK ဖိုင်: `Safety.apk` (နှင့် `download-assets/Safety.apk`)
