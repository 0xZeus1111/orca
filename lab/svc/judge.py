import glob, json, os, statistics as s, sys
root = sys.argv[1]; T = {2: 12.706, 3: 4.303, 4: 3.182, 5: 2.776, 6: 2.571, 7: 2.447}
p95 = lambda a: sorted(a)[min(len(a) - 1, int(len(a) * .95))]
SPEED = {'start to prompt': ('starts', 'usable', s.median, 100), 'service start': ('starts', 'ready', s.median, 50), 'new terminal': ('new terminals', 'ms', s.median, 50),
  'typing idle p50': ('typing, idle', 'keys', s.median, 3), 'typing idle p95': ('typing, idle', 'keys', p95, 3),
  'typing busy p50': ('typing beside a flood', 'keys', s.median, 3), 'typing busy p95': ('typing beside a flood', 'keys', p95, 3),
  **{f'output {k}': (f'output {k}', 'ms', s.median, 100) for k in ('plain', 'coloured', 'that fits', 'full screen')}}
STATES = [('memory idle, 5 terminals', ('idle60', 'idle390')), ('memory after work', ('work60', 'work390')), ('memory with 20 terminals', ('many60', 'many390')), ('memory, app closed', ('closed',))]
LINES = ('output plain', 'output coloured', 'output that fits', 'output full screen', 'output while hidden')
def ci(d):
    m = s.mean(d); h = T[len(d)] * s.stdev(d) / len(d) ** .5 if len(d) > 1 else float('inf')
    return m, m - h, m + h
for arch in ('x64', 'arm64'):
    jobs = {}
    for f in sorted(glob.glob(f'{root}/svc-{arch}-*/*/results.json')):
        job, ses = f.split('/')[-3:-1]
        jobs.setdefault(job, {})[ses.split('-', 1)[1]] = {r['step']: r for r in json.load(open(f))['results']}
    if not jobs: continue
    print(f'\n##### {arch}: {len(jobs)} runners')
    for arm in ('bun', 'small'):
      print(f'\n### {arm}' + (' (what-if, never decides)' if arm == 'small' else ''))
      ok = {'memory': True, 'speed': True, 'lines': True}
      for j, a in jobs.items():
          for k in ('node', 'node2', 'bun', 'small'):
              miss = [n for n, r in a.get(k, {}).items() if not r['ok']]
              if k not in a or miss or len(a[k]) < 13: print('INCOMPLETE', j, k, miss, len(a.get(k, {}))); ok['data'] = ok.get('data', True) and k == ('small' if arm == 'bun' else 'bun')
      def rows(get):
          out = []
          for a in jobs.values():
              try: out.append({k: get(a[k]) for k in ('node', 'node2', 'bun', 'small') if k in a})
              except (KeyError, s.StatisticsError, TypeError): pass
          return [r for r in out if {'node', 'node2', arm} <= set(r)]
      def show(r, arm):
          r = [x for x in r if arm in x]
          return ci([x[arm] - (x['node'] + x['node2']) / 2 for x in r]) if len(r) > 1 else None
      for step, labels in STATES:
          for l in labels:
              for part, key in (('service', 'pss'), ('service', 'own'), ('service', 'drop'), ('daemon', 'pss'), ('daemon', 'own'), ('host', 'pss'), ('all', 'pss'), ('all', 'own'), ('all', 'drop')):
                  r = rows(lambda a: a[step]['notes'][l][part][key])
                  if len(r) < 2: print('NO DATA', l, part); ok['memory'] = False; continue
                  v = '  '.join(f"{k} {s.mean(x[k] for x in r if k in x):6.1f}" for k in ('node', 'node2', 'bun', 'small') if any(k in x for x in r))
                  m, lo, hi = show(r, arm); note = ''
                  if l.endswith('390') and key == 'pss' and part in ('service', 'all'):
                      good = hi < -5 if part == 'service' else lo <= 0
                      if len(r) < len(jobs): good = False
                      note = 'pass' if good else 'FAIL'; ok['memory'] &= good
                  print(f'{l:8}{part:8}{key:5}{v}  {arm}-node {m:+6.1f} [{lo:+.1f}, {hi:+.1f}] {note}')
      for name, (step, key, f, floor) in SPEED.items():
          r = rows(lambda a: f(a[step]['notes'][key]))
          if len(r) < 2: print('NO DATA', name); ok['speed'] = False; continue
          node = s.mean((x['node'] + x['node2']) / 2 for x in r); noise = s.mean(abs(x['node'] - x['node2']) for x in r)
          m, lo, hi = show(r, arm)
          w = 'SLOWER' if lo > 0 and m > noise else 'UNANSWERED' if hi > node * .1 and hi > floor else 'pass'
          if len(r) < len(jobs): w += ' INCOMPLETE'
          ok['speed'] &= w == 'pass'
          print(f'{name:20} node {node:8.1f} {arm} {s.mean(x[arm] for x in r):8.1f}  diff {m:+7.1f} [{lo:+.1f}, {hi:+.1f}] noise {noise:.1f} {w}')
      for l in LINES:
          c = {k: [0, 0] for k in ('node', 'node2', 'bun', 'small')}
          for a in jobs.values():
              for k in c:
                  n = a.get(k, {}).get(l, {}).get('notes', {})
                  c[k][0] += len(n.get('bad', [])); c[k][1] += len(n.get('ms') or n.get('held') or [])
          print(f'{l:22} wrong/done', c); ok['lines'] &= c[arm][0] == 0 and c[arm][1] >= 12 * len(jobs)
      print('VERDICT', arch, arm, ok, 'GO' if all(ok.values()) else 'NO-GO')
