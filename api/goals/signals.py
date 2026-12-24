"""Domain events of goals.

- goal_closed(goal) : a goal or sub-goal was approved or failed (reports
  rebuild the closed period it ends in, flow 17).
"""

from django.dispatch import Signal

goal_closed = Signal()
