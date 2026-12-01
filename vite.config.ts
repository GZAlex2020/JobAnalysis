import { defineConfig } from 'vite';

export default defineConfig({
  base: './', // 相对路径：兼容 GitHub Pages 子目录与 file:// 双击打开
  build: { outDir: 'dist', assetsDir: 'assets', target: 'es2022' },
});
