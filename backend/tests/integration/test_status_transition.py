def test_get_statuses(client):
    response = client.get("/statuses/")
    assert response.status_code == 200
    data = response.json()
    assert isinstance(data, list)
    assert len(data) > 0
    for status in data:
        assert "status" in status
        assert "label" in status
        assert "color" in status
        assert "description" in status
        assert "is_terminal" in status


def test_get_transitions(client):
    response = client.get("/statuses/available/transitions")
    assert response.status_code == 200
    data = response.json()
    assert isinstance(data, list)
    assert len(data) > 0
    for transition in data:
        assert "from_status" in transition
        assert "to_status" in transition
        assert "label" in transition
        assert "description" in transition
        assert "requires_return" in transition


# =====================================================
# Effective date on status changes
# =====================================================

from datetime import datetime, timedelta, timezone


def _parse(value: str) -> datetime:
    dt = datetime.fromisoformat(value.replace("Z", "+00:00"))
    return dt.replace(tzinfo=timezone.utc) if dt.tzinfo is None else dt


def _create_device(client) -> int:
    response = client.post("/devices", json={
        "device_type": "Test_Laptop",
        "model": "Test Model",
        "status": "available",
    })
    assert response.status_code == 201
    return response.json()["device_id"]


def _create_assigned_device(client) -> tuple[int, dict]:
    device_id = _create_device(client)
    employee = client.post("/employees", json={
        "first_name": "Effective",
        "last_name": "Date",
        "email": "effective.date@example.com",
        "job_title": "Tester",
        "is_active": True,
    })
    assert employee.status_code == 201
    assignment = client.post("/assignments", json={
        "device_id": device_id,
        "employee_id": employee.json()["employee_id"],
    })
    assert assignment.status_code == 201
    return device_id, assignment.json()


def test_status_change_defaults_effective_at_to_now(client):
    device_id = _create_device(client)
    response = client.post(f"/devices/{device_id}/status", json={"to_status": "maintenance"})
    assert response.status_code == 200

    log = client.get(f"/devices/{device_id}/status-log").json()
    entry = next(e for e in log if e["to_status"] == "maintenance")
    delta = abs(_parse(entry["effective_at"]) - datetime.now(timezone.utc))
    assert delta < timedelta(minutes=1)


def test_backdated_return_transition_sets_returned_at(client):
    device_id, assignment = _create_assigned_device(client)
    # Backdate to the moment of assignment (tests run in one transaction, so
    # the DB's now() is the transaction start, which is in the past).
    effective = _parse(assignment["assigned_at"])
    assert effective <= datetime.now(timezone.utc)

    response = client.post(f"/devices/{device_id}/status", json={
        "to_status": "maintenance",
        "effective_at": effective.isoformat(),
    })
    assert response.status_code == 200

    log = client.get(f"/devices/{device_id}/status-log").json()
    entry = next(e for e in log if e["to_status"] == "maintenance")
    assert abs(_parse(entry["effective_at"]) - effective) < timedelta(seconds=1)
    assert _parse(entry["changed_at"]) <= datetime.now(timezone.utc)

    history = client.get(f"/devices/{device_id}/history").json()
    closed = next(h for h in history if h["assignment_id"] == assignment["assignment_id"])
    assert closed["returned_at"] is not None
    # returned_at is a naive `timestamp` column stored in the DB session's local
    # time, the same zone assigned_at is serialized in, so compare wall clocks.
    returned_wall = datetime.fromisoformat(closed["returned_at"]).replace(tzinfo=None)
    assert abs(returned_wall - effective.replace(tzinfo=None)) < timedelta(seconds=1)


def test_effective_at_in_future_is_rejected(client):
    device_id = _create_device(client)
    future = datetime.now(timezone.utc) + timedelta(days=1)
    response = client.post(f"/devices/{device_id}/status", json={
        "to_status": "maintenance",
        "effective_at": future.isoformat(),
    })
    assert response.status_code == 400


def test_effective_at_before_assignment_is_rejected(client):
    device_id, _assignment = _create_assigned_device(client)
    past = datetime.now(timezone.utc) - timedelta(days=30)
    response = client.post(f"/devices/{device_id}/status", json={
        "to_status": "maintenance",
        "effective_at": past.isoformat(),
    })
    assert response.status_code == 400


def test_effective_at_before_previous_change_is_rejected(client):
    device_id = _create_device(client)
    first = client.post(f"/devices/{device_id}/status", json={"to_status": "maintenance"})
    assert first.status_code == 200

    past = datetime.now(timezone.utc) - timedelta(days=30)
    response = client.post(f"/devices/{device_id}/status", json={
        "to_status": "available",
        "effective_at": past.isoformat(),
    })
    assert response.status_code == 400
