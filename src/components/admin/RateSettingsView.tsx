import React, { useEffect, useState } from 'react';
import { Info, Save } from 'lucide-react';
import { GlobalSettings, PeriodMode } from '../../types/domain';
import { updateGlobalSettings } from '../../services/firestoreService';
import { formatBengaliDateTime, formatTaka } from '../../utils/bengali';

interface RateSettingsViewProps {
  settings: GlobalSettings;
  adminUid: string;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

export const RateSettingsView: React.FC<RateSettingsViewProps> = ({
  settings,
  adminUid,
  onNotify,
}) => {
  const [tglRate, setTglRate] = useState(String(settings.tglRate));
  const [longFormRate, setLongFormRate] = useState(String(settings.longFormRate));
  const [periodMode, setPeriodMode] = useState<PeriodMode>(settings.defaultPeriodMode);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setTglRate(String(settings.tglRate));
    setLongFormRate(String(settings.longFormRate));
    setPeriodMode(settings.defaultPeriodMode);
  }, [settings]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const tgl = Number(tglRate);
    const lf = Number(longFormRate);
    if (!Number.isFinite(tgl) || tgl < 0 || !Number.isFinite(lf) || lf < 0) {
      onNotify('error', 'Please enter valid payment rates (0 or higher).');
      return;
    }

    setSaving(true);
    try {
      await updateGlobalSettings({
        tglRate: tgl,
        longFormRate: lf,
        defaultPeriodMode: periodMode,
        updatedBy: adminUid,
      });
      onNotify('success', 'Payment rate settings saved successfully.');
    } catch {
      onNotify('error', 'Failed to save rate settings.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="bg-[#111827] border border-slate-800 rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="space-y-1 border-b border-slate-800 pb-4">
          <h2 className="text-xl font-bold text-slate-100">Video Payment Rate Settings</h2>
          <p className="text-sm text-slate-400">
            Configure default TK rates for future video submissions.
          </p>
        </div>

        <div className="flex items-start gap-3 p-4 rounded-xl bg-blue-600/10 border border-blue-500/30 text-sm text-blue-200">
          <Info className="w-5 h-5 text-blue-400 shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            Important: Changing default rates here will NOT alter previously submitted videos. Historical submissions preserve the exact TK amount recorded at submission time.
          </p>
        </div>

        <form onSubmit={handleSave} className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="rate-tgl" className="block text-sm font-medium text-slate-200">
                TGL / Reel Rate (TK)
              </label>
              <input
                id="rate-tgl"
                type="number"
                min={0}
                step={100}
                value={tglRate}
                onChange={(e) => setTglRate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B1120] border border-slate-700 text-sm font-mono-num text-slate-100"
              />
              <p className="text-xs text-slate-400">Current: {formatTaka(settings.tglRate)}</p>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="rate-lf" className="block text-sm font-medium text-slate-200">
                Long Form Video Rate (TK)
              </label>
              <input
                id="rate-lf"
                type="number"
                min={0}
                step={100}
                value={longFormRate}
                onChange={(e) => setLongFormRate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B1120] border border-slate-700 text-sm font-mono-num text-slate-100"
              />
              <p className="text-xs text-slate-400">
                Current: {formatTaka(settings.longFormRate)}
              </p>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="rate-mode" className="block text-sm font-medium text-slate-200">
              Default Payment Period Mode
            </label>
            <select
              id="rate-mode"
              value={periodMode}
              onChange={(e) => setPeriodMode(e.target.value as PeriodMode)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#0B1120] border border-slate-700 text-sm text-slate-100"
            >
              <option value="custom">14-Day Consecutive Sequence (Nov 13 – Nov 27, Nov 27 – Dec 11)</option>
              <option value="bi-monthly">Bi-Monthly (1st–15th and 16th–End of Month)</option>
            </select>
          </div>

          <div className="p-3.5 rounded-xl bg-[#0B1120] border border-slate-800 flex items-center justify-between text-sm gap-4">
            <span className="text-slate-400">Advertisement (Ads) Payment</span>
            <span className="text-amber-400 font-medium text-right">
              Custom TK amount assigned per submission by Admin
            </span>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-slate-800 gap-4">
            <span className="text-xs text-slate-500">
              Last updated: {formatBengaliDateTime(settings.updatedAt)}
            </span>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-sm font-semibold whitespace-nowrap shrink-0"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'Saving...' : 'Save Rates'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
