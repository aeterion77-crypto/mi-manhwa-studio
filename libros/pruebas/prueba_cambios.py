# Prueba: pedir cambios a un capítulo (Claude trabaja sobre el texto, no desde cero).
import subprocess, os, sys, time, atexit
from playwright.sync_api import sync_playwright
RAIZ = os.environ.get('RAIZ', os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); SUB = os.environ.get('SUB', '')
NM = '/home/claude/libtest/node_modules'; CAP = '/tmp/capturas_libro'; os.makedirs(CAP, exist_ok=True)
web = subprocess.Popen(['python3', '-m', 'http.server', '8893'], cwd=os.environ.get('SERVIR', RAIZ), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); atexit.register(web.terminate); time.sleep(1)
LIBS = {'supabase-js@2.45.4/dist/umd/supabase.js': NM + '/@supabase/supabase-js/dist/umd/supabase.js', 'jszip.min.js': NM + '/jszip/dist/jszip.min.js', 'Sortable.min.js': NM + '/sortablejs/Sortable.min.js'}
bad = []
def chk(c, m):
    print(('  ok ' if c else '  ✗ ') + m)
    if not c: bad.append(m)
def ext(route):
    u = route.request.url
    for k, v in LIBS.items():
        if u.endswith(k): return route.fulfill(path=v, content_type='application/javascript')
    if 'supabase.co' in u: return route.fulfill(status=200, content_type='application/json', body='{}')
    return route.fulfill(status=200, body='', content_type='text/css')
def premium(pg, answer):
    pg.wait_for_selector('#pans', timeout=10000); p = pg.input_value('#pai'); pg.fill('#pans', answer); pg.click('.modal [data-x=ok]'); pg.wait_for_timeout(800); return p
ORIG = '<h2>Por qué dormimos</h2><p>Dormir repara el cuerpo. La <b>memoria</b> se fija de noche.<sup class="fn" data-fn="Walker, 2017." contenteditable="false">*</sup></p><figure><img data-fid="f1" alt="grafica"><figcaption>Figura 1</figcaption></figure><p>La cafeína tarda seis horas en salir del cuerpo.</p><p>Al final, lo más importante es la constancia.</p>'
with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/opt/pw-browsers/chromium', args=['--no-sandbox'])
    ctx = b.new_context(viewport={'width': 1366, 'height': 900}, service_workers='block'); pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append('console: ' + m.text) if m.type == 'error' and 'Failed to load resource' not in m.text else None)
    pg.route(lambda u: not u.startswith('http://localhost'), ext)
    pg.goto('http://localhost:8893/' + SUB + 'index.html'); pg.wait_for_timeout(1500)
    pg.click('.newcard'); pg.fill('#nbT', 'Duerme mejor'); pg.click('[data-x=ok]'); pg.wait_for_timeout(500)
    cid = pg.evaluate("(h)=>{const c=cur().chapters.find(c=>c.kind==='chapter'); c.html=h; c.words=wordsOfHtml(h); touch(cur()); return c.id}", ORIG)
    pg.evaluate("(c)=>go(blink(cur(),'cap',c))", cid); pg.wait_for_timeout(800)
    print('1. Caja de cambios')
    chk(pg.locator('#cambiosBox').count() == 1 and pg.locator('[data-a=cbFocus]').count() == 1, 'caja al final del capítulo y botón ✏️ en la barra')
    pg.click('[data-a=cbFocus]'); pg.wait_for_timeout(600)
    chk(pg.evaluate("document.activeElement.id") == 'cbIn', 'el botón lleva a la caja y la enfoca')
    pg.click('[data-a=cbChip] >> nth=0'); pg.keyboard.type(' Y quita lo de la cafeína.')
    chk('ameno' in pg.input_value('#cbIn') and 'cafeína' in pg.input_value('#cbIn'), 'atajos + texto propio')
    pg.select_option('#cbLevel', 'light')
    pg.screenshot(path=CAP + '/30_caja_cambios.png', full_page=False)
    print('2. Claude trabaja sobre el texto')
    pg.click('[data-a=cbGo]')
    prompt = premium(pg, '## Por qué dormimos\n\nDormir repara tu cuerpo, ¡literal! La **memoria** se fija de noche.[[NOTA: Walker, 2017.]]\n\n[[IMAGEN 1]]\n\nAl final, lo más importante es la constancia.\n\n===CAMBIOS===\n- Tono más cercano\n- Quité el párrafo de la cafeína')
    chk('ES LA BASE' in prompt and 'La cafeína tarda seis horas' in prompt and 'No empieces de cero' in prompt, 'Claude recibe el texto actual como base')
    chk('[[IMAGEN 1]]' in prompt and '[[NOTA: Walker, 2017.]]' in prompt and '**memoria**' in prompt, 'imagen, nota al pie y negritas se mandan con marcas')
    chk('Todo lo demás se queda igual' in prompt, 'nivel "cambios puntuales" respetado')
    chk(pg.locator('.cbmodal').count() == 1 and 'Quité el párrafo' in pg.inner_text('.cbmodal'), 'vista antes/después con lista de cambios')
    chk(pg.locator('#cbB .cb-new').count() >= 1 and pg.locator('#cbA .cb-del').count() >= 1, 'párrafos cambiados resaltados')
    pg.screenshot(path=CAP + '/31_revision_cambios.png')
    print('3. Otro ajuste sobre la propuesta')
    pg.fill('#cbMore', 'Agrega una frase final motivadora'); pg.click('[data-x=more]')
    p2 = premium(pg, '## Por qué dormimos\n\nDormir repara tu cuerpo, ¡literal! La **memoria** se fija de noche.[[NOTA: Walker, 2017.]]\n\n[[IMAGEN 1]]\n\nAl final, lo más importante es la constancia. ¡Tú puedes!\n\n===CAMBIOS===\n- Frase final')
    chk('¡literal!' in p2 and 'La cafeína tarda' not in p2.split('ES LA BASE')[1].split('>>>')[0] and 'AJUSTES QUE YA SE HICIERON' in p2, 'el ajuste parte de la propuesta, no del original')
    chk('La cafeína tarda' in pg.inner_text('#cbA'), 'la comparación sigue contra tu texto original')
    print('4. Aplicar')
    pg.click('.cbmodal [data-x=ok]'); pg.wait_for_timeout(900)
    h = pg.evaluate("(c)=>chapterById(cur(),c).html", cid)
    chk('¡Tú puedes!' in h and 'cafeína' not in h, 'capítulo actualizado')
    print("      ", h)
    chk('data-fid="f1"' in h and 'Figura 1' in h and 'data-fn="Walker, 2017."' in h and '<b>memoria</b>' in h and '<h2>Por qué dormimos</h2>' in h, 'se conservaron imagen, nota al pie, negritas y subtítulo')
    chk('cb-new' not in h and 'blob:' not in h, 'sin marcas de comparación en el texto final')
    vs = pg.evaluate("(async(c)=>(await IDB.all('versions')).filter(v=>v.cid===c).map(v=>v.label))()", cid) if pg.evaluate("typeof IDB.all") == 'function' else None
    pg.click('[data-a=edVersions]'); pg.wait_for_timeout(400)
    chk('antes de cambios' in pg.inner_text('.modal'), 'versión anterior guardada en 🕘')
    pg.click('.modal [data-x=close]'); pg.wait_for_timeout(300)
    print('      hist', pg.evaluate("(c)=>chapterById(cur(),c).changes", cid), pg.locator('.cbhist').count())
    chk(pg.locator('.cbhist').count() == 1 and '✔' in pg.inner_text('.cbhist'), 'historial de cambios pedidos')
    print('5. Desde el menú 🤖 y capítulo vacío')
    pg.click('[data-a=edAI]'); pg.wait_for_timeout(300)
    chk('Pedir cambios con mis palabras' in pg.inner_text('.modal'), 'opción en el menú de Claude')
    pg.keyboard.press('Escape'); pg.wait_for_timeout(200)
    pg.screenshot(path=CAP + '/32_capitulo_final.png', full_page=True)
    chk(not errs, 'sin errores de JavaScript ' + str(errs[:4]))
    b.close()
print('\n%d fallas' % len(bad) if bad else '\nTodo bien'); sys.exit(1 if bad else 0)
