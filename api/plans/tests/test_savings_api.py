"""Flow 24: the savings plans of an objective measured in money (R36)."""

import uuid

import pytest

from accounts.tests.factories import UserFactory
from core.models import SyncTombstone
from gamification.models import CoinTransaction
from goals.models import Goal
from plans.models import SavingsMovement, SavingsPlan
from plans.services.export import export_savings_movements, export_savings_plans
from plans.services.savings import MAX_PLANS
from vision.models import Checkpoint, Objective
from vision.tests.test_vision_api import (
    achievement,
    clock,
    code,
    goal_body,
    in_area,
    new_habit,
    objective,
    vision,
)

pytestmark = pytest.mark.django_db
API = "/api/v1"
__all__ = ["clock", "vision"]  # fixtures of flow 21


def key():
    return {"Idempotency-Key": uuid.uuid4().hex}


def ok(response, status=200):
    assert response.status_code == status, response.json()
    return response.json()


def guitar(client, **over):
    """A material objective of 2,400,000 COP with a checkpoint in each quarter end asked."""
    return objective(
        client,
        **{
            "type": "material",
            "title": "Comprar la guitarra",
            "area": "leisure",
            "deadline": "2027-12-31",
            "unit": "money",
            "currency": "cop",
            "start_value": 0,
            "minimum": 2_400_000,
            "target": 2_400_000,
            "checkpoints": [
                {"span": "quarter", "period_start": p, "expected_value": 100_000}
                for p in ("2027-01-01", "2027-04-01")
            ],
            **over,
        },
    )


def plan_body(**over):
    return {
        "name": "Guitarra",
        "total": 2_400_000,
        "starting_amount": 0,
        "deadline": "2027-12-31",
        "frequency": "monthly",
        "day": 15,
        **over,
    }


def create(client, target, **over):
    return client.post(f"{API}/objectives/{target}/savings-plans", plan_body(**over), headers=key())


def read(client, target):
    return ok(client.get(f"{API}/objectives/{target}/savings-plans"))


def move(client, plan, amount, day, **over):
    return client.post(
        f"{API}/savings-plans/{plan}/movements",
        {"amount": amount, "local_date": day, **over},
        headers=key(),
    )


def value(client, target):
    return ok(client.get(f"{API}/objectives/{target}"))["current_value"]


def field(response):
    assert response.status_code == 400, response.json()
    return {name: items[0]["code"] for name, items in response.json()["errors"].items()}


def push(client, op="upsert", **data):
    body = {"entity": "savings_movement", "op": op, "data": data}
    response = client.post(
        f"{API}/sync/push", {"device_id": "phone", "operations": [body]}, headers=key()
    )
    return ok(response)["results"][0]


@pytest.fixture
def saving(vision, auth_client):
    """The guitar and its plan, from 10-01-2027."""
    target = guitar(auth_client)["id"]
    return target, ok(create(auth_client, target), 201)["plans"][0]["id"]


class TestPlans:
    def test_create_answers_the_numbers(self, vision, auth_client):
        target = guitar(auth_client)["id"]
        body = ok(create(auth_client, target), 201)
        plan = body["plans"][0]
        assert (plan["contribution"], plan["periods_left"]) == (200_000, 12)
        assert (plan["due_on"], plan["state"]) == ("2027-01-15", "on_time")
        assert body["currency"] == "cop" and body["editable"]
        assert ok(auth_client.get(f"{API}/objectives/{target}"))["savings_plans"] == 1

    def test_preview_saves_nothing(self, vision, auth_client):
        target = guitar(auth_client)["id"]
        url = f"{API}/objectives/{target}/savings-plans/preview"
        body = ok(auth_client.post(url, plan_body()))
        assert (body["contribution"], body["periods_left"]) == (200_000, 12)
        assert [c["proposed_value"] for c in body["checkpoints"]] == [
            600_000,
            1_200_000,
        ]
        assert not SavingsPlan.objects.exists()

    def test_the_starting_amount_counts_at_once(self, vision, auth_client):
        target = guitar(auth_client)["id"]
        ok(create(auth_client, target, starting_amount=400_000), 201)
        body = ok(auth_client.get(f"{API}/objectives/{target}"))
        assert body["current_value"] == 400_000
        assert body["progress_pct"] == 16.67

    @pytest.mark.parametrize(
        ("over", "error"),
        [
            ({"name": "  "}, {"name": "blank"}),
            ({"total": 100, "starting_amount": 100}, {"total": "out_of_order"}),
            ({"frequency": "weekly", "day": 8}, {"day": "out_of_range"}),
            ({"deadline": "2028-01-01"}, {"deadline": "outside_period"}),
            ({"deadline": "2027-01-09"}, {"deadline": "outside_period"}),
        ],
    )
    def test_fields(self, vision, auth_client, over, error):
        target = guitar(auth_client)["id"]
        assert field(create(auth_client, target, **over)) == error

    def test_needs_money_that_goes_up(self, vision, auth_client):
        for target in (
            objective(auth_client)["id"],
            achievement(auth_client)["id"],
            guitar(
                auth_client,
                type="measurable",
                area="money",
                title="Bajar la deuda",
                direction="down",
                start_value=300,
                minimum=200,
                target=100,
                checkpoints=[],
            )["id"],
        ):
            response = create(auth_client, target)
            assert (response.status_code, code(response)) == (422, "savings_not_available")

    def test_a_plan_or_a_habit_not_both(self, vision, auth_client):
        sub = in_area("money", unit="money")
        habit = ok(
            new_habit(auth_client, sub, title="Ahorrar", unit="money", minimum=1, target=1), 201
        )["id"]
        target = guitar(auth_client, habit=habit)["id"]
        assert code(create(auth_client, target)) == "objective_computed"
        url = f"{API}/objectives/{target}"
        ok(auth_client.patch(url, {"habit": None}))
        ok(create(auth_client, target), 201)
        assert field(auth_client.patch(url, {"habit": habit})) == {"habit": "has_savings_plan"}

    def test_limit(self, vision, auth_client):
        target = guitar(auth_client)["id"]
        for _n in range(MAX_PLANS):
            ok(create(auth_client, target), 201)
        response = create(auth_client, target)
        assert code(response) == "savings_limit_reached"
        assert response.json()["limit"] == MAX_PLANS

    def test_edit_works_it_out_again(self, saving, auth_client):
        _target, plan = saving
        body = ok(
            auth_client.patch(
                f"{API}/savings-plans/{plan}", {"deadline": "2027-06-30", "name": "Fondo"}
            )
        )["plans"][0]
        assert (body["name"], body["contribution"]) == ("Fondo", 400_000)
        response = auth_client.patch(f"{API}/savings-plans/{plan}", {"frequency": "weekly"})
        assert field(response) == {"day": "out_of_range"}

    def test_a_past_deadline_does_not_block_other_edits(self, saving, auth_client, clock):
        _target, plan = saving
        url = f"{API}/savings-plans/{plan}"
        ok(auth_client.patch(url, {"deadline": "2027-02-28"}))
        clock(2027, 3, 5)
        assert ok(auth_client.patch(url, {"name": "Otro"}))["plans"][0]["state"] == "overdue"

    def test_the_objective_keeps_its_measure(self, saving, auth_client):
        target, _plan = saving
        url = f"{API}/objectives/{target}"
        assert field(auth_client.patch(url, {"currency": "usd"})) == {"currency": "immutable"}
        assert field(auth_client.patch(url, {"deadline": "2027-11-30"})) == {
            "deadline": "before_savings_plan"
        }

    def test_delete_erases_its_movements_and_returns_to_the_last_value(self, vision, auth_client):
        target = guitar(auth_client)["id"]
        ok(
            auth_client.post(
                f"{API}/objectives/{target}/readings",
                {"local_date": "2027-01-10", "value": 70_000},
            ),
            201,
        )
        plan = ok(create(auth_client, target), 201)["plans"][0]["id"]
        moved = ok(move(auth_client, plan, 500_000, "2027-01-10"), 201)["id"]
        assert value(auth_client, target) == 500_000
        assert ok(auth_client.delete(f"{API}/savings-plans/{plan}"))["plans"] == []
        assert value(auth_client, target) == 70_000
        assert not SavingsMovement.objects.exists()
        assert SyncTombstone.objects.filter(entity="savings_movement", object_id=moved).exists()

    def test_no_value_by_hand(self, saving, auth_client):
        response = auth_client.post(
            f"{API}/objectives/{saving[0]}/readings", {"local_date": "2027-01-10", "value": 5}
        )
        assert code(response) == "objective_computed"

    def test_other_user(self, saving, auth_client, api_client):
        target, plan = saving
        moved = ok(move(auth_client, plan, 100, "2027-01-10"), 201)["id"]
        api_client.force_login(UserFactory())
        for method, url in (
            ("get", f"objectives/{target}/savings-plans"),
            ("post", f"objectives/{target}/savings-plans/preview"),
            ("post", f"objectives/{target}/savings-plans/checkpoints"),
            ("patch", f"savings-plans/{plan}"),
            ("delete", f"savings-plans/{plan}"),
            ("get", f"savings-plans/{plan}/movements"),
            ("patch", f"savings-movements/{moved}"),
            ("delete", f"savings-movements/{moved}"),
        ):
            assert getattr(api_client, method)(f"{API}/{url}").status_code == 404, url
        assert create(api_client, target).status_code == 404
        assert move(api_client, plan, 100, "2027-01-10").status_code == 404
        assert (
            push(
                api_client,
                id=moved,
                plan=plan,
                amount=1,
                local_date="2027-01-10",
                updated_at="2027-01-10T12:00:00Z",
            )["code"]
            == "not_found"
        )


class TestCheckpoints:
    def expected(self, target):
        rows = Checkpoint.objects.filter(objective=target).order_by("period_start")
        return [c.expected_value for c in rows]

    def test_filled_only_when_accepted(self, vision, auth_client):
        target = guitar(auth_client)["id"]
        ok(create(auth_client, target), 201)
        assert self.expected(target) == [100_000] * 2
        body = ok(auth_client.post(f"{API}/objectives/{target}/savings-plans/checkpoints"))
        assert self.expected(target) == [600_000, 1_200_000]
        assert all(c["expected_value"] == c["proposed_value"] for c in body["checkpoints"])

    def test_filled_on_create_and_never_by_themselves(self, vision, auth_client):
        target = guitar(auth_client)["id"]
        plan = ok(create(auth_client, target, fill_checkpoints=True), 201)["plans"][0]["id"]
        ok(auth_client.patch(f"{API}/savings-plans/{plan}", {"deadline": "2027-06-30"}))
        assert self.expected(target) == [600_000, 1_200_000]
        assert [c["proposed_value"] for c in read(auth_client, target)["checkpoints"]] == [
            1_200_000,
            2_400_000,
        ]

    def test_a_closed_one_stays(self, saving, auth_client, clock):
        target, _plan = saving
        clock(2027, 4, 2)
        ok(auth_client.post(f"{API}/objectives/{target}/savings-plans/checkpoints"))
        first, second = self.expected(target)
        assert first == 100_000 and second > first

    def test_several_plans_add_up(self, saving, auth_client):
        target, _plan = saving
        body = ok(create(auth_client, target, name="Estuche", total=1_200_000), 201)
        assert body["checkpoints"][0]["proposed_value"] == 900_000
        assert body["checkpoints"][1]["proposed_value"] == 1_800_000

    def test_a_checkpoint_closes_with_what_was_saved(self, saving, auth_client, clock, user):
        from tracking.services.evaluation import evaluate_user

        target, plan = saving
        ok(move(auth_client, plan, 150_000, "2027-01-10"), 201)
        now = clock(2027, 4, 1)
        evaluate_user(user, now)
        row = Checkpoint.objects.filter(objective=target).order_by("period_start")[0]
        assert (row.result, row.final_value) == ("reached", 150_000)


class TestMovements:
    def test_the_objective_follows_them(self, saving, auth_client):
        target, plan = saving
        moved = ok(move(auth_client, plan, 500_000, "2027-01-10", note=" Prima "), 201)
        assert moved["note"] == "Prima"
        ok(move(auth_client, plan, -100_000, "2027-01-10"), 201)
        assert value(auth_client, target) == 400_000
        row = read(auth_client, target)["plans"][0]
        assert (row["saved"], row["pending"]) == (400_000, 0)
        url = f"{API}/savings-movements/{moved['id']}"
        ok(auth_client.patch(url, {"amount": 300_000}))
        assert value(auth_client, target) == 200_000
        rows = ok(auth_client.get(f"{API}/savings-plans/{plan}/movements"))
        assert sorted(r["amount"] for r in rows) == [-100_000, 300_000]

    def test_never_below_zero(self, saving, auth_client, clock):
        _target, plan = saving
        clock(2027, 1, 20)
        assert code(move(auth_client, plan, -1, "2027-01-20")) == "savings_balance_negative"
        moved = ok(move(auth_client, plan, 500, "2027-01-15"), 201)["id"]
        assert code(move(auth_client, plan, -100, "2027-01-12")) == "savings_balance_negative"
        ok(move(auth_client, plan, -400, "2027-01-16"), 201)
        url = f"{API}/savings-movements/{moved}"
        assert code(auth_client.delete(url)) == "savings_balance_negative"
        assert SavingsMovement.objects.count() == 2

    def test_fields(self, saving, auth_client):
        _target, plan = saving
        assert field(move(auth_client, plan, 0, "2027-01-10")) == {"amount": "zero"}
        for day in ("2027-01-09", "2027-01-11"):
            assert field(move(auth_client, plan, 5, day)) == {"local_date": "outside_period"}

    def test_closed_objective_is_read_only(self, saving, auth_client):
        target, plan = saving
        moved = ok(move(auth_client, plan, 2_400_000, "2027-01-10"), 201)["id"]
        assert not read(auth_client, target)["editable"]
        for response in (
            move(auth_client, plan, 100, "2027-01-10"),
            auth_client.delete(f"{API}/savings-movements/{moved}"),
            auth_client.delete(f"{API}/savings-plans/{plan}"),
            create(auth_client, target),
            auth_client.post(f"{API}/objectives/{target}/savings-plans/preview", plan_body()),
        ):
            assert code(response) == "objective_not_active"

    def test_complete_achieves_the_objective(self, saving, auth_client):
        target, plan = saving
        ok(move(auth_client, plan, 2_400_000, "2027-01-10"), 201)
        assert read(auth_client, target)["plans"][0]["state"] == "complete"
        assert Objective.objects.get(id=target).status == "achieved"
        assert not CoinTransaction.objects.exists()


class TestSync:
    def item(self, plan, **over):
        return {
            "id": str(uuid.uuid4()),
            "plan": plan,
            "amount": 100_000,
            "local_date": "2027-01-10",
            "note": None,
            "updated_at": "2027-01-10T11:00:00Z",
            **over,
        }

    def test_two_devices_add_up(self, saving, auth_client):
        target, plan = saving
        for _device in range(2):
            assert push(auth_client, **self.item(plan))["status"] == "applied"
        assert value(auth_client, target) == 200_000

    def test_the_same_one_again(self, saving, auth_client):
        target, plan = saving
        item = self.item(plan)
        assert push(auth_client, **item)["status"] == "applied"
        assert push(auth_client, **item)["status"] == "duplicate"
        older = {**item, "amount": 1, "updated_at": "2027-01-10T10:00:00Z"}
        assert push(auth_client, **older)["status"] == "conflict"
        newer = {**item, "amount": 300, "updated_at": "2027-01-10T11:30:00Z"}
        assert push(auth_client, **newer)["server_version"]["amount"] == 300
        assert value(auth_client, target) == 300

    def test_a_deleted_one_stays_deleted(self, saving, auth_client):
        _target, plan = saving
        item = self.item(plan)
        push(auth_client, **item)
        url = f"{API}/savings-movements/{item['id']}"
        assert auth_client.delete(url).status_code == 204
        assert push(auth_client, **item)["code"] == "not_found"
        assert push(auth_client, op="delete", **item)["status"] == "rejected"

    def test_refused(self, saving, auth_client):
        _target, plan = saving
        result = push(auth_client, **self.item(plan, amount=-5))
        assert (result["status"], result["code"]) == ("rejected", "savings_balance_negative")
        item = self.item(plan)
        push(auth_client, **item)
        other = ok(create(auth_client, _target), 201)["plans"][1]["id"]
        moved = {**item, "plan": other, "updated_at": "2027-01-10T11:30:00Z"}
        assert push(auth_client, **moved)["errors"]["plan"][0]["code"] == "immutable"

    def test_pulled(self, saving, auth_client):
        _target, plan = saving
        push(auth_client, **self.item(plan))
        changes = ok(auth_client.get(f"{API}/sync/pull"))["changes"]
        found = {c["entity"]: c["data"] for c in changes}
        assert found["savings_plan"]["frequency"] == "monthly"
        assert "saved" not in found["savings_plan"]
        assert found["savings_movement"]["plan"] == plan


class TestEndedYear:
    """R32 and R30: only read, but what a device recorded in time is kept."""

    def test_only_read(self, saving, auth_client, clock):
        target, plan = saving
        clock(2028, 1, 1)
        for response in (
            create(auth_client, target),
            auth_client.delete(f"{API}/savings-plans/{plan}"),
            move(auth_client, plan, 700, "2027-12-31"),
        ):
            assert (response.status_code, response.json()["code"]) == (409, "vision_year_closed")
        assert ok(auth_client.get(f"{API}/objectives/{target}/savings-plans"))["editable"] is False


class TestToday:
    def lines(self, client, day=None):
        query = f"?date={day}" if day else ""
        return ok(client.get(f"{API}/today{query}"))["contributions"]

    def test_from_its_day_until_the_period_has_it(self, saving, auth_client, clock):
        target, plan = saving
        assert self.lines(auth_client) == []
        clock(2027, 1, 16)
        line = self.lines(auth_client)[0]
        assert (line["plan"], line["amount"], line["due_on"]) == (
            plan,
            200_000,
            "2027-01-15",
        )
        assert (line["objective"], line["area"]) == (target, "leisure")
        assert self.lines(auth_client, "2027-01-15") == []
        ok(move(auth_client, plan, 50_000, "2027-01-16"), 201)
        assert self.lines(auth_client)[0]["amount"] == 150_000
        ok(move(auth_client, plan, 150_000, "2027-01-16"), 201)
        assert self.lines(auth_client) == []

    def test_a_missed_one_does_not_pile_up(self, saving, auth_client, clock):
        clock(2027, 2, 1)
        assert self.lines(auth_client) == []
        clock(2027, 2, 15)
        assert self.lines(auth_client)[0]["amount"] == 219_000

    def test_not_when_the_objective_is_closed(self, saving, auth_client, clock):
        clock(2027, 1, 16)
        ok(auth_client.post(f"{API}/objectives/{saving[0]}/drop", {}))
        assert self.lines(auth_client) == []


class TestGoals:
    METRIC = {
        "title": "Ahorrado",
        "kind": "process",
        "process_source": "savings_total",
        "minimum": 300_000,
        "target": 600_000,
    }

    @pytest.fixture(autouse=True)
    def _clock(self, clock):
        self.clock = clock

    def goal(self, client, target):
        """Created before its quarter starts; then 10 January again."""
        checkpoint = Checkpoint.objects.filter(objective=target).order_by("period_start")[0]
        self.clock(2026, 12, 28)
        response = client.post(
            f"{API}/goals",
            goal_body(str(checkpoint.id), metrics=[self.METRIC]),
            headers=key(),
        )
        self.clock(2027, 1, 10)
        return response

    def test_reads_what_was_put_aside(self, vision, auth_client):
        target = guitar(auth_client)["id"]
        assert field(self.goal(auth_client, target)) == {
            "metrics.0.process_source": "no_savings_plan"
        }
        body = ok(create(auth_client, target, starting_amount=400_000), 201)
        plan = body["plans"][0]["id"]
        goal = ok(self.goal(auth_client, target), 201)
        metric = goal["metrics"][0]
        assert (metric["unit"], metric["currency"], metric["current_value"]) == ("money", "cop", 0)
        ok(move(auth_client, plan, 150_000, "2027-01-10"), 201)
        metric = ok(auth_client.get(f"{API}/goals/{goal['id']}"))["metrics"][0]
        assert (metric["current_value"], metric["progress_pct"]) == (150_000, 25)

    def sub_goal(self, client, goal):
        body = goal_body("", metrics=[self.METRIC], subgoal_of=goal["id"], title="Enero")
        body.pop("checkpoint")
        category = in_area("leisure").category.key
        body |= {"horizon": "monthly", "period_start": "2027-01-01", "category": category}
        return ok(client.post(f"{API}/goals", body, headers=key()), 201)

    def saved(self, client, goal):
        return ok(client.get(f"{API}/goals/{goal['id']}"))["metrics"][0]["current_value"]

    def test_a_sub_goal_reads_them_too(self, saving, auth_client):
        target, plan = saving
        sub = self.sub_goal(auth_client, ok(self.goal(auth_client, target), 201))
        ok(move(auth_client, plan, 60_000, "2027-01-10"), 201)
        assert self.saved(auth_client, sub) == 60_000

    def test_a_goal_linked_without_a_checkpoint_reads_them(self, saving, auth_client):
        target, plan = saving
        goal = ok(self.goal(auth_client, target), 201)
        sub = self.sub_goal(auth_client, goal)
        Goal.objects.filter(id=goal["id"]).update(objective=target, checkpoint=None)
        ok(move(auth_client, plan, 60_000, "2027-01-10"), 201)
        assert [self.saved(auth_client, row) for row in (goal, sub)] == [60_000, 60_000]


class TestPrivacy:
    def test_export_and_objective_deletion(self, saving, auth_client, user):
        target, plan = saving
        ok(move(auth_client, plan, 700, "2027-01-10", note="Uno"), 201)
        assert [(p["name"], p["currency"]) for p in export_savings_plans(user)] == [
            ("Guitarra", "cop")
        ]
        assert [(m["amount"], m["note"]) for m in export_savings_movements(user)] == [(700, "Uno")]
        assert auth_client.delete(f"{API}/objectives/{target}").status_code == 204
        assert export_savings_plans(user) == [] and not SavingsMovement.objects.exists()

    def test_account_deletion(self, saving, auth_client, user):
        ok(move(auth_client, saving[1], 700, "2027-01-10"), 201)
        user.delete()
        assert not SavingsPlan.objects.exists() and not SavingsMovement.objects.exists()


def test_the_starting_day_of_a_plan_for_next_year(clock, auth_client):
    clock(2027, 12, 20)
    ok(auth_client.put(f"{API}/visions/2028", {"phrase": "Otro"}), 201)
    from vision.tests.test_vision_api import create as create_objective

    target = ok(
        create_objective(
            auth_client,
            year=2028,
            type="material",
            title="Viaje",
            unit="money",
            currency="usd",
            start_value=0,
            minimum=1200_00,
            target=1200_00,
            deadline="2028-12-31",
            checkpoints=[],
        ),
        201,
    )["id"]
    body = ok(
        create(
            auth_client, target, total=1200_00, starting_amount=50_00, deadline="2028-12-31", day=1
        ),
        201,
    )
    plan = body["plans"][0]
    assert (plan["first_day"], plan["state"]) == ("2028-01-01", "not_started")
    assert plan["contribution"] == 96_00
    assert value(auth_client, target) == 50_00
