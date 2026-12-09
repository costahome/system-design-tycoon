"""Build a single self-contained index.html from the modular source.
The source stays as separate files (content/, js/, css/); players get one file,
which loads reliably everywhere, including the Claude phone apps."""
import re, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
html = (root / 'index.html').read_text()
def css(m):
    return '<style>\n' + (root / m.group(1)).read_text() + '\n</style>'
def js(m):
    code = (root / m.group(1)).read_text().replace('</script', '<\\/script')
    return f'<script>/* {m.group(1)} */\n{code}\n</script>'
html = re.sub(r'<link rel="stylesheet" href="([^"]+)">', css, html)
html = re.sub(r'<script src="([^"]+)"></script>', js, html)
assert 'src="' not in html.split('<body>')[1], 'unbundled script left'
out = root / 'dist' / 'index.html'
out.parent.mkdir(parents=True, exist_ok=True)
out.write_text(html)
print(out, len(html), 'bytes')
