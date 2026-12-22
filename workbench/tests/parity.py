"""Runs the same inputs through the Python service and its JavaScript port. Usage: python parity.py path/to/aetheris-public"""
import ast, ipaddress, json, pathlib, re, subprocess, sys
from urllib.parse import urlsplit
src = (pathlib.Path(sys.argv[1]) / 'src/aetheris/api.py').read_text()
ns = {'re': re, 'ipaddress': ipaddress, 'urlsplit': urlsplit}
exec(compile(ast.Module([n for n in ast.parse(src).body if isinstance(n, ast.FunctionDef) and n.name in ('validate_url', 'summarize')] , []), 'api', 'exec'), ns)
urls = '''https://docs.example.com/a|http://docs.example.com/a|https://DOCS.example.com./x|https://docs.example.com:443/x|https://docs.example.com:8443/x|https://u:p@docs.example.com/|https://docs.example.com.evil.test/|https://evil.test/docs.example.com|https://169.254.169.254/latest|https://[::1]/x|https://docs.example.com/#frag|https://docs.example.com/#|https://docs.example.com:99999/|https://docs.example.com:abc/|ftp://docs.example.com/|https:///nohost|not a url at all|https://docs.example.com@evil.test/|https://sub.docs.example.com/|https://docs.example.com?q=1|https://-bad.example.com/|https://a..b.example.com/|https://docs.example.com:/x'''.split('|')
texts = ['# Title line that is long enough\n- one fact that is long enough\n- one fact that is long enough\nshort\nhttps://x.example.com/long/enough/url\n' + 'z' * 241, '', 'a' * 150 + '\n' + 'Second   line\twith   odd spacing', '\r\n'.join(f'* Fact number {i} is long enough' for i in range(9))]
hosts = {'docs.example.com', '-bad.example.com', 'a..b.example.com'}
def v(u):
    try: ns['validate_url'](u, frozenset(hosts)); return 'ok'
    except ValueError as e: return str(e)
py = {'urls': [v(u) for u in urls], 'texts': [list(ns['summarize'](t)) for t in texts]}
js = f"import {{validateUrl,summarize}} from './apps/aetheris.js';const i=JSON.parse(process.argv[1]);const h=new Set(i.h);console.log(JSON.stringify({{urls:i.u.map(u=>{{try{{validateUrl(u,h);return 'ok'}}catch(e){{return e.message}}}}),texts:i.t.map(t=>{{const s=summarize(t);return[s.headline,s.facts]}})}}))"
out = json.loads(subprocess.run(['node', '--input-type=module', '-e', js, json.dumps({'u': urls, 't': texts, 'h': list(hosts)})], capture_output=True, text=True, check=True, cwd=pathlib.Path(__file__).parent.parent).stdout)
bad = [(u, a, b) for u, a, b in zip(urls + texts, py['urls'] + py['texts'], out['urls'] + out['texts']) if a != b]
for b in bad: print('MISMATCH', b)
print(f'{len(urls)} addresses and {len(texts)} texts compared, {len(bad)} differences'); sys.exit(bool(bad))
