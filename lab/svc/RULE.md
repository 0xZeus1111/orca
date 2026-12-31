# Bun terminal service on Linux: rule, written before any run

Question: should `linux-daemon-v4` be turned on for opted-in users, x64 and ARM judged apart.
Build: `v1.4.329-hourly.202612310802` deb (main 5a7bf1700), the real packaged app. Node = the public policy of today. Bun = app opted in, switch on.
`small` = a what-if, not shippable today: the same app, daemon run from the daemon-only program (`orca-daemon-runtime`, main 5a7bf1700) that only Macs get. It is judged by the same limits, but never decides for `linux-daemon-v4`.

SAMPLE 6 runners per chip. Each runs node, bun, small, node2 (Node again, the control) in rotated order; new profile and empty page cache each.
A session counts if the process list shows the wanted service. A harness fault is named and that runner is run again once, whole. No reading is dropped for its value.
MEMORY Service = daemon + terminal host + every Orca program they start; not the user's shells. Value = PSS (private plus fair share of shared pages), after `sync`.
Decides: 6.5 min idle with 5 terminals, 6.5 min after work, 6.5 min with 20 terminals. Reported beside it: 60 s readings, own memory (cannot be dropped),
file pages the kernel can drop, the whole app plus service, and the service after the app is closed.
PASS = in all three states the 95 % interval of (bun - mean of node and node2) over the runners is wholly below -5 MB,
and the whole app plus service is not higher (interval not wholly above 0) in any of them.
SPEED Median per session: start to prompt, service start, new terminal, typing idle and beside a flood (p50 and p95), output plain / coloured / fits / full screen.
Difference = bun - mean of node and node2 per runner, 95 % t interval over runners.
SLOWER = interval wholly above 0 and mean difference above the control's own mean |node - node2|.
UNANSWERED = not slower, but the interval reaches above +10 % of Node and above the floor: start 100 ms, service start 50, new terminal 50, typing 3, output 100.
PASS = no measure slower and none unanswered.
LINES Plain, coloured, fits (4,500 lines, all must be there), hidden (same, terminal not in view), full screen (every row of the last picture): 12 each per session.
Everything the terminal holds must be one unbroken run to the last line, with its colours. PASS = none lost or wrong on Bun. Node's count is shown beside it.
DISK Reported: what Bun adds to an installation and to a profile.
The app's own heap moves by 200 MB between sessions (trial), so the whole-app line can only catch a large loss; its file pages alone are printed too.
VERDICT GO only if MEMORY, SPEED and LINES all pass on that chip. Judged once with judge.py. Limits are not changed after a counted run.
Changed after the trial and before any counted run: only the two lines above on `small` and on the whole app, and their printing.
A trial run (`counted: false`) checks the script only; its numbers are not used.
