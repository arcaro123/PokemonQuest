import {defineConfig} from 'vite';
import {cpSync,mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
export default defineConfig({base:'./',plugins:[{name:'legacy-assets',buildStart(){mkdirSync('public/legacy',{recursive:true});cpSync(resolve('../assets'),'public/legacy/assets',{recursive:true});cpSync(resolve('../visual/visual_v7'),'public/legacy/biomes',{recursive:true});}}]});