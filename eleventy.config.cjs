module.exports = function(config) {
  config.addPassthroughCopy("src/assets");
  config.addPassthroughCopy({
    "node_modules/@fontsource/lexend/files/lexend-vietnamese-400-normal.woff2": "assets/vi.woff2",
    "node_modules/@fontsource/lexend/files/lexend-latin-400-normal.woff2": "assets/latin.woff2"
  });

  const markdown = require("markdown-it")();
  config.addFilter("markdown", value => {
    const links = [];
    const source = String(value || "").replace(
      /<a\s+href="([^"]+)"\s+rel="nofollow">([^<]*)<\/a>/g,
      (_match, href, label) => {
        const token = "NOFOLLOW_SOURCE_LINK_" + links.length + "_TOKEN";
        links.push({ token, href, label });
        return token;
      }
    );

    let html = markdown.render(source);
    for (const link of links) {
      const safeHref = link.href.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
      const safeLabel = link.label.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
      html = html.replace(link.token, '<a href="' + safeHref + '" rel="nofollow">' + safeLabel + '</a>');
    }
    return html;
  });

  return { dir: { input: "src", output: "_site" } };
};
