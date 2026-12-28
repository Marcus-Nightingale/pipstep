"""Build Pipstep's versioned GitHub Release assets from a clean checkout."""
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo
import hashlib
import json
import re
import shutil
import subprocess

root = Path(__file__).resolve().parents[1]
src = root / 'src'
out = root / 'dist'
out.mkdir(exist_ok=True)
skill = root / 'skills/pipstep-onboarding'
package = json.loads((root/'package.json').read_text())
tarball = f"{package['name']}-{package['version']}.tgz"
subprocess.run(['node', 'scripts/build.mjs'], cwd=root, check=True)
runtime = ['pipstep.js', 'pipstep.css', 'pipstep.mjs']
notice = ((root/'LICENSE').read_text().rstrip() +
          '\n\nPhosphor Icons · @phosphor-icons/core 2.1.1\nhttps://github.com/phosphor-icons/core\n\n' +
          (root/'THIRD_PARTY_NOTICES').read_text())
assets = runtime + ['pipstep.d.ts', 'tour.schema.json']
for name in assets:
    shutil.copyfile(src/name, skill/'assets'/name)
shutil.copyfile(root/'llms.txt', skill/'assets/llms.txt')
shutil.copyfile(root/'site/mark.svg', skill/'assets/mark.svg')
for path in [skill, skill/'assets']:
    (path/'LICENSE').write_text(notice)


def archive(name, entries):
    with ZipFile(out/('pipstep-' + name + '.zip'), 'w') as z:
        for filename, content in sorted(entries.items()):
            info = ZipInfo(filename)
            info.external_attr = 0o100644 << 16
            z.writestr(info, content, compress_type=ZIP_DEFLATED)


starter = (root/'examples/start.html').read_text().replace('../src/', '')
archive('starter', {'start.html': starter, 'LICENSE': notice,
                    **{name: (src/name).read_bytes() for name in runtime[:2]}})
files = ['SKILL.md', 'PROMPT.txt', 'LICENSE', 'scripts/check.mjs']
files += ['assets/'+name for name in assets+['LICENSE','mark.svg','llms.txt']]
archive('onboarding', {'pipstep-onboarding/'+f: (skill/f).read_bytes() for f in files})
library = ['src/'+name for name in assets] + [
    'src/style.d.ts', 'scripts/build.mjs', 'tests/runtime.test.mjs', 'package.json', 'examples/example.json',
    'LICENSE', 'THIRD_PARTY_NOTICES', 'llms.txt']
readme = (root/'README.md').read_text()
archive('library', {'pipstep/README.md': '# Pipstep\n\n## Add a tour' +
                    readme.split('## Add a tour',1)[1].split('## Use with a coding agent',1)[0],
                    **{'pipstep/'+f: (root/f).read_bytes() for f in library}})

subprocess.run(['npm', 'pack', '--pack-destination', str(out)], cwd=root, check=True)
for name in runtime:
    shutil.copyfile(src/name, out/name)
shutil.copyfile(root/'llms.txt', out/'llms.txt')
downloads = ['pipstep-starter.zip', 'pipstep-library.zip', 'pipstep-onboarding.zip',
             tarball, 'llms.txt', *runtime]
hashes = {name: hashlib.sha256((out/name).read_bytes()).hexdigest() for name in downloads}
(out/'SHA256SUMS').write_text(''.join(f'{value}  {name}\n' for name,value in hashes.items()))
docs = root/'docs.html'
html, count = re.subn(r'(<script type="application/json" id="digests">).*?(</script>)',
                      lambda m: m[1]+json.dumps(hashes)+m[2], docs.read_text())
assert count == 1, 'Missing checksum data in docs.html'
docs.write_text(html)
