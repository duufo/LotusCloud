import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
import tailwind from 'tailwindcss';
import autoprefixer from 'autoprefixer';
import theme from '../tailwind.config.js';
export default defineConfig({plugins:[react()],base:'./',resolve:{dedupe:['react','react-dom']},
 css:{postcss:{plugins:[tailwind({...theme,content:['../src/**/*.{ts,tsx}','./index.html']}),autoprefixer()]}},
 build:{target:'es2022'}});