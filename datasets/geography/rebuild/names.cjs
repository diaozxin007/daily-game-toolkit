const fs = require('node:fs');
const codes = fs.readFileSync('source/supplementalData.xml','utf8').match(/<group type="UN" contains="([^"]+)"/)[1].split(/\s+/);
const iso = 'eng ara bre ces deu est fin fra hrv hun ita jpn kor nld per pol por rus slk spa srp swe tur urd zho'.split(' ');
const languages = 'en ar br cs de et fi fr hr hu it ja ko nl fa pl pt ru sk es sr sv tr ur zh'.split(' ');
const labels = {};
for (const [i,lang] of languages.entries()) {
  const names = new Intl.DisplayNames([lang],{type:'region'});
  if (!names.resolvedOptions().locale.startsWith(lang)) throw Error(lang);
  for(const k of codes) (labels[k] ??= {})[iso[i]] = names.of(k);
}
fs.writeFileSync('source/names.json',JSON.stringify({cldr:process.versions.cldr,icu:process.versions.icu,languages:Object.fromEntries(languages.map((l,i)=>[l,iso[i]])),labels}, null, 1));
