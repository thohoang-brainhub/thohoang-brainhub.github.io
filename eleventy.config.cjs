const { mkdir, readFile, writeFile } = require("node:fs/promises");
const path = require("node:path");

module.exports = function(config) {
  config.addPassthroughCopy("src/assets");
  config.addPassthroughCopy({
    "node_modules/@fontsource/lexend/files/lexend-vietnamese-400-normal.woff2": "assets/vi.woff2",
    "node_modules/@fontsource/lexend/files/lexend-latin-400-normal.woff2": "assets/latin.woff2"
  });

  config.addWatchTarget("./content/articles/");
  config.addFilter("articleSchema", (post, site, topics) => {
    const url = site.base + post.url;
    const categoryName = topics.find(topic => topic.slug === post.category)?.name || post.category;
    const author = { "@type": "Person", name: "Thọ Hoàng", url: site.base + "/gioi-thieu/" };
    const breadcrumbs = [
      ["Trang chủ", "/"],
      [categoryName, "/" + post.category + "/"],
      [post.title, post.url]
    ];
    return JSON.stringify({
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "BlogPosting",
          "@id": url + "#article",
          url,
          mainEntityOfPage: { "@type": "WebPage", "@id": url },
          headline: post.title,
          description: post.summary,
          author,
          articleSection: categoryName,
          keywords: post.tags,
          inLanguage: "vi",
          datePublished: post.datePublished || undefined,
          dateModified: post.dateModified || undefined
        },
        {
          "@type": "BreadcrumbList",
          itemListElement: breadcrumbs.map(([name, path], index) => ({
            "@type": "ListItem",
            position: index + 1,
            name,
            item: site.base + path
          }))
        }
      ]
    }).replace(/</g, "\\u003c");
  });

  const markdown = require("markdown-it")();
  const renderLink = markdown.renderer.rules.link_open;
  markdown.renderer.rules.link_open = (tokens, index, options, env, renderer) => {
    const token = tokens[index];
    const href = token.attrGet("href");
    const site = new URL("https://thohoang-brainhub.github.io/");
    let destination;
    try {
      destination = new URL(href || "", site);
    } catch {
      return renderer.renderToken(tokens, index, options);
    }
    if (["https:", "http:"].includes(destination.protocol) && destination.hostname !== site.hostname) {
      const relations = new Set((token.attrGet("rel") || "").split(/\s+/).filter(Boolean));
      relations.add("nofollow");
      token.attrSet("rel", [...relations].join(" "));
    }
    return renderLink
      ? renderLink(tokens, index, options, env, renderer)
      : renderer.renderToken(tokens, index, options);
  };
  config.addFilter("markdown", (value, articleTitle) => {
    const links = [];
    const source = String(value || "").replace(
      /<a\s+href="([^"]+)"\s+rel="nofollow">([^<]*)<\/a>/g,
      (_match, href, label) => {
        const token = "NOFOLLOW_SOURCE_LINK_" + links.length + "_TOKEN";
        links.push({ token, href, label });
        return token;
      }
    );

    const env = {};
    const tokens = markdown.parse(source, env);
    const normalizeTitle = text => text.normalize("NFC").replace(/\s+/g, " ").trim();
    const firstHeading = tokens[1];
    if (
      typeof articleTitle === "string" &&
      tokens[0]?.tag === "h1" &&
      firstHeading?.type === "inline" &&
      normalizeTitle(firstHeading.content) === normalizeTitle(articleTitle)
    ) {
      tokens.splice(0, 3);
    }
    // The page template owns the H1. Keep other Markdown headings as sections.
    for (const token of tokens) {
      if (token.tag === "h1") token.tag = "h2";
    }
    let html = markdown.renderer.render(tokens, markdown.options, env);
    for (const link of links) {
      const safeHref = link.href.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
      const safeLabel = link.label.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
      html = html.replace(link.token, '<a href="' + safeHref + '" rel="nofollow">' + safeLabel + '</a>');
    }
    return html;
  });

  config.on("eleventy.after", async ({ directories, outputMode }) => {
    if (outputMode !== "fs") return;
    const source = path.join(directories.input, "_includes", "tho-hoang-portrait.b64");
    const output = path.join(directories.output, "assets");
    const portrait = Buffer.from(await readFile(source, "utf8"), "base64");
    await mkdir(output, { recursive: true });
    await writeFile(path.join(output, "tho-hoang-portrait.webp"), portrait);
  });

  return { dir: { input: "src", output: "_site" } };
};
