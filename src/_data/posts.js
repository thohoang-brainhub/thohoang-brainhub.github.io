const fs = require("node:fs");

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
    return { ...post, category, tags, url: `/${post.topic}/${post.slug}/` };
  });
