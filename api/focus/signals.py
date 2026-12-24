"""Domain events of focus sessions.

- session_changed(session) : a session was saved or deleted after it started
  (reports rebuild a closed period it falls in, flow 17).
"""

from django.dispatch import Signal

session_changed = Signal()
