import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
import tailwind from 'tailwindcss';
import autoprefixer from 'autoprefixer';
import theme from '../tailwind.config.js';
export default defineConfig({plugins:[react(),{
 name:'offline-mobile-fonts',enforce:'pre',
 transform(code,id){
  if(id.endsWith('/src/index.css'))return code.split('\n').filter(line=>!line.startsWith("@import url('https://fonts.googleapis.com/")).join('\n');
 }
}],base:'./',resolve:{dedupe:['react','react-dom']},
 css:{postcss:{plugins:[tailwind({...theme,content:['../src/**/*.{ts,tsx}','./index.html']}),autoprefixer()]}},
 build:{target:'chrome89',cssCodeSplit:false}});