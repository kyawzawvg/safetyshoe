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
import { RFQ_STATUS_I18N } from '../i18n/translations';
import { useBackHandler } from '../lib/backNavigation';

const RFQ_STATUS_COLORS: Record<RfqInstallationStatus, string> = {
  quoting: 'bg-slate-200 text-slate-800',
  submitted: 'bg-blue-100 text-blue-800',
  awarded: 'bg-emerald-100 text-emerald-800',
  site_survey: 'bg-amber-100 text-amber-800',
  installing: 'bg-purple-100 text-purple-800',
  handed_over: 'bg-emerald-600 text-white',
  lost: 'bg-rose-100 text-rose-700',
};

export const ContactsScreen: React.FC = () => {
  const { state, lang, t, addContact, addRfqProject, updateRfqProject } = useAppStore();
  const rfqStatusLabels = RFQ_STATUS_I18N[lang];

  const [tab, setTab] = useState<'contacts' | 'rfq'>('contacts');
  const [search, setSearch] = useState('');

  const [contactOpen, setContactOpen] = useState(false);
  const [cName, setCName] = useState('');
  const [cPhone, setCPhone] = useState('');
  const [cType, setCType] = useState<ContactType>('customer');
  const [cChannel] = useState<ContactChannel>('wholesale');
  const [cAddress, setCAddress] = useState('');
  const [cNotes, setCNotes] = useState('');

  const [rfqOpen, setRfqOpen] = useState(false);
  const [rQuoteNo, setRQuoteNo] = useState('QO-VGD-2612');
  const [rRef, setRRef] = useState('');
  const [rCustomer, setRCustomer] = useState('Max Energy');
  const [rSite, setRSite] = useState('Yangon');
  const [rDeadline, setRDeadline] = useState(todayIso());
  const [rScope, setRScope] = useState('');
  const [rAmount, setRAmount] = useState('');

  useBackHandler(contactOpen, () => setContactOpen(false));
  useBackHandler(rfqOpen, () => setRfqOpen(false));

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
            <Users className="w-4 h-4" /> {t('tab_contacts')}
          </button>
          <button
            onClick={() => setTab('rfq')}
            className={`px-4 py-2 rounded-lg text-sm font-bold flex items-center gap-1.5 cursor-pointer ${
              tab === 'rfq'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Briefcase className="w-4 h-4" /> {t('tab_rfq')}
          </button>
        </div>

        {tab === 'contacts' ? (
          <button
            onClick={() => setContactOpen(true)}
            className="px-4 py-2.5 bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-sm rounded-xl flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" /> {t('btn_add_new')}
          </button>
        ) : (
          <button
            onClick={() => setRfqOpen(true)}
            className="px-4 py-2.5 bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-sm rounded-xl flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" /> {t('btn_add_rfq')}
          </button>
        )}
      </div>

      {tab === 'contacts' ? (
        <>
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder={t('search_contact_ph')}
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
                        {c.contactType === 'supplier'
                          ? t('type_supplier')
                          : c.contactType === 'both'
                          ? t('type_both')
                          : t('type_customer')}{' '}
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
                        {t('total_bought_lbl')}{' '}
                        <strong className="text-slate-900">{formatMmk(totalBought)}</strong>
                      </span>
                      {totalUnpaid > 0 ? (
                        <span className="font-bold text-rose-600 mm-num">
                          {t('unpaid_lbl')} {formatMmk(totalUnpaid)}
                        </span>
                      ) : (
                        <span className="text-emerald-700 font-semibold">{t('no_debt_lbl')}</span>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </>
      ) : (
        <div className="space-y-3">
          {state.rfqProjects.map((r) => {
            const stColor = RFQ_STATUS_COLORS[r.installationStatus];
            const stLabel = rfqStatusLabels[r.installationStatus];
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
                      <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${stColor}`}>
                        {stLabel}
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
                    <div className="text-xs text-slate-500">{t('est_value_lbl')}</div>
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
                      Annex 4: {r.annexReady ? t('ready_lbl') : t('pending_lbl')}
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
                      Datasheet: {r.datasheetReady ? t('ready_lbl') : t('pending_lbl')}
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
                    {Object.entries(rfqStatusLabels).map(([k, lbl]) => (
                      <option key={k} value={k}>
                        {t('status_prefix')} {lbl}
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
              <h3 className="font-bold text-lg text-slate-900">{t('modal_add_contact')}</h3>
              <button
                type="button"
                onClick={() => setContactOpen(false)}
                className="p-1.5 rounded-lg bg-slate-100 text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                {t('name_lbl')}
              </label>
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
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  {t('phone_lbl')}
                </label>
                <input
                  type="text"
                  value={cPhone}
                  onChange={(e) => setCPhone(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  {t('category_lbl')}
                </label>
                <select
                  value={cType}
                  onChange={(e) => setCType(e.target.value as ContactType)}
                  className="w-full h-11 px-3 rounded-xl border border-slate-300 text-sm bg-white"
                >
                  <option value="customer">{t('type_customer')}</option>
                  <option value="supplier">{t('type_supplier')}</option>
                  <option value="both">{t('type_both')}</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                {t('address_lbl')}
              </label>
              <input
                type="text"
                value={cAddress}
                onChange={(e) => setCAddress(e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">{t('notes')}</label>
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
              {t('save')}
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
              <h3 className="font-bold text-lg text-slate-900">{t('modal_add_rfq')}</h3>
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
              <label className="block text-xs font-bold text-slate-600 mb-1">
                {t('org_customer_lbl')}
              </label>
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
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  {t('delivery_site_lbl')}
                </label>
                <input
                  type="text"
                  required
                  value={rSite}
                  onChange={(e) => setRSite(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  {t('est_mmk_lbl')}
                </label>
                <input
                  type="number"
                  value={rAmount}
                  onChange={(e) => setRAmount(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl border border-slate-300 text-sm font-bold mm-num"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                {t('scope_lbl')}
              </label>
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
              {t('save_rfq_btn')}
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
