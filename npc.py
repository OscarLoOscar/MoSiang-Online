from pathlib import Path
import re,json,struct,base64,io
import numpy as np
from PIL import Image
from scipy.spatial.transform import Rotation,Slerp
root=Path(__file__).resolve().parent
from pak_reader import index_pak
from read_anm import read_anm
pak=Path.home()/'Downloads/客户端/image/pak/npc.pak'
idx={r['name'].lower():r for r in index_pak(pak)['entries']}
def get(name):
 r=idx[name.lower()]
 with pak.open('rb') as f:
  f.seek(r['data_offset'])
  return f.read(r['size'])
folder=root.parent/'moxiang-format-research/decoded-bin'
def lines(file):
 return (folder/file).read_text().splitlines()
types={int(a[0]):a for a in (s.split() for s in lines('resource/npclist.txt')) if a and a[0].isdigit()}
refs=lines('resource/client/npcchxlist.txt')[1:]
actors=[]
for row in lines('resource/staticnpc.txt'):
 if not row.startswith('17\t'):continue
 _,kind,name,id,x,z,yaw=row.split()
 if name=='0' or name=='旗帜':continue
 info=types[int(kind)]
 actors.append(dict(name=name,id=int(id),kind=int(kind),x=int(x)*.012,z=int(z)*.012,yaw=int(yaw),scale=float(info[4]),ref=refs[int(info[2])].lower()))
messages=dict(re.findall(r'#Msg\s+(\d+)\s*\{([^}]*)\}', '\n'.join(lines('image/npc_msg.txt'))))
scripts=re.split(r'#NPCID\s+(\d+)', '\n'.join(lines('image/interfacescript/npc_script.txt')))
dialogs=dict(zip(scripts[1::2],scripts[2::2]))
def encode(b):return base64.b64encode(b).decode()
def build(ref,motion=1):
 mod,*motions=[s.decode() for s in get(ref).split() if s.lower().endswith((b'.mod',b'.anm'))]
 anm=motions[motion-1]
 a=read_anm(get(anm))
 tracks={t['name']:t for t in a['tracks']}
 b=get(mod)
 def u(o,n):return struct.unpack_from('<%dI'%n,b,o)
 v,n,m=u(0,3)
 o=32+1452*m
 textures=[]
 for j in range(192,o,1452):
  name=b[j:j+128].split(b'\0')[0].decode('latin1').lower()
  if name not in idx:name=Path(name).stem+'.dds'
  if name=='chang.dds':
   path=pak.with_name('character.pak')
   entry=next(e for e in index_pak(path)['entries'] if e['name'].lower()==name)
   with path.open('rb') as f:
    f.seek(entry['data_offset'])
    raw=f.read(entry['size'])
  else:raw=get(name)
  im=Image.open(io.BytesIO(raw))
  buf=io.BytesIO();im.convert('RGBA').save(buf,'PNG')
  textures.append('data:image/png;base64,'+encode(buf.getvalue()))
 bones={};meshes=[]
 for i in range(n):
  size,k=u(o,2)
  bones[k]=(b[o+200:o+328].split(b'\0')[0].decode('latin1'),u(o+196,1)[0],np.frombuffer(b,'<f',16,o+64).reshape(4,4).T.astype(float))
  if size>1000:meshes.append((k,o))
  o+=size+8
 world={}
 frames=np.arange(0,a['end_frame']+1,2)
 def pose(k):
  if k in world:return world[k]
  name,parent,bind=bones[k]
  local=np.tile(np.linalg.inv(bones[parent][2])@bind if parent in bones else bind,(len(frames),1,1))
  t=tracks.get(name,{})
  for key,field in [('rotations','quaternion'),('positions','position')]:
   if not t.get(key):continue
   values=np.array([q[field] for q in t[key]])
   times=np.array([q['tick'] for q in t[key]])/a['ticks_per_frame']
   if key=='positions':
    for i in range(3):local[:,i,3]=np.interp(frames,times,values[:,i])
   else:
    rot=Rotation.from_quat(values)
    if len(values)>1:rot=Slerp(times,rot)(np.clip(frames,*times[[0,-1]]))
    local[:,:3,:3]=rot.inv().as_matrix()
  world[k]=pose(parent)@local if parent in bones else local
  return world[k]
 parts=[]
 for k,o in meshes:
  nv,_,_,dup,_,_,ng=u(o+328,7)
  vs=np.frombuffer(b,'<f',nv*3,o+376).reshape(-1,3)
  uv=np.frombuffer(b,'<f',nv*2,o+376+12*nv)
  j=o+376+20*nv+4*dup
  groups=[]
  for _ in range(ng):
   mat,_,nf=u(j,3)
   ids=np.frombuffer(b,'<H',nf*3,j+28)
   assert len(ids)==0 or max(ids)<nv
   groups.append([mat-(v==1),ids.tolist()])
   j+=28+6*nf+8*u(j+20,1)[0]
  ps=(pose(k)@np.linalg.inv(bones[k][2])@np.c_[vs,np.ones(nv)].T)[:,:3].transpose(0,2,1).copy()
  if u(j,1)[0]==nv:
   for i in range(nv):
    count,start=struct.unpack_from('<BI',b,j+12+5*i)
    if count:ps[:,i]=0
    for r in range(start,start+count):
     bone,w,x,y,z=struct.unpack_from('<I4f',b,j+12+nv*5+(44 if v==2 else 32)*r)
     ps[:,i]+=w*(pose(bone)@[x,y,z,1])[:,:3]
  assert np.isfinite(ps).all()
  parts.append(dict(uv=uv.tolist(),groups=groups,frames=encode(ps.astype('<f').tobytes())))
  assert all(0<=mat<m for mat,_ in groups), (ref,groups[0][0],m)
 return dict(textures=textures,parts=parts,fps=a['fps']/2,length=len(frames))
if __name__!='__main__':actors=[]
actors=[a for a in actors if a['kind'] not in (30,31,88)]
models={}
for actor in actors:
 ref=actor['ref']
 script=dialogs.get(str(actor['id']),'')
 pages=re.findall(r'#DIALOGUE\s+(\d+)',script)
 actor['text']=[re.sub(r'\$[cC][seSE]','',messages.get(i,'')).strip() for i in pages[:2]]
 assert actor['text'][0]
 if ref not in models:models[ref]=build(ref)
if actors:(root/'npc-data.js').write_text('const npcData='+json.dumps(dict(actors=actors,models=models)))
