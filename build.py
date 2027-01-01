from pathlib import Path
import numpy as np, json,struct,io,base64
from PIL import Image
p=Path(__file__).resolve().parent
idx={e['name'].lower():e for e in json.loads((p.parent/'moxiang-format-research/map-index.json').read_text())['entries']}
a=open(Path.home()/'Downloads/客户端/image/pak/Map.pak','rb')
def get(n):
 e=idx[n];a.seek(e['data_offset']);return a.read(e['size'])
def tex(n):
 k=n if n in idx else Path(n).stem+'.dds'
 if k not in idx:return None
 return Image.open(io.BytesIO(get(k))).convert('RGBA')
def enc(b):return base64.b64encode(b).decode()
def url(im,kind='png'):
 buf=io.BytesIO();im.save(buf,kind,quality=92);return 'data:image/'+kind+';base64,'+enc(buf.getvalue())
b=get('17.hfl')
data={'height':enc(b[116:1052792])}
tiles=np.frombuffer(b,'<H',offset=1061900)
atlas=Image.new('RGB',(8192,8192))
cache={}
for i,t in enumerate(tiles.tolist()):
 if t not in cache:
  j=1052794+130*(t&16383)
  n=b[j:j+128].split(b'\0')[0].decode('latin1').lower()
  im=tex(n) or tex('tile_54-01.dds')
  cache[t]=im.resize((32,32)).rotate(-90*(t>>14))
 atlas.paste(cache[t],(32*(i%256),32*(i//256)))
data['ground']=url(atlas,'jpeg')
b=get('17.stm')
u=lambda o,n:struct.unpack_from('<%dI'%n,b,o)
names=[b[i:i+128].split(b'\0')[0].decode('latin1').lower() for i in range(44,17648,168)]
groups={};o=17648
for i in range(1563):
 n,n2,_,d,_,_,g=u(o+328,7)
 assert n==n2
 v=np.frombuffer(b,'<f',3*n,o+376).reshape(n,3)
 uv=np.frombuffer(b,'<f',2*n,o+376+12*n).reshape(n,2)
 j=o+376+20*n+4*d
 for _ in range(g):
  mat,_,nf=u(j,3)
  ids=np.frombuffer(b,'<H',nf*3,j+28)
  if nf:
   assert max(ids)<n
   groups.setdefault(mat,[]).append(np.c_[v,uv][ids])
  j+=28+nf*6
 o=j+8+12*n
data['groups']=[]
for mat,parts in groups.items():
 n=names[mat];im=tex(n)
 if not im:print('missing',n)
 vs=np.concatenate(parts)
 assert np.isfinite(vs).all()
 data['groups'].append([n,url(im) if im else '',enc(vs.tobytes())])
print(len(groups),o,sum(len(x) for parts in groups.values() for x in parts)//3)
from objects import extras
extras(get,tex,url,enc,data,idx)
(p/'world.js').write_text('const world='+json.dumps(data))
