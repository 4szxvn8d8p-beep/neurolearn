/**
 * Rough language of a source passage for the lang attribute (screen readers pick the
 * voice from it). English is the default; German and French need clear signs.
 */
export function textLang(text: string): "en" | "de" | "fr" {
  const count = (re: RegExp) => (text.match(re) ?? []).length;
  const de = count(/\b(der|die|das|und|ist|ein|eine|einer|auf|für|mit|von|nicht|sind)\b|[äöüß]/gi);
  const fr = count(/\b(le|la|les|des|une|est|sur|dans|pour|avec|du|et)\b|[éèêàçœ]/gi);
  const en = count(/\b(the|and|is|of|to|on|for|with|are|a|in|equals?)\b/gi);
  if (de > en && de >= fr) return "de";
  return fr > en ? "fr" : "en";
}
