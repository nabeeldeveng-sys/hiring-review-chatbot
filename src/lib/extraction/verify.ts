const normalize = (s: string) =>
  s.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}%$]+/gu, "");

/** Checks that a quote really occurs in the resume, ignoring only spacing and punctuation. */
export function createQuoteChecker(resumeText: string) {
  const haystack = normalize(resumeText);
  return (quote: string) => {
    const needle = normalize(quote);
    return needle.length >= 3 && haystack.includes(needle);
  };
}

/** For text that may be split over lines or columns: every word must occur close together. */
export function createNearbyWordsChecker(resumeText: string, windowSize = 400) {
  const haystack = normalize(resumeText);
  return (phrase: string) => {
    const words = phrase.split(/[^\p{L}\p{N}]+/u).map(normalize).filter((w) => w.length >= 3);
    if (!words.length) return false;
    const anchor = words.reduce((a, b) => (b.length > a.length ? b : a));
    for (let i = haystack.indexOf(anchor); i >= 0; i = haystack.indexOf(anchor, i + 1)) {
      const nearby = haystack.slice(Math.max(0, i - windowSize / 2), i + windowSize / 2);
      if (words.every((w) => nearby.includes(w))) return true;
    }
    return false;
  };
}
