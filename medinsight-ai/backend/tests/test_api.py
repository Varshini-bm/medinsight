from fastapi.testclient import TestClient


def test_system_health(client: TestClient):
    # System health is a public infrastructure endpoint
    response = client.get("/api/system/health")
    assert response.status_code == 200
    data = response.json()
    assert data["success"] is True
    assert data["data"]["backend"] == "healthy"
    assert "MongoDB" in data["data"]["database"]
    assert len(data["data"]["integrations"]) >= 6


def test_auth_login_and_me(client: TestClient):
    response = client.post("/api/auth/login", json={
        "username": "dr.sarah",
        "password": "doctor123"
    })
    assert response.status_code == 200
    res_json = response.json()
    assert res_json["success"] is True
    token = res_json["data"]["access_token"]
    assert token is not None

    me_resp = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me_resp.status_code == 200
    me_data = me_resp.json()
    assert me_data["data"]["username"] == "dr.sarah"
    assert me_data["data"]["role"] == "physician"


def test_unauthenticated_request_rejected(client: TestClient):
    """
    Priority 0 Security Acceptance Test:
    Asserts that any request to protected endpoints with no Authorization header
    is strictly rejected with 401 Unauthorized and proper detail message.
    """
    # 1. Patients endpoint
    resp1 = client.get("/api/patients")
    assert resp1.status_code == 401
    assert "credentials were not provided" in resp1.json().get("detail", "")

    # 2. Current user /me endpoint
    resp2 = client.get("/api/auth/me")
    assert resp2.status_code == 401

    # 3. Patient EHR detail endpoint
    resp3 = client.get("/api/patients/1")
    assert resp3.status_code == 401

    # 4. Predict readmission endpoint
    resp4 = client.post("/api/predict/readmission", json={})
    assert resp4.status_code == 401


def test_role_gated_endpoint_rejects_unauthorized_role(client: TestClient):
    """
    Priority 0 Security Acceptance Test:
    Asserts that role-gated routes strictly reject unauthorized roles with 403 Forbidden,
    while authorized roles and the administrator superuser succeed.
    """
    # 1. Login as dietician (role: dietician)
    diet_login = client.post("/api/auth/login", json={
        "username": "dietician.elena",
        "password": "dietician123"
    })
    assert diet_login.status_code == 200
    diet_token = diet_login.json()["data"]["access_token"]
    diet_headers = {"Authorization": f"Bearer {diet_token}"}

    # Dietician attempting to update post-discharge plan (requires physician, care_coordinator, nurse, administrator)
    diet_resp = client.post(
        "/api/patients/1/post-discharge",
        headers=diet_headers,
        json={"notes": "Attempted by dietician"}
    )
    assert diet_resp.status_code == 403
    assert "lacks permission" in diet_resp.json().get("detail", "")

    # Dietician attempting to update a follow-up visit (requires physician, care_coordinator, nurse, administrator)
    diet_followup_resp = client.patch(
        "/api/follow-ups/1",
        headers=diet_headers,
        json={"status": "Completed"}
    )
    assert diet_followup_resp.status_code == 403

    # 2. Login as care coordinator (role: care_coordinator)
    coord_login = client.post("/api/auth/login", json={
        "username": "coordinator.alex",
        "password": "coordinator123"
    })
    assert coord_login.status_code == 200
    coord_token = coord_login.json()["data"]["access_token"]
    coord_headers = {"Authorization": f"Bearer {coord_token}"}

    # Allowed on post-discharge plan update
    coord_resp = client.post(
        "/api/patients/1/post-discharge",
        headers=coord_headers,
        json={"recovery_status": "Improving"}
    )
    assert coord_resp.status_code == 200

    # 3. Login as administrator (superuser bypass)
    admin_login = client.post("/api/auth/login", json={
        "username": "admin",
        "password": "admin123"
    })
    assert admin_login.status_code == 200
    admin_token = admin_login.json()["data"]["access_token"]
    admin_headers = {"Authorization": f"Bearer {admin_token}"}

    admin_resp = client.post(
        "/api/patients/1/post-discharge",
        headers=admin_headers,
        json={"recovery_status": "Admin Verified"}
    )
    assert admin_resp.status_code == 200


def test_patients_list_and_search(client: TestClient, auth_headers: dict):
    response = client.get("/api/patients", headers=auth_headers)
    assert response.status_code == 200
    patients = response.json()["data"]
    assert len(patients) >= 10

    first_patient = patients[0]
    search_term = str(first_patient["id"])
    search_resp = client.get(f"/api/patients/search?q={search_term}", headers=auth_headers)
    assert search_resp.status_code == 200
    results = search_resp.json()["data"]
    assert any(str(p["id"]) == search_term for p in results)


def test_create_new_patient(client: TestClient, auth_headers: dict):
    new_patient_payload = {
        "first_name": "Alexander",
        "last_name": "Pierce",
        "dob": "1972-06-20",
        "age": 54,
        "sex": "Male",
        "phone": "+1 (555) 345-6789",
        "email": "alex.pierce@example.com",
        "address": "456 Oak Avenue, Springfield, IL",
        "emergency_contact": "Laura Pierce (Wife) - +1 (555) 345-6790",
        "blood_group": "A+",
        "race": "Caucasian",
        "ethnicity": "Non-Hispanic",
        "current_ward": "Ward 5B",
        "current_room": "5B-108",
        "admission_status": "Inpatient",
        "primary_diagnosis": "Type 2 Diabetes Mellitus with Peripheral Angiopathy",
        "known_allergies": "Penicillin",
        "active_medications": "Metformin 500mg, Lisinopril 10mg",
        "safety_badges": ["FALL RISK"]
    }
    response = client.post("/api/patients", json=new_patient_payload, headers=auth_headers)
    assert response.status_code == 201
    created = response.json()["data"]
    assert created["first_name"] == "Alexander"
    assert created["last_name"] == "Pierce"
    assert "DIABETES" in created["safety_badges"]
    assert "PENICILLIN ALLERGY" in created["safety_badges"]


def test_patient_ehr_details(client: TestClient, auth_headers: dict):
    list_resp = client.get("/api/patients?limit=1", headers=auth_headers)
    assert list_resp.status_code == 200
    p_id = list_resp.json()["data"][0]["id"]

    p_resp = client.get(f"/api/patients/{p_id}", headers=auth_headers)
    assert p_resp.status_code == 200
    p = p_resp.json()["data"]
    assert p["id"] == p_id

    encs_resp = client.get(f"/api/patients/{p_id}/encounters", headers=auth_headers)
    assert encs_resp.status_code == 200
    assert isinstance(encs_resp.json()["data"], list)


def test_patient_specific_ai_chat(client: TestClient, auth_headers: dict):
    list_resp = client.get("/api/patients?limit=1", headers=auth_headers)
    p_id = list_resp.json()["data"][0]["id"]

    chat_resp = client.post(
        f"/api/patients/{p_id}/chat",
        json={"message": "What medications is this patient currently taking and what are the diagnoses?"},
        headers=auth_headers
    )
    assert chat_resp.status_code == 200
    chat_data = chat_resp.json()["data"]
    assert chat_data["patient_id"] == p_id
    assert len(chat_data["reply"]) > 10
    assert "Clinical Decision Support" in chat_data["disclaimer"]


def test_patient_report_and_pdf(client: TestClient, auth_headers: dict):
    list_resp = client.get("/api/patients?limit=1", headers=auth_headers)
    p_id = list_resp.json()["data"][0]["id"]

    # Test JSON report endpoint
    rep_resp = client.get(f"/api/patients/{p_id}/report", headers=auth_headers)
    assert rep_resp.status_code == 200
    rep_data = rep_resp.json()["data"]
    assert rep_data["patient"]["id"] == p_id

    # Test PDF generation endpoint
    pdf_resp = client.get(f"/api/patients/{p_id}/report/pdf", headers=auth_headers)
    assert pdf_resp.status_code == 200
    assert pdf_resp.headers["content-type"] == "application/pdf"
    assert len(pdf_resp.content) > 500


def test_predict_readmission_endpoint(client: TestClient, auth_headers: dict):
    payload = {
        "patient_id": 8222157,
        "encounter_id": "ENC-2278392",
        "time_in_hospital": 7,
        "num_lab_procedures": 42,
        "num_medications": 18,
        "number_outpatient": 3,
        "number_emergency": 2,
        "number_inpatient": 2,
        "A1Cresult": "high",
        "insulin": "up",
        "previous_readmissions": 1
    }
    response = client.post("/api/predict/readmission", json=payload, headers=auth_headers)
    assert response.status_code == 200
    pred = response.json()["data"]
    assert 0.0 <= pred["risk_probability"] <= 1.0
    assert pred["risk_level"] in ["Critical", "High", "Moderate", "Low"]


def test_invalid_prediction_payload(client: TestClient, auth_headers: dict):
    response = client.post("/api/predict/readmission", json={
        "time_in_hospital": 0,
        "num_lab_procedures": 10,
        "num_medications": 5,
        "number_outpatient": 0,
        "number_emergency": 0,
        "number_inpatient": 0,
        "A1Cresult": "none",
        "insulin": "none",
        "previous_readmissions": 0
    }, headers=auth_headers)
    assert response.status_code == 422


def test_monthly_risk_report_endpoint(client: TestClient, auth_headers: dict):
    """
    Priority 1.6 Acceptance Test:
    Asserts that GET /api/reports/monthly-risk aggregates real database numbers
    across risk tiers, computed interventions, and longitudinal trends.
    """
    response = client.get("/api/reports/monthly-risk?month=2026-08", headers=auth_headers)
    assert response.status_code == 200
    res = response.json()
    assert res["success"] is True
    data = res["data"]
    assert data["report_month"] == "2026-08"
    assert data["total_patients_scored"] >= 10
    assert "risk_distribution" in data
    assert "High" in data["risk_distribution"]
    assert "Critical" in data["risk_distribution"]
    assert data["intervention_completion_rate"] >= 0.0
    assert len(data["monthly_trends"]) >= 5
    assert len(data["actionable_patients"]) >= 10


def test_monthly_risk_export_csv(client: TestClient, auth_headers: dict):
    """
    Priority 1.6 Acceptance Test:
    Asserts that GET /api/reports/monthly-risk/export generates a downloadable CSV.
    """
    response = client.get("/api/reports/monthly-risk/export?month=2026-08&format=csv", headers=auth_headers)
    assert response.status_code == 200
    assert "text/csv" in response.headers["content-type"]
    assert "attachment; filename=" in response.headers.get("content-disposition", "")
    content = response.content.decode("utf-8")
    assert "MEDINSIGHT AI — MONTHLY RISK STRATIFICATION" in content
    assert "Patient ID,MRN,Patient Name" in content

