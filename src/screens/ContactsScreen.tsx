import React, { useState } from 'react';
import {
  Phone,
  Plus,
  Search,
  Users,
  Briefcase,
  CheckCircle2,
  Clock,
  MapPin,
  X,
} from 'lucide-react';
import { ContactChannel, ContactType, RfqInstallationStatus } from '../types';
import { useAppStore } from '../store/AppStore';
import { formatMmk, todayIso } from '../lib/calculations';

const RFQ_STATUS_LABELS: Record<RfqInstallationStatus, { label: string; color: string }> = {
  quoting: { label: 'ဈေးတွက်ဆဲ', color: 'bg-slate-200 text-slate-800' },
  submitted: { label: 'တင်သွင်းပြီး', color: 'bg-blue-100 text-blue-800' },
  awarded: { label: 'တင်ဒါအောင်ပြီး', color: 'bg-emerald-100 text-emerald-800' },
  site_survey: { label: 'Site စစ်ဆေးဆဲ', color: 'bg-amber-100 text-amber-800' },
  installing: { label: 'တပ်ဆင်နေဆဲ', color: 'bg-purple-100 text-purple-800' },
  handed_over: { label: 'လွှဲပြောင်းပြီး', color: 'bg-emerald-600 text-white' },
  lost: { label: 'မရရှိပါ', color: 'bg-rose-100 text-rose-700' },
};

export const ContactsScreen: React.FC = () => {
  const { state, addContact, addRfqProject, updateRfqProject } = useAppStore();
  const [tab, setTab] = useState<'contacts' | 'rfq'>('contacts');
  const [search, setSearch] = useState('');

  // New Contact modal
  const [contactOpen, setContactOpen] = useState(false);
  const [cName, setCName] = useState('');
  const [cPhone, setCPhone] = useState('');
  const [cType, setCType] = useState<ContactType>('customer');
  const [cChannel, setCChannel] = useState<ContactChannel>('wholesale');
  const [cAddress, setCAddress] = useState('');
  const [cNotes, setCNotes] = useState('');

  // New RFQ modal
  const [rfqOpen, setRfqOpen] = useState(false);
  const [rQuoteNo, setRQuoteNo] = useState('QO26120001');
  const [rRef, setRRef] = useState('');
  const [rCustomer, setRCustomer] = useState('UNDP Myanmar');
  const [rSite, setRSite] = useState('Yangon');
  const [rDeadline, setRDeadline] = useState(todayIso());
  const [rScope, setRScope] = useState('');
  const [rAmount, setRAmount] = useState('');

  const filteredContacts = state.contacts.filter((c) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return c.name.toLowerCase().includes(q) || c.phone.includes(q);
  });

  const handleAddContact = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cName.trim()) return;
    addContact({
      name: cName.trim(),
      phone: cPhone.trim(),
      contactType: cType,
      channel: cChannel,
      address: cAddress.trim(),
      defaultCreditDays: 7,
      notes: cNotes.trim(),
    });
    setContactOpen(false);
    setCName('');
    setCPhone('');
    setCAddress('');
    setCNotes('');
  };

  const handleAddRfq = (e: React.FormEvent) => {
    e.preventDefault();
    addRfqProject({
      rfqRef: rRef.trim() || rQuoteNo,
      quoteNo: rQuoteNo.trim(),
      customerName: rCustomer.trim(),
      revisionNo: 1,
      deadline: rDeadline,
      deliverySite: rSite.trim(),
      scopeSummary: rScope.trim(),
      annexReady: false,
      datasheetReady: false,
      warrantyTerms: '1 Year Warranty',
      installationStatus: 'quoting',
      estimatedAmountMmk: Number(rAmount) || 0,
      notes: '',
    });
    setRfqOpen(false);
    setRRef('');
    setRScope('');
    setRAmount('');
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex bg-white p-1 rounded-xl border border-slate-200">
          <button
            onClick={() => setTab('contacts')}
            className={`px-4 py-2 rounded-lg text-sm font-bold flex items-center gap-1.5 cursor-pointer ${
              tab === 'contacts'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Users className="w-4 h-4" /> ဖောက်သည် / ရောင်းသူ
          </button>
          <button
            onClick={() => setTab('rfq')}
            className={`px-4 py-2 rounded-lg text-sm font-bold flex items-center gap-1.5 cursor-pointer ${
              tab === 'rfq'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Briefcase className="w-4 h-4" /> B2B တင်ဒါ (RFQ & တပ်ဆင်မှု)
          </button>
        </div>

        {tab === 'contacts' ? (
          <button
            onClick={() => setContactOpen(true)}
            className="px-4 py-2.5 bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-sm rounded-xl flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" /> အသစ်ထည့်မည်
          </button>
        ) : (
          <button
            onClick={() => setRfqOpen(true)}
            className="px-4 py-2.5 bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-sm rounded-xl flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" /> တင်ဒါ (RFQ) အသစ်ထည့်
          </button>
        )}
      </div>

      {tab === 'contacts' ? (
        <>
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="အမည် သို့မဟုတ် ဖုန်းနံပါတ် ရှာရန်..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full h-11 pl-10 pr-4 bg-white rounded-xl border border-slate-200 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {filteredContacts.map((c) => {
              const custSales = state.sales.filter(
                (s) => s.customerId === c.id && s.docType === 'sale'
              );
              const totalBought = custSales.reduce((s, x) => s + x.totalSaleMmk, 0);
              const totalUnpaid = custSales.reduce((s, x) => s + x.unpaidMmk, 0);

              return (
                <div
                  key={c.id}
                  className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs flex flex-col justify-between gap-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-bold text-slate-900">{c.name}</div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {c.contactType === 'supplier' ? 'ရောင်းသူ (Supplier)' : 'ဖောက်သည် (Customer)'}{' '}
                        {c.address ? `• ${c.address}` : ''}
                      </div>
                    </div>
                    {c.phone && (
                      <a
                        href={`tel:${c.phone}`}
                        className="px-3 py-1.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-xl text-xs font-bold flex items-center gap-1 shrink-0"
                      >
                        <Phone className="w-3.5 h-3.5" /> {c.phone}
                      </a>
                    )}
                  </div>

                  {c.contactType !== 'supplier' && (
                    <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
                      <span className="text-slate-600 mm-num">
                        ဝယ်ဖူးငွေ: <strong className="text-slate-900">{formatMmk(totalBought)}</strong>
                      </span>
                      {totalUnpaid > 0 ? (
                        <span className="font-bold text-rose-600 mm-num">
                          ရရန်ကျန်: {formatMmk(totalUnpaid)}
                        </span>
                      ) : (
                        <span className="text-emerald-700 font-semibold">အကြွေးကင်း</span>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </>
      ) : (
        /* B2B RFQ & Site Installation Projects (Odoo W02) */
        <div className="space-y-3">
          {state.rfqProjects.map((r) => {
            const st = RFQ_STATUS_LABELS[r.installationStatus];
            return (
              <div
                key={r.id}
                className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-extrabold text-base text-slate-900">
                        {r.customerName}
                      </span>
                      <span className="text-xs font-mono bg-slate-100 text-slate-800 px-2 py-0.5 rounded-md font-bold">
                        {r.quoteNo} (Rev {r.revisionNo})
                      </span>
                      <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${st.color}`}>
                        {st.label}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 mt-1 flex flex-wrap items-center gap-3">
                      <span className="flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-amber-500" /> {r.deliverySite}
                      </span>
                      <span className="flex items-center gap-1 mm-num">
                        <Clock className="w-3.5 h-3.5 text-slate-400" /> Deadline: {r.deadline}
                      </span>
                    </div>
                  </div>

                  <div className="text-right">
                    <div className="text-xs text-slate-500">ခန့်မှန်းတန်ဖိုး</div>
                    <div className="font-extrabold text-base text-slate-900 mm-num">
                      {formatMmk(r.estimatedAmountMmk)}
                    </div>
                  </div>
                </div>

                <p className="text-xs text-slate-700 bg-slate-50 p-3 rounded-xl border border-slate-200">
                  {r.scopeSummary}
                </p>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      onClick={() => updateRfqProject(r.id, { annexReady: !r.annexReady })}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 border cursor-pointer ${
                        r.annexReady
                          ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                          : 'bg-amber-50 border-amber-300 text-amber-800'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Annex 4: {r.annexReady ? 'ပြည့်စုံပြီး' : 'ကျန်သေးသည်'}
                    </button>
                    <button
                      onClick={() =>
                        updateRfqProject(r.id, { datasheetReady: !r.datasheetReady })
                      }
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 border cursor-pointer ${
                        r.datasheetReady
                          ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                          : 'bg-amber-50 border-amber-300 text-amber-800'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Datasheet: {r.datasheetReady ? 'ပြည့်စုံပြီး' : 'ကျန်သေးသည်'}
                    </button>
                  </div>

                  <select
                    value={r.installationStatus}
                    onChange={(e) =>
                      updateRfqProject(r.id, {
                        installationStatus: e.target.value as RfqInstallationStatus,
                      })
                    }
                    className="h-9 px-3 rounded-xl border border-slate-300 text-xs font-bold bg-white"
                  >
                    {Object.entries(RFQ_STATUS_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        အခြေအနေ: {v.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add Contact Modal */}
      {contactOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={handleAddContact}
            className="bg-white w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl p-5 space-y-3.5 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-bold text-lg text-slate-900">ဖောက်သည် / ရောင်းသူ အသစ်ထည့်</h3>
              <button
                type="button"
                onClick={() => setContactOpen(false)}
                className="p-1.5 rounded-lg bg-slate-100 text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">အမည်</label>
              <input
                type="text"
                required
                value={cName}
                onChange={(e) => setCName(e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">ဖုန်းနံပါတ်</label>
                <input
                  type="text"
                  value={cPhone}
                  onChange={(e) => setCPhone(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">အမျိုးအစား</label>
                <select
                  value={cType}
                  onChange={(e) => setCType(e.target.value as ContactType)}
                  className="w-full h-11 px-3 rounded-xl border border-slate-300 text-sm bg-white"
                >
                  <option value="customer">ဖောက်သည်</option>
                  <option value="supplier">ရောင်းသူ (Supplier)</option>
                  <option value="both">နှစ်မျိုးလုံး</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">လိပ်စာ</label>
              <input
                type="text"
                value={cAddress}
                onChange={(e) => setCAddress(e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">မှတ်ချက်</label>
              <input
                type="text"
                value={cNotes}
                onChange={(e) => setCNotes(e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <button
              type="submit"
              className="w-full py-3.5 bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold rounded-xl cursor-pointer"
            >
              သိမ်းဆည်းမည်
            </button>
          </form>
        </div>
      )}

      {/* Add RFQ Modal */}
      {rfqOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={handleAddRfq}
            className="bg-white w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl p-5 space-y-3.5 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-bold text-lg text-slate-900">B2B တင်ဒါ (RFQ) အသစ်ထည့်</h3>
              <button
                type="button"
                onClick={() => setRfqOpen(false)}
                className="p-1.5 rounded-lg bg-slate-100 text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Quote No</label>
                <input
                  type="text"
                  required
                  value={rQuoteNo}
                  onChange={(e) => setRQuoteNo(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl border border-slate-300 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Deadline</label>
                <input
                  type="date"
                  value={rDeadline}
                  onChange={(e) => setRDeadline(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl border border-slate-300 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">အဖွဲ့အစည်း / ဖောက်သည်</label>
              <input
                type="text"
                required
                value={rCustomer}
                onChange={(e) => setRCustomer(e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">ပို့ဆောင်/တပ်ဆင်နေရာ</label>
                <input
                  type="text"
                  required
                  value={rSite}
                  onChange={(e) => setRSite(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">ခန့်မှန်းတန်ဖိုး (MMK)</label>
                <input
                  type="number"
                  value={rAmount}
                  onChange={(e) => setRAmount(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl border border-slate-300 text-sm font-bold mm-num"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">ပစ္စည်းနှင့် တပ်ဆင်မှုအသေးစိတ်</label>
              <textarea
                rows={3}
                required
                value={rScope}
                onChange={(e) => setRScope(e.target.value)}
                className="w-full p-3 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <button
              type="submit"
              className="w-full py-3.5 bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold rounded-xl cursor-pointer"
            >
              RFQ မှတ်တမ်းတင်မည်
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
