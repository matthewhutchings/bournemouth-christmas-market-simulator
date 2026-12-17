import {buildSync} from 'esbuild'
import fs from 'node:fs'
function bundle(file,define={}){
 return buildSync({entryPoints:[file],bundle:true,write:false,minify:true,format:'iife',target:'es2021',legalComments:'inline',define}).outputFiles[0].text
}
const script=bundle('main.js',{__WEEK__:JSON.stringify(bundle('week.js'))})
const html=fs.readFileSync('index.html','utf8')
  .replace('/*INLINE_STYLES*/',()=>fs.readFileSync('style.css','utf8'))
  .replace('/*INLINE_SCRIPT*/',()=>script.replace(/<\/script/gi,'<\\/script'))
  .replace('</body>',()=> '<!--\n'+fs.readFileSync('LICENSE','utf8')+'\n'+fs.readFileSync('node_modules/three/LICENSE','utf8')+'\n-->\n</body>')
fs.mkdirSync('dist',{recursive:true})
fs.writeFileSync('dist/index.html',html)
fs.copyFileSync('samples/market.jpg','dist/market.jpg')
console.log('Built '+html.length+' characters')

