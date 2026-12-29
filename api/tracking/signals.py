"""Domain events other modules subscribe to (gamification, notifications).

- period_evaluated(result, previous) : a closed period of the habit's own
  horizon was (re)evaluated; `previous` is a dict with the earlier
  met_minimum, met_target and protected_by_freeze, or None on the first
  evaluation (R18 coins).
- milestone_achieved(milestone) / milestone_revoked(milestone) : R9.
- horizon_closing(horizon) : sent inside the evaluation when a horizon first
  closes, so its bonus is written in the same transaction (flow 19).
- horizon_closed(horizon) : a habit's implementation horizon closed approved
  or failed, once (flow 18 decision 4).
- limit_proposed(habit, period_start, current_limit, proposed_limit) : an
  approved week of a quit habit stayed below its limit (flow 18 decision 5).
- streak_checked(habit, broken, lost) : the runs of the habit's own streak were
  counted; `broken` holds the start of every closed period that ended one and
  `lost` the run the last closed period ended, or None (flow 18 decision 8).
- habit_evaluated(habit) : a habit was (re)evaluated after a log change or by
  the job (goal process metrics, flow 14).
"""

from django.dispatch import Signal

period_evaluated = Signal()
milestone_achieved = Signal()
milestone_revoked = Signal()
habit_evaluated = Signal()
horizon_closing = Signal()
horizon_closed = Signal()
limit_proposed = Signal()
streak_checked = Signal()
user_evaluated = Signal()  # (user, now): the hourly job finished a user (weekly report)
