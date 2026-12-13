# Akwè editorial system

French pilot: 100 articles and 15 calculators, with examples in XOF. The source of truth is content.json. Edit content there, run `node scripts/build-blog.mjs`, and commit generated pages. Netlify rebuilds on deployment. Run `node --test tests/*.test.mjs` to verify calculations. The canonical origin follows the existing redirect configuration: finance.fraoly.com. Do not add hreflang until actual translated pages exist. No calculator input is stored or transmitted by this code.

Editorial review: verify examples and formulas, update sources, use real dates, avoid fabricated credentials, do not present examples as typical costs or individual financial advice. Prioritize user usefulness over word count. Add unique slug/title/description and sections; assign che, biz or both and an optional existing tool ID. Remove obsolete generated pages explicitly if deleting or renaming content. Future: EN translations, additional calculators, analytics with privacy review, editorial backlog.

Each article has an explicit datePublished and optional dateModified. Each calculator has a plain-language formula, output units, independently specified test cases and a fieldset enabled only after the browser listener is installed. Inputs have no name attributes and never become URL query parameters. Netlify runs the blog calculator tests before generating pages. The creation simulator combines startup capital and business estimates; the debt calculator is explicitly interest-free.

Phase 3: 8 static topic indexes, explicit topic key on each article, multi-word search and related-article ranking by topic. Use one of content.json's topics keys. All examples remain illustrative and await professional editorial review.

Phase 4: 50 additional French guides. The main index progressively reveals 24 results per click with JavaScript; every article remains linked in static HTML, and filtering resets the visible count. No analytics or translation claims in this batch. Examples are illustrative, not researched local market prices.
