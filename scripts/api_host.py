"""Start the API in its own console so a reload does not stop the website."""

import os
import signal
import subprocess
import sys

CREATE_NEW_CONSOLE = 0x00000010
CREATE_NEW_PROCESS_GROUP = 0x00000200
STARTF_USESHOWWINDOW = 0x00000001


def main() -> int:
    startup = subprocess.STARTUPINFO()
    startup.dwFlags |= STARTF_USESHOWWINDOW
    startup.wShowWindow = 0
    proc = subprocess.Popen(
        [sys.executable, "-m", "uvicorn", "orion.api:app", "--reload"],
        creationflags=CREATE_NEW_CONSOLE | CREATE_NEW_PROCESS_GROUP,
        startupinfo=startup,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
        bufsize=1,
        env={**os.environ, "PYTHONUNBUFFERED": "1"},
    )

    def stop(*_args: object) -> None:
        if proc.poll() is None:
            subprocess.run(
                ["taskkill", "/pid", str(proc.pid), "/t", "/f"],
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
            )

    signal.signal(signal.SIGINT, stop)
    signal.signal(signal.SIGTERM, stop)
    try:
        assert proc.stdout is not None
        for line in proc.stdout:
            sys.stdout.write(line)
            sys.stdout.flush()
    finally:
        stop()
    return proc.wait() or 0


if __name__ == "__main__":
    raise SystemExit(main())
