module.exports = config => {
 config.addPassthroughCopy('src/assets');
 config.addPassthroughCopy({'node_modules/@fontsource/lexend/files/lexend-vietnamese-400-normal.woff2':'assets/vi.woff2','node_modules/@fontsource/lexend/files/lexend-latin-400-normal.woff2':'assets/latin.woff2'});
 config.addFilter('markdown', value => require('markdown-it')().render(value));
 return {dir:{input:'src',output:'_site'}};
};