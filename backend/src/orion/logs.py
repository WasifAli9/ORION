"""Logs on the console and in one file per day. Never log what a customer wrote."""

import logging
import sys
from logging.handlers import TimedRotatingFileHandler
from pathlib import Path

from orion.config import Settings, get_settings

KEEP_DAYS = 10
FORMAT = "%(asctime)s - %(name)s - %(levelname)s - %(message)s"


def setup_logging(console: bool = True, settings: Settings | None = None) -> None:
    """Call once when the server or a script starts. Today's file is orion.log; older days get a date."""
    s = settings or get_settings()
    directory = Path(s.LOG_DIR)
    directory.mkdir(parents=True, exist_ok=True)
    handlers: list[logging.Handler] = [
        TimedRotatingFileHandler(directory / "orion.log", when="midnight", backupCount=KEEP_DAYS, encoding="utf-8")
    ]
    if console:
        handlers.append(logging.StreamHandler(sys.stdout))
    logger = logging.getLogger("orion")
    for old in logger.handlers[:]:
        logger.removeHandler(old)
        old.close()
    for handler in handlers:
        handler.setFormatter(logging.Formatter(FORMAT, datefmt="%Y-%m-%d %H:%M:%S"))
        logger.addHandler(handler)
    logger.setLevel(s.LOG_LEVEL.upper())
