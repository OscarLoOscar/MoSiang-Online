import struct,math
def read_anm(data):
    version,ticks,start,end,fps,count=struct.unpack_from('<6I',data)
    if version!=1 or ticks==0 or fps==0:raise ValueError('Unsupported ANM header')
    tracks=[];offset=160
    for i in range(count):
        flags,size,scale_count,rot_count,pos_count,unknown1,unknown2=struct.unpack_from('<7I',data,offset)
        if scale_count:raise ValueError('Scale tracks not supported by this scoped parser')
        if size!=152+rot_count*24+pos_count*20+unknown1*36 or offset+size+8>len(data):raise ValueError('ANM track length mismatch')
        name=data[offset+28:offset+156].split(b'\0')[0].decode('ascii')
        cursor=offset+160;rot=[];pos=[]
        for _ in range(pos_count):
            time,unknown,x,y,z=struct.unpack_from('<2I3f',data,cursor)
            if not all(math.isfinite(v) for v in [x,y,z]):raise ValueError('Nonfinite position')
            pos.append({'tick':time,'unknown':unknown,'position':[x,y,z]});cursor+=20
        for _ in range(rot_count):
            time,unknown,x,y,z,w=struct.unpack_from('<2I4f',data,cursor)
            if not all(math.isfinite(v) for v in [x,y,z,w]):raise ValueError('Nonfinite quaternion')
            if abs(math.sqrt(x*x+y*y+z*z+w*w)-1)>.02:raise ValueError('Rotation is not a unit quaternion')
            rot.append({'tick':time,'unknown':unknown,'quaternion':[x,y,z,w]});cursor+=24
        cursor+=unknown1*36  # auxiliary scale records, unused for skeletal poses
        for keys in [rot,pos]:
            if any(a['tick']>b['tick'] for a,b in zip(keys,keys[1:])):raise ValueError('Nonmonotonic key times')
        if cursor!=offset+size+8:raise ValueError('Unconsumed track bytes')
        tracks.append({'name':name,'flags':flags,'rotations':rot,'positions':pos})
        offset=cursor
    if offset!=len(data):raise ValueError('Unconsumed ANM tail')
    return {'version':version,'ticks_per_frame':ticks,'start_frame':start,'end_frame':end,'fps':fps,'tracks':tracks,'note':'Interpolation, coordinate conversion, bone hierarchy and skinning are not validated.'}
