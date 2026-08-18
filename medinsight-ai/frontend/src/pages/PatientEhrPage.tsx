import React, { useState, useEffect } from 'react';
import { useParams, useSearchParams, useNavigate } from 'react-router-dom';
import {
  Activity,
  FileText,
  Heart,
  Pill,
  ShieldAlert,
  Calendar,
  AlertTriangle,
  Stethoscope,
  BrainCircuit,
  ClipboardCheck,
  FlaskConical,
  BookOpen,
  ArrowLeft,
  Bot,
  Download,
  Printer,
  HeartPulse,
  Sparkles,
  Layers,
  ChevronRight
} from 'lucide-react';
import { patientService } from '../services/patientService';
import { ehrService } from '../services/ehrService';
import {
  Patient, Encounter, Diagnosis, Observation,
  LabResult, Medication, Allergy, Procedure, ClinicalNote
} from '../types/clinical';
import { PatientBanner } from '../components/patient/PatientBanner';
import { VitalsPanel } from '../components/patient/VitalsPanel';
import { SummaryTab } from '../components/clinical/SummaryTab';
import { EncountersTab } from '../components/clinical/EncountersTab';
import { DiagnosesTab } from '../components/clinical/DiagnosesTab';
import { MedicationsTab } from '../components/clinical/MedicationsTab';
import { VitalsTab } from '../components/clinical/VitalsTab';
import { LabsTab } from '../components/clinical/LabsTab';
import { ProceduresTab } from '../components/clinical/ProceduresTab';
import { NotesTab } from '../components/clinical/NotesTab';
import { RiskAnalysisTab } from '../components/clinical/RiskAnalysisTab';
import { DischargePlanTab } from '../components/clinical/DischargePlanTab';
import { ChatTab } from '../components/clinical/ChatTab';
import { PostDischargeTab } from '../components/clinical/PostDischargeTab';
import { useCopilot } from '../contexts/CopilotContext';

export const PatientEhrPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { setActivePatientContext, openCopilot } = useCopilot();

  const patientId = id ? Number(id) : null;
  const rawTab = searchParams.get('tab') || 'summary';

  // Normalize legacy tab keys into consolidated 6 EHR tabs
  const getNormalizedTab = (tab: string): { mainTab: string; defaultSubTab?: string } => {
    switch (tab) {
      case 'encounters':
        return { mainTab: 'chart', defaultSubTab: 'encounters' };
      case 'diagnoses':
        return { mainTab: 'chart', defaultSubTab: 'diagnoses' };
      case 'procedures':
        return { mainTab: 'chart', defaultSubTab: 'procedures' };
      case 'notes':
        return { mainTab: 'chart', defaultSubTab: 'notes' };
      case 'vitals':
        return { mainTab: 'vitals-labs', defaultSubTab: 'vitals' };
      case 'labs':
        return { mainTab: 'vitals-labs', defaultSubTab: 'labs' };
      case 'risk':
        return { mainTab: 'risk-discharge', defaultSubTab: 'risk' };
      case 'discharge':
        return { mainTab: 'risk-discharge', defaultSubTab: 'discharge' };
      case 'post-discharge':
        return { mainTab: 'risk-discharge', defaultSubTab: 'post-discharge' };
      case 'chat':
        return { mainTab: 'copilot' };
      case 'allergies':
        return { mainTab: 'summary' };
      default:
        return { mainTab: tab };
    }
  };

  const normalized = getNormalizedTab(rawTab);
  const currentTab = normalized.mainTab;

  // Sub-section states for consolidated tabs
  const [chartSubSection, setChartSubSection] = useState<'encounters' | 'diagnoses' | 'procedures' | 'notes'>(
    (normalized.defaultSubTab as any) || 'encounters'
  );
  const [vitalsLabsSubSection, setVitalsLabsSubSection] = useState<'vitals' | 'labs'>(
    (normalized.defaultSubTab as any) || 'vitals'
  );
  const [riskDischargeSubSection, setRiskDischargeSubSection] = useState<'risk' | 'discharge' | 'post-discharge'>(
    (normalized.defaultSubTab as any) || 'risk'
  );

  // Data states
  const [patient, setPatient] = useState<Patient | null>(null);
  const [encounters, setEncounters] = useState<Encounter[]>([]);
  const [diagnoses, setDiagnoses] = useState<Diagnosis[]>([]);
  const [vitals, setVitals] = useState<Observation[]>([]);
  const [labs, setLabs] = useState<LabResult[]>([]);
  const [medications, setMedications] = useState<Medication[]>([]);
  const [allergies, setAllergies] = useState<Allergy[]>([]);
  const [procedures, setProcedures] = useState<Procedure[]>([]);
  const [notes, setNotes] = useState<ClinicalNote[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(Boolean(patientId));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!patientId) {
      setIsLoading(false);
      return;
    }

    const loadAllPatientData = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const results = await Promise.allSettled([
          patientService.getPatientById(patientId),
          ehrService.getEncounters(patientId),
          ehrService.getDiagnoses(patientId),
          ehrService.getVitals(patientId),
          ehrService.getLabs(patientId),
          ehrService.getMedications(patientId),
          ehrService.getAllergies(patientId),
          ehrService.getProcedures(patientId),
          ehrService.getNotes(patientId),
        ]);

        const [
          patientRes,
          encsRes,
          diagsRes,
          vitalsRes,
          labsRes,
          medsRes,
          allergiesRes,
          procsRes,
          notesRes
        ] = results;

        if (patientRes.status === 'fulfilled' && patientRes.value) {
          const loadedPatient = patientRes.value;
          setPatient(loadedPatient);
          setActivePatientContext(loadedPatient, loadedPatient.current_encounter_id ? `ENC-${loadedPatient.current_encounter_id}` : `ENC-${loadedPatient.id}`);
        } else {
          setError('Unable to load patient EHR record from database.');
        }

        if (encsRes.status === 'fulfilled') setEncounters(encsRes.value || []);
        if (diagsRes.status === 'fulfilled') setDiagnoses(diagsRes.value || []);
        if (vitalsRes.status === 'fulfilled') setVitals(vitalsRes.value || []);
        if (labsRes.status === 'fulfilled') setLabs(labsRes.value || []);
        if (medsRes.status === 'fulfilled') setMedications(medsRes.value || []);
        if (allergiesRes.status === 'fulfilled') setAllergies(allergiesRes.value || []);
        if (procsRes.status === 'fulfilled') setProcedures(procsRes.value || []);
        if (notesRes.status === 'fulfilled') setNotes(notesRes.value || []);
      } catch (err: any) {
        console.error('Failed to load patient EHR:', err);
        setError('Unable to load patient EHR record from database.');
      } finally {
        setIsLoading(false);
      }
    };

    loadAllPatientData();
  }, [patientId]);

  const handleTabChange = (tabKey: string) => {
    setSearchParams({ tab: tabKey });
  };

  // Consolidated 6 EHR Main Tabs
  const tabs = [
    { id: 'summary', label: 'Summary', icon: Activity },
    {
      id: 'chart',
      label: `Chart (${encounters.length + diagnoses.length + procedures.length + notes.length})`,
      icon: FileText
    },
    {
      id: 'vitals-labs',
      label: `Vitals & Labs (${labs.length})`,
      icon: HeartPulse
    },
    {
      id: 'medications',
      label: `Medications (${medications.filter(m => m.is_active).length})`,
      icon: Pill
    },
    {
      id: 'risk-discharge',
      label: 'Risk & Discharge',
      icon: BrainCircuit,
      badge: `${Math.round((patient?.risk_probability || 0.68) * 100)}% Risk`
    },
    {
      id: 'copilot',
      label: 'Copilot AI',
      icon: Bot,
      badge: 'CDS'
    }
  ];

  if (isLoading) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-28 bg-slate-200 rounded-xl"></div>
        <div className="h-10 bg-slate-200 rounded-lg"></div>
        <div className="h-96 bg-slate-200 rounded-xl"></div>
      </div>
    );
  }

  if (!patientId) {
    return (
      <div className="clinical-card p-12 text-center space-y-4 bg-white rounded-xl border border-slate-200 shadow-xs max-w-lg mx-auto mt-12">
        <Stethoscope className="w-12 h-12 text-sky-600 mx-auto" />
        <h2 className="text-base font-bold text-slate-900">No Patient Selected</h2>
        <p className="text-xs text-slate-500">
          Please select an active inpatient from the Patient Census or register a new admission to access longitudinal clinical records.
        </p>
        <div className="flex justify-center gap-3 pt-2">
          <button
            onClick={() => navigate('/patients')}
            className="px-4 py-2 bg-sky-700 hover:bg-sky-800 text-white rounded-lg text-xs font-bold transition cursor-pointer"
          >
            Open Patient Census
          </button>
          <button
            onClick={() => navigate('/patients/new')}
            className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold transition border border-slate-300 cursor-pointer"
          >
            Admit New Patient
          </button>
        </div>
      </div>
    );
  }

  if (error || !patient) {
    return (
      <div className="clinical-card p-8 text-center space-y-4 bg-white rounded-xl border border-slate-200">
        <AlertTriangle className="w-10 h-10 text-rose-600 mx-auto" />
        <h2 className="text-base font-bold text-slate-900">EHR Record Unavailable</h2>
        <p className="text-xs text-slate-500">{error || 'Patient not found'}</p>
        <button
          onClick={() => navigate('/patients')}
          className="px-4 py-2 bg-sky-700 text-white rounded-lg text-xs font-bold hover:bg-sky-800"
        >
          Return to Patients Directory
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4 text-slate-900">
      {/* Action Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            onClick={() => navigate('/patients')}
            className="p-1.5 bg-white border border-slate-300 rounded text-slate-700 hover:text-slate-900 hover:bg-slate-100 transition cursor-pointer"
            title="Back to Inpatient Census"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <span className="text-xs text-slate-500 font-medium">
            Inpatient Census / <strong className="text-slate-900">{patient.first_name} {patient.last_name}</strong> (MRN: {patient.mrn})
          </span>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Ask Copilot Context Button */}
          <button
            onClick={() => openCopilot('GENERAL_SUMMARY', `Provide a comprehensive clinical synthesis for ${patient.first_name} ${patient.last_name}.`)}
            className="px-3 py-1.5 bg-sky-50 hover:bg-sky-100/80 text-sky-900 border border-sky-300 rounded-lg text-xs font-bold flex items-center gap-1.5 shadow-2xs transition cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-sky-600" />
            <span>Ask Copilot Review</span>
          </button>

          <button
            onClick={() => navigate(`/reports?patientId=${patient.id}`)}
            className="px-3 py-1.5 bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-bold rounded-lg flex items-center gap-1.5 shadow-sm transition cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Discharge Summary</span>
          </button>
          <button
            onClick={() => navigate(`/reports?patientId=${patient.id}`)}
            className="px-3 py-1.5 bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 text-xs font-bold rounded-lg flex items-center gap-1.5 shadow-xs transition cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-sky-700" />
            <span>Export Clinical PDF</span>
          </button>
        </div>
      </div>

      {/* Persistent Patient Banner */}
      <PatientBanner patient={patient} />

      {/* Scoped Patient Vitals Panel */}
      <VitalsPanel patientId={patient.id} encounterId={patient.current_encounter_id} />

      {/* Consolidated 6-Tab EHR Navigation Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-1 shadow-xs overflow-x-auto flex items-center gap-1 custom-scrollbar">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = currentTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => handleTabChange(tab.id)}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                isActive
                  ? 'bg-sky-700 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-white' : 'text-slate-400'}`} />
              <span>{tab.label}</span>
              {tab.badge && (
                <span
                  className={`text-[10px] px-1.5 py-0.2 rounded font-black ${
                    isActive
                      ? 'bg-white/20 text-white'
                      : tab.id === 'risk-discharge'
                      ? 'bg-rose-100 text-rose-700 border border-rose-200'
                      : 'bg-emerald-100 text-emerald-700 border border-emerald-200'
                  }`}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Tab View Content */}
      <div className="mt-4">
        {/* Tab 1: Consolidated Summary (merges Summary + Allergies) */}
        {currentTab === 'summary' && (
          <SummaryTab
            patient={patient}
            encounters={encounters}
            diagnoses={diagnoses}
            vitals={vitals}
            labs={labs}
            medications={medications}
            allergies={allergies}
            onNavigateTab={handleTabChange}
          />
        )}

        {/* Tab 2: Consolidated Chart (Encounters, Diagnoses, Procedures, Notes) */}
        {currentTab === 'chart' && (
          <div className="space-y-4">
            {/* Sub-Section Navigation Pills */}
            <div className="flex items-center gap-2 p-1.5 bg-slate-100 rounded-lg border border-slate-200 overflow-x-auto">
              <button
                onClick={() => setChartSubSection('encounters')}
                className={`px-3 py-1.5 rounded-md text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                  chartSubSection === 'encounters'
                    ? 'bg-white text-sky-800 shadow-xs border border-slate-200'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Calendar className="w-3.5 h-3.5" />
                <span>Encounters ({encounters.length})</span>
              </button>

              <button
                onClick={() => setChartSubSection('diagnoses')}
                className={`px-3 py-1.5 rounded-md text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                  chartSubSection === 'diagnoses'
                    ? 'bg-white text-sky-800 shadow-xs border border-slate-200'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Diagnoses ({diagnoses.length})</span>
              </button>

              <button
                onClick={() => setChartSubSection('procedures')}
                className={`px-3 py-1.5 rounded-md text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                  chartSubSection === 'procedures'
                    ? 'bg-white text-sky-800 shadow-xs border border-slate-200'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Stethoscope className="w-3.5 h-3.5" />
                <span>Procedures ({procedures.length})</span>
              </button>

              <button
                onClick={() => setChartSubSection('notes')}
                className={`px-3 py-1.5 rounded-md text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                  chartSubSection === 'notes'
                    ? 'bg-white text-sky-800 shadow-xs border border-slate-200'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>Clinical Notes ({notes.length})</span>
              </button>
            </div>

            {/* Sub-Section Views */}
            {chartSubSection === 'encounters' && <EncountersTab encounters={encounters} />}
            {chartSubSection === 'diagnoses' && <DiagnosesTab diagnoses={diagnoses} />}
            {chartSubSection === 'procedures' && <ProceduresTab procedures={procedures} />}
            {chartSubSection === 'notes' && <NotesTab notes={notes} />}
          </div>
        )}

        {/* Tab 3: Consolidated Vitals & Labs (Vitals observations + Labs) */}
        {currentTab === 'vitals-labs' && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 p-1.5 bg-slate-100 rounded-lg border border-slate-200">
              <button
                onClick={() => setVitalsLabsSubSection('vitals')}
                className={`px-3 py-1.5 rounded-md text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                  vitalsLabsSubSection === 'vitals'
                    ? 'bg-white text-sky-800 shadow-xs border border-slate-200'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Heart className="w-3.5 h-3.5" />
                <span>Bedside Vitals & Observations ({vitals.length})</span>
              </button>

              <button
                onClick={() => setVitalsLabsSubSection('labs')}
                className={`px-3 py-1.5 rounded-md text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                  vitalsLabsSubSection === 'labs'
                    ? 'bg-white text-sky-800 shadow-xs border border-slate-200'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <FlaskConical className="w-3.5 h-3.5" />
                <span>Diagnostic Lab Panels ({labs.length})</span>
              </button>
            </div>

            {vitalsLabsSubSection === 'vitals' && <VitalsTab vitals={vitals} />}
            {vitalsLabsSubSection === 'labs' && <LabsTab labs={labs} />}
          </div>
        )}

        {/* Tab 4: Medications */}
        {currentTab === 'medications' && <MedicationsTab medications={medications} />}

        {/* Tab 5: Consolidated Risk & Discharge (Risk Analysis, Discharge Plan, Post-Discharge Recovery) */}
        {currentTab === 'risk-discharge' && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 p-1.5 bg-slate-100 rounded-lg border border-slate-200 overflow-x-auto">
              <button
                onClick={() => setRiskDischargeSubSection('risk')}
                className={`px-3 py-1.5 rounded-md text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                  riskDischargeSubSection === 'risk'
                    ? 'bg-white text-sky-800 shadow-xs border border-slate-200'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <BrainCircuit className="w-3.5 h-3.5" />
                <span>Readmission Risk & ML Explainability</span>
              </button>

              <button
                onClick={() => setRiskDischargeSubSection('discharge')}
                className={`px-3 py-1.5 rounded-md text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                  riskDischargeSubSection === 'discharge'
                    ? 'bg-white text-sky-800 shadow-xs border border-slate-200'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <ClipboardCheck className="w-3.5 h-3.5" />
                <span>Inpatient Discharge Plan & Bundle</span>
              </button>

              <button
                onClick={() => setRiskDischargeSubSection('post-discharge')}
                className={`px-3 py-1.5 rounded-md text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                  riskDischargeSubSection === 'post-discharge'
                    ? 'bg-white text-sky-800 shadow-xs border border-slate-200'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <HeartPulse className="w-3.5 h-3.5" />
                <span>Post-Discharge Recovery (4-Week Care)</span>
              </button>
            </div>

            {riskDischargeSubSection === 'risk' && <RiskAnalysisTab patient={patient} />}
            {riskDischargeSubSection === 'discharge' && <DischargePlanTab patient={patient} />}
            {riskDischargeSubSection === 'post-discharge' && <PostDischargeTab patientId={patient.id} />}
          </div>
        )}

        {/* Tab 6: Copilot Clinical Decision Support Chat */}
        {currentTab === 'copilot' && <ChatTab patient={patient} />}
      </div>
    </div>
  );
};
