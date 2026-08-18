import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Calendar,
  Download,
  ShieldAlert,
  CheckCircle2,
  Clock,
  TrendingUp,
  BrainCircuit,
  Filter,
  ArrowUpRight,
  Printer,
  ChevronRight,
  Sparkles,
  AlertTriangle,
  RefreshCw,
  FileSpreadsheet,
  Users
} from 'lucide-react';
import { reportService, MonthlyRiskReportData } from '../services/reportService';

export const MonthlyRiskReportPage: React.FC = () => {
  const navigate = useNavigate();
  const [selectedMonth, setSelectedMonth] = useState<string>('2026-08');
  const [report, setReport] = useState<MonthlyRiskReportData | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [filterTier, setFilterTier] = useState<'All' | 'Critical' | 'High' | 'Moderate' | 'Low'>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const monthsList = [
    { value: '2026-08', label: 'August 2026 (Current)' },
    { value: '2026-07', label: 'July 2026' },
    { value: '2026-06', label: 'June 2026' },
    { value: '2026-05', label: 'May 2026' },
    { value: '2026-04', label: 'April 2026' },
    { value: '2026-03', label: 'March 2026' }
  ];

  const fetchReport = async (month: string) => {
    setIsLoading(true);
    try {
      const data = await reportService.getMonthlyRiskReport(month);
      setReport(data);
    } catch (err) {
      console.error('Failed to load monthly risk report:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchReport(selectedMonth);
  }, [selectedMonth]);

  const handleExportCsv = async () => {
    setIsExporting(true);
    try {
      const blob = await reportService.exportMonthlyRiskCsv(selectedMonth);
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `MedInsight_Monthly_Risk_Report_${selectedMonth}.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Failed to export CSV:', err);
    } finally {
      setIsExporting(false);
    }
  };

  const filteredPatients = (report?.actionable_patients || []).filter((p) => {
    if (filterTier !== 'All' && p.risk_level !== filterTier) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        p.patient_name.toLowerCase().includes(q) ||
        p.mrn.toLowerCase().includes(q) ||
        p.primary_diagnosis.toLowerCase().includes(q) ||
        p.care_coordinator.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="space-y-6 text-slate-900">
      {/* Header Section */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-sky-700 uppercase tracking-wider mb-1">
            <BarChart3 className="w-4 h-4" />
            <span>Executive Readmission Analytics & Quality Surveillance</span>
          </div>
          <h1 className="text-xl font-extrabold text-slate-900 tracking-tight">
            Monthly Risk Stratification & Intervention Rollup
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Aggregated cohort analysis from live EHR predictions, transitional bundles, and 30-day prevention protocols.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {/* Month Selector */}
          <div className="relative">
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="pl-8 pr-4 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-800 hover:bg-slate-100 transition cursor-pointer appearance-none"
            >
              {monthsList.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
            <Calendar className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-3 pointer-events-none" />
          </div>

          {/* Export CSV Button */}
          <button
            onClick={handleExportCsv}
            disabled={isExporting || isLoading}
            className="px-4 py-2 bg-sky-700 hover:bg-sky-800 text-white rounded-xl text-xs font-bold flex items-center gap-2 shadow-xs transition cursor-pointer disabled:opacity-50"
          >
            {isExporting ? (
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <FileSpreadsheet className="w-3.5 h-3.5" />
            )}
            <span>Export CSV Rollup</span>
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-4 animate-pulse">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-28 bg-slate-200 rounded-xl"></div>
            ))}
          </div>
          <div className="h-64 bg-slate-200 rounded-xl"></div>
          <div className="h-96 bg-slate-200 rounded-xl"></div>
        </div>
      ) : report ? (
        <>
          {/* Executive KPI Metric Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* KPI 1: Cohort Evaluated */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs relative overflow-hidden">
              <div className="text-xs font-bold text-slate-500 uppercase tracking-wider">Patients Evaluated</div>
              <div className="text-2xl font-black text-slate-900 mt-2">
                {report.total_patients_scored.toLocaleString()}
              </div>
              <div className="text-[11px] font-semibold text-emerald-700 mt-1 flex items-center gap-1">
                <Users className="w-3.5 h-3.5" />
                <span>100% Inpatient Model Coverage</span>
              </div>
            </div>

            {/* KPI 2: High & Critical Risk Cohort */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs relative overflow-hidden">
              <div className="text-xs font-bold text-slate-500 uppercase tracking-wider">High & Critical Cohort</div>
              <div className="text-2xl font-black text-rose-600 mt-2">
                {report.high_critical_count} <span className="text-xs font-semibold text-slate-400">Patients</span>
              </div>
              <div className="text-[11px] font-semibold text-rose-700 mt-1 flex items-center gap-1">
                <ShieldAlert className="w-3.5 h-3.5" />
                <span>
                  {Math.round((report.high_critical_count / (report.total_patients_scored || 1)) * 100)}% of Evaluated Cohort
                </span>
              </div>
            </div>

            {/* KPI 3: Intervention Completion Rate */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs relative overflow-hidden">
              <div className="text-xs font-bold text-slate-500 uppercase tracking-wider">Intervention Execution Rate</div>
              <div className="text-2xl font-black text-emerald-600 mt-2">
                {report.intervention_completion_rate}%
              </div>
              <div className="text-[11px] font-semibold text-slate-500 mt-1 flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                <span>
                  {report.completed_interventions_count} Completed / {report.pending_interventions_count} Pending
                </span>
              </div>
            </div>

            {/* KPI 4: Mean Calibrated Probability */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs relative overflow-hidden">
              <div className="text-xs font-bold text-slate-500 uppercase tracking-wider">Mean 30-Day Risk Score</div>
              <div className="text-2xl font-black text-sky-700 mt-2">
                {Math.round(report.avg_risk_probability * 100)}%
              </div>
              <div className="text-[11px] font-semibold text-slate-500 mt-1 flex items-center gap-1">
                <BrainCircuit className="w-3.5 h-3.5 text-sky-600" />
                <span>{report.model_version}</span>
              </div>
            </div>
          </div>

          {/* Risk Tier Stratification Breakdown */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
                  Risk Tier Distribution for {report.report_month}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Calibrated XGBoost & LightGBM ensemble four-tier classification
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 pt-2">
              <div className="p-4 rounded-xl bg-rose-50 border border-rose-200">
                <div className="text-[11px] font-bold text-rose-700 uppercase">Critical Risk (&gt;70%)</div>
                <div className="text-xl font-black text-rose-900 mt-1">
                  {report.risk_distribution.Critical || 0}
                </div>
                <div className="text-[10px] text-rose-600 mt-0.5">Immediate care coordinator outreach</div>
              </div>

              <div className="p-4 rounded-xl bg-amber-50 border border-amber-200">
                <div className="text-[11px] font-bold text-amber-700 uppercase">High Risk (50-70%)</div>
                <div className="text-xl font-black text-amber-900 mt-1">
                  {report.risk_distribution.High || 0}
                </div>
                <div className="text-[10px] text-amber-600 mt-0.5">7-Day follow-up & DSME required</div>
              </div>

              <div className="p-4 rounded-xl bg-yellow-50/70 border border-yellow-200">
                <div className="text-[11px] font-bold text-yellow-800 uppercase">Moderate Risk (30-50%)</div>
                <div className="text-xl font-black text-yellow-900 mt-1">
                  {report.risk_distribution.Moderate || 0}
                </div>
                <div className="text-[10px] text-yellow-700 mt-0.5">Medication reconciliation protocol</div>
              </div>

              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200">
                <div className="text-[11px] font-bold text-emerald-700 uppercase">Low Risk (&lt;30%)</div>
                <div className="text-xl font-black text-emerald-900 mt-1">
                  {report.risk_distribution.Low || 0}
                </div>
                <div className="text-[10px] text-emerald-600 mt-0.5">Standard discharge instructions</div>
              </div>
            </div>
          </div>

          {/* Longitudinal Trend Table */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-sky-700" />
                <span>Month-over-Month Readmission Reduction & Intervention Trend</span>
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Longitudinal performance tracking against CMS 30-day readmission reduction benchmarks
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 uppercase font-bold text-[10px]">
                    <th className="py-2.5 px-3">Reporting Month</th>
                    <th className="py-2.5 px-3">Scored Cohort</th>
                    <th className="py-2.5 px-3">High/Critical Patients</th>
                    <th className="py-2.5 px-3">Completed Interventions</th>
                    <th className="py-2.5 px-3">Execution Rate</th>
                    <th className="py-2.5 px-3">30-Day Readmission Rate</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  {report.monthly_trends.map((t, idx) => {
                    const isCurrent = t.month === selectedMonth;
                    return (
                      <tr
                        key={idx}
                        className={isCurrent ? 'bg-sky-50/70 font-semibold' : 'hover:bg-slate-50'}
                      >
                        <td className="py-2.5 px-3 font-bold text-slate-900 flex items-center gap-1.5">
                          {t.month}
                          {isCurrent && (
                            <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-sky-700 text-white">
                              Active
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-slate-700">{t.total_scored.toLocaleString()}</td>
                        <td className="py-2.5 px-3 text-rose-700 font-semibold">{t.high_critical_count}</td>
                        <td className="py-2.5 px-3 text-slate-700">{t.completed_interventions}</td>
                        <td className="py-2.5 px-3">
                          <span className="px-2 py-0.5 rounded-full font-bold text-[10px] bg-emerald-100 text-emerald-800">
                            {t.intervention_rate}%
                          </span>
                        </td>
                        <td className="py-2.5 px-3 font-bold text-slate-900">
                          {t.readmission_rate_30d}%
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Actionable Patient Intervention Roster */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
                  Actionable Patient Intervention Roster ({filteredPatients.length})
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Priority patients requiring transitional care completion and clinician verification
                </p>
              </div>

              {/* Filters */}
              <div className="flex items-center gap-2 flex-wrap">
                <input
                  type="text"
                  placeholder="Filter by name, MRN, diagnosis..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs font-medium focus:outline-none focus:border-sky-600 focus:bg-white"
                />

                <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg border border-slate-200 text-xs">
                  {(['All', 'Critical', 'High', 'Moderate', 'Low'] as const).map((tier) => (
                    <button
                      key={tier}
                      onClick={() => setFilterTier(tier)}
                      className={`px-2.5 py-1 rounded text-[11px] font-bold transition cursor-pointer ${
                        filterTier === tier
                          ? 'bg-white text-slate-900 shadow-2xs font-bold'
                          : 'text-slate-500 hover:text-slate-900'
                      }`}
                    >
                      {tier}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 uppercase font-bold text-[10px]">
                    <th className="py-3 px-3">Patient</th>
                    <th className="py-3 px-3">Risk Tier</th>
                    <th className="py-3 px-3">Primary Diagnosis</th>
                    <th className="py-3 px-3">Care Coordinator</th>
                    <th className="py-3 px-3">Intervention Status</th>
                    <th className="py-3 px-3">Protocol Actions</th>
                    <th className="py-3 px-3 text-right">EHR Chart</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  {filteredPatients.map((p) => {
                    const isCritical = p.risk_level === 'Critical';
                    const isHigh = p.risk_level === 'High';
                    return (
                      <tr key={p.patient_id} className="hover:bg-slate-50 transition-colors">
                        <td className="py-3 px-3">
                          <div className="font-bold text-slate-900">{p.patient_name}</div>
                          <div className="text-[10px] text-slate-400">
                            MRN: {p.mrn} • {p.age}yo
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              isCritical
                                ? 'bg-rose-100 text-rose-800'
                                : isHigh
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-emerald-100 text-emerald-800'
                            }`}
                          >
                            {p.risk_level} ({Math.round(p.risk_probability * 100)}%)
                          </span>
                        </td>
                        <td className="py-3 px-3 text-slate-700 max-w-xs truncate">
                          {p.primary_diagnosis}
                        </td>
                        <td className="py-3 px-3 text-slate-600 font-medium">
                          {p.care_coordinator}
                        </td>
                        <td className="py-3 px-3">
                          <span
                            className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                              p.intervention_status === 'Completed'
                                ? 'bg-emerald-100 text-emerald-800'
                                : p.intervention_status === 'In Progress'
                                ? 'bg-sky-100 text-sky-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {p.intervention_status}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-[11px] text-slate-600">
                          {p.pending_interventions.length > 0 ? (
                            <span className="text-rose-700 font-semibold">
                              Pending: {p.pending_interventions.slice(0, 2).join(', ')}
                            </span>
                          ) : (
                            <span className="text-emerald-700 font-semibold">
                              All Bundles Executed ✓
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-3 text-right">
                          <button
                            onClick={() => navigate(`/patients/${p.patient_id}`)}
                            className="px-2.5 py-1 bg-slate-100 hover:bg-sky-50 text-slate-700 hover:text-sky-800 rounded font-bold text-[11px] transition flex items-center gap-1 ml-auto cursor-pointer"
                          >
                            <span>Open</span>
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : (
        <div className="p-12 text-center text-slate-500 bg-white rounded-xl border border-slate-200">
          No monthly report records found for {selectedMonth}.
        </div>
      )}
    </div>
  );
};
