"""Every request has its own id, in the header, in its problem details and in its logs."""

import logging
import uuid

import pytest

from core.request_id import REQUEST_ID_HEADER, RequestIdFilter, _current

pytestmark = pytest.mark.django_db


def _is_uuid(value: str) -> bool:
    return str(uuid.UUID(value)) == value


def test_every_response_carries_a_new_request_id(auth_client):
    first = auth_client.get("/api/v1/me")
    second = auth_client.get("/api/v1/me")
    assert first.status_code == 200
    assert _is_uuid(first[REQUEST_ID_HEADER])
    assert first[REQUEST_ID_HEADER] != second[REQUEST_ID_HEADER]


def test_a_client_sent_request_id_is_ignored(api_client):
    planted = str(uuid.uuid4())
    response = api_client.get("/api/v1/me", HTTP_X_REQUEST_ID=planted)
    assert response[REQUEST_ID_HEADER] != planted
    assert response.json()["request_id"] == response[REQUEST_ID_HEADER]


def test_a_drf_problem_carries_the_request_id(api_client):
    response = api_client.get("/api/v1/me")
    assert response.status_code == 401
    assert response.json()["request_id"] == response[REQUEST_ID_HEADER]


def test_an_unknown_path_carries_the_request_id(api_client):
    response = api_client.get("/api/v1/does-not-exist")
    assert response.status_code == 404
    assert response.json()["request_id"] == response[REQUEST_ID_HEADER]


def test_a_server_error_is_logged_with_the_id_the_person_sees(auth_client, monkeypatch, caplog):
    from accounts import views

    def boom(*args, **kwargs):
        raise RuntimeError("secret internals")

    monkeypatch.setattr(views.UserSerializer, "to_representation", boom)
    request_filter = RequestIdFilter()
    logging.getLogger("core.exceptions").addFilter(request_filter)
    try:
        with caplog.at_level(logging.ERROR, logger="core.exceptions"):
            response = auth_client.get("/api/v1/me")
    finally:
        logging.getLogger("core.exceptions").removeFilter(request_filter)
    assert response.status_code == 500
    request_id = response.json()["request_id"]
    assert request_id == response[REQUEST_ID_HEADER]
    assert [r.request_id for r in caplog.records if r.getMessage() == "unhandled_api_error"] == [
        request_id
    ]


def test_the_filter_leaves_records_outside_a_request_alone():
    record = logging.makeLogRecord({"msg": "celery task"})
    assert RequestIdFilter().filter(record)
    assert not hasattr(record, "request_id")


def test_the_filter_keeps_an_explicit_request_id():
    token = _current.set("from-the-request")
    try:
        record = logging.makeLogRecord({"msg": "internal", "request_id": "explicit"})
        RequestIdFilter().filter(record)
    finally:
        _current.reset(token)
    assert record.request_id == "explicit"


def test_the_web_can_read_the_request_id_header(api_client, settings):
    origin = settings.CORS_ALLOWED_ORIGINS[0]
    response = api_client.get("/api/v1/me", HTTP_ORIGIN=origin)
    assert REQUEST_ID_HEADER.lower() in response["Access-Control-Expose-Headers"].lower()
