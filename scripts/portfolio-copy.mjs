// Each browser check supplies the page, then the empty, error and success dialog states.
// Only inspect human-readable strings. Never collect field values or link targets.
export function copyReview() {
  const texts = new Set();
  const issues = new Set();

  async function capture(page, selector = 'body') {
    const strings = await page.locator(selector).evaluate(root => {
      const strings = [];
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        const node = walker.currentNode;
        if (!node.parentElement.closest('script,style,noscript,template,textarea')) strings.push(node.textContent);
      }
      for (const node of root.querySelectorAll('[aria-label],[alt],[title],[placeholder],[aria-valuetext]')) {
        for (const attr of ['aria-label', 'alt', 'title', 'placeholder', 'aria-valuetext']) {
          strings.push(node.getAttribute(attr));
        }
      }
      if (root === document.body) {
        strings.push(document.title);
        for (const meta of document.head.querySelectorAll('meta')) {
          const key = meta.name || meta.getAttribute('property') || '';
          if (/^(description|(og|twitter):(title|description|image:alt))$/.test(key)) strings.push(meta.content);
        }
        for (const json of document.querySelectorAll('script[type="application/ld+json"]')) {
          const { name, jobTitle, description } = JSON.parse(json.textContent);
          strings.push(name, jobTitle, description);
        }
      }
      return strings.filter(Boolean).map(s => s.replace(/\s+/g, ' ').trim()).filter(Boolean);
    });
    for (const text of strings) {
      if (texts.has(text)) continue;
      texts.add(text);
      const prose = text.replace(/https?:\/\/\S+|[\w.+-]+@[\w.-]+|@[\w.]+/gu, '');
      if (/[;:_\p{Pd}]/u.test(prose)) issues.add(text);
    }
  }

  function report() {
    return { strings: [...texts], punctuation: [...issues] };
  }
  return { capture, report };
}
