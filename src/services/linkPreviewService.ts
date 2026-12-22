// Lets Lookbook pull in an image from any pasted link (a Pinterest pin, an
// Instagram post, a random blog) without any login, API key, or OAuth —
// just a plain fetch of the public page's HTML, reading the same Open
// Graph meta tags every site already sets so link previews look good when
// shared on social media. No account requirements, no API tiers, nothing
// that can 401.

export interface LinkPreview {
  imageUrl: string;
  title: string;
}

function extractMetaContent(html: string, property: string): string | null {
  // Open Graph tags can have `property` before or after `content`, and use
  // either single or double quotes — cover the common orderings.
  const patterns = [
    new RegExp(`<meta[^>]+property=["']${property}["'][^>]+content=["']([^"']+)["']`, 'i'),
    new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+property=["']${property}["']`, 'i'),
    new RegExp(`<meta[^>]+name=["']${property}["'][^>]+content=["']([^"']+)["']`, 'i'),
    new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+name=["']${property}["']`, 'i'),
  ];
  for (const pattern of patterns) {
    const match = html.match(pattern);
    if (match) return decodeHtmlEntities(match[1]);
  }
  return null;
}

function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

export async function fetchLinkPreview(url: string): Promise<LinkPreview | null> {
  const trimmed = url.trim();
  if (!trimmed) return null;
  try {
    const res = await fetch(trimmed, {
      headers: {
        // Some sites (Pinterest included) serve a stripped-down page to
        // unrecognized clients — a normal browser user-agent gets the full
        // one with the OG tags intact.
        'user-agent':
          'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
      },
    });
    if (!res.ok) return null;
    const html = await res.text();
    const imageUrl = extractMetaContent(html, 'og:image');
    if (!imageUrl) return null;
    const title = extractMetaContent(html, 'og:title') ?? extractMetaContent(html, 'og:description') ?? '';
    return { imageUrl, title };
  } catch {
    return null;
  }
}
