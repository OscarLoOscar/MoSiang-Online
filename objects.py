import base64, io, struct
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw

def extras(get,tex,url,enc,world,get_index,map_id=17):
    local=Path(__file__).resolve().parent/'maps'/'client'/f'{map_id}.ttb'
    root=local if local.exists() else Path.home()/f'Downloads/客户端/resource/map/{map_id}.ttb'
    grid=np.fromfile(root,'<u2',1024**2,offset=8).reshape(1024,1024)
    assert grid.max()==1
    mask=Image.fromarray(grid.astype('B')).resize((6144,6144),Image.Resampling.NEAREST)
    draw=ImageDraw.Draw(mask)
    h=np.frombuffer(base64.b64decode(world['height']),'<f').reshape(513,513)
    for name,_,raw in world['groups']:
        t=np.frombuffer(base64.b64decode(raw),'<f').reshape(-1,3,5)[:,:,:3]
        normal=np.cross(t[:,1]-t[:,0],t[:,2]-t[:,0])
        steep=abs(normal[:,1])<.55*np.linalg.norm(normal,axis=1)
        x,z=np.clip(np.rint(t[:,:,[0,2]]/100).astype(int),0,512).T
        y=(t[:,:,1]-h[z,x].T)*.012
        for tri in t[steep & (y.max(1)>.42) & (y.min(1)<1.65)]:
            draw.polygon(list(map(tuple,tri[:,[0,2]]*.12)),2)
    world['blocked']=enc(np.packbits(np.asarray(mask)>0).tobytes())
    parts={}
    raw=get(f'{map_id}.map').decode('latin1')
    if 'GX_OBJECT' not in raw:
        print('no objects', map_id); return
    rows=raw.split('GX_OBJECT')[1].split('}')[0].splitlines()[2:]
    for row in rows:
        key,_,*values=row.lower().split()
        if key.endswith('.chr'):key=get(key).split()[1].decode().lower()
        sx,sy,sz,x,y,z,_,_,_,angle,_=map(float,values)
        c,s=np.cos(angle),np.sin(angle)
        m=get(key)
        u=lambda o,n:np.frombuffer(m,'<u4',n,o).astype(int)
        nodes,mats=u(4,2)
        o=32+1452*mats
        found=False
        for i in range(nodes):
            n,n2,q,d,nu,_,g=u(o+328,7)
            if 0<n==n2==nu==q+d and 0<g<=mats:
                v=np.frombuffer(m,'<f',3*n,o+376).reshape(n,3)
                uv=np.frombuffer(m,'<f',2*n,o+376+12*n).reshape(n,2)
                pos=(v*[sx,sy,sz])@[[c,0,-s],[0,1,0],[s,0,c]]+[x,y,z]
                j=o+376+20*n+4*d
                for _ in range(g):
                    first,mat,nf=u(j,3)
                    if mat>=mats or not m[192+1452*mat]:mat=first
                    k=192+1452*mat
                    name=m[k:k+128].split(b'\0')[0].decode('latin1').lower()
                    ids=np.frombuffer(m,'<H',3*nf,j+28)
                    assert mat<mats,(key,first,mat)
                    if nf:parts.setdefault(name,[]).append(np.c_[pos,uv][ids].astype('<f'))
                    j+=28+6*nf+int(u(j+20,1)[0])*8
                found=True
            o+=8+int(u(o,1)[0])
        assert found,key
    print('objects', map_id, len(rows))
    for name,arrays in parts.items():
        if name.startswith("bamboo_branch_"):name="bamboo_branch.tif"
        im=tex(name)
        if name.endswith('.tif') and name in get_index:
            raw=bytearray(get(name))
            if raw[:4]==b'II*\0':
                off=struct.unpack_from('<I',raw,4)[0]
                for i in range(struct.unpack_from('<H',raw,off)[0]):
                    j=off+2+12*i
                    if raw[j:j+10]==struct.pack('<HHIH',338,3,1,0):
                        raw[j+8]=2
                        im=Image.open(io.BytesIO(raw)).convert('RGBA')
        if name in ('skull_flame01.tga','smoke.tga'):
            im.putalpha(Image.fromarray(np.asarray(im)[:,:,:3].max(2)))
        if not im:print('missing',name)
        a=np.concatenate(arrays)
        assert np.isfinite(a).all()
        world['groups'].append([name,url(im) if im else '',enc(a.tobytes())])
    print(len(rows),len(parts))
