import logging
from typing import Any, List, Optional
import pandas as pd
import numpy as np

logger = logging.getLogger(__name__)

# Single source of truth for feature definitions and mappings

MED_COLS = [
    'metformin', 'repaglinide', 'nateglinide', 'chlorpropamide', 'glimepiride',
    'acetohexamide', 'glipizide', 'glyburide', 'tolbutamide', 'pioglitazone',
    'rosiglitazone', 'acarbose', 'miglitol', 'troglitazone', 'tolazamide',
    'examide', 'citoglipton', 'glyburide-metformin', 'glipizide-metformin',
    'glimepiride-pioglitazone', 'metformin-rosiglitazone', 'metformin-pioglitazone'
]

NUMERIC_FEATURES = [
    'time_in_hospital', 'num_lab_procedures', 'num_procedures', 'num_medications',
    'number_outpatient', 'number_emergency', 'number_inpatient', 'number_diagnoses',
    'A1Cresult_ord', 'insulin_ord', 'max_glu_serum_ord'
]

CATEGORICAL_FEATURES = [
    'race', 'gender', 'age', 'admission_type_id', 'discharge_disposition_id',
    'admission_source_id', 'diag_1_category', 'medical_specialty_grp',
    'change', 'diabetesMed'
]

ALL_MODEL_INPUT_COLUMNS = NUMERIC_FEATURES + CATEGORICAL_FEATURES

A1C_MAP = {'None': 0, 'Norm': 1, '>7': 2, '>8': 3, 'none': 0, 'normal': 1, 'high': 2}
INSULIN_MAP = {'No': 0, 'Down': 1, 'Steady': 2, 'Up': 3, 'no': 0, 'down': 1, 'steady': 2, 'up': 3}
GLU_MAP = {'None': 0, 'Norm': 1, '>200': 2, '>300': 3, 'none': 0, 'normal': 1, 'high': 2}

DEATH_HOSPICE_DISCHARGE_CODES = [11, 13, 14, 19, 20, 21]

DATA_LEAKAGE_FORBIDDEN = {
    'readmitted', 'readmitted_flag', 'readmitted_30d', 'target', 'readmitted_outcome'
}


def map_icd9_to_category(code: Any) -> str:
    """Standard clinical ICD-9 category mapping from companion literature (Strack et al., 2014)."""
    if pd.isna(code) or code is None or str(code).strip() in ('', '?', 'None'):
        return 'Other'
    code_str = str(code).strip()
    if code_str.startswith('250'):
        return 'Diabetes'
    if code_str.startswith('V') or code_str.startswith('E'):
        return 'Other'
    try:
        num = float(code_str)
        if 390 <= num <= 459 or num == 785:
            return 'Circulatory'
        elif 460 <= num <= 519 or num == 786:
            return 'Respiratory'
        elif 520 <= num <= 579 or num == 787:
            return 'Digestive'
        elif 580 <= num <= 629 or num == 788:
            return 'Genitourinary'
        elif 800 <= num <= 999:
            return 'Injury'
        elif 710 <= num <= 739:
            return 'Musculoskeletal'
        elif 140 <= num <= 239:
            return 'Neoplasms'
        else:
            return 'Other'
    except ValueError:
        return 'Other'


def group_medical_specialty(specialty: Any, top_specialties: Optional[List[str]] = None) -> str:
    """
    Groups medical specialties into the top N clinical specialties discovered at training time,
    defaulting all others to 'Other/Missing'.
    """
    if specialty is None or (isinstance(specialty, float) and np.isnan(specialty)):
        raw_specialty = '?'
    else:
        raw_specialty = str(specialty).strip()
    
    if top_specialties and raw_specialty in top_specialties:
        return raw_specialty
    return 'Other/Missing'
