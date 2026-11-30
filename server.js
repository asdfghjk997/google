
const express = require("express");
const cheerio = require("cheerio");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.static(path.join(__dirname, "public")));

app.get("/api/search", async (req, res) => {
  try {
    const q = String(req.query.q || "").trim();
    const type = String(req.query.type || "web");

    if (!q || q.length > 300) {
      return res.status(400).json({
        error: "Enter a valid search."
      });
    }

    const allowed = ["web", "images", "videos", "news"];

    if (!allowed.includes(type)) {
      return res.status(400).json({
        error: "Invalid search category."
      });
    }

    const params = new URLSearchParams({ q });

    if (type === "images") {
      params.set("iax", "images");
      params.set("ia", "images");
    }

    if (type === "videos") {
      params.set("iax", "videos");
      params.set("ia", "videos");
    }

    if (type === "news") {
      params.set("iar", "news");
      params.set("ia", "news");
    }

    const response = await fetch(
      "https://html.duckduckgo.com/html/?" + params,
      {
        headers: {
          "User-Agent": "Mozilla/5.0 NovaSearch/1.0"
        },
        signal: AbortSignal.timeout(12000)
      }
    );

    if (!response.ok) {
      throw new Error("Search provider unavailable.");
    }

    const html = await response.text();
    const $ = cheerio.load(html);

    const results = [];

    $(".result").each((i, element) => {
      if (results.length >= 25) return;

      const link = $(element).find(".result__a").first();
      const snippet = $(element)
        .find(".result__snippet")
        .first()
        .text()
        .trim();

      const title = link.text().trim();
      let url = link.attr("href");

      if (!title || !url) return;

      try {
        const parsed = new URL(url, "https://duckduckgo.com");

        if (
          parsed.protocol !== "https:" &&
          parsed.protocol !== "http:"
        ) return;

        url = parsed.href;

        if (parsed.hostname.includes("duckduckgo.com")) {
          const redirect = parsed.searchParams.get("uddg");
          if (redirect) {
            const destination = new URL(redirect);
            if (
              destination.protocol !== "https:" &&
              destination.protocol !== "http:"
            ) return;
            url = destination.href;
          }
        }
      } catch {
        return;
      }

      results.push({
        title,
        url,
        snippet
      });
    });

    res.json({
      query: q,
      type,
      results
    });

  } catch (error) {
    console.error(error.message);

    res.status(502).json({
      error: "Search is temporarily unavailable. Try again."
    });
  }
});

app.get("*", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`Nova Search running on port ${PORT}`);
});
