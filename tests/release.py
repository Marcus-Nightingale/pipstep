"""Run after npm run release:build. Check links, downloads and extracted artifacts."""
import hashlib
import json
import re
import subprocess
import tarfile
import tempfile
import unittest
import zipfile
from pathlib import Path

root = Path(__file__).resolve().parents[1]
out = root/'dist'
version = json.loads((root/'package.json').read_text())['version']
base = f'https://github.com/Marcus-Nightingale/pipstep/releases/download/v{version}/'
docs = (root/'docs.html').read_text()


class ReleaseTests(unittest.TestCase):
    def test_manifest_matches_docs_and_files(self):
        manifest = {name: sha for sha, name in
                    (line.split() for line in (out/'SHA256SUMS').read_text().splitlines())}
        self.assertEqual(set(manifest), {'pipstep-starter.zip', 'pipstep-library.zip',
            'pipstep-onboarding.zip', f'pipstep-{version}.tgz', 'llms.txt',
            'pipstep.css', 'pipstep.js', 'pipstep.mjs'})
        self.assertEqual(manifest, json.loads(re.search(r'id="digests">(.*?)</script>',docs)[1]))
        for name, sha in manifest.items():
            self.assertEqual(hashlib.sha256((out/name).read_bytes()).hexdigest(), sha, name)

    def test_release_links(self):
        for page in ['index.html','playground.html','docs.html','README.md','llms.txt']:
            text = (root/page).read_text()
            links = re.findall(r'https://github.com/Marcus-Nightingale/pipstep/releases/download/[^\s"\)<]+',text)
            self.assertTrue(links, page)
            for link in links:
                self.assertTrue(link.startswith(base),link)
                self.assertTrue((out/link.split('/')[-1]).is_file(),link)
            for href in re.findall(r'href="([^"]+)" download', text):
                if page == 'docs.html' and href == 'examples/tour.ts':
                    self.assertIn((root/href).read_text().strip(), text)
                else:
                    self.assertTrue(href.startswith(base),href)

    def test_starter(self):
        with zipfile.ZipFile(out/'pipstep-starter.zip') as z:
            self.assertEqual(set(z.namelist()),{'pipstep.js','pipstep.css','LICENSE','start.html'})
            self.assertNotIn(b'../src/',z.read('start.html'))
            self.assertIn(b'data-pipstep="title"',z.read('start.html'))
            for name in ['pipstep.js','pipstep.css']:
                self.assertEqual(z.read(name),(root/'src'/name).read_bytes())

    def test_library_and_skill(self):
        with tempfile.TemporaryDirectory() as folder:
            for name in ['library','onboarding']:
                with zipfile.ZipFile(out/f'pipstep-{name}.zip') as z:
                    z.extractall(folder)
            skill = Path(folder)/'pipstep-onboarding'
            for path in ['SKILL.md','PROMPT.txt','assets/llms.txt']:
                text = (skill/path).read_text()
                self.assertIn('data-pipstep',text)
                self.assertEqual(text,(root/'skills/pipstep-onboarding'/path).read_text())
            self.assertEqual((skill/'assets/llms.txt').read_bytes(),(root/'llms.txt').read_bytes())
            subprocess.run(['node','--test','tests/runtime.test.mjs'],cwd=Path(folder)/'pipstep',check=True)
            subprocess.run(['node','scripts/check.mjs',root/'examples/example.json'],
                           cwd=Path(folder)/'pipstep-onboarding',check=True)

    def test_npm_readme(self):
        with tarfile.open(out/f'pipstep-{version}.tgz') as tar:
            readme = tar.extractfile('package/README.md').read().decode()
        self.assertEqual(readme, (root/'README.md').read_text())
        self.assertEqual(re.search(r'```sh\n(.+)', readme)[1], 'npm install pipstep')
        self.assertNotIn('npm install https://', readme)
        self.assertNotIn('](./', readme)
        self.assertIn("import 'pipstep/pipstep.css'", readme)

    def test_tarball_contains_exports(self):
        with tarfile.open(out/f'pipstep-{version}.tgz') as tar:
            data=json.load(tar.extractfile('package/package.json'))
            self.assertEqual(data['version'],version)
            self.assertFalse(data.get('dependencies'))
            for key in [data['main'],data['types'],data['style'],*data['exports']['.'].values(), *data['exports']['./pipstep.css'].values()]:
                self.assertIn('package/'+key[2:],tar.getnames())
            self.assertFalse(any('node_modules/' in f or '.npmrc' in f for f in tar.getnames()))


if __name__ == '__main__':
    unittest.main()
