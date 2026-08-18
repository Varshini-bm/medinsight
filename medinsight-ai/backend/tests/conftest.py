import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.database.mongo_seed import seed_mongodb

@pytest.fixture(scope="session", autouse=True)
def setup_db():
    seed_mongodb()

@pytest.fixture
def client():
    return TestClient(app)

@pytest.fixture
def auth_headers(client):
    response = client.post("/api/auth/login", json={
        "username": "dr.sarah",
        "password": "doctor123"
    })
    assert response.status_code == 200
    token = response.json()["data"]["access_token"]
    return {"Authorization": f"Bearer {token}"}

