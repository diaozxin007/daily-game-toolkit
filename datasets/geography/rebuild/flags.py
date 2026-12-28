import tarfile,base64,json,os,re
from playwright.sync_api import sync_playwright
flags={}
with tarfile.open('source/flag-icons-7.5.0.tgz') as t:
 for k,x in json.load(open('geo/countries.json')).items():
  raw=t.extractfile('package/flags/4x3/'+x['iso2'].lower()+'.svg').read()
  assert not re.search(b'<script|<foreignObject|href="https?:',raw,re.I)
  flags[k]='data:image/svg+xml;base64,'+base64.b64encode(raw).decode()
with sync_playwright() as p:
 b=p.chromium.launch(channel='chrome',headless=True)
 page=b.new_page(offline=True)
 pal=page.evaluate("""async flags=>{
 let c=document.createElement('canvas');c.width=320;c.height=240;
 let ctx=c.getContext('2d',{willReadFrequently:true}),out={};
 for(let [k,url] of Object.entries(flags)){
 let img=new Image();img.src=url;await img.decode();ctx.clearRect(0,0,320,240);ctx.drawImage(img,0,0,320,240);
 let rgb=ctx.getImageData(0,0,320,240).data,groups={},hex={},total=0
 for(let i=0;i<rgb.length;i+=4){
 let r=rgb[i],g=rgb[i+1],b=rgb[i+2];if(rgb[i+3]<128)continue;total++;
 let max=Math.max(r,g,b),min=Math.min(r,g,b),d=max-min,h=!d?0:((max==r?(g-b)/d:max==g?2+(b-r)/d:4+(r-g)/d)*60+360)%360;
 let tag=max<38?'black':d<23?(min>225?'white':'gray'):h<14||h>=345?'red':h<42?(max<185?'brown':'orange'):h<71?'yellow':h<167?'green':h<188?'cyan':h<260?'blue':h<320?'purple':'pink';
 let key='#'+((1<<24)+(r<<16)+(g<<8)+b).toString(16).slice(1);
 groups[tag]=(groups[tag]||0)+1;hex[key]=(hex[key]||0)+1
 }
 let list=(obj,threshold)=>Object.entries(obj).filter(x=>x[1]>=threshold*total).sort((a,b)=>b[1]-a[1]).map(([name,n])=>[name,+(100*n/total).toFixed(2)]);
 out[k]={hues:list(groups,.01),swatches:list(hex,.01)}
 }
 return out
}""",flags)
 assert len(pal)==193 and all(v['hues'] for v in pal.values())
 json.dump(pal,open('source/palette.json','w'))
 print(pal['CHN'],pal['BRA'])
 b.close()
