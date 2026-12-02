/** @type {import('svgo').Config} */
export default {
  multipass: true,
  plugins: [
    {
      name: 'preset-default',
      params: {
        overrides: {
          removeViewBox: false,
          cleanupIds: false,
          removeTitle: false,
          removeDesc: false,
          removeHiddenElems: false,
          removeUnknownsAndDefaults: false,
        },
      },
    },
    'removeDimensions',
    'sortAttrs',
  ],
};
