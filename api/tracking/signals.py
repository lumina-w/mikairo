"""Domain events other modules subscribe to (gamification, notifications).

- period_evaluated(result, previous) : a closed period of the habit's own
  horizon was (re)evaluated; `previous` is a dict with the earlier
  met_minimum, met_target and protected_by_freeze, or None on the first
  evaluation (R18 coins).
- milestone_achieved(milestone) / milestone_revoked(milestone) : R9.
"""

from django.dispatch import Signal

period_evaluated = Signal()
milestone_achieved = Signal()
milestone_revoked = Signal()
user_evaluated = Signal()  # (user, now): the hourly job finished a user (weekly report)
