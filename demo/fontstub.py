import base64, pathlib
_f = pathlib.Path(__file__).resolve().parent.parent / 'web/fonts'
CSS = ''.join("@font-face{font-family:'Bricolage Grotesque';font-weight:200 800;src:url(data:font/woff2;base64,%s);unicode-range:%s}" % (
    base64.b64encode((_f / n).read_bytes()).decode(), r) for n, r in [('bricolage-latin-ext.woff2', 'U+0100-02BA,U+1E00-1E9F'), ('bricolage-latin.woff2', 'U+0000-00FF,U+2000-206F,U+2212')])
def other(route, requests):
    if route.request.url.startswith('https://fonts.googleapis.com/css2?family=Bricolage+Grotesque'):
        route.fulfill(content_type='text/css', body=CSS)
    else:
        requests.append(route.request.url); route.abort()
