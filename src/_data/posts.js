const fs = require("node:fs");
const topics = require("./topics.json");
const articleDates = require("./article-dates.json");
const segmenter = new Intl.Segmenter("vi", { granularity: "word" });
const dateFormatter = new Intl.DateTimeFormat("vi-VN", {
  dateStyle: "short",
  timeZone: "Asia/Ho_Chi_Minh"
});

function formatDate(value) {
  const date = new Date(value);
  return value && Number.isFinite(date.getTime()) ? dateFormatter.format(date) : "";
}

const tagRules = [
  ["SEO", /\bseo\b/i],
  ["GEO", /\bgeo\b|ai-citation|ai-visibility/i],
  ["Tìm kiếm AI", /(?:search|tim-kiem|copilot|discover)/i],
  ["ChatGPT", /chatgpt/i],
  ["Local AI", /(?:local-ai|llama)/i],
  ["Tạo ảnh và video", /(?:hinh-anh|chinh-sua-anh|higgsfield|capcut)/i],
  ["Đạo đức AI", /(?:dao-duc|hallucination)/i],
  ["Tự động hóa", /(?:agent|mcp|programmatic|\brag\b)/i]
];

const categoryTags = {
  marketing: "Marketing",
  "ai-agent": "AI Agent",
  review: "Công cụ AI",
  "cong-nghe": "Công nghệ"
};

module.exports = fs.readdirSync("content/articles")
  .filter(file => file.endsWith(".json"))
  .sort()
  .map(file => {
    const post = JSON.parse(fs.readFileSync("content/articles/" + file, "utf8"));
    const category = post.topic === "local-ai" ? "ai-agent" : post.topic;
    const inferredTags = tagRules.filter(([, pattern]) => pattern.test(post.slug)).map(([tag]) => tag);
    if (post.topic === "local-ai") inferredTags.unshift("Local AI");
    const tags = [...new Set([
      ...(Array.isArray(post.tags) ? post.tags : inferredTags),
      categoryTags[category] || category
    ].filter(tag => typeof tag === "string" && tag.trim()).map(tag => tag.trim()))];
    const categoryName = topics.find(topic => topic.slug === category)?.name || categoryTags[category] || category;
    const dates = articleDates[file] || {};
    const datePublished = post.datePublished || dates.datePublished;
    const dateModified = post.dateModified || dates.dateModified || datePublished;
    const words = [...segmenter.segment(post.body)].filter(segment => segment.isWordLike).length;
    const readMinutes = Math.max(1, Math.ceil(words / 220));
    return { ...post, category, categoryName, tags, datePublished, dateModified,
      publishedLabel: formatDate(datePublished), updatedLabel: formatDate(dateModified),
      readMinutes, url: `/${post.topic}/${post.slug}/` };
  })
  .sort((a, b) => (b.datePublished || "").localeCompare(a.datePublished || "") || a.title.localeCompare(b.title, "vi"));
