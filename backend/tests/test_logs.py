import logging

from orion.config import Settings
from orion.logs import setup_logging


def test_logs_go_to_the_file_once_even_after_two_setups(tmp_path):
    logger = logging.getLogger("orion")
    before = logger.handlers[:], logger.level
    try:
        for _ in range(2):
            setup_logging(console=False, settings=Settings(_env_file=None, LOG_DIR=str(tmp_path)))
        logging.getLogger("orion.test").info("started")
        assert (tmp_path / "orion.log").read_text().count("orion.test - INFO - started") == 1
    finally:
        for handler in logger.handlers[:]:
            logger.removeHandler(handler)
            handler.close()
        logger.handlers, level = before
        logger.setLevel(level)
