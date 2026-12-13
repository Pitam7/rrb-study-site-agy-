(function () {
  "use strict";

  const DATA = window.BOOK_DATA;
  if (!DATA) {
    document.getElementById("bookContent").innerHTML =
      "<p>দুঃখিত, content.js লোড হয়নি।</p>";
    return;
  }

  // Persistent state keys
  const STORE = {
    DONE: "rrb_ntpc_done_v1",
    BOOKMARK: "rrb_ntpc_bookmark_v1",
    THEME: "rrb_ntpc_theme_v1",
    FONT: "rrb_ntpc_font_v1",
    LAST_PAGE: "rrb_ntpc_last_page_v1",
  };

  let state = {
    currentPath: "README.md",
    done: new Set(JSON.parse(localStorage.getItem(STORE.DONE) || "[]")),
    bookmarks: new Set(JSON.parse(localStorage.getItem(STORE.BOOKMARK) || "[]")),
    filter: "all",
    fontSize: parseFloat(localStorage.getItem(STORE.FONT) || "16.5"),
    theme: localStorage.getItem(STORE.THEME) || "light",
    collapsedGroups: new Set(),
  };

  // DOM Elements
  const el = {
    sidebar: document.getElementById("sidebar"),
    backdrop: document.getElementById("sidebarBackdrop"),
    menuToggle: document.getElementById("menuToggle"),
    sidebarNav: document.getElementById("sidebarNav"),
    bookContent: document.getElementById("bookContent"),
    breadcrumb: document.getElementById("breadcrumb"),
    priorityBadge: document.getElementById("priorityBadge"),
    bookmarkBtn: document.getElementById("bookmarkBtn"),
    completeBtn: document.getElementById("completeBtn"),
    printBtn: document.getElementById("printBtn"),
    prevChapter: document.getElementById("prevChapter"),
    nextChapter: document.getElementById("nextChapter"),
    prevTitle: document.getElementById("prevTitle"),
    nextTitle: document.getElementById("nextTitle"),
    inPageToc: document.getElementById("inPageToc"),
    progressCount: document.getElementById("progressCount"),
    progressFill: document.getElementById("progressFill"),
    searchInput: document.getElementById("searchInput"),
    searchClear: document.getElementById("searchClear"),
    searchResults: document.getElementById("searchResults"),
    countdownText: document.getElementById("countdownText"),
    timerBtn: document.getElementById("timerBtn"),
    timerText: document.getElementById("timerText"),
    fontUp: document.getElementById("fontUp"),
    fontDown: document.getElementById("fontDown"),
    themeToggle: document.getElementById("themeToggle"),
    scrollTopBtn: document.getElementById("scrollTopBtn"),
  };

  // Bengali digits helper
  const BN_DIGITS = ["০", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"];
  function toBn(num) {
    return String(num).replace(/\d/g, (d) => BN_DIGITS[Number(d)]);
  }

  function escapeHtml(str) {
    return str
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  // --- LaTeX Math to Clean HTML Renderer (Offline, Zero External Deps) ---
  function readBraceGroup(str, pos) {
    if (str[pos] !== "{") {
      return { content: str[pos] || "", next: pos + 1 };
    }
    let depth = 0;
    let start = pos + 1;
    let i = pos;
    while (i < str.length) {
      if (str[i] === "{") depth++;
      else if (str[i] === "}") {
        depth--;
        if (depth === 0) {
          return { content: str.slice(start, i), next: i + 1 };
        }
      }
      i++;
    }
    return { content: str.slice(start), next: str.length };
  }

  function renderLatexInner(tex) {
    let out = "";
    let i = 0;
    const symbols = {
      "\\times": "×",
      "\\div": "÷",
      "\\pm": "±",
      "\\cdot": "·",
      "\\approx": "≈",
      "\\infty": "∞",
      "\\pi": "π",
      "\\theta": "θ",
      "\\Omega": "Ω",
      "\\rightarrow": "→",
      "\\Rightarrow": "⇒",
      "\\dots": "…",
      "\\circ": "°",
      "\\lfloor": "⌊",
      "\\rfloor": "⌋",
      "\\quad": " &nbsp; ",
      "\\sin": "sin",
      "\\cos": "cos",
      "\\tan": "tan",
      "\\sec": "sec",
      "\\csc": "csc",
      "\\cot": "cot",
    };

    while (i < tex.length) {
      const ch = tex[i];

      if (ch === "\\") {
        // Check escaped space or punctuation
        if (tex[i + 1] === " ") {
          out += " ";
          i += 2;
          continue;
        }
        const cmdMatch = tex.slice(i).match(/^\\[a-zA-Z]+/);
        if (cmdMatch) {
          const cmd = cmdMatch[0];
          i += cmd.length;
          if (cmd === "\\left" || cmd === "\\right") {
            continue;
          }
          if (cmd === "\\frac") {
            while (tex[i] === " ") i++;
            const num = readBraceGroup(tex, i);
            i = num.next;
            while (tex[i] === " ") i++;
            const den = readBraceGroup(tex, i);
            i = den.next;
            out += `<span class="math-frac"><span class="math-num">${renderLatexInner(num.content)}</span><span class="math-den">${renderLatexInner(den.content)}</span></span>`;
            continue;
          }
          if (cmd === "\\sqrt") {
            while (tex[i] === " ") i++;
            const body = readBraceGroup(tex, i);
            i = body.next;
            out += `<span class="math-sqrt"><span class="math-sqrt-sign">√</span><span class="math-sqrt-body">${renderLatexInner(body.content)}</span></span>`;
            continue;
          }
          if (cmd === "\\overline" || cmd === "\\bar") {
            while (tex[i] === " ") i++;
            const body = readBraceGroup(tex, i);
            i = body.next;
            out += `<span class="math-over">${renderLatexInner(body.content)}</span>`;
            continue;
          }
          if (cmd === "\\text") {
            while (tex[i] === " ") i++;
            const body = readBraceGroup(tex, i);
            i = body.next;
            out += `<span class="math-text">${escapeHtml(body.content)}</span>`;
            continue;
          }
          if (cmd === "\\mathbf") {
            while (tex[i] === " ") i++;
            const body = readBraceGroup(tex, i);
            i = body.next;
            out += `<strong>${renderLatexInner(body.content)}</strong>`;
            continue;
          }
          if (symbols[cmd]) {
            out += symbols[cmd];
            continue;
          }
          out += cmd.slice(1);
          continue;
        }
        i++;
        continue;
      }

      if (ch === "^" || ch === "_") {
        const tag = ch === "^" ? "sup" : "sub";
        i++;
        while (tex[i] === " ") i++;
        const grp = readBraceGroup(tex, i);
        i = grp.next;
        out += `<${tag}>${renderLatexInner(grp.content)}</${tag}>`;
        continue;
      }

      if (ch === "{") {
        const grp = readBraceGroup(tex, i);
        i = grp.next;
        out += renderLatexInner(grp.content);
        continue;
      }

      out += escapeHtml(ch);
      i++;
    }
    return out;
  }

  function renderInlineText(raw) {
    // Protect display/inline math and code spans first
    const tokens = [];
    let text = raw;

    // Code spans `...`
    text = text.replace(/`([^`]+)`/g, (_, code) => {
      const idx = tokens.length;
      tokens.push(`<code>${escapeHtml(code)}</code>`);
      return `@@TOK${idx}@@`;
    });

    // Display math $$...$$ (can appear inside list items / blockquotes)
    text = text.replace(/\$\$([\s\S]+?)\$\$/g, (_, math) => {
      const idx = tokens.length;
      tokens.push(`<div class="math-display">${renderLatexInner(math.trim())}</div>`);
      return `@@TOK${idx}@@`;
    });

    // Inline math $...$
    text = text.replace(/\$([^$\n]+?)\$/g, (_, math) => {
      const idx = tokens.length;
      tokens.push(`<span class="math-inline">${renderLatexInner(math.trim())}</span>`);
      return `@@TOK${idx}@@`;
    });

    text = escapeHtml(text);

    // Links [label](url)
    text = text.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, label, href) => {
      if (href.endsWith(".md")) {
        return `<a href="#${encodeURI(href)}" data-md-link="${escapeHtml(href)}">${label}</a>`;
      }
      return `<a href="${escapeHtml(href)}" target="_blank" rel="noopener">${label}</a>`;
    });

    // Bold + Italic, Bold, Italic
    text = text.replace(/\*\*\*([^*]+)\*\*\*/g, "<strong><em>$1</em></strong>");
    text = text.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
    text = text.replace(/\*([^*\n]+)\*/g, "<em>$1</em>");

    // Restore tokens
    text = text.replace(/@@TOK(\d+)@@/g, (_, n) => tokens[Number(n)]);
    return text;
  }

  // --- Full Markdown to HTML Parser ---
  function markdownToHtml(md, tocCollector) {
    const lines = md.replace(/\r\n/g, "\n").split("\n");
    let html = "";
    let i = 0;
    let headingIdx = 0;

    function isTableLine(line) {
      return line && line.trim().startsWith("|") && line.includes("|");
    }

    function isTableSep(line) {
      return /^\s*\|(?:\s*:?-+:?\s*\|)+\s*$/.test(line || "");
    }

    function parseTableRow(line) {
      return line
        .trim()
        .replace(/^\|/, "")
        .replace(/\|$/, "")
        .split("|")
        .map((c) => c.trim());
    }

    while (i < lines.length) {
      const line = lines[i];

      // Empty line
      if (!line.trim()) {
        i++;
        continue;
      }

      // Fenced Code Block ```
      if (line.trim().startsWith("```")) {
        i++;
        let codeLines = [];
        while (i < lines.length && !lines[i].trim().startsWith("```")) {
          codeLines.push(lines[i]);
          i++;
        }
        i++; // skip closing ```
        html += `<pre><code>${escapeHtml(codeLines.join("\n"))}</code></pre>`;
        continue;
      }

      // Display Math $$ ... $$
      if (line.trim().startsWith("$$")) {
        let mathBody = "";
        if (line.trim().endsWith("$$") && line.trim().length > 4) {
          mathBody = line.trim().slice(2, -2);
          i++;
        } else {
          let buf = [line.trim().slice(2)];
          i++;
          while (i < lines.length && !lines[i].trim().endsWith("$$")) {
            buf.push(lines[i]);
            i++;
          }
          if (i < lines.length) {
            buf.push(lines[i].trim().slice(0, -2));
            i++;
          }
          mathBody = buf.join(" ");
        }
        html += `<div class="math-display">${renderLatexInner(mathBody.trim())}</div>`;
        continue;
      }

      // Horizontal rule
      if (/^\s*---+\s*$/.test(line)) {
        html += "<hr />";
        i++;
        continue;
      }

      // Headings
      const hMatch = line.match(/^(#{1,4})\s+(.+)$/);
      if (hMatch) {
        const level = hMatch[1].length;
        const text = hMatch[2].trim();
        const hid = `sec-${++headingIdx}`;
        if ((level === 2 || level === 3) && tocCollector) {
          tocCollector.push({ id: hid, level, text: text.replace(/[*`]/g, "") });
        }
        html += `<h${level} id="${hid}">${renderInlineText(text)}</h${level}>`;
        i++;
        continue;
      }

      // Blockquote
      if (line.trim().startsWith(">")) {
        let qLines = [];
        while (i < lines.length && lines[i].trim().startsWith(">")) {
          qLines.push(lines[i].replace(/^\s*>\s?/, ""));
          i++;
        }
        html += `<blockquote>${markdownToHtml(qLines.join("\n"), null)}</blockquote>`;
        continue;
      }

      // GFM Table
      if (isTableLine(line) && isTableSep(lines[i + 1])) {
        const headers = parseTableRow(line);
        const sepCells = parseTableRow(lines[i + 1]);
        const aligns = sepCells.map((s) => {
          if (s.startsWith(":") && s.endsWith(":")) return "center";
          if (s.endsWith(":")) return "right";
          return "left";
        });
        i += 2;
        let rows = [];
        while (i < lines.length && isTableLine(lines[i])) {
          rows.push(parseTableRow(lines[i]));
          i++;
        }
        html += `<div class="table-wrap"><table><thead><tr>`;
        headers.forEach((h, idx) => {
          html += `<th style="text-align:${aligns[idx] || "left"}">${renderInlineText(h)}</th>`;
        });
        html += `</tr></thead><tbody>`;
        rows.forEach((r) => {
          html += `<tr>`;
          headers.forEach((_, idx) => {
            html += `<td style="text-align:${aligns[idx] || "left"}">${renderInlineText(r[idx] || "")}</td>`;
          });
          html += `</tr>`;
        });
        html += `</tbody></table></div>`;
        continue;
      }

      // Lists (ul / ol with single-level nesting)
      if (/^\s*([-*]|\d+\.)\s+/.test(line)) {
        const parsed = parseList(lines, i);
        html += parsed.html;
        i = parsed.next;
        continue;
      }

      // Paragraph
      let pLines = [];
      while (
        i < lines.length &&
        lines[i].trim() &&
        !lines[i].trim().startsWith("#") &&
        !lines[i].trim().startsWith(">") &&
        !lines[i].trim().startsWith("```") &&
        !lines[i].trim().startsWith("$$") &&
        !/^\s*---+\s*$/.test(lines[i]) &&
        !/^\s*([-*]|\d+\.)\s+/.test(lines[i]) &&
        !(isTableLine(lines[i]) && isTableSep(lines[i + 1]))
      ) {
        pLines.push(lines[i].trim());
        i++;
      }
      html += `<p>${renderInlineText(pLines.join(" "))}</p>`;
    }

    return html;
  }

  function parseList(lines, startIdx) {
    let i = startIdx;
    const firstMatch = lines[i].match(/^(\s*)([-*]|\d+\.)\s+(.*)$/);
    const baseIndent = firstMatch[1].length;
    const isOrdered = /\d+\./.test(firstMatch[2]);
    const tag = isOrdered ? "ol" : "ul";
    let html = `<${tag}>`;

    while (i < lines.length) {
      const m = lines[i].match(/^(\s*)([-*]|\d+\.)\s+(.*)$/);
      if (!m) break;
      const indent = m[1].length;
      if (indent < baseIndent) break;

      if (indent > baseIndent) {
        const sub = parseList(lines, i);
        // Append nested list to previous <li>
        html = html.replace(/<\/li>$/, `${sub.html}</li>`);
        i = sub.next;
        continue;
      }

      const itemIsOrdered = /\d+\./.test(m[2]);
      if (itemIsOrdered !== isOrdered) break;

      let itemContent = m[3];
      i++;
      // Continuation lines indented without bullet
      while (
        i < lines.length &&
        lines[i].trim() &&
        !/^\s*([-*]|\d+\.)\s+/.test(lines[i]) &&
        !/^\s*#/.test(lines[i])
      ) {
        itemContent += " " + lines[i].trim();
        i++;
      }

      html += `<li>${renderInlineText(itemContent)}</li>`;
    }

    html += `</${tag}>`;
    return { html, next: i };
  }

  // --- Render Sidebar Navigation ---
  function renderSidebar() {
    const total = DATA.order.length;
    const doneCount = DATA.order.filter((p) => state.done.has(p)).length;
    el.progressCount.textContent = `${toBn(doneCount)} / ${toBn(total)}`;
    el.progressFill.style.width = `${Math.round((doneCount / total) * 100)}%`;

    let html = "";
    DATA.sections.forEach((sec) => {
      const visibleChapters = sec.chapters.filter((ch) => {
        if (state.filter === "pending") return !state.done.has(ch.path);
        if (state.filter === "bookmarked") return state.bookmarks.has(ch.path);
        return true;
      });
      if (visibleChapters.length === 0) return;

      const secDone = sec.chapters.filter((c) => state.done.has(c.path)).length;
      const isCollapsed = state.collapsedGroups.has(sec.id) && state.filter === "all";

      html += `<div class="nav-group ${isCollapsed ? "collapsed" : ""}" data-group="${sec.id}">`;
      html += `<button class="nav-group-header" type="button">
        <span>${sec.icon} ${sec.title}</span>
        <span class="nav-group-meta">${toBn(secDone)}/${toBn(sec.chapters.length)}</span>
      </button>`;
      html += `<ul class="nav-group-list">`;

      visibleChapters.forEach((ch) => {
        const isActive = ch.path === state.currentPath;
        const isDone = state.done.has(ch.path);
        const isBm = state.bookmarks.has(ch.path);
        html += `<li>
          <button class="nav-link ${isActive ? "active" : ""} ${isDone ? "done" : ""}" data-path="${ch.path}" type="button">
            <span>${ch.title}</span>
            <span class="nav-icons">
              ${isBm ? "★" : ""}
              <span class="nav-status">${isDone ? "✔" : ""}</span>
            </span>
          </button>
        </li>`;
      });

      html += `</ul></div>`;
    });

    if (!html) {
      html = `<p style="padding:12px;font-size:0.85rem;color:var(--text-muted);text-align:center;">এই ফিল্টারে কোনো অধ্যায় নেই।</p>`;
    }

    el.sidebarNav.innerHTML = html;

    // Bind group collapse
    el.sidebarNav.querySelectorAll(".nav-group-header").forEach((btn) => {
      btn.addEventListener("click", () => {
        const grp = btn.closest(".nav-group");
        const id = grp.dataset.group;
        if (state.collapsedGroups.has(id)) state.collapsedGroups.delete(id);
        else state.collapsedGroups.add(id);
        grp.classList.toggle("collapsed");
      });
    });

    // Bind chapter links
    el.sidebarNav.querySelectorAll(".nav-link").forEach((btn) => {
      btn.addEventListener("click", () => {
        loadChapter(btn.dataset.path);
        closeMobileSidebar();
      });
    });
  }

  // --- Load & Render a Chapter ---
  function loadChapter(path, scrollTargetId) {
    if (!DATA.pages[path]) path = "README.md";
    state.currentPath = path;
    localStorage.setItem(STORE.LAST_PAGE, path);
    if (window.location.hash !== `#${path}`) {
      history.replaceState(null, "", `#${path}`);
    }

    const page = DATA.pages[path];
    el.breadcrumb.textContent = `${page.sectionIcon} ${page.sectionShort}  ›  ${page.title}`;
    el.priorityBadge.textContent =
      page.priority === "⭐⭐⭐" ? "⭐⭐⭐ সর্বোচ্চ গুরুত্ব" : "⭐⭐ গুরুত্বপূর্ণ";

    // Update action buttons
    const isDone = state.done.has(path);
    el.completeBtn.classList.toggle("active", isDone);
    el.completeBtn.textContent = isDone ? "✔ পড়া সম্পন্ন" : "○ পড়া সম্পন্ন";

    const isBm = state.bookmarks.has(path);
    el.bookmarkBtn.classList.toggle("active", isBm);
    el.bookmarkBtn.textContent = isBm ? "★ বুকমার্ক করা" : "☆ বুকমার্ক";

    // Render Markdown
    const toc = [];
    el.bookContent.innerHTML = markdownToHtml(page.content, toc);

    // Handle internal .md links inside article
    el.bookContent.querySelectorAll("a[data-md-link]").forEach((a) => {
      a.addEventListener("click", (e) => {
        e.preventDefault();
        loadChapter(a.dataset.mdLink);
      });
    });

    // Render In-Page TOC
    if (toc.length > 0) {
      el.inPageToc.innerHTML = toc
        .map(
          (item) =>
            `<li><a href="#${item.id}" class="toc-link toc-h${item.level}" data-target="${item.id}">${escapeHtml(item.text)}</a></li>`
        )
        .join("");
      el.inPageToc.querySelectorAll("a").forEach((a) => {
        a.addEventListener("click", (e) => {
          e.preventDefault();
          const target = document.getElementById(a.dataset.target);
          if (target) target.scrollIntoView({ behavior: "smooth" });
        });
      });
    } else {
      el.inPageToc.innerHTML = `<li style="font-size:0.8rem;color:var(--text-muted)">এই পাতায় কোনো উপ-শিরোনাম নেই</li>`;
    }

    // Update Prev / Next Pager
    const idx = DATA.order.indexOf(path);
    const prevPath = idx > 0 ? DATA.order[idx - 1] : null;
    const nextPath = idx < DATA.order.length - 1 ? DATA.order[idx + 1] : null;

    el.prevChapter.disabled = !prevPath;
    el.prevTitle.textContent = prevPath ? DATA.pages[prevPath].title : "শুরু";
    el.prevChapter.onclick = () => prevPath && loadChapter(prevPath);

    el.nextChapter.disabled = !nextPath;
    el.nextTitle.textContent = nextPath ? DATA.pages[nextPath].title : "শেষ";
    el.nextChapter.onclick = () => nextPath && loadChapter(nextPath);

    renderSidebar();

    if (scrollTargetId) {
      const target = document.getElementById(scrollTargetId);
      if (target) target.scrollIntoView();
    } else {
      window.scrollTo({ top: 0, behavior: "instant" });
    }
  }

  // --- Full-Text Search ---
  function performSearch(query) {
    const q = query.trim().toLowerCase();
    el.searchClear.classList.toggle("hidden", !q);
    if (!q) {
      el.searchResults.classList.add("hidden");
      return;
    }

    const hits = [];
    for (const path of DATA.order) {
      const page = DATA.pages[path];
      const titleLower = page.title.toLowerCase();
      const body = page.content;
      const bodyLower = body.toLowerCase();
      const idx = bodyLower.indexOf(q);
      const titleMatch = titleLower.includes(q);

      if (titleMatch || idx !== -1) {
        let snippet = "";
        if (idx !== -1) {
          const start = Math.max(0, idx - 35);
          const end = Math.min(body.length, idx + q.length + 65);
          snippet = (start > 0 ? "…" : "") + body.slice(start, end).replace(/[#*`$\n]+/g, " ") + (end < body.length ? "…" : "");
        }
        hits.push({ path, page, snippet, score: titleMatch ? 2 : 1 });
      }
      if (hits.length >= 12) break;
    }

    hits.sort((a, b) => b.score - a.score);

    if (hits.length === 0) {
      el.searchResults.innerHTML = `<div class="search-item"><div class="search-item-sub">কোনো মিল পাওয়া যায়নি। অন্য শব্দ লিখে খুঁজুন।</div></div>`;
    } else {
      const safeQ = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const rx = new RegExp(`(${safeQ})`, "gi");
      el.searchResults.innerHTML = hits
        .map(
          (h) => `<button class="search-item" data-path="${h.path}" type="button">
            <div class="search-item-title">${escapeHtml(h.page.title)}</div>
            <div class="search-item-sub">${h.page.sectionIcon} ${escapeHtml(h.page.sectionShort)}</div>
            ${h.snippet ? `<div class="search-item-snippet">${escapeHtml(h.snippet).replace(rx, "<mark>$1</mark>")}</div>` : ""}
          </button>`
        )
        .join("");
      el.searchResults.querySelectorAll(".search-item").forEach((btn) => {
        btn.addEventListener("click", () => {
          loadChapter(btn.dataset.path);
          el.searchResults.classList.add("hidden");
        });
      });
    }
    el.searchResults.classList.remove("hidden");
  }

  // --- Live Exam Countdown ---
  function updateCountdown() {
    const examTime = new Date(DATA.examDateISO).getTime();
    const now = Date.now();
    const diff = examTime - now;

    if (diff <= 0) {
      el.countdownText.textContent = "পরীক্ষার দিন!";
      return;
    }
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
    const mins = Math.floor((diff / (1000 * 60)) % 60);
    el.countdownText.textContent = `বাকি: ${toBn(days)} দিন ${toBn(hours)} ঘঃ ${toBn(mins)} মিঃ`;
  }

  // --- Pomodoro Focus Timer ---
  let timerSec = 25 * 60;
  let timerInterval = null;
  function renderTimer() {
    const m = String(Math.floor(timerSec / 60)).padStart(2, "0");
    const s = String(timerSec % 60).padStart(2, "0");
    el.timerText.textContent = `${toBn(m)}:${toBn(s)}`;
  }
  el.timerBtn.addEventListener("click", () => {
    if (timerInterval) {
      clearInterval(timerInterval);
      timerInterval = null;
      el.timerBtn.classList.remove("running");
    } else {
      el.timerBtn.classList.add("running");
      timerInterval = setInterval(() => {
        if (timerSec > 0) {
          timerSec--;
          renderTimer();
        } else {
          clearInterval(timerInterval);
          timerInterval = null;
          el.timerBtn.classList.remove("running");
          alert("২৫ মিনিটের স্টাডি সেশন সম্পন্ন! ৫ মিনিট বিশ্রাম নিন।");
          timerSec = 25 * 60;
          renderTimer();
        }
      }, 1000);
    }
  });
  el.timerBtn.addEventListener("dblclick", () => {
    clearInterval(timerInterval);
    timerInterval = null;
    el.timerBtn.classList.remove("running");
    timerSec = 25 * 60;
    renderTimer();
  });

  // --- Theme & Font Size ---
  function applyTheme(theme) {
    state.theme = theme;
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem(STORE.THEME, theme);
    el.themeToggle.textContent = theme === "dark" ? "☀️" : "🌙";
  }

  function applyFont(size) {
    state.fontSize = Math.max(13.5, Math.min(22, size));
    document.documentElement.style.setProperty("--font-size", `${state.fontSize}px`);
    localStorage.setItem(STORE.FONT, String(state.fontSize));
  }

  // --- Mobile Sidebar Drawer ---
  function closeMobileSidebar() {
    el.sidebar.classList.remove("open");
    el.backdrop.classList.add("hidden");
  }
  el.menuToggle.addEventListener("click", () => {
    el.sidebar.classList.toggle("open");
    el.backdrop.classList.toggle("hidden");
  });
  el.backdrop.addEventListener("click", closeMobileSidebar);

  // --- Event Bindings ---
  el.completeBtn.addEventListener("click", () => {
    if (state.done.has(state.currentPath)) state.done.delete(state.currentPath);
    else state.done.add(state.currentPath);
    localStorage.setItem(STORE.DONE, JSON.stringify([...state.done]));
    loadChapter(state.currentPath);
  });

  el.bookmarkBtn.addEventListener("click", () => {
    if (state.bookmarks.has(state.currentPath)) state.bookmarks.delete(state.currentPath);
    else state.bookmarks.add(state.currentPath);
    localStorage.setItem(STORE.BOOKMARK, JSON.stringify([...state.bookmarks]));
    loadChapter(state.currentPath);
  });

  el.printBtn.addEventListener("click", () => window.print());

  document.querySelectorAll(".filter-chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      document.querySelectorAll(".filter-chip").forEach((c) => c.classList.remove("active"));
      chip.classList.add("active");
      state.filter = chip.dataset.filter;
      renderSidebar();
    });
  });

  document.querySelectorAll(".quick-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      loadChapter(btn.dataset.path);
      closeMobileSidebar();
    });
  });

  document.getElementById("brandHome").addEventListener("click", (e) => {
    e.preventDefault();
    loadChapter("README.md");
  });

  el.searchInput.addEventListener("input", (e) => performSearch(e.target.value));
  el.searchClear.addEventListener("click", () => {
    el.searchInput.value = "";
    performSearch("");
  });
  document.addEventListener("click", (e) => {
    if (!e.target.closest(".search-wrap")) {
      el.searchResults.classList.add("hidden");
    }
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "/" && document.activeElement !== el.searchInput) {
      e.preventDefault();
      el.searchInput.focus();
    }
  });

  el.themeToggle.addEventListener("click", () =>
    applyTheme(state.theme === "dark" ? "light" : "dark")
  );
  el.fontUp.addEventListener("click", () => applyFont(state.fontSize + 1));
  el.fontDown.addEventListener("click", () => applyFont(state.fontSize - 1));

  // Scroll-top & Active TOC spy
  window.addEventListener("scroll", () => {
    el.scrollTopBtn.classList.toggle("hidden", window.scrollY < 320);

    const headings = el.bookContent.querySelectorAll("h2, h3");
    let currentId = null;
    headings.forEach((h) => {
      if (h.getBoundingClientRect().top <= 120) currentId = h.id;
    });
    el.inPageToc.querySelectorAll("a").forEach((a) => {
      a.classList.toggle("active", a.dataset.target === currentId);
    });
  });

  el.scrollTopBtn.addEventListener("click", () =>
    window.scrollTo({ top: 0, behavior: "smooth" })
  );

  // Hash change support
  window.addEventListener("hashchange", () => {
    const hashPath = decodeURI(window.location.hash.replace(/^#/, ""));
    if (hashPath && DATA.pages[hashPath] && hashPath !== state.currentPath) {
      loadChapter(hashPath);
    }
  });

  // --- Initialize App ---
  applyTheme(state.theme);
  applyFont(state.fontSize);
  renderTimer();
  updateCountdown();
  setInterval(updateCountdown, 30000);

  const initialHash = decodeURI(window.location.hash.replace(/^#/, ""));
  const initialPath =
    (initialHash && DATA.pages[initialHash] && initialHash) ||
    localStorage.getItem(STORE.LAST_PAGE) ||
    "README.md";
  loadChapter(initialPath);
})();
