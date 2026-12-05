import { defineConfig } from 'vite';
import { assetCatalog } from './scripts/asset-catalog.mjs';
export default defineConfig({plugins:[assetCatalog()],server:{proxy:{'/api':'http://localhost:8765','/voice':'http://localhost:8765'}}});
