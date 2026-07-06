# Internal live demo

The demo runs the compiled frontend and Django API from one loopback-only Waitress process. It uses an isolated SQLite database under `var/demo/`; it never uses `db.sqlite3`.

```powershell
.\scripts\demo\prepare-demo.ps1
.\scripts\demo\start-demo.ps1
.\scripts\demo\reset-demo.ps1 -Start
.\scripts\demo\stop-demo.ps1
```

Preparation prompts for owner and reviewer passwords. Passwords are held only in the preparation process environment and are not written to disk. The generated Django secret, database, baseline, logs, and PID file are ignored by Git.

Run the core walkthrough without internet access before the event. Avoid the Git synchronization action, which intentionally requires an external provider.
