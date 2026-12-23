from pathlib import Path
p=Path('.work/mock/scripts/integration-check.mjs')
s=p.read_text().replace("'/examples/","'/.work/mock/examples/")
s=s.replace("      api.onVehicleLoadProgress(","      api.onVehicleLoadProgress?.(")
s=s[:s.index('      check(data.progress.length')]+'''      const environment=scene
'''+s[s.index('      const mountCount = '):]
s=s.replace('mountCount() === Number(Boolean(c))','!mountCount()')
s=s[:s.index("        check(c.frames > 0")]+'''        check(c.frames > 0, 'C inactive')
'''+s[s.index("        c.requestView("):]
s=s.replace("check(disposedError && stopped === t.snapshot()", "check(stopped === t.snapshot()")
Path('.work/mock/scripts/dry.mjs').write_text(s)
