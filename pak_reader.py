"""Read the observed uncompressed sequential PAK format. No decryption."""
from pathlib import Path
import struct
from collections import Counter

def index_pak(path):
    path=Path(path)
    file_size=path.stat().st_size
    entries=[]
    with path.open('rb') as f:
        header=f.read(92)
        if len(header)!=92: raise ValueError('Truncated archive header')
        version,count=struct.unpack_from('<2I',header)
        if version!=1: raise ValueError('Unsupported PAK version')
        offset=92
        for i in range(count):
            f.seek(offset)
            raw=f.read(32)
            if len(raw)!=32: raise ValueError(f'Truncated entry {i}')
            total,size,name_len,self_offset,*reserved=struct.unpack('<8I',raw)
            if total!=32+name_len+1+size or self_offset!=offset or offset+total>file_size:
                raise ValueError(f'Unexpected entry layout at {offset}')
            encoded=f.read(name_len+1)
            if encoded[-1:]!=b'\0': raise ValueError('Unterminated filename')
            name=encoded[:-1].decode('utf-8',errors='backslashreplace')
            entries.append(dict(name=name,record_offset=offset,data_offset=offset+33+name_len,size=size))
            offset+=total
        if offset!=file_size: raise ValueError(f'Unaccounted bytes: {file_size-offset}')
    return dict(archive=path.name,version=version,count=count,size=file_size,extensions=dict(Counter(Path(e['name']).suffix.lower() for e in entries)),entries=entries)
