import { apiClient } from './api';
import { ApiResponse } from '../types/clinical';

export interface MonthlyTrendItem {
  month: string;
  total_scored: number;
  high_critical_count: number;
  completed_interventions: number;
  intervention_rate: number;
  readmission_rate_30d: number;
}

export interface PatientRiskInterventionItem {
  patient_id: number;
  mrn: string;
  patient_name: string;
  age: number;
  risk_level: 'Low' | 'Moderate' | 'High' | 'Critical';
  risk_probability: number;
  primary_diagnosis: string;
  admission_status: string;
  care_coordinator: string;
  intervention_status: 'Completed' | 'In Progress' | 'Pending';
  completed_interventions: string[];
  pending_interventions: string[];
}

export interface MonthlyRiskReportData {
  report_month: string;
  generated_at: string;
  total_patients_scored: number;
  risk_distribution: {
    Low: number;
    Moderate: number;
    High: number;
    Critical: number;
  };
  avg_risk_probability: number;
  high_critical_count: number;
  completed_interventions_count: number;
  pending_interventions_count: number;
  intervention_completion_rate: number;
  monthly_trends: MonthlyTrendItem[];
  actionable_patients: PatientRiskInterventionItem[];
  model_version: string;
}

export const reportService = {
  getMonthlyRiskReport: async (month?: string): Promise<MonthlyRiskReportData> => {
    const params = month ? { month } : {};
    const res = await apiClient.get<ApiResponse<MonthlyRiskReportData>>('/reports/monthly-risk', { params });
    return res.data.data;
  },

  exportMonthlyRiskCsv: async (month?: string): Promise<Blob> => {
    const params = month ? { month, format: 'csv' } : { format: 'csv' };
    const res = await apiClient.get('/reports/monthly-risk/export', {
      params,
      responseType: 'blob',
    });
    return res.data;
  }
};
