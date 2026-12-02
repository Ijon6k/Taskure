"""Worker entry point — starts all worker processes."""

import asyncio
import os

from .indexing_worker import register as register_indexing
from .journal_worker import close as close_journal
from .journal_worker import register as register_journal
from .memory_worker import close as close_memory
from .memory_worker import register as register_memory
from .outbox_poller import OutboxPoller


async def main():
    poll_interval = int(os.getenv("AI_WORKER_POLL_INTERVAL", "5"))
    poller = OutboxPoller(poll_interval=poll_interval)

    register_indexing(poller)
    register_memory(poller)
    register_journal(poller)

    try:
        await poller.start()
    finally:
        await close_journal()
        await close_memory()


if __name__ == "__main__":
    asyncio.run(main())
