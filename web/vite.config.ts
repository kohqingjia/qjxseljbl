import { defineConfig } from 'vite';
export default defineConfig({server:{proxy:{'/api':'http://localhost:8765','/voice':'http://localhost:8765'}}});
