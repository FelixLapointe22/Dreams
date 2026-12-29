import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          // Keep the renderer cacheable across editor changes. Optional addons
          // such as Line2 stay with the feature that imports them.
          groups: [
            { name: 'three-core', test: /[\\/]three[\\/]build[\\/]three\.core\.js$/ },
            { name: 'three-viewport', test: /[\\/]three[\\/].*[\\/](?:three\.module|OrbitControls)\.js$/ },
          ],
        },
      },
    },
  },
});
