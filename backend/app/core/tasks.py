"""#118 background work: slow jobs (Facebook posts now, emails later) run after the response is sent,
so people get an instant answer. Tasks are kept referenced until they finish and their errors are logged.

For heavy or many jobs across several servers, move these calls to a queue worker (e.g. ARQ with Redis);
the call sites only use `spawn`, so that change stays in this file."""

import asyncio
import logging
from collections.abc import Coroutine
from typing import Any

logger = logging.getLogger("app.tasks")
_running: set[asyncio.Task[Any]] = set()


def spawn(coro: Coroutine[Any, Any, Any], name: str = "task") -> None:
    try:
        loop = asyncio.get_running_loop()
    except RuntimeError:
        coro.close()
        logger.warning("No event loop for background task %s", name)
        return
    task = loop.create_task(coro, name=name)
    _running.add(task)

    def _done(t: asyncio.Task[Any]) -> None:
        _running.discard(t)
        if not t.cancelled() and t.exception() is not None:
            logger.error("Background task %s failed", name, exc_info=t.exception())

    task.add_done_callback(_done)


async def drain(timeout: float = 10) -> None:
    """Wait for running tasks on shutdown so a deploy doesn't cut a post in half."""
    if _running:
        await asyncio.wait(list(_running), timeout=timeout)
