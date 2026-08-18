import json
import pytest
from fastapi.testclient import TestClient
from app.main import app


def test_vitals_and_risk_websocket_realtime_broadcast(client: TestClient):
    """
    Priority 1 Acceptance Test:
    Asserts that posting a new bedside vital observation causes:
    1. An OBSERVATION_RECORDED event broadcast over the WebSocket feed.
    2. An automatic re-score triggering a RISK_SCORE_UPDATED event with probability,
       risk_level, and top_factors over the same socket.
    """
    patient_id = 8222157
    encounter_id = "1"

    # Authenticate as doctor to get bearer token for recording vital
    login_resp = client.post("/api/auth/login", json={
        "username": "dr.sarah",
        "password": "doctor123"
    })
    assert login_resp.status_code == 200
    token = login_resp.json()["data"]["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # Open WebSocket connection
    with client.websocket_connect(f"/ws/patients/{patient_id}/encounters/{encounter_id}/vitals") as ws:
        # Send ping and assert pong
        ws.send_text("ping")
        resp = ws.receive_text()
        assert json.loads(resp)["type"] == "pong"

        # Record a new vital sign observation via REST API
        vital_payload = {
            "observation_type": "blood_glucose",
            "name": "Blood Glucose",
            "value": 245,
            "unit": "mg/dL",
            "status": "Elevated",
            "source": "BEDSIDE_POINT_OF_CARE"
        }
        post_resp = client.post(
            f"/api/patients/{patient_id}/encounters/{encounter_id}/vitals",
            json=vital_payload,
            headers=headers
        )
        assert post_resp.status_code == 200

        # Receive observation broadcast
        obs_msg_raw = ws.receive_text()
        obs_msg = json.loads(obs_msg_raw)
        assert obs_msg["type"] == "OBSERVATION_RECORDED"
        assert obs_msg["data"]["value"] == 245

        # Receive real-time risk score update broadcast
        risk_msg_raw = ws.receive_text()
        risk_msg = json.loads(risk_msg_raw)
        assert risk_msg["type"] == "RISK_SCORE_UPDATED"
        data = risk_msg["data"]
        assert "probability" in data
        assert 0.0 <= data["probability"] <= 1.0
        assert data["risk_level"] in ["Critical", "High", "Moderate", "Low"]
        assert "top_factors" in data
        assert len(data["top_factors"]) > 0
