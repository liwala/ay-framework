#!/usr/bin/env python3
"""ayf-server -- AY Framework HTTP feedback server (stdlib only, no pip deps)."""

import argparse
import json
import os
import sys
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path


CORS_HEADERS = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
}


def get_reviews_dir(default=".ay/reviews"):
    return Path(os.environ.get("AYF_REVIEWS_DIR", default))


def _resolve_reviews_dir(reviews_dir: Path) -> Path:
    return reviews_dir


def make_handler(reviews_dir: Path):
    class AYFHandler(BaseHTTPRequestHandler):
        _reviews_dir = reviews_dir

        def log_message(self, fmt, *args):
            sys.stderr.write(f"[ayf-server] {self.address_string()} - {fmt % args}\n")

        def _set_headers(self, code: int, content_type: str = "application/json"):
            self.send_response(code)
            self.send_header("Content-Type", content_type)
            for key, val in CORS_HEADERS.items():
                self.send_header(key, val)
            self.end_headers()

        def _send_json(self, code: int, data: dict):
            body = json.dumps(data).encode("utf-8")
            self._set_headers(code, "application/json")
            self.wfile.write(body)

        def _send_html(self, code: int, body: bytes):
            self._set_headers(code, "text/html; charset=utf-8")
            self.wfile.write(body)

        def _read_body(self) -> bytes:
            length = int(self.headers.get("Content-Length", 0))
            return self.rfile.read(length) if length else b""

        def _task_dir(self, task_id: str) -> Path:
            return self._reviews_dir / task_id

        def _glob_rounds(self, task_id: str):
            task_dir = self._task_dir(task_id)
            if not task_dir.exists():
                return []
            files = sorted(task_dir.glob("human-review-round-*.json"))
            return files

        def do_OPTIONS(self):
            self._set_headers(200)

        def do_GET(self):
            path = self.path.rstrip("/") or "/"

            # GET /
            if path == "/":
                self._send_json(200, {
                    "status": "ok",
                    "server": "ayf-server",
                    "version": "1.0",
                })
                return

            # GET /review/task-N
            if path.startswith("/review/"):
                parts = path.split("/")
                # parts: ['', 'review', 'task-N']
                if len(parts) == 3:
                    task_id = parts[2]
                    if self._is_valid_task_id(task_id):
                        rounds = self._glob_rounds(task_id)
                        if not rounds:
                            self._send_json(200, {"round": 0, "status": "no_review"})
                        else:
                            latest = rounds[-1]
                            try:
                                data = json.loads(latest.read_text(encoding="utf-8"))
                                self._send_json(200, data)
                            except Exception as e:
                                self._send_json(500, {"error": str(e)})
                        return

            # GET /task-N or /task-N/review-pack.html
            task_id, serve_html = self._parse_html_path(path)
            if task_id is not None and serve_html:
                html_file = self._task_dir(task_id) / "review-pack.html"
                if html_file.exists():
                    try:
                        body = html_file.read_bytes()
                        self._send_html(200, body)
                    except Exception as e:
                        self._send_json(500, {"error": str(e)})
                else:
                    self._send_json(404, {"error": "review-pack.html not found", "task": task_id})
                return

            self._send_json(404, {"error": "not found", "path": self.path})

        def do_POST(self):
            path = self.path.rstrip("/")

            # POST /review/task-N
            if path.startswith("/review/"):
                parts = path.split("/")
                if len(parts) == 3:
                    task_id = parts[2]
                    if self._is_valid_task_id(task_id):
                        raw = self._read_body()
                        try:
                            feedback = json.loads(raw) if raw else {}
                        except json.JSONDecodeError as e:
                            self._send_json(400, {"error": f"invalid JSON: {e}"})
                            return

                        task_dir = self._task_dir(task_id)
                        task_dir.mkdir(parents=True, exist_ok=True)

                        existing = self._glob_rounds(task_id)
                        if existing:
                            # Extract max round number
                            max_round = 0
                            for f in existing:
                                stem = f.stem  # human-review-round-N
                                try:
                                    n = int(stem.split("-")[-1])
                                    if n > max_round:
                                        max_round = n
                                except ValueError:
                                    pass
                            next_round = max_round + 1
                        else:
                            next_round = 1

                        filename = f"human-review-round-{next_round}.json"
                        out_path = task_dir / filename

                        # Inject round into payload
                        if isinstance(feedback, dict):
                            feedback["round"] = next_round

                        out_path.write_text(json.dumps(feedback, indent=2), encoding="utf-8")

                        self._send_json(200, {
                            "saved": True,
                            "round": next_round,
                            "path": str(out_path),
                        })
                        return

            self._send_json(404, {"error": "not found", "path": self.path})

        @staticmethod
        def _is_valid_task_id(task_id: str) -> bool:
            """Accept task-N where N is one or more digits."""
            if not task_id.startswith("task-"):
                return False
            suffix = task_id[len("task-"):]
            return suffix.isdigit() and len(suffix) > 0

        @staticmethod
        def _parse_html_path(path: str):
            """
            Returns (task_id, True) for:
              /task-N
              /task-N/review-pack.html
            Returns (None, False) otherwise.
            """
            parts = path.lstrip("/").split("/")
            if len(parts) == 1:
                task_id = parts[0]
                if AYFHandler._is_valid_task_id(task_id):
                    return task_id, True
            elif len(parts) == 2:
                task_id = parts[0]
                if AYFHandler._is_valid_task_id(task_id) and parts[1] == "review-pack.html":
                    return task_id, True
            return None, False

    return AYFHandler


def main():
    parser = argparse.ArgumentParser(
        description="ayf-server -- AY Framework stdlib HTTP feedback server",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog="""
Routes:
  GET  /                         Health check
  GET  /review/task-N            Latest human review JSON
  POST /review/task-N            Submit feedback JSON
  GET  /task-N                   Serve review-pack.html
  GET  /task-N/review-pack.html  Serve review-pack.html
  OPTIONS *                      CORS preflight (200)
        """,
    )
    parser.add_argument(
        "--port",
        type=int,
        default=3847,
        help="Port to listen on (default: 3847)",
    )
    parser.add_argument(
        "--reviews-dir",
        default=".ay/reviews",
        help="Path to reviews directory (default: .ay/reviews)",
    )
    args = parser.parse_args()

    reviews_dir = Path(args.reviews_dir)
    handler_class = make_handler(reviews_dir)

    host = "127.0.0.1"
    server = HTTPServer((host, args.port), handler_class)

    sys.stderr.write(
        f"[ayf-server] Listening on http://{host}:{args.port}  "
        f"(reviews-dir: {reviews_dir})\n"
    )
    sys.stderr.write("[ayf-server] Press Ctrl+C to stop.\n")

    try:
        server.serve_forever()
    except KeyboardInterrupt:
        sys.stderr.write("\n[ayf-server] Shutting down gracefully.\n")
        server.server_close()
        sys.exit(0)


if __name__ == "__main__":
    main()
