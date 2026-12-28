"""Rebuild the three offline downloads from the checked-in sources."""
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo
import subprocess

root = Path(__file__).resolve().parent
subprocess.run(['node', 'build.mjs'], cwd=root, check=True)
skill = root / 'skills/pipstep-onboarding'
runtime = ['pipstep.js', 'pipstep.css']
notice = (root/'LICENSE').read_text().rstrip() + '\n\nPhosphor Icons · @phosphor-icons/core 2.1.1\nhttps://github.com/phosphor-icons/core\n\n' + (root/'THIRD_PARTY_NOTICES').read_text()
for name in runtime + ['pipstep.mjs','pipstep.d.ts','mark.svg','tour.schema.json']:
    (skill/'assets'/name).write_bytes((root/name).read_bytes())
for path in [skill, skill/'assets']:
    (path/'LICENSE').write_text(notice)

def archive(name, entries):
    with ZipFile(root/('pipstep-' + name + '.zip'), 'w') as z:
        for filename, content in sorted(entries.items()):
            info = ZipInfo(filename)
            info.external_attr = 0o100644 << 16
            z.writestr(info, content, compress_type=ZIP_DEFLATED)

archive('starter', {'start.html':(root/'examples/start.html').read_bytes(), 'LICENSE':notice,
                    **{name:(root/name).read_bytes() for name in runtime}})
files = ['SKILL.md','PROMPT.txt','LICENSE','scripts/check.mjs','assets/llms.txt']
files += ['assets/'+n for n in runtime + ['LICENSE','pipstep.mjs','pipstep.d.ts','mark.svg','tour.schema.json']]
archive('onboarding', {'pipstep-onboarding/'+f:(skill/f).read_bytes() for f in files})
library = runtime + ['pipstep.mjs','pipstep.d.ts','build.mjs','test.mjs','package.json','tour.schema.json','example.json']
readme = (root/'README.md').read_text()
guide = (root/'llms.txt').read_text()
archive('library', {'pipstep/LICENSE':notice,
    'pipstep/README.md':'# Pipstep\n\n## Add a tour'+readme.split('## Add a tour',1)[1].split('## Use with a coding agent',1)[0],
    'pipstep/llms.txt':guide.split('## Files',1)[0],
    **{'pipstep/'+f:(root/f).read_bytes() for f in library}})
