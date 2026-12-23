import {readFileSync,writeFileSync} from 'node:fs';
import {editions,themes} from './Render/editions.js';
import assert from 'node:assert/strict';
const dest=process.argv[2];
const load=path=>readFileSync('./Render/'+path,'utf8');
assert.equal(editions.length,6);
assert.equal(themes.length,6);
const catalog=editions.map(({name,text,date,en,by,note,tall,rows,paper},i)=>{
  assert.equal(paper,i);
  assert.equal(rows.length,text.split('\n').length);
  return {name,tall:!!tall,lines:rows.length,englishLines:en.split('\n').length,copy:{text,date,en,by,note}};
});
const css=load('face.css').replace('@FONT@',readFileSync('./Render/serif.ttf').toString('base64'));
const js='const {editions,themes}='+JSON.stringify({editions,themes})+';\n'+['sand','glass','print','motion'].map(f=>load(f+'.js')).join('\n');
const html=load('scene.html').replace('@CSS@',()=>css).replace('@SCRIPT@',()=>js);
writeFileSync(dest+'/Pendant.html',html);
writeFileSync(dest+'/Six.json',JSON.stringify(catalog));
