import json
from pathlib import Path
root=Path(__file__).resolve().parents[1]
data=json.load(open(root/'output/film/raw2/track2.json'))
# Projected coordinates from three glass baubles on the tree every 1/6 second.
tracks=[[[round(data['%04d'%i][b][j]*[720,1280][j]) for j in range(2)] for b in (6,10,4)] for i in range(432,637,4)]
pkg=root/'templates/winter-night'
sample=json.load(open(pkg/'package.json'))['sample']
(pkg/'assets/track.js').write_text('const positions='+json.dumps(tracks)+';\nconst sample='+json.dumps(sample,ensure_ascii=False)+';\n')
