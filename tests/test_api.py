import os

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.engine import make_url


@pytest.fixture
def client():
    database_url = os.environ.get("DATABASE_URL")
    if not database_url:
        pytest.fail("Set DATABASE_URL to a disposable Postgres database named langjo_test")

    url = make_url(database_url)
    if url.get_backend_name() != "postgresql" or url.database != "langjo_test":
        pytest.fail("API tests only run against a Postgres database named langjo_test")

    from backend.app.db.database import Base, engine
    from backend.app.db.models.entry_model import Entry  # noqa: F401
    from backend.app.db.models.user_model import User  # noqa: F401
    from backend.app.db.models.vocab_model import Vocab  # noqa: F401
    from backend.app.main import app

    Base.metadata.drop_all(bind=engine)
    try:
        with TestClient(app) as test_client:
            yield test_client
    finally:
        Base.metadata.drop_all(bind=engine)


def signup(client: TestClient) -> tuple[dict, dict[str, str]]:
    response = client.post(
        "/auth/signup",
        json={
            "username": "api_test_user",
            "email": "api-test@example.com",
            "password": "test-password-123",
        },
    )

    assert response.status_code == 201
    body = response.json()
    return body, {"Authorization": f"Bearer {body['accessToken']}"}


def test_signup_login_and_current_user(client: TestClient):
    signup_body, _ = signup(client)

    login_response = client.post(
        "/auth/login",
        data={"username": "api-test@example.com", "password": "test-password-123"},
    )

    assert login_response.status_code == 200
    assert login_response.json()["accessToken"]

    me_response = client.get(
        "/auth/me",
        headers={"Authorization": f"Bearer {login_response.json()['accessToken']}"},
    )
    assert me_response.status_code == 200
    assert me_response.json()["id"] == signup_body["user"]["id"]


def test_create_entry_updates_detail_tree_and_stats(client: TestClient):
    _, headers = signup(client)

    create_response = client.post(
        "/entries",
        json={"body": "今日は晴れです。"},
        headers=headers,
    )

    assert create_response.status_code == 200
    created = create_response.json()
    entry_id = created["entry"]["id"]
    assert type(created["newWordsAdded"]) is int

    detail_response = client.get(f"/entries/{entry_id}", headers=headers)
    assert detail_response.status_code == 200
    detail = detail_response.json()
    assert detail["entry"]["body"] == "今日は晴れです。"
    assert isinstance(detail["vocab"], list)

    tree_response = client.get("/entries/tree", headers=headers)
    assert tree_response.status_code == 200
    tree = tree_response.json()["tree"]
    assert any(
        entry["id"] == entry_id
        for year in tree
        for month in year["children"]
        for entry in month["children"]
    )

    stats_response = client.get("/stats", headers=headers)
    assert stats_response.status_code == 200
    stats = stats_response.json()
    assert stats["totalEntries"] == 1
    assert stats["totalVocab"] == len(detail["vocab"])


def test_entry_routes_require_authentication_and_reject_empty_body(client: TestClient):
    unauthenticated_response = client.get("/entries/tree")
    assert unauthenticated_response.status_code in (401, 403)

    _, headers = signup(client)
    empty_entry_response = client.post(
        "/entries",
        json={"body": "   "},
        headers=headers,
    )
    assert empty_entry_response.status_code == 400