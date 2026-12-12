"""Az audit és az eredeti, illetve a kiadott kérdésbank egyezése."""
import csv
import json
from collections import Counter
from pathlib import Path
from subprocess import check_output

root = Path(__file__).resolve().parents[1]


def bank(js):
    items = json.loads(js.split(' = ', 1)[1].strip().removesuffix(';'))
    return {q['id']: (q['category'], q['text']) for q in items}


base = bank(check_output(['git', 'show', '8eb92bb273b9eff1ee0ff3f68465544b69be0805:web/questions.js'],
                         cwd=root, encoding='utf-8'))
final = bank((root / 'web/questions.js').read_text(encoding='utf-8'))
with (root / 'docs/question-audit.csv').open(encoding='utf-8-sig', newline='') as f:
    header, *rows = csv.reader(f)
assert len(rows) == len(base) == 349
assert {row[0] for row in rows} == set(base)
assert len(final) == 500 and 'Q343' not in final
assert all(int(key[1:]) > 350 for key in final.keys() - base.keys())
special = {'Harry Potter', 'Marvel', 'Karácsony', 'Évszakok és ünnepek'}
flagged = '''Q007 Q018 Q079 Q100 Q103 Q107 Q110 Q112 Q118 Q132 Q159
             Q179 Q184 Q185 Q186 Q187 Q189 Q194 Q195 Q199 Q229'''.split()
assert set(flagged) <= {row[0] for row in rows if row[3] == 'REPLACE'}
assert len({r[5] for r in rows if r[3] != 'MERGE'}) == 323
for old, cat, text, status, reason, key, new_cat, new_text, tips in rows:
    assert base[old] == (cat, text) and final[key] == (new_cat, new_text), old
    assert reason.strip() and status in {'KEEP', 'EDIT', 'SPECIAL', 'MERGE', 'REPLACE'}, old
    if status in ('MERGE', 'REPLACE'):
        assert old not in final and (key in base) == (status == 'MERGE'), old
    else:
        assert old == key and (new_cat in special) == (status == 'SPECIAL'), old
        if status != 'SPECIAL':
            assert (text == new_text) == (status == 'KEEP'), old
    assert len(set(tips.split(' / '))) == 2, old
print(Counter(row[3] for row in rows))
print('Változatlan szöveg:', sum(base[k][1] == final[k][1] for k in base.keys() & final.keys()))
print('Új azonosító:', len(final.keys() - base.keys()))
