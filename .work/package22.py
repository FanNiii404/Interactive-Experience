from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import json,math,subprocess,struct,hashlib
files=[Path(x.decode()) for x in subprocess.check_output(['git','ls-files','-z']).split(b'\0') if x]
files.extend(f for f in Path('dist').rglob('*') if f.is_file())
assert all(f.suffix not in ('.zip','.mp4','.pyc') for f in files)
record=json.loads(Path('reference/captures.json').read_text())
assert len(record['manifest'])==69
for item in record['manifest']:
    f=Path('reference',item['output'])
    size=struct.unpack('>II',f.read_bytes()[16:24])
    assert size == ((1280,640) if item['output'].startswith('matched/') else (1920,1080))
    if item.get('size'): assert item['size']==list(size)
assert len(list(Path('reference/comparison').glob('*.jpg')))==29
assert len(list(Path('reference/screenshots').glob('*.png')))==20
expected=Path('scripts/frames.sh').read_text().split('for frame in ')[1].splitlines()[0].split()
assert set(f.stem for f in Path('reference/frames').glob('*.jpg'))=={n.zfill(3) for n in expected}
print(len(expected),'frame timestamps')
for f in Path('public').rglob('*'):
    if f.is_file(): assert f.read_bytes()==(Path('dist')/f.relative_to('public')).read_bytes()
root='Pagani-Huayra-A22'
archive=Path('deliverables',root+'.zip')
with ZipFile(archive,'w',ZIP_DEFLATED,compresslevel=5) as z:
    for f in files: z.write(f,str(Path(root)/f))
with ZipFile(archive) as z:
    assert z.testzip() is None
    assert (z.getinfo(root+'/启动预览.command').external_attr >> 16) & 0o100
print(len(files),'files, bytes',archive.stat().st_size,hashlib.sha256(archive.read_bytes()).hexdigest())
