import npc,json
npc.pak=npc.pak.with_name('monster.pak')
npc.idx={r['name'].lower():r for r in npc.index_pak(npc.pak)['entries']}
rows={int(r[0]):r for line in npc.lines('resource/monsterlist.txt') if (r:=line.split()) and r[0].isdigit()}
models={}
for i in range(1,17):
 r=rows[i]
 model={'name':r[1],'ref':r[6],'hp':int(r[11]),'xp':int(r[12]),'low':int(r[15]),'high':int(r[16]),'coins':int(r[48]),'actions':{}}
 for action,num in [('idle',1),('attack',3),('hurt',5),('die',8)]:
  print(i,action,flush=True)
  data=npc.build(r[6],num)
  if action=='idle':
   model['textures']=data['textures']
   model['parts']=[dict(uv=p['uv'],groups=p['groups']) for p in data['parts']]
  model['actions'][action]=dict(length=data['length'],fps=data['fps'],frames=[p['frames'] for p in data['parts']])
 models[i]=model
(npc.root/'monster-data.js').write_text('const beasts='+json.dumps(models))
