import json,struct,io
from pathlib import Path
import numpy as np
from PIL import Image
C=Path.home()/'Downloads/客户端/image'
idx={e['name'].lower():e for e in json.load(open('../moxiang-format-research/character-index.json'))['entries']}
def get(k):
 e=idx[k]
 with open(C/'pak/character.pak','rb') as f:
  f.seek(e['data_offset']);return f.read(e['size'])
import os,sys,base64
root=Path.cwd()
exports=root.parent/'moxiang-format-research/decoded-bin'
def table(path):
 return {int(row[0]):row for line in (exports/path).read_text().splitlines() if (row:=line.split()) and row[0].isdigit()}
items=table('resource/itemlist.txt')
icons=table('image/image_item_path.txt')
sheets=table('image/image_path.txt')
def png(im):
 buf=io.BytesIO()
 im.save(buf,'PNG')
 return 'data:image/png;base64,'+base64.b64encode(buf.getvalue()).decode()
os.chdir(root.parent/'moxiang-3d')
sys.path.insert(0,str(Path.cwd()))
import rig
poses={}
for name in ['m001.anm','m002.anm','m003.anm']:
 poses[name]=rig.pose(rig.read_anm(get(name)),True)[34]@np.linalg.inv(rig.bones[34][2])
os.chdir(root)
def weapon(id):
 b=get(f'{id}.mod')
 o=32+1452*b[8]
 n,_,_,d,_,_,g=struct.unpack_from('<7I',b,o+328)
 v=np.frombuffer(b,'<f',3*n,o+376).reshape(n,3)
 uv=np.frombuffer(b,'<f',2*n,o+376+12*n)
 j=o+376+20*n+4*d
 ids=[]
 for _ in range(g):
  h=struct.unpack_from('<7I',b,j)
  ids.extend(np.frombuffer(b,'<H',3*h[2],j+28).tolist())
  j+=28+6*h[2]+8*h[5]
 assert max(ids)<n
 frames={}
 for name,transforms in poses.items():
  xyz=(transforms@np.c_[v,np.ones(n)].T)[:,:3].transpose(0,2,1)
  frames[name]=base64.b64encode(xyz.astype('<f').tobytes()).decode()
 tex=Path(b[192:320].split(b'\0')[0].decode()).stem.lower()+'.dds'
 return dict(uv=uv.tolist(),ids=ids,frames=frames,texture=png(Image.open(io.BytesIO(get(tex))).convert('RGBA')))
catalog={}
for merchant,stock in [(71,[11000,11050,15000,15050,17000,17050]),(72,[23000,23050,25000,25050,27000,27050]),(73,[29000,31000,33000]),(74,list(range(8000,8009)))]:
 for id in stock:
  r=items[id]
  _,sheet,x,y,X,Y=map(int,icons[int(r[3])])
  im=Image.open(C/'2d'/Path(sheets[sheet][1]).name).crop((x,y,X,Y))
  slot={5:'武器',2:'衣服',6:'頭飾',4:'鞋'}.get(int(r[31]),{29000:'護腕',31000:'腰帶',33000:'戒指'}.get(id))
  item=dict(id=id,name=r[1],merchant=merchant,slot=slot,buy=int(r[5]),sell=int(r[6]),icon=png(im))
  if slot=='武器':item['mesh']=weapon(id)
  catalog[id]=item
(root/'items-data.js').write_text('const catalog='+json.dumps(catalog,ensure_ascii=False))
