import argparse

import uvicorn

from backend.app.db.init_db import init_db


def main() -> None:
    parser = argparse.ArgumentParser(description="Run internal-markdown-system")
    parser.add_argument("--host", default="127.0.0.1", help="Host interface to bind")
    parser.add_argument("--port", default=8000, type=int, help="Port to listen on")
    parser.add_argument(
        "--network",
        action="store_true",
        help="Bind to 0.0.0.0 so devices on the internal network can connect",
    )
    args = parser.parse_args()

    host = "0.0.0.0" if args.network else args.host
    init_db()
    uvicorn.run("backend.app.main:app", host=host, port=args.port, reload=False)


if __name__ == "__main__":
    main()
