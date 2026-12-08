#!/bin/sh
# Arma dist/index.html a partir de src/ (shell + estilos + módulos en orden).
cd "$(dirname "$0")"
mkdir -p ../dist
python3 - <<'PY'
import glob
shell=open('src/shell.html').read()
css=open('src/style.css').read()
js='\n'.join(open(f).read() for f in sorted(glob.glob('src/[0-9]*.js')))
out=shell.replace('/*CSS*/',css).replace('/*JS*/',js)
open('../index.html','w').write(out)
print('index.html', len(out), 'bytes')
PY
