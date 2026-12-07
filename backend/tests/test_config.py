from orion.config import BACKEND_DIR, Settings


def test_paths_do_not_depend_on_the_working_directory():
    s = Settings(_env_file=None, KB_DIR="data/other_kb", LOG_DIR="/var/log/orion")
    assert s.KB_DIR == str(BACKEND_DIR / "data/other_kb")
    assert s.LOG_DIR == "/var/log/orion"
    assert (BACKEND_DIR / "pyproject.toml").exists()
