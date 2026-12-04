# A közzétett oldalak előállítása a forrásból. Futtatás a tároló gyökeréből: python3 tools/publish.py
#   public/index.html  <- tantermi változat (előbb: python3 tanterem/build.py)
#   public/telefon/    <- telefonos változat (a web/ mappa másolata)
import pathlib, shutil
root = pathlib.Path(__file__).resolve().parent.parent
shutil.copyfile(root / 'tanterem/egy-hullamhosszon-tantermi.html', root / 'public/index.html')
dst = root / 'public/telefon'
if dst.exists():
    shutil.rmtree(dst)
shutil.copytree(root / 'web', dst)
print('Kész:', dst)
