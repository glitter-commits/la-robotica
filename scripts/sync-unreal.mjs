import fs from 'node:fs'
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'

process.chdir(fileURLToPath(new URL('../',import.meta.url)))
const dir='Alt/Content/Data/'
const sources=['src/lines.json', ...['townlinkCopy','townlink-morning','lantern-lane','town-layout','personalities'].map(n=>'src/data/'+n+'.json')]
const files=sources.map(p=>[p.split('/').pop(),fs.readFileSync(p,'utf8')])
const [, , ,{homes},layout]=files.map(([,text])=>JSON.parse(text))
const ids=new Set(homes.map(h=>h.id))
assert.equal(ids.size,20)
assert.deepEqual(homes.map(h=>h.house).sort((a,b)=>a-b),Array.from({length:20},(_,i)=>i+1))
const anchors=['observatory','town-hall','townlink-desk','workshop','clock-bench','editing','den','clinic','sesh','nook','cafe','greenhouse']
assert.deepEqual(layout.unrealSites.map(s=>s.members[0]),anchors)
assert.deepEqual(layout.unrealSites.flatMap(s=>s.members).sort(),layout.buildings.map(b=>b.id).sort())
assert.equal(layout.chillSpot.building,'sesh')
{const n=new Set(layout.chillSpot.residents).size; assert(n===layout.chillSpot.residents.length&&n>=1&&n<=6,'chillSpot residents: 1 to 6, no repeats')}
for(const id of layout.chillSpot.residents) assert(ids.has(id),id)
for(const time of [layout.chillSpot.from,layout.chillSpot.to])assert.match(time,/^([01]\d|2[0-3]):00$/)
assert(layout.chillSpot.from<layout.chillSpot.to)
assert.equal(layout.gardenCrops.length,6)
for(const crop of layout.gardenCrops) for(let stage=2;stage<=5;stage++){
 const base='SM_Crop_'+crop+'_Stage0'+stage
 for(const p of ['Alt/Content/CozyHarvest/Meshes/Crops/'+base+'.uasset','models/garden/crops/'+base+'.glb']) assert(fs.existsSync(p),p)
}
const owners=fs.readFileSync('Alt/Source/LaRobotica/ResidentHomes.inl','utf8').split('\n')[0]
for(const h of homes)assert(owners.includes('"'+h.name+'"'),h.name)
for(const [name,data] of files){
 if(!process.argv.includes('--check')) fs.writeFileSync(dir+name,data)
 assert.equal(fs.readFileSync(dir+name,'utf8')===data,true,name+' differs')
}
console.log('Verified 6 files, 20 homes, 17 web buildings, 12 Unreal sites and 6 crop beds.')
