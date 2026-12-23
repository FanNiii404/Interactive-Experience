from pathlib import Path
import shutil
folder=Path('.work/mech')
target=folder/'testbed'/'src'
imports='';calls=''
for path in folder.glob('*.js'):
 shutil.copyfile(path, target/'vehicle'/path.name)
 if path.stem=='detailGeometry':continue
 name={'seat':'addSeats','hardware':'addHardware','bay':'addBay'}[path.stem]
 imports+=f"import {{ {name} }} from './vehicle/{path.name}'\n"
 calls+=f"    {name}(car)\n"
main=Path('.work/a7/src/main.js').read_text()
(target/'main.js').write_text(imports+main.replace("    car.finish=await createMaterials(car.root)\n","    car.finish=await createMaterials(car.root)\n"+calls))
