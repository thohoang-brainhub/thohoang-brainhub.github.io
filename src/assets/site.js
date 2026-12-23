const dialog = document.querySelector("#search-dialog");
const form = document.querySelector("#site-search");
const count = document.querySelector("#search-count");
const results = document.querySelector("#search-results");
let searchRequest = 0;

document.querySelector(".search-open").addEventListener("click", () => dialog.showModal());
dialog.addEventListener("click", event => {
  if (event.target !== dialog) return;
  const bounds = dialog.getBoundingClientRect();
  if (event.clientX < bounds.left || event.clientX > bounds.right ||
      event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
});

form.addEventListener("submit", async event => {
  event.preventDefault();
  const query = form.elements.q.value.trim();
  if (!query) return;
  const request = ++searchRequest;
  results.replaceChildren();
  results.setAttribute("aria-busy", "true");
  count.textContent = "Đang tìm…";
  try {
    const pagefind = await import("/pagefind/pagefind.js");
    const search = await pagefind.search(query);
    const matches = await Promise.all(search.results.slice(0, 15).map(result => result.data()));
    if (request !== searchRequest) return;
    count.textContent = search.results.length
      ? `${search.results.length} kết quả${search.results.length > matches.length ? ` · Hiển thị ${matches.length}` : ""}`
      : "Không tìm thấy kết quả.";
    if (!matches.length) return;
    const list = document.createElement("ul");
    for (const match of matches) {
      const row = document.createElement("li");
      const link = document.createElement("a");
      const category = document.createElement("span");
      const title = document.createElement("strong");
      const excerpt = document.createElement("span");
      link.href = match.url;
      category.className = "eyebrow";
      category.textContent = match.meta.category || "Brainhub";
      title.textContent = match.meta.title || match.url;
      excerpt.className = "search-excerpt";
      const excerptDocument = new DOMParser().parseFromString(match.excerpt || "", "text/html");
      excerpt.textContent = excerptDocument.body.textContent;
      link.append(category, title, excerpt);
      row.append(link);
      list.append(row);
    }
    results.replaceChildren(list);
  } catch {
    if (request === searchRequest) count.textContent = "Tìm kiếm chưa tải được. Vui lòng thử lại.";
  } finally {
    if (request === searchRequest) results.setAttribute("aria-busy", "false");
  }
});

const menu = document.querySelector(".mobile-nav");
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && menu.open && !dialog.open) {
    menu.open = false;
    menu.querySelector("summary").focus();
  }
});
document.addEventListener("click", event => {
  if (menu.open && !menu.contains(event.target)) menu.open = false;
});

const toc = document.querySelector(".toc");
if (toc) {
  const ids = new Set(Array.from(document.querySelectorAll("[id]"), node => node.id));
  const headings = document.querySelectorAll(".prose h2, .prose h3");
  for (const heading of headings) {
    if (!heading.id) {
      const slug = heading.textContent.toLowerCase().normalize("NFD")
        .replace(/\p{Mark}/gu, "").replace(/đ/g, "d").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
      const base = slug || "muc";
      let id = base;
      let index = 2;
      while (ids.has(id)) id = `${base}-${index++}`;
      ids.add(id);
      heading.id = id;
    }
    const row = document.createElement("li");
    row.className = heading.localName;
    const link = document.createElement("a");
    link.href = "#" + encodeURIComponent(heading.id);
    link.textContent = heading.textContent;
    row.append(link);
    toc.querySelector("ol").append(row);
  }
  toc.hidden = !headings.length;
}

const copyEmail = document.querySelector(".copy-email");
copyEmail?.addEventListener("click", async () => {
  const status = document.querySelector("#copy-status");
  try {
    await navigator.clipboard.writeText(copyEmail.dataset.email);
    status.textContent = "Đã sao chép email.";
  } catch {
    status.textContent = "Hãy chọn và sao chép địa chỉ email bên trên.";
  }
});

const contact = document.querySelector("#contact-form");
if (contact) {
  const service = contact.elements.namedItem("service");
  const requestedService = new URLSearchParams(location.search).get("dich-vu");
  if ([...service.options].some(option => option.value === requestedService)) {
    service.value = requestedService;
  }
  contact.addEventListener("submit", event => {
    event.preventDefault();
    const fields = new FormData(contact);
    const serviceName = service.value ? service.selectedOptions[0].textContent : "Trao đổi chung";
    const subject = encodeURIComponent(`Tư vấn cùng Thọ Hoàng – ${serviceName}`);
    const body = encodeURIComponent([
      `Họ tên: ${fields.get("name")}`,
      `Email: ${fields.get("email")}`,
      `Website: ${fields.get("website") || "Chưa cung cấp"}`,
      "",
      fields.get("message")
    ].join("\n"));
    location.href = `mailto:contact@brainhub.vn?subject=${subject}&body=${body}`;
  });
}
