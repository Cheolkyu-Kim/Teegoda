import { execSync } from 'node:child_process'; import { writeFileSync, readFileSync } from 'node:fs';
const sh = (c) => execSync(c, { stdio: 'inherit', shell: '/bin/bash' });
const y = readFileSync('.github/workflows/drive-times.yml', 'utf8'); const i = y.indexOf('sudo apt-get'), j = y.indexOf('      - uses: actions/upload-artifact', i);
writeFileSync('/tmp/r.sh', 'set -e\n' + y.slice(i, j).replace(/^ {10}/gm, ''));
writeFileSync('points.json', JSON.stringify({ suvarnabhumi: [13.69, 100.7501, 'x', 'TH'], alpine_pathum: [14.0886, 100.7223, 'x', 'TH'], siam_pattaya: [12.9080, 100.9890, 'x', 'TH'], nikanti: [13.8190, 99.9870, 'x', 'TH'], huahin_banyan: [12.5140, 99.9080, 'x', 'TH'], bluecanyon: [8.1000, 98.3180, 'x', 'TH'] }));
sh('GITHUB_WORKSPACE=$PWD CC=TH PBF=asia/thailand bash /tmp/r.sh; cat drive-TH.json');
