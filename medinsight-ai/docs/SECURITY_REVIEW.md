# MedInsight AI — Security Design Notes

**Document Version:** 2.1.0  
**Last Updated:** August 18, 2026  
**Target System:** MedInsight AI Clinical Decision Support & Hospital Readmission Platform  
**Scope:** Architectural Security Review, Access Controls & Threat Mitigations  

---

## Executive Summary

This document describes the technical security architecture and defensive controls implemented across the MedInsight AI platform. It details how authentication, role-based authorization, database interactions, clinical context redaction, prompt-injection defenses, and audit logging are implemented in code.

---

## Core Security Controls & Architecture

| # | Control Area | Implementation Mechanism | Design & Implementation Details |
|---|---|---|---|
| **1** | **Authentication & Password Hashing** | JWT Bearer (HS256) + bcrypt | Uses standard JWT Bearer tokens with HS256 algorithm and sliding expiration. Password hashing uses **bcrypt** with per-user salt generation. Plaintext passwords are never persisted. |
| **2** | **Role-Based Access Control (RBAC)** | FastAPI Route Dependencies | Backend routes enforce role authorization via FastAPI dependencies (`require_roles`). Roles include `physician`, `nurse`, `care_coordinator`, `dietician`, `rehab_specialist`, `administrator`. Unauthorized requests return HTTP 403 Forbidden. |
| **3** | **Database Layer Safety** | Parameterized Driver Queries | The frontend communicates exclusively with the backend REST and WebSocket APIs. MongoDB and backend operations use parameterized driver queries with no raw string concatenation, preventing query injection. |
| **4** | **Secret Management** | Environment Variables (`pydantic-settings`) | Credentials (`MONGODB_URI`, `JWT_SECRET_KEY`, `GENAI_API_KEY`) are managed via environment variables and validated through `pydantic-settings`. Secrets are excluded from version control via `.gitignore`. |
| **5** | **CORS Configuration** | Explicit Origin Whitelisting | FastAPI `CORSMiddleware` restricts cross-origin access to configured origins (e.g. `http://localhost:5173`). Wildcard `*` origins are disabled in production configurations. |
| **6** | **Input Validation & Schema Bounds** | Pydantic v2 Models | Incoming requests are validated through Pydantic schemas (`PatientCreate`, `PatientUpdate`, `ObservationSchema`, `DischargePlanUpdate`), checking types, string bounds, and physiological value ranges. |
| **7** | **Patient & Encounter Scoping** | Scoped Query Verification | Patient-specific operations validate `patient_id` and ensure that requested encounter records belong to the targeted patient before returning or updating records. |
| **8** | **Audit Logging** | MongoDB `audit_logs` Collection | Clinical mutations, logins, and AI interactions are recorded in `audit_logs` with timestamps, actor IDs, roles, actions, and affected resources. Sensitive credentials are excluded from log payloads. |
| **9** | **Mediated AI Architecture** | Server-Side LLM Gateway | The client never directly accesses external LLM providers. Requests route through backend endpoints (`POST /api/copilot/chat`) requiring authentication, RBAC checks, and context builder filtering. |
| **10** | **Minimum Necessary Clinical Context** | `ClinicalContextBuilder` Redaction | The `ClinicalContextBuilder` extracts only the clinical data needed for the active task type (e.g. `READMISSION_RISK`, `VITALS`, `LABS`) while filtering non-clinical identifiers (home address, phone number). |
| **11** | **Prompt Injection Protection** | Structured Delimiters & System Directives | Patient EHR text and notes are passed to LLM prompts wrapped in `<<<UNTRUSTED_CLINICAL_DATA>>>` delimiters. System prompts instruct the model to treat input as passive clinical data and ignore instructions embedded in patient notes. |
| **12** | **Human-in-the-Loop Safeguards** | Explicit Review Confirmation | AI-assisted drafts (such as care plans or recommendations) are marked as suggestions and require explicit clinician review and submission before persisting changes. |
| **13** | **Patient Context Isolation** | Client-Side Context Clearing | Active conversational memory is scoped to the current `patient_id`. Switching active patients in the interface resets conversation state to prevent cross-patient data crossover. |

---

## Technical Details

### 1. Token Verification & Authentication
```python
# app/security/jwt.py
def decode_access_token(token: str) -> Optional[Dict[str, Any]]:
    try:
        payload = jwt.decode(token, settings.JWT_SECRET_KEY, algorithms=[settings.JWT_ALGORITHM])
        return payload
    except JWTError:
        return None
```
Passwords are verified via `bcrypt.checkpw(plain_bytes, hashed_bytes)` and stored as salted hashes.

### 2. Clinical Context Extraction & Redaction
```
[Client Request in EHR]
       ↓
[POST /api/copilot/chat with context_type='READMISSION_RISK']
       ↓
[FastAPI Authentication & RBAC Layer]
       ↓
[ClinicalContextBuilder]
  • Filters: Feature vectors & TreeSHAP attributions
  • Redacts: Direct non-clinical PII
  • Scopes: Strict encounter matching
       ↓
[Prompt with <<<UNTRUSTED_CLINICAL_DATA>>> Delimiters]
       ↓
[LLM Gateway / Gemini API]
       ↓
[Audited Response + Citations + Clinical Disclaimer]
```

### 3. Audit Event Structure
Mutations and security events persist to `audit_logs`:
```json
{
  "timestamp": "2026-08-18T01:30:00Z",
  "user_id": 1,
  "username": "dr.sarah",
  "role": "physician",
  "action": "VITAL_RECORDED",
  "resource": "observations",
  "patient_id": 8222157,
  "details": {
    "vital_name": "Blood Glucose",
    "value": "245",
    "source": "BEDSIDE_POINT_OF_CARE"
  }
}
```

---

## Security Posture & Scope Limitations

The security architecture of MedInsight AI implements industry-standard technical safeguards, including strict role-based access control, cryptographic password hashing, parameterized data queries, zero-data-leakage ML pipelines, and structured audit trails.

> [!NOTE]
> This platform represents an engineering reference implementation. It has not undergone formal independent third-party certification or regulatory accreditation (such as formal HIPAA certification or ONC HIT accreditation). Deployment in regulated healthcare environments requires organization-specific compliance review, institutional business associate agreements (BAAs), and environment-level infrastructure hardening.
