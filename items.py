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
for name in ['m001.anm','m002.anm','m003.anm','m_gum_02.anm']:
 animation=rig.read_anm(get(name))
 pose=poses[name]=rig.pose(animation,True)
 tracks={track['name']:track for track in animation['tracks']}
 # The original body baker stops at the feet. Continue down the garment chains.
 for bone in range(43,95):
  label,parent,bind=rig.bones[bone]
  local=np.tile(np.linalg.inv(rig.bones[parent][2])@bind,(len(pose[0]),1,1))
  track=tracks.get(label,{})
  if track.get('rotations'):
   local[:,:3,:3]=rig.Rotation.from_quat([q['quaternion'] for q in track['rotations']]).inv().as_matrix()
  if track.get('positions'):
   local[:,:3,3]=[q['position'] for q in track['positions']]
  pose[bone]=pose[parent]@local
from convert_character import read_geometry
attack=poses['m_gum_02.anm']
body={}
for path in Path('source-samples').glob('m*.mod'):
 mesh=read_geometry(path.read_bytes())['meshes'][0]
 vs=np.array(mesh['positions']).reshape(-1,3)
 if 'face' in path.name:
  ps=(attack[7]@np.linalg.inv(rig.bones[7][2])@np.c_[vs,np.ones(len(vs))].T)[:,:3].transpose(0,2,1)
 else:
  _,ids,weights=rig.rig(path)
  ps=np.zeros((len(attack[0]),len(vs),3))
  for i,(count,start) in enumerate(ids):
   for k,w,x,y,z,*_ in weights[start:start+count]:
    ps[:,i]+=w*(attack[k]@[x,y,z,1])[:,:3]
 body[mesh['name']]=base64.b64encode(ps.astype('<f').tobytes()).decode()
os.chdir(root)
(root/'strike-data.js').write_text("clips['m_gum_02.anm']="+json.dumps(dict(fps=72,length=len(attack[0]),parts=body)))
def equipment(id,slot):
 b=get(f'{id}.mod')
 o=32+1452*b[8]
 while struct.unpack_from('<I',b,o)[0]<1000:
  o+=struct.unpack_from('<I',b,o)[0]+8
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
 for name,pose in poses.items():
  if slot in ('衣服','鞋'):
   assert b[0]==1 and struct.unpack_from('<I',b,j)[0]==n
   xyz=np.zeros((len(pose[0]),n,3))
   for i in range(n):
    count,start=struct.unpack_from('<BI',b,j+12+5*i)
    total=0
    for r in range(start,start+count):
     bone,w,x,y,z=struct.unpack_from('<I4f',b,j+12+5*n+32*r)
     xyz[:,i]+=w*(pose[bone]@[x,y,z,1])[:,:3]
     total+=w
    assert abs(total-1)<.001
  else:
   bone=7 if slot=='頭飾' else 34
   transforms=pose[bone]@np.linalg.inv(rig.bones[bone][2])
   xyz=(transforms@np.c_[v,np.ones(n)].T)[:,:3].transpose(0,2,1)
  assert np.isfinite(xyz).all()
  frames[name]=base64.b64encode(xyz.astype('<f').tobytes()).decode()
 tex=Path(b[192:320].split(b'\0')[0].decode()).stem.lower()+'.dds'
 return dict(uv=uv.tolist(),ids=ids,frames=frames,texture=png(Image.open(io.BytesIO(get(tex))).convert('RGBA')))
catalog={}
for merchant,stock in [(71,[11000,11050,15000,15050,17000,17050,19000,19050,21000,21050]),(72,[23000,23050,25000,25050,27000,27050]),(73,[29000,31000,33000]),(74,list(range(8000,8009)))]:
 for id in stock:
  r=items[id]
  _,sheet,x,y,X,Y=map(int,icons[int(r[3])])
  im=Image.open(C/'2d'/Path(sheets[sheet][1]).name).crop((x,y,X,Y))
  slot={5:'武器',2:'衣服',6:'頭飾',4:'鞋'}.get(int(r[31]),{29000:'護腕',31000:'腰帶',33000:'戒指'}.get(id))
  item=dict(id=id,name=r[1],merchant=merchant,slot=slot,buy=int(r[5]),sell=int(r[6]),icon=png(im))
  if slot in ('武器','衣服','鞋','頭飾'):item['mesh']=equipment(id,slot)
  if slot:
   fields={'hp':13,'mp':14,'stamina':15,'defense':43,'strength':9,'agility':10,'vitality':12}
   item['bonus']={key:int(r[i]) for key,i in fields.items() if int(r[i])}
   item['bonus']['min']=max(int(r[33] or 0), int(r[35] or 0))
   item['bonus']['max']=max(int(r[34] or 0), int(r[36] or 0))
   item['bonus']={k:v for k,v in item['bonus'].items() if v}
  else:
   item['restore']={'pool':'mp' if int(r[52]) else 'hp','flat':int(r[50])+int(r[52]),'ratio':float(r[51])}
  catalog[id]=item
(root/'items-data.js').write_text('const catalog='+json.dumps(catalog,ensure_ascii=False))
